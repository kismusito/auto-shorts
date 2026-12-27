// Normalize a project's inbox clips to 30fps BT.709 (9:16: 1080x1920; wider portrait: whole frame, 1080 wide; horizontal: inside 1920x1080),
// numbered by capture time, with a bounded
// exposure fix and mild stabilisation, analyze them (camera, shake, duplicates, audio, brightness, speech) and build contact sheets -> work/analysis.json. Cached per source (name + size + mtime); --force reprocesses everything.
import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';

const MODEL = fileURLToPath(new URL('../models/ggml-small.bin', import.meta.url));
const POOL = 4;
const EDGE = 0.3; // skip the first/last 0.3 s when sampling sheet frames
const exec = promisify(execFile);
const run = (cmd, args) => exec(cmd, args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const round = (n) => +n.toFixed(2);

// Whisper word-level timestamps (seconds) for a 16 kHz mono wav. One run; sentences are derived from the words.
export async function whisperWords(wav) {
  const base = wav.replace(/\.wav$/, '');
  await run('whisper-cli', ['-m', MODEL, '-l', 'es', '-f', wav, '-ml', '1', '-sow', '-oj', '-of', base, '-np']);
  const words = [];
  for (const t of JSON.parse(readFileSync(`${base}.json`, 'utf8')).transcription) {
    const text = t.text.trim();
    if (!text || /^\[.*\]$/.test(text)) continue; // empty or [MÚSICA]-style markers
    const prev = words.at(-1);
    // A piece without a leading space (or bare punctuation) continues the previous word
    if (prev && (!t.text.startsWith(' ') || !/[\p{L}\p{N}]/u.test(text))) {
      prev.text += text;
      prev.end = t.offsets.to / 1000;
    } else words.push({ text, start: t.offsets.from / 1000, end: t.offsets.to / 1000 });
  }
  return words;
}

function sentences(words) {
  const out = [];
  let cur = null;
  for (const w of words) {
    if (cur && w.start - cur.to > 0.8) cur = null;
    if (!cur) out.push((cur = { from: w.start, to: w.end, text: w.text }));
    else Object.assign(cur, { to: w.end, text: `${cur.text} ${w.text}` });
    if (/[.?!…]$/.test(w.text)) cur = null;
  }
  return out;
}

function cameraOf(tags) {
  const find = (re) => Object.entries(tags).find(([k]) => re.test(k))?.[1];
  const make = find(/(^|\.)(make|manufacturer)$/i);
  const model = find(/(^|\.)model$/i);
  const all = Object.values(tags).join(' ');
  const camera = /apple|iphone/i.test(`${make} ${model}`) ? 'iphone' : /\bmeta\b|ray-?ban|stories/i.test(all) ? 'glasses' : 'unknown';
  return { camera, ...(make && { make }), ...(model && { model }) };
}

// eq values from mean luma and luma range (0-1). Anchors and bounds from browser-use/video-use helpers/grade.py (MIT, see
// THIRD_PARTY.md). Gamma never passes 1.10: more turns night shots milky.
export function exposure(mean, range) {
  const ramp = (v, [lo, hi], [a, b]) => +(a + (b - a) * Math.max(0, Math.min(1, (v - lo) / (hi - lo)))).toFixed(3);
  return {
    gamma: mean < 0.42 ? ramp(mean, [0.3, 0.42], [1.1, 1.02]) : mean > 0.6 ? 0.97 : 1,
    contrast: range < 0.65 ? ramp(range, [0.5, 0.65], [1.08, 1.03]) : 1,
  };
}

// RMS of the per-frame [x, y] motion around its 9-frame moving mean, so a pan is not shake
export function jitter(motion) {
  const sum = motion.reduce((total, m, i) => {
    const near = motion.slice(Math.max(0, i - 4), i + 5);
    return total + [0, 1].reduce((s, k) => s + (m[k] - near.reduce((n, v) => n + v[k], 0) / near.length) ** 2, 0);
  }, 0);
  return motion.length ? round(Math.sqrt(sum / motion.length)) : 0;
}

// 64-bit difference hash of every 9x8 gray frame, as hex. Flat frames (black, a blank wall) match anything, so they get none
export function dHash(gray) {
  const hashes = [];
  for (let f = 0; f + 72 <= gray.length; f += 72) {
    const px = gray.subarray(f, f + 72);
    if (Math.max(...px) - Math.min(...px) < 16) continue;
    let bits = 0n;
    for (let i = 0; i < 72; i++) if (i % 9 < 8) bits = (bits << 1n) | BigInt(px[i] < px[i + 1]);
    hashes.push(bits.toString(16).padStart(16, '0'));
  }
  return hashes;
}

const hamming = (a, b) => (BigInt(`0x${a}`) ^ BigInt(`0x${b}`)).toString(2).replaceAll('0', '').length;
export const duplicates = (clip, clips) =>
  clips.filter((c) => c !== clip && c.hashes.some((a) => clip.hashes.some((b) => hamming(a, b) <= 10))).map((c) => c.id);

// One decode of a clip at 360 px wide: shake always, plus luma statistics and hashes of the source.
// eof_action=pass keeps a frame for clips shorter than half a second
const DESHAKE = 'deshake=rx=32:ry=32:contrast=20';
async function measure(file, id, color = '') {
  const [log, luma, gray] = ['shake', 'luma', 'gray'].map((ext) => `work/audio/${id}.${ext}`);
  await run('ffmpeg', ['-y', '-loglevel', 'error', '-i', file, '-filter_complex',
    `[0:v]fps=30,scale=360:-2${color},format=yuv420p,split=3[a][b][c];[a]${DESHAKE}:filename=${log}[shake];` +
    `[b]fps=2:eof_action=pass,signalstats,metadata=print:file=${luma}[luma];[c]fps=1:eof_action=pass,scale=9:8:flags=area,format=gray[gray]`,
    '-map', '[shake]', '-f', 'null', '-', '-map', '[luma]', '-f', 'null', '-', '-map', '[gray]', '-f', 'rawvideo', gray]);
  const motion = readFileSync(log, 'utf8').trim().split('\n').slice(1).map((l) => l.split(',').map(Number)).map((v) => [v[0], v[3]]);
  const stats = readFileSync(luma, 'utf8');
  const mean = (key) => {
    const values = [...stats.matchAll(new RegExp(`\\.${key}=([\\d.]+)`, 'g'))].map((m) => +m[1]);
    return values.reduce((a, b) => a + b, 0) / values.length / 255;
  };
  const result = { shake: jitter(motion), exposure: exposure(mean('YAVG'), mean('YHIGH') - mean('YLOW')), hashes: dHash(readFileSync(gray)) };
  for (const f of [log, luma, gray]) rmSync(f);
  return result;
}

const probe = async (src) =>
  JSON.parse((await run('ffprobe', ['-v', 'error', '-show_format', '-show_streams', '-of', 'json', src])).stdout);
const tagsOf = (meta) => Object.assign({}, ...meta.streams.map((s) => s.tags), meta.format.tags);
// Apple's creationdate carries the local offset; creation_time is UTC
const recordedAt = (tags) => (tags['com.apple.quicktime.creationdate'] ?? tags.creation_time)?.split(';')[0] ?? null;

// Displayed orientation, and the height (at 1080 wide) of a portrait source that is wider than 9:16 (glasses 3:4)
function framing(meta) {
  const v = meta.streams.find((s) => s.codec_type === 'video');
  const turned = Math.abs(Number(v.side_data_list?.find((d) => d.rotation !== undefined)?.rotation ?? v.tags?.rotate ?? 0)) % 180 === 90;
  const [w, h] = turned ? [v.height, v.width] : [v.width, v.height];
  const wide = w <= h && w / h > (9 / 16) * 1.01; // 1% slack: near-9:16 is still cover-cropped
  return { v, horizontal: w > h, wideHeight: wide ? 2 * Math.round((540 * h) / w) : null };
}

async function processClip(id, name, stat, meta) {
  const src = `inbox/${name}`;
  const out = `public/clips/${id}.mp4`;
  meta ??= await probe(src); // unreadable file: fail here, where it is reported per clip
  const tags = tagsOf(meta);
  const hasAudio = meta.streams.some((s) => s.codec_type === 'audio');
  // Sources wider than 9:16 keep their whole frame so a segment can choose fit "cover" or "blur" at render time
  const { v, horizontal, wideHeight } = framing(meta);
  // HDR (iPhone HLG, or PQ) is tone-mapped to BT.709; left alone it would stay tagged HDR in 8 bits
  const color = ['arib-std-b67', 'smpte2084'].includes(v.color_transfer)
    ? ':out_transfer=bt709:out_primaries=bt709:out_color_matrix=bt709:out_range=tv:intent=perceptual' : '';
  const scale = horizontal
    ? `scale=1920:1080:force_original_aspect_ratio=decrease:force_divisible_by=2${color}`
    : wideHeight
      ? `scale=1080:${wideHeight}${color}`
      : `scale=1080:1920:force_original_aspect_ratio=increase${color},crop=1080:1920`;
  const { shake, exposure: eq, hashes } = await measure(src, id, color);
  const graded = `${scale},format=yuv420p,eq=gamma=${eq.gamma}:contrast=${eq.contrast},setsar=1,fps=30`;
  const silent = hasAudio ? [] : ['-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo', '-map', '0:v:0', '-map', '1:a', '-shortest'];
  const normalize = (vf) => run('ffmpeg', ['-y', '-loglevel', 'error', '-i', src, ...silent,
    '-vf', vf,
    '-c:v', 'libx264', '-crf', '20', '-preset', 'veryfast', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-ar', '48000', '-ac', '2', out]);
  // Mild shake only, and only when it measurably helps: deshake fights moving scenery (a car window) and makes it worse
  let stabilized = false;
  if (shake >= 2 && shake <= 6) {
    await normalize(`${graded},${DESHAKE},crop=iw*0.92:ih*0.92,${scale},setsar=1`);
    stabilized = (await measure(out, id)).shake < shake * 0.8;
  }
  if (!stabilized) await normalize(graded);
  const normalized = JSON.parse((await run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'format=duration:stream=width,height', '-of', 'json', out])).stdout);
  const duration = round(Number(normalized.format.duration));
  const { width, height } = normalized.streams[0];

  // One pass over the normalized clip: contact sheet + per-frame brightness, loudness, silences, whisper wav
  const n = duration < 4 ? 4 : 8;
  const span = Math.max(0, duration - 2 * EDGE);
  const frameNos = [...new Set(Array.from({ length: n }, (_, k) => Math.round((EDGE + ((k + 0.5) * span) / n) * 30)))];
  const select = frameNos.map((f) => `eq(n\\,${f})`).join('+');
  const { stdout, stderr } = await run('ffmpeg', ['-y', '-hide_banner', '-nostats', '-i', out, '-filter_complex',
    `[0:v]select='${select}',signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-,scale=${horizontal ? 480 : 270}:-2,tile=4x${n / 4}[v];` +
    '[0:a]volumedetect,silencedetect=noise=-35dB:d=0.4[a]',
    '-map', '[v]', '-frames:v', '1', '-update', '1', '-fps_mode', 'passthrough', `work/sheets/${id}.jpg`,
    '-map', '[a]', '-f', 'null', '-',
    '-map', '0:a', '-ac', '1', '-ar', '16000', `work/audio/${id}.wav`]);
  const frames = [...stdout.matchAll(/pts_time:([\d.]+)\s+lavfi\.signalstats\.YAVG=([\d.]+)/g)]
    .map((m) => ({ t: round(+m[1]), brightness: Math.round(+m[2]) }));
  const db = (key) => Number(stderr.match(new RegExp(`${key}: (-?[\\d.]+|-inf) dB`))?.[1] ?? -91);
  const starts = [...stderr.matchAll(/silence_start: (-?[\d.]+)/g)].map((m) => Math.max(0, +m[1]));
  const ends = [...stderr.matchAll(/silence_end: ([\d.]+)/g)].map((m) => +m[1]);
  const silences = starts.map((from, i) => ({ from: round(from), to: round(ends[i] ?? duration) }));
  return {
    id, source: name, size: stat.size, mtimeMs: stat.mtimeMs, file: `clips/${id}.mp4`, duration, width, height,
    ...cameraOf(tags), recordedAt: recordedAt(tags),
    hasAudio, transcript: [], words: [],
    audio: { meanDb: db('mean_volume'), maxDb: db('max_volume'), silences },
    shake, stabilized, exposure: eq, hashes, frames, sheet: `work/sheets/${id}.jpg`, sheetTimes: frames.map((f) => f.t),
  };
}

async function main() {
  const [dir, force] = [process.argv.slice(2).find((a) => !a.startsWith('--')), process.argv.includes('--force')];
  if (!dir || !existsSync(dir)) {
    console.error('Usage: node scripts/prepare.mjs <projectDir> [--force]   (e.g. projects/demo)');
    process.exit(1);
  }
  process.chdir(dir); // every relative path below is project-local
  const t0 = Date.now();
  for (const d of ['public/clips', 'work/audio', 'work/sheets']) mkdirSync(d, { recursive: true });

  const sources = existsSync('inbox')
    ? readdirSync('inbox').filter((f) => /\.(mp4|mov|m4v|webm)$/i.test(f)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    : [];
  if (!sources.length) {
    console.error('No clips in inbox/ (mp4, mov, m4v, webm).');
    process.exit(1);
  }
  const hasModel = existsSync(MODEL);
  if (!hasModel) console.warn('! models/ggml-small.bin not found: transcripts will be empty.');

  // Number by capture instant; clips without one go last. The sort is stable, so ties keep filename order
  const probed = await Promise.all(sources.map(async (name) => {
    const meta = await probe(`inbox/${name}`).catch(() => null);
    const at = meta ? recordedAt(tagsOf(meta)) : null;
    return { name, meta, at, time: Date.parse(at) || Infinity };
  }));
  probed.sort((a, b) => (a.time === b.time ? 0 : a.time - b.time));

  let previous = [];
  try { previous = JSON.parse(readFileSync('work/analysis.json', 'utf8')).clips; } catch {}
  const pad = sources.length >= 100 ? 3 : 2;
  const clips = new Array(sources.length);
  const fresh = [];
  let next = 0;
  // A plan refers to clips by id: once there is one, known sources keep theirs and new ones are appended
  // work/ids.json remembers removed and failed sources too, so an id is never handed to another clip
  let plan = null;
  try { plan = readFileSync('work/plan.json', 'utf8'); } catch {}
  let saved = {};
  try { saved = JSON.parse(readFileSync('work/ids.json', 'utf8')); } catch {}
  const known = new Map(plan === null ? [] : [...previous.map((c) => [c.source, c.id]), ...Object.entries(saved)]);
  let last = Math.max(0, ...[...known.values()].map(Number), ...[...(plan ?? '').matchAll(/clips\/(\d+)\.mp4/g)].map((m) => +m[1]));
  const ids = probed.map((p, i) => (plan === null ? String(i + 1).padStart(pad, '0') : known.get(p.name) ?? String(++last).padStart(pad, '0')));
  writeFileSync('work/ids.json', JSON.stringify({ ...Object.fromEntries(known), ...Object.fromEntries(probed.map((p, i) => [p.name, ids[i]])) }));
  // shortcut: the cache needs the same id, so a clip captured mid-day reprocesses the ones after it; rename outputs if that hurts
  const worker = async () => {
    for (let i = next++; i < sources.length; i = next++) {
      const { name, meta, at } = probed[i];
      const id = ids[i];
      const stat = statSync(`inbox/${name}`);
      const wideHeight = meta && framing(meta).wideHeight;
      // The height check drops entries cached when 3:4 sources were still cropped
      const hit = !force && previous.find((c) => c.hashes && c.source === name && c.id === id && c.size === stat.size && c.mtimeMs === stat.mtimeMs
        && (!wideHeight || c.height === wideHeight));
      if (hit && existsSync(`public/clips/${id}.mp4`) && existsSync(hit.sheet)) {
        clips[i] = { ...hit, recordedAt: at };
        console.log(`${id}  ${name}  cached`);
        continue;
      }
      try {
        clips[i] = await processClip(id, name, stat, meta);
        fresh.push(clips[i]);
      } catch (err) {
        console.warn(`! ${id}  ${name}  failed: ${String(err.stderr || err.message).trim().split('\n').pop()}`);
      }
    }
  };
  await Promise.all(Array.from({ length: POOL }, worker));

  // Whisper is heavy: run it one clip at a time, only where there is something to hear
  for (const clip of fresh.sort((a, b) => a.id.localeCompare(b.id))) {
    const wav = `work/audio/${clip.id}.wav`;
    if (hasModel && clip.hasAudio && clip.audio.meanDb >= -50) {
      try {
        clip.words = await whisperWords(wav);
        clip.transcript = sentences(clip.words);
      } catch (err) {
        console.warn(`! whisper failed on ${clip.id}: ${String(err.stderr || err.message).trim().split('\n').pop()}`);
      }
    }
    rmSync(wav, { force: true });
    rmSync(`work/audio/${clip.id}.json`, { force: true });
    console.log(`${clip.id}  ${clip.source}  ${clip.duration}s  ${clip.camera}  shake:${clip.shake}${clip.stabilized ? ' stabilized' : ''}  ${clip.audio.meanDb}dB  words:${clip.words.length}`);
  }

  const done = clips.filter(Boolean);
  for (const clip of done) clip.duplicateOf = duplicates(clip, done);
  const keep = new Set(done.map((c) => c.id));
  for (const d of ['public/clips', 'work/sheets']) {
    for (const f of readdirSync(d)) if (!keep.has(f.replace(/\.\w+$/, ''))) rmSync(`${d}/${f}`); // source disappeared
  }
  writeFileSync('work/analysis.json', JSON.stringify({ generatedAt: new Date().toISOString(), clips: done }, null, 2));
  const total = done.reduce((s, c) => s + c.duration, 0);
  console.log(`\n${done.length} clips, ${total.toFixed(1)}s total, ${done.length - fresh.length} cached, ${sources.length - done.length} failed, ` +
    `${((Date.now() - t0) / 1000).toFixed(1)}s elapsed -> work/analysis.json`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await main();
