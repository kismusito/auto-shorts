// Local studio server: projects, uploads, media, live plan events and the agent chat (local `claude` CLI).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { execFile, spawn } from 'node:child_process';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PROJECTS = path.join(ROOT, 'projects');
const DIST = path.join(ROOT, 'studio/ui/dist');
const PORT = Number(process.env.PORT) || 4321;
const SLUG = /^[a-z0-9-]+$/;
const VIDEO = /\.(mp4|mov|m4v|webm)$/i;
const MAX_UPLOAD = 2 * 1024 ** 3;
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.mp4': 'video/mp4', '.mp3': 'audio/mpeg',
};
// Security boundary of the agent: nothing outside this list runs without a prompt, and nobody answers prompts.
const ALLOWED_TOOLS = [
  'Read', 'Edit', 'Write', 'Glob', 'Grep', 'Task', 'Skill', // Task = subagents (its name in CLI 2.1.x)
  'Bash(node scripts/prepare.mjs:*)', 'Bash(node scripts/voice.mjs:*)', 'Bash(node scripts/render.mjs:*)',
  'Bash(node scripts/retention.mjs:*)',
  'Bash(node scripts/score.mjs:*)', 'Bash(node scripts/publish.mjs:*)', 'Bash(node scripts/week.mjs:*)',
  'Bash(ffmpeg:*)', 'Bash(ffprobe:*)',
];
// Live files in work/ and the SSE event each one emits when it changes
const WATCHED = { 'plan.json': 'plan', 'retention.json': 'retention', 'scout.json': 'scout', 'analysis.json': 'analysis' };
const FORMATS = ['daily', 'explainer'];

const dirOf = (slug) => path.join(PROJECTS, slug);
const readJson = (file, fallback = null) => {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
};
const writeJson = (file, data) => fs.writeFileSync(file, JSON.stringify(data, null, 2));
const clipsOf = (slug) => {
  try { return fs.readdirSync(path.join(dirOf(slug), 'inbox')).filter((f) => VIDEO.test(f)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })); } catch { return []; }
};
const projectOf = (slug) => readJson(path.join(dirOf(slug), 'work/project.json'));
const send = (res, status, body) => {
  res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
};
const fail = (res, status, error) => send(res, status, { error });

// ---- live state per project: SSE clients, watcher, running agent / render ----
const live = new Map();
function stateOf(slug) {
  if (!live.has(slug)) {
    const st = { clients: new Set(), agent: null, render: null };
    const work = path.join(dirOf(slug), 'work');
    fs.mkdirSync(work, { recursive: true });
    const timers = {};
    fs.watch(work, (_, file) => {
      const event = WATCHED[file];
      if (!event) return;
      clearTimeout(timers[file]);
      timers[file] = setTimeout(() => {
        const data = readJson(path.join(work, file)); // missing or half-written file: skip, the next event retries
        if (data) emit(slug, event, data);
      }, 150);
    });
    live.set(slug, st);
  }
  return live.get(slug);
}
function emit(slug, event, data) {
  for (const res of live.get(slug)?.clients ?? []) res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}
let stylesTimer;
fs.watch(ROOT, (_, file) => {
  if (file !== 'styles.json') return;
  clearTimeout(stylesTimer);
  stylesTimer = setTimeout(() => {
    const styles = readJson(path.join(ROOT, 'styles.json'));
    if (styles) for (const slug of live.keys()) emit(slug, 'styles', styles);
  }, 150);
});

// ---- agent turn ----
const rel = (p) => String(p ?? '').replace(`${ROOT}/`, '');
const isSubagent = (name) => name === 'Agent' || name === 'Task'; // the tool is `Agent` in CLI 2.1.x, `Task` before
function summarize(name, input = {}) {
  if (name === 'Bash') return String(input.command ?? '').slice(0, 200);
  if (isSubagent(name)) return input.description ?? input.subagent_type ?? 'subagent';
  if (name === 'Skill') return input.skill ?? 'skill';
  return rel(input.file_path ?? input.path ?? input.pattern ?? '');
}

function runAgent(slug, message, resume = true) {
  const st = stateOf(slug);
  const work = path.join(dirOf(slug), 'work');
  const chatFile = path.join(work, 'chat.json');
  const sessionFile = path.join(work, 'session.json');
  const sessionId = resume ? readJson(sessionFile)?.sessionId : null;
  const chat = readJson(chatFile, []);
  if (resume) chat.push({ role: 'user', text: message }, { role: 'agent', text: '', steps: [], team: [] });
  const turn = chat.at(-1);
  const save = () => writeJson(chatFile, chat);
  const agent = (data) => emit(slug, 'agent', data);
  save();

  const meta = readJson(path.join(work, 'project.json'));
  const context = meta ? ` Format: ${meta.format}. Day-by-day series, day ${meta.episode}.` : '';
  // The CLI must use the logged-in Claude subscription, never an API key from the environment.
  const { ANTHROPIC_API_KEY, ANTHROPIC_AUTH_TOKEN, ...env } = process.env;
  const child = spawn('claude', [
    '-p', `Studio chat. Project dir: projects/${slug}.${context} ${message}`,
    '--output-format', 'stream-json', '--verbose',
    '--permission-mode', 'acceptEdits', '--permission-prompts', 'none',
    // Isolation: only this repo's .claude (agents, skills), none of the user's global settings, hooks or MCP servers
    '--setting-sources', 'project,local', '--strict-mcp-config',
    '--allowedTools', ALLOWED_TOOLS.join(','),
    ...(sessionId ? ['--resume', sessionId] : []),
  ], { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] });
  st.agent = child;
  agent({ kind: 'status', running: true });

  let stderr = '';
  let result = null;
  child.stderr.on('data', (d) => { stderr = (stderr + d).slice(-2000); });
  readline.createInterface({ input: child.stdout }).on('line', (line) => {
    let ev;
    try { ev = JSON.parse(line); } catch { return; }
    if (ev.session_id && (ev.type === 'result' || ev.subtype === 'init')) writeJson(sessionFile, { sessionId: ev.session_id });
    const parent = ev.parent_tool_use_id; // set on everything a subagent does
    const blocks = Array.isArray(ev.message?.content) ? ev.message.content : [];
    if (ev.type === 'assistant') {
      for (const block of blocks) {
        if (block.type === 'text' && block.text.trim() && !parent) {
          turn.text = block.text;
          agent({ kind: 'text', text: block.text });
        } else if (block.type === 'tool_use' && isSubagent(block.name) && !parent) {
          const member = { id: block.id, name: block.input?.subagent_type ?? 'general-purpose', description: block.input?.description ?? '' };
          turn.team.push(member);
          agent({ kind: 'agent', ...member });
        } else if (block.type === 'tool_use') {
          const step = { name: block.name, summary: summarize(block.name, block.input), ...(parent && { agentId: parent }) };
          turn.steps.push(step);
          agent({ kind: 'tool', ...step });
        }
      }
      save();
    } else if (ev.type === 'user' && !parent) {
      for (const block of blocks) {
        const member = block.type === 'tool_result' && turn.team.find((m) => m.id === block.tool_use_id);
        if (!member) continue;
        member.done = true;
        agent({ kind: 'agentDone', id: member.id, name: member.name });
      }
      save();
    } else if (ev.type === 'result') {
      result = ev;
    }
  });
  let spawnError = null;
  child.on('error', (err) => { spawnError = err; });
  child.on('close', (code) => {
    st.agent = null;
    const tail = stderr.trim().split('\n').slice(-5).join('\n');
    // A stale session id: forget it and run the same turn once more from scratch.
    const errors = [...(result?.errors ?? []), tail].join('\n').trim();
    if (sessionId && !child.stopped && code !== 0 && !turn.steps.length && !turn.team.length && /session|conversation/i.test(errors)) {
      fs.rmSync(sessionFile, { force: true });
      return runAgent(slug, message, false);
    }
    if (child.stopped) {
      turn.stopped = true;
      agent({ kind: 'done', ok: false, stopped: true, text: turn.text });
    } else if (result) {
      if (result.result) turn.text = result.result;
      // Tool calls the allow-list refused (nobody answers prompts); kept for diagnosis
      if (result.permission_denials?.length) turn.denied = result.permission_denials.map((d) => `${d.tool_name}: ${summarize(d.tool_name, d.tool_input)}`);
      turn.ok = !result.is_error;
      if (!turn.ok && !turn.text) turn.error = errors || 'The agent turn failed.';
      agent({ kind: 'done', ok: turn.ok, text: turn.text || turn.error });
    } else {
      turn.error = spawnError ? `Could not start the claude CLI: ${spawnError.message}` : `claude exited with code ${code}\n${tail}`;
      agent({ kind: 'error', text: turn.error });
    }
    save();
    agent({ kind: 'status', running: false });
  });
}

function runRender(slug) {
  const st = stateOf(slug);
  const child = spawn('node', ['scripts/render.mjs', `projects/${slug}`], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
  st.render = child;
  const onData = (d) => {
    for (const line of String(d).split(/[\r\n]+/)) if (line.trim()) emit(slug, 'render', { line: line.trim() });
  };
  child.stdout.on('data', onData);
  child.stderr.on('data', onData);
  child.on('error', () => {});
  child.on('close', (code) => {
    st.render = null;
    emit(slug, 'render', { done: true, ok: code === 0 });
  });
}

// ---- http helpers ----
async function body(req) {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 1e6) throw new Error('body too large');
  }
  return JSON.parse(raw || '{}');
}

function sendFile(req, res, base, relPath) {
  const file = path.resolve(base, relPath);
  if (!file.startsWith(base + path.sep)) return fail(res, 403, 'forbidden');
  let stat;
  try { stat = fs.statSync(file); } catch { return fail(res, 404, 'not found'); }
  if (!stat.isFile()) return fail(res, 404, 'not found');
  const head = { 'content-type': TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream', 'accept-ranges': 'bytes', 'cache-control': 'no-store' };
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
  if (m && (m[1] || m[2])) {
    const start = m[1] ? Number(m[1]) : Math.max(0, stat.size - Number(m[2]));
    const end = m[1] && m[2] ? Math.min(Number(m[2]), stat.size - 1) : stat.size - 1;
    if (start > end) {
      res.writeHead(416, { 'content-range': `bytes */${stat.size}` });
      return res.end();
    }
    res.writeHead(206, { ...head, 'content-range': `bytes ${start}-${end}/${stat.size}`, 'content-length': end - start + 1 });
    return fs.createReadStream(file, { start, end }).pipe(res);
  }
  res.writeHead(200, { ...head, 'content-length': stat.size });
  fs.createReadStream(file).pipe(res);
}

async function upload(req, res, slug, rawName) {
  const name = path.basename(rawName ?? '');
  if (!VIDEO.test(name) || name.startsWith('.')) return fail(res, 400, 'only mp4, mov, m4v or webm files');
  if (Number(req.headers['content-length']) > MAX_UPLOAD) return fail(res, 413, 'file too large (2 GB max)');
  const inbox = path.join(dirOf(slug), 'inbox');
  fs.mkdirSync(inbox, { recursive: true });
  const tmp = path.join(inbox, `.${name}.part`);
  let size = 0;
  const cap = new Transform({
    transform(chunk, _, cb) {
      size += chunk.length;
      cb(size > MAX_UPLOAD ? new Error('too large') : null, chunk);
    },
  });
  try {
    await pipeline(req, cap, fs.createWriteStream(tmp));
    fs.renameSync(tmp, path.join(inbox, name));
    send(res, 201, { name, size });
  } catch {
    fs.rmSync(tmp, { force: true });
    if (!res.headersSent) fail(res, size > MAX_UPLOAD ? 413 : 400, 'upload failed');
  }
}

// ---- routes ----
const LOCAL = new Set(['127.0.0.1', 'localhost', '[::1]']);
const hostOf = (value) => {
  try { return new URL(value.includes('://') ? value : `http://${value}`).hostname; } catch { return ''; }
};

async function handle(req, res) {
  // Only this machine's pages may talk to the server (blocks DNS rebinding and cross-site POSTs to the agent).
  const { host, origin } = req.headers;
  if (!LOCAL.has(hostOf(host ?? '')) || (origin && !LOCAL.has(hostOf(origin)))) return fail(res, 403, 'forbidden');

  const url = new URL(req.url, 'http://localhost');
  let parts;
  try { parts = url.pathname.split('/').filter(Boolean).map(decodeURIComponent); } catch { return fail(res, 400, 'bad path'); }
  const [a, b, slug, action] = parts;
  const { method } = req;

  if (a === 'media' && method === 'GET') {
    if (!SLUG.test(b ?? '') || !fs.existsSync(dirOf(b))) return fail(res, 404, 'unknown project');
    const sub = { out: 'out', sheets: 'work/sheets' }[parts[2]];
    return sendFile(req, res, path.join(dirOf(b), sub ?? 'public'), parts.slice(sub ? 3 : 2).join('/'));
  }
  if (a !== 'api') {
    if (method !== 'GET') return fail(res, 405, 'method not allowed');
    const asset = parts.join('/');
    return sendFile(req, res, DIST, asset && fs.existsSync(path.join(DIST, asset)) ? asset : 'index.html');
  }
  if (b === 'styles' && method === 'GET') return send(res, 200, readJson(path.join(ROOT, 'styles.json'), {}));
  if (b !== 'projects') return fail(res, 404, 'not found');

  if (parts.length === 2 && method === 'GET') {
    fs.mkdirSync(PROJECTS, { recursive: true });
    const list = fs.readdirSync(PROJECTS, { withFileTypes: true })
      .filter((d) => d.isDirectory() && SLUG.test(d.name))
      .map((d) => {
        const planFile = path.join(dirOf(d.name), 'work/plan.json');
        const plan = readJson(planFile);
        return {
          slug: d.name, title: plan?.title || projectOf(d.name)?.name || d.name, clips: clipsOf(d.name).length, hasPlan: !!plan,
          hasVideo: fs.existsSync(path.join(dirOf(d.name), 'out/short.mp4')),
          updatedAt: fs.statSync(plan ? planFile : dirOf(d.name)).mtime.toISOString(),
        };
      })
      .sort((x, y) => y.updatedAt.localeCompare(x.updatedAt));
    return send(res, 200, list);
  }
  if (parts.length === 2 && method === 'POST') {
    const { name, format = 'daily' } = await body(req);
    if (!FORMATS.includes(format)) return fail(res, 400, 'format must be daily or explainer');
    const newSlug = String(name ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    if (!newSlug) return fail(res, 400, 'name must contain letters or numbers');
    if (fs.existsSync(dirOf(newSlug))) return fail(res, 409, 'project already exists');
    const days = fs.readdirSync(PROJECTS).map((d) => projectOf(d)).filter((p) => p && p.format !== 'explainer').map((p) => p.episode ?? 0);
    for (const dir of ['inbox', 'work', 'public', 'out']) fs.mkdirSync(path.join(dirOf(newSlug), dir), { recursive: true });
    writeJson(path.join(dirOf(newSlug), 'work/project.json'), { name: String(name).trim(), format, episode: format === 'daily' ? Math.max(0, ...days) + 1 : Math.max(1, ...days) });
    return send(res, 201, { slug: newSlug });
  }

  if (!SLUG.test(slug ?? '') || !fs.existsSync(dirOf(slug))) return fail(res, 404, 'unknown project');
  const dir = dirOf(slug);
  const st = stateOf(slug);

  if (!action && method === 'GET') {
    return send(res, 200, {
      slug, project: projectOf(slug), analysis: readJson(path.join(dir, 'work/analysis.json')), plan: readJson(path.join(dir, 'work/plan.json')),
      retention: readJson(path.join(dir, 'work/retention.json')), scout: readJson(path.join(dir, 'work/scout.json')),
      clips: clipsOf(slug), hasVideo: fs.existsSync(path.join(dir, 'out/short.mp4')),
      chat: readJson(path.join(dir, 'work/chat.json'), []), running: !!st.agent, rendering: !!st.render,
    });
  }
  if (action === 'events' && method === 'GET') {
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' });
    res.write(`event: agent\ndata: ${JSON.stringify({ kind: 'status', running: !!st.agent })}\n\n`);
    st.clients.add(res);
    req.on('close', () => st.clients.delete(res));
    return;
  }
  if (method !== 'POST') return fail(res, 404, 'not found');
  if (action === 'clips') return upload(req, res, slug, url.searchParams.get('name'));
  if (action === 'chat') {
    const message = String((await body(req)).message ?? '').trim();
    if (!message) return fail(res, 400, 'message is empty');
    if (st.agent) return fail(res, 409, 'the agent is already working on this project');
    runAgent(slug, message);
    return send(res, 202, { ok: true });
  }
  if (action === 'stop') {
    if (st.agent) {
      st.agent.stopped = true;
      st.agent.kill();
    }
    return send(res, 200, { ok: true });
  }
  if (action === 'retention') {
    if (!fs.existsSync(path.join(dir, 'work/plan.json'))) return fail(res, 400, 'no plan yet');
    return execFile('node', ['scripts/retention.mjs', `projects/${slug}`], { cwd: ROOT }, (err, _out, stderr) =>
      (err ? fail(res, 400, stderr.trim().split('\n').pop() || 'retention meter failed') : send(res, 200, readJson(path.join(dir, 'work/retention.json')))));
  }
  if (action === 'render') {
    if (st.render) return fail(res, 409, 'a render is already running');
    if (!fs.existsSync(path.join(dir, 'work/plan.json'))) return fail(res, 400, 'no plan yet');
    runRender(slug);
    return send(res, 202, { ok: true });
  }
  fail(res, 404, 'not found');
}

http.createServer((req, res) => {
  handle(req, res).catch((err) => {
    if (!res.headersSent) fail(res, 400, String(err.message ?? err));
  });
}).listen(PORT, '127.0.0.1', () => console.log(`auto-shorts studio: http://localhost:${PORT}`));
