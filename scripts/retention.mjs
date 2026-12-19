// Retention meter: scores a project's work/plan.json against docs/retention-research.md section 7
// -> work/retention.json. A meter, not a gate: exits 0 unless the plan is missing or invalid.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SAFE = { top: 250, bottom: 1500, width: 900 }; // keep in sync with src/plan.ts
const WEIGHTS = { hook: 0.4, pacing: 0.3, voice: 0.2, ending: 0.1 };
const SECTION = (id) => (id <= 6 ? 'hook' : id <= 10 || id === 17 || id === 18 ? 'pacing' : id <= 14 ? 'voice' : id <= 16 ? 'ending' : null);
const SALES = ['descarga', 'descárgala', 'link en la bio', 'enlace en la bio', 'pruébala', 'prueba gratis', 'la mejor app', 'regístrate', 'suscríbete', 'cómprala'];
const OUTRO = ['gracias', 'sígueme', 'hasta mañana', 'hasta luego', 'hasta la próxima', 'nos vemos', 'adiós'];
const SECOND_PERSON = new Set(['tú', 'tu', 'tus', 'te', 'ti', 'contigo', 'usted', 'ustedes', 'vos', 'puedes', 'quieres', 'sabes', 'tienes', 'eres', 'has', 'mira', 'imagina']);
const STOP = new Set(['para', 'pero', 'como', 'cuando', 'porque', 'este', 'esta', 'esto', 'todo', 'toda', 'cada', 'algo', 'solo', 'muy', 'más', 'hasta', 'desde', 'sobre', 'entre', 'también', 'donde', 'hoy']);

const r2 = (n) => Math.round(n * 100) / 100;
const tokens = (text) => text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const has = (text, phrases) => phrases.filter((p) => new RegExp(`(^|[^\\p{L}])${p}($|[^\\p{L}])`, 'iu').test(text));
const worst = (...s) => (s.includes('fail') ? 'fail' : s.includes('warn') ? 'warn' : 'good');
// good when inside [goodLo, goodHi], fail when past failLo/failHi, warn in between
const band = (v, { goodLo = -Infinity, goodHi = Infinity, failLo = -Infinity, failHi = Infinity }) =>
  v < failLo || v > failHi ? 'fail' : v >= goodLo && v <= goodHi ? 'good' : 'warn';

// Same card rule as src/plan.ts captionCards
function captionCards(words, style) {
  const maxChars = 2 * Math.floor(SAFE.width / (style.captionSize * 0.52));
  const cards = [];
  let cur = [];
  for (const w of words) {
    const chars = cur.reduce((n, x) => n + x.text.length + 1, 0);
    if (cur.length && (cur.length >= style.wordsPerCaption || chars + w.text.length > maxChars || /[.?!…]$/.test(cur.at(-1).text))) {
      cards.push(cur);
      cur = [];
    }
    cur.push(w);
  }
  if (cur.length) cards.push(cur);
  return cards;
}

export function analyze(plan, style, analysis) {
  if (!Array.isArray(plan?.segments) || !plan.segments.length) throw new Error('plan has no segments');
  plan.segments.forEach((s, i) => {
    if (typeof s.clip !== 'string' || !(s.to > s.from) || s.from < 0) throw new Error(`segment ${i + 1} needs clip and from < to`);
  });
  const explainer = plan.format === 'explainer';
  let t = 0;
  const shots = plan.segments.map((seg, i) => {
    const shot = { n: i + 1, seg, start: t, len: (seg.to - seg.from) / (seg.speed ?? 1) };
    t += shot.len;
    return shot;
  });
  const duration = t;
  const lens = shots.map((s) => s.len);
  const hook = plan.hook?.text?.trim() ?? '';
  const narration = explainer && !plan.narration ? shots.flatMap((s) => s.seg.words ?? []).map((w) => w.text).join(' ') : plan.narration?.trim() ?? '';
  // Spoken words in video time: the narrator's, or the segments' own speech in an explainer
  const words = explainer
    ? shots.flatMap((s) => (s.seg.words ?? []).map((w) => ({ text: w.text, start: s.start + w.start, end: s.start + w.end })))
    : plan.voice?.words ?? [];
  const timed = words.length > 0;
  const noVoice = narration ? 'no word timings yet: run voice.mjs' : 'the plan has no narration';
  const sentenceEnd = words.findIndex((w) => /[.?!…]$/.test(w.text));
  const firstSentence = narration.split(/(?<=[.?!…])\s+/)[0] ?? '';
  const lastSentence = narration.split(/(?<=[.?!…])\s+/).at(-1) ?? '';
  const metrics = [];
  const add = (id, name, value, unit, status, good, fix) =>
    metrics.push({ id, name, value: typeof value === 'number' ? r2(value) : value, unit, status, good, ...(status !== 'good' && fix ? { [status === 'na' ? 'reason' : 'fix']: fix } : {}) });

  // 1-6 hook
  if (timed) add(1, 'Time to first spoken word', words[0].start, 's', band(words[0].start, { goodHi: 0.5, failHi: 1.0 }), '≤ 0.5 s',
    `The voice starts at ${r2(words[0].start)} s; start speaking within 0.5 s (remove the leading pause or open on a segment where speech starts immediately).`);
  else add(1, 'Time to first spoken word', null, 's', 'na', '≤ 0.5 s', noVoice);
  const readSeconds = hook.length / 17;
  add(2, 'Hook text visible at t=0 and readable', hook ? r2(readSeconds) : null, 's to read', !hook ? 'fail' : readSeconds <= 2 ? 'good' : 'warn', 'present, ≤ 2 s to read',
    hook ? `The hook text has ${hook.length} characters (${r2(readSeconds)} s to read); shorten it to ≤ 34 characters.` : 'Add hook.text (a short question or number, ≤ 34 characters) so text is on screen from frame 0.');
  if (timed && sentenceEnd >= 0) add(3, 'Hook sentence ends by', words[sentenceEnd].end, 's', band(words[sentenceEnd].end, { goodHi: 3, failHi: 4 }), '≤ 3 s',
    `The first sentence ends at ${r2(words[sentenceEnd].end)} s; shorten it to about 7 words so it ends by 3 s.`);
  else add(3, 'Hook sentence ends by', null, 's', 'na', '≤ 3 s', timed ? 'no sentence-ending punctuation in the spoken words' : noVoice);
  const hookText = `${hook} ${firstSentence}`;
  const devices = [/[¿?]/.test(hookText) && 'question', /\d/.test(hookText) && 'digit', tokens(hookText).some((w) => SECOND_PERSON.has(w)) && 'second person'].filter(Boolean);
  add(4, 'Hook has a question, digit or second person', devices.join(', ') || 'none', '', devices.length ? 'good' : 'fail', '≥ 1 of 3',
    'Rewrite the hook text or the first narration sentence as a question, with a number, or addressing the viewer ("tú"); never open with a greeting.');
  add(5, 'Time to first cut', lens[0], 's', band(lens[0], { goodHi: 1.5, failHi: 2.5 }), '≤ 1.5 s', `Segment 1 lasts ${r2(lens[0])} s; trim it to ≤ 1.5 s.`);
  const early = shots.filter((s) => s.start > 0 && s.start <= 3).length;
  add(6, 'Cuts in first 3 s', early, 'cuts', early === 0 ? 'fail' : early >= 2 && early <= 4 ? 'good' : 'warn', '2–4',
    early < 2 ? 'Use 3–4 shots of 0.6–1.2 s in the first 3 s.' : 'Hold the opening shots a little longer: 3–5 shots in the first 3 s.');

  // 7-10 pacing
  const sorted = [...lens].sort((a, b) => a - b);
  const median = sorted.length % 2 ? sorted[(sorted.length - 1) / 2] : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2;
  const longest = shots.reduce((a, b) => (b.len > a.len ? b : a));
  const limits = explainer ? { medGood: 4, medFail: 7, maxGood: 8, maxFail: 12 } : { medGood: 1.8, medFail: 2.5, maxGood: 3.5, maxFail: 4.5 };
  add(7, 'Median shot length', median, 's', band(median, { goodLo: explainer ? 0 : 0.8, goodHi: limits.medGood, failHi: limits.medFail }),
    explainer ? `≤ ${limits.medGood} s` : '0.8–1.8 s',
    median < 0.8 ? `The median shot is ${r2(median)} s; hold more shots for 0.8–1.5 s so they can be read.` : `The median shot is ${r2(median)} s; trim the longer segments toward ${explainer ? '2–4' : '0.8–1.5'} s.`);
  add(8, 'Max shot length', longest.len, 's', band(longest.len, { goodHi: limits.maxGood, failHi: limits.maxFail }), `≤ ${limits.maxGood} s`,
    `Segment ${longest.n} lasts ${r2(longest.len)} s; trim to ≤ ${limits.maxGood} s or split it.`);
  // Visual events: every cut (transitions, labels and speed changes land on cuts), focus punch-ins, the hook text, then the end
  const events = [...new Set([...(hook ? [0] : []), ...shots.flatMap((s) => [s.start, ...(s.seg.focus ? [s.start + 0.1] : [])]), duration])].sort((a, b) => a - b);
  let gap = { len: 0, at: 0 };
  events.forEach((e, i) => { if (i && e - events[i - 1] > gap.len) gap = { len: e - events[i - 1], at: events[i - 1] }; });
  add(9, 'Longest gap without a visual event', gap.len, 's', band(gap.len, { goodHi: 2.5, failHi: 4 }), '≤ 2.5 s',
    `Nothing changes for ${r2(gap.len)} s from ${r2(gap.at)} s; add a cut, a focus punch-in or a label inside that stretch.`);
  const mean = lens.reduce((a, b) => a + b, 0) / lens.length;
  const cv = Math.sqrt(lens.reduce((a, b) => a + (b - mean) ** 2, 0) / lens.length) / mean;
  add(10, 'Shot-length variation (std / mean)', cv, '', band(cv, { goodLo: 0.35, goodHi: 0.8, failLo: 0.2 }), '0.35–0.8',
    cv < 0.35 ? 'Shots are too even: alternate 3–5 fast shots (0.6–1 s) with one held shot (2–3 s).' : 'Shot lengths swing too much: bring the longest shots closer to the rest.');

  // 11-14 voice and captions
  if (timed) {
    const pace = words.length / Math.max(0.1, words.at(-1).end - words[0].start);
    add(11, 'Narration words/s (Spanish)', pace, 'words/s', band(pace, { goodLo: 2.6, goodHi: 3.0, failLo: 2.2, failHi: 3.3 }), '2.6–3.0',
      pace < 2.6 ? `Pace is ${r2(pace)} words/s; add about ${Math.ceil((2.8 - pace) * duration)} words or shorten the video.` : `Pace is ${r2(pace)} words/s; cut about ${Math.ceil((pace - 2.8) * duration)} words or slow the voice.`);
    const ambient = (from, to) => shots.some((s) => s.seg.ambient && s.start < to && s.start + s.len > from);
    let silence = { len: 0, at: 0 };
    words.forEach((w, i) => {
      const len = i ? w.start - words[i - 1].end : 0;
      if (len > silence.len && !ambient(words[i - 1].end, w.start)) silence = { len, at: words[i - 1].end };
    });
    add(12, 'Longest narrator silence', silence.len, 's', band(silence.len, { goodHi: 1.2, failHi: 2 }), '≤ 1.2 s (ambient moments excluded)',
      `The voice is silent for ${r2(silence.len)} s from ${r2(silence.at)} s; add a line there or mark that segment "ambient": true.`);
    const cards = captionCards(words, style);
    const cps = cards.map((c, i) => c.reduce((n, w) => n + w.text.length + 1, -1) / Math.max(0.1, Math.min(cards[i + 1]?.[0].start ?? Infinity, c.at(-1).end + 0.5) - c[0].start));
    const peak = Math.max(...cps);
    // Coverage: caption words over spoken words (narration text, or the clips' own speech inside the cut ranges)
    const heard = explainer
      ? shots.reduce((n, s) => n + (analysis?.clips.find((c) => c.file === s.seg.clip)?.words ?? []).filter((w) => w.start >= s.seg.from && w.end <= s.seg.to).length, 0)
      : narration.split(/\s+/).filter(Boolean).length;
    const coverage = heard ? Math.min(1, words.length / heard) : 1;
    add(13, 'Caption coverage / peak chars per second per card', `${Math.round(coverage * 100)}% / ${r2(peak)}`, '', worst(band(coverage, { goodLo: 0.95, failLo: 0.8 }), band(peak, { goodHi: 17, failHi: 21 })), '≥ 95% / ≤ 17',
      coverage < 0.95 ? 'Some spoken words have no caption: re-run voice.mjs (daily) or copy every word inside each cut into segment.words (explainer).'
        : `Caption card ${cps.indexOf(peak) + 1} ("${cards[cps.indexOf(peak)].map((w) => w.text).join(' ')}") reads at ${r2(peak)} chars/s; use shorter words there or lower wordsPerCaption.`);
  } else for (const [id, name] of [[11, 'Narration words/s (Spanish)'], [12, 'Longest narrator silence'], [13, 'Caption coverage / peak chars per second per card']]) add(id, name, null, '', 'na', '', noVoice);
  const outside = [];
  const capHalf = style.captionSize * 1.15; // two lines, centered on captionY
  if (style.captionY * 1920 - capHalf < SAFE.top || style.captionY * 1920 + capHalf > SAFE.bottom || style.captionY < 0.6 || style.captionY > 0.72) outside.push(`captions (captionY ${style.captionY})`);
  const hookLines = Math.ceil((hook.length * style.hookSize * 0.52) / SAFE.width);
  if (hook && 520 + hookLines * style.hookSize * 1.15 > style.captionY * 1920 - capHalf) outside.push(`hook text (${hookLines} lines at ${style.hookSize}px)`);
  if (Math.max(0, ...tokens(hook).map((w) => w.length)) * style.hookSize * 0.6 > SAFE.width) outside.push('hook text (a word is wider than the safe area)');
  add(14, 'Text inside safe rectangle', outside.length ? outside.join('; ') : '100%', '', outside.length ? 'fail' : 'good', '100%',
    `Outside the safe rectangle (x 60–960, y 250–1500) or overlapping: ${outside.join('; ')}. Shorten the hook or set the style's captionY to 0.60–0.72 / a smaller hookSize.`);

  // 15-16 ending
  const tail = timed ? Math.abs(duration - words.at(-1).end) : null;
  const durStatus = band(duration, { goodLo: 25, goodHi: 45, failLo: 15, failHi: 60 });
  const tailStatus = tail === null ? 'good' : band(tail, { goodHi: 0.7, failHi: 1.5 });
  add(15, 'Total duration; narration end vs video end', `${r2(duration)} s; ${tail === null ? 'n/a' : `${r2(tail)} s`}`, '', worst(durStatus, tailStatus), '25–45 s; ±0.7 s',
    [durStatus !== 'good' && `The video lasts ${r2(duration)} s; ${duration < 25 ? 'add segments' : 'cut segments'} to land in 25–45 s.`,
      tailStatus !== 'good' && `The voice ends ${r2(tail)} s ${duration > words.at(-1).end ? 'before' : 'after'} the video; ${duration > words.at(-1).end ? 'trim the last segments or add a closing line' : 'trim the narration or add segments'}.`].filter(Boolean).join(' '));
  const outro = has(lastSentence, OUTRO);
  const content = (text) => tokens(text).filter((w) => w.length >= 4 && !STOP.has(w));
  const linked = content(lastSentence).some((w) => content(hookText).includes(w)) || (shots.length > 1 && shots.at(-1).seg.clip === shots[0].seg.clip);
  add(16, 'Ending links to hook; no outro words', outro.length ? `outro: ${outro.join(', ')}` : linked ? 'linked' : 'no link', '', outro.length ? 'fail' : linked ? 'good' : 'warn', 'link present, no outro',
    outro.length ? `Remove the goodbye ("${outro.join('", "')}"): end on the payoff, with no outro.` : 'Make the last line answer or echo the hook (reuse one of its key words), or end on the same clip the video opens with.');

  // 17-18 pacing (progress and variety)
  const labels = shots.filter((s) => s.seg.label).length;
  add(17, 'Progress cues (time labels or counter)', labels, 'labels', labels >= Math.floor(duration / 8) ? 'good' : labels === 0 ? 'fail' : 'warn', '≥ 1 per 8 s',
    `There are ${labels} labels in ${r2(duration)} s; add time or place labels until there are at least ${Math.max(1, Math.floor(duration / 8))}, one per block of the day.`);
  const unique = (new Set(shots.map((s) => s.seg.clip)).size / duration) * 10;
  if (explainer) add(18, 'Unique clips per 10 s', null, '', 'na', '≥ 6', 'not applicable to the explainer format');
  else add(18, 'Unique clips per 10 s', unique, 'clips', band(unique, { goodLo: 6, failLo: 3 }), '≥ 6', `Only ${r2(unique)} different clips per 10 s; replace repeated clips with unused ones.`);

  // 19 brand check, not scored
  const sales = has(`${narration} ${hook}`, SALES);
  const nupi = tokens(narration).filter((w) => w === 'nupi').length;
  const brand = [sales.length && `selling phrases: ${sales.join(', ')}`, nupi > 1 && `Nupi named ${nupi} times`, /nupi/i.test(hook) && 'the hook mentions Nupi'].filter(Boolean);
  add(19, 'No sales language', brand.join('; ') || 'clean', '', brand.length ? 'fail' : 'good', 'no selling, Nupi named at most once and never in the hook',
    `Rewrite without selling (${brand.join('; ')}): no call to action, Nupi at most once and in passing, never in the hook.`);

  const points = { good: 100, warn: 50, fail: 0 };
  const sections = {};
  for (const name of Object.keys(WEIGHTS)) {
    const scored = metrics.filter((m) => SECTION(m.id) === name && m.status !== 'na');
    sections[name] = scored.length ? Math.round(scored.reduce((s, m) => s + points[m.status], 0) / scored.length) : null;
  }
  const live = Object.keys(WEIGHTS).filter((k) => sections[k] !== null);
  const score = Math.round(live.reduce((s, k) => s + sections[k] * WEIGHTS[k], 0) / live.reduce((s, k) => s + WEIGHTS[k], 0));

  // Drop-off risk every 0.5 s: time since the last visual event, a long shot, and a silent narrator
  const curve = [];
  for (let at = 0; at <= duration; at += 0.5) {
    const shot = shots.findLast((s) => s.start <= at);
    const sinceEvent = at - events.findLast((e) => e <= at);
    const silent = timed && !shot.seg.ambient && !words.some((w) => w.start - 0.6 <= at && w.end + 0.6 >= at);
    curve.push({ t: at, risk: r2(Math.min(1, 0.05 + 0.45 * Math.min(1, sinceEvent / 4) + 0.25 * Math.min(1, shot.len / 4.5) + (silent ? 0.25 : 0))) });
  }
  return { score, sections, metrics, curve, duration: r2(duration) };
}

function selftest(style) {
  const seg = (clip, from, to, extra) => ({ clip: `clips/${clip}.mp4`, from, to, ...extra });
  const say = (text, from, pace = 2.8) => text.split(' ').map((w, i) => ({ text: w, start: r2(from + i / pace), end: r2(from + (i + 0.9) / pace) }));
  const lensGood = [1, 0.8, 1.1, 0.7, 2.6, 0.9, 1.2, 0.8, 0.7, 2.8, 1, 0.9, 1.3, 0.7, 3, 0.9, 1.1, 0.8, 0.6, 2.4, 1, 0.9, 1.2, 0.8, 2.9];
  const text = '¿Cuánto cabe en un día? Empiezo temprano con café y una caminata corta por el barrio. ' +
    'Después trabajo un rato largo, anoto mis pendientes en Nupi y cocino algo sencillo para la cena. ' +
    'Entreno por la tarde aunque no tenga muchas ganas, leo unas páginas antes de dormir y apago la luz. ' +
    'Nada especial, solo un poco mejor que ayer, y eso es todo lo que cabe en un día como este cuando lo miras bien.';
  const total = lensGood.reduce((a, b) => a + b, 0);
  const good = {
    style: 'aesthetic', hook: { text: '¿Cuánto cabe en un día?' }, narration: text,
    segments: lensGood.map((len, i) => seg(String(i + 1).padStart(2, '0'), 0.5, 0.5 + len, i % 5 === 0 ? { label: `${6 + i}:00` } : {})),
    voice: { file: 'voice.mp3', duration: total, words: say(text, 0.2, text.split(' ').length / (total - 0.6)) },
  };
  const a = analyze(good, style);
  assert.ok(a.score >= 85, `good plan should score high, got ${a.score}: ${a.metrics.filter((m) => !['good', 'na'].includes(m.status)).map((m) => m.id)}`);
  assert.equal(a.metrics.find((m) => m.id === 19).status, 'good');
  assert.equal(a.curve.length, Math.floor(total / 0.5) + 1);

  const bad = { style: 'aesthetic', hook: { text: 'Hola a todos' }, narration: 'Hola a todos, bienvenidos a mi canal. Gracias por ver.',
    segments: [seg('01', 0, 12)], voice: { file: 'voice.mp3', duration: 4, words: say('Hola a todos, bienvenidos a mi canal. Gracias por ver.', 1.2) } };
  const b = analyze(bad, style);
  const failed = b.metrics.filter((m) => m.status === 'fail').map((m) => m.id);
  assert.ok(b.score <= 40, `bad plan should score low, got ${b.score}`);
  for (const id of [4, 8, 9, 16]) assert.ok(failed.includes(id), `metric ${id} should fail, failed: ${failed}`);
  assert.ok(b.metrics.filter((m) => m.status === 'fail').every((m) => m.fix), 'every failed metric carries a fix');

  const sales = analyze({ ...good, narration: `${text} Descárgala ya, link en la bio.` }, style).metrics.find((m) => m.id === 19);
  assert.equal(sales.status, 'fail');
  assert.match(sales.value, /descárgala/);
  assert.equal(analyze({ ...good, hook: { text: '¿Conoces Nupi?' } }, style).metrics.find((m) => m.id === 19).status, 'fail');

  const sped = analyze({ style: 'aesthetic', segments: [seg('01', 0, 8, { speed: 4 }), seg('02', 1, 2, { speed: 0.5 })] }, style);
  assert.equal(sped.duration, 4);
  assert.equal(sped.metrics.find((m) => m.id === 5).value, 2);
  assert.equal(sped.metrics.find((m) => m.id === 11).status, 'na');

  const explainer = analyze({ format: 'explainer', style: 'aesthetic', segments: [seg('01', 0, 5, { words: say('Así organizo mi semana en diez minutos.', 0.1) }), seg('01', 6, 11)] }, style);
  assert.equal(explainer.metrics.find((m) => m.id === 18).status, 'na');
  assert.equal(explainer.metrics.find((m) => m.id === 8).status, 'good');
  assert.throws(() => analyze({ segments: [] }, style));
  console.log('retention selftest: all asserts passed');
}

const styles = JSON.parse(readFileSync(fileURLToPath(new URL('../styles.json', import.meta.url)), 'utf8'));
const dir = process.argv.slice(2).find((a) => !a.startsWith('--'));
if (process.argv.includes('--selftest')) {
  selftest(styles.aesthetic);
} else {
  if (!dir || !existsSync(`${dir}/work/plan.json`)) {
    console.error('Usage: node scripts/retention.mjs <projectDir> [--selftest]   (needs <projectDir>/work/plan.json)');
    process.exit(1);
  }
  let result;
  try {
    const plan = JSON.parse(readFileSync(`${dir}/work/plan.json`, 'utf8'));
    const analysis = existsSync(`${dir}/work/analysis.json`) ? JSON.parse(readFileSync(`${dir}/work/analysis.json`, 'utf8')) : null;
    result = analyze(plan, styles[plan.style] ?? Object.values(styles)[0], analysis);
  } catch (err) {
    console.error(`Invalid plan: ${err.message}`);
    process.exit(1);
  }
  writeFileSync(`${dir}/work/retention.json`, JSON.stringify(result, null, 2));
  const mark = { good: 'ok  ', warn: 'WARN', fail: 'FAIL', na: 'n/a ' };
  for (const m of result.metrics) {
    console.log(`${mark[m.status]} ${String(m.id).padStart(2)} ${m.name.padEnd(50)} ${String(m.value ?? '-')}${m.unit ? ` ${m.unit}` : ''}${m.good ? `  (good: ${m.good})` : ''}`);
    if (m.fix || m.reason) console.log(`        -> ${m.fix ?? m.reason}`);
  }
  console.log(`\nScore ${result.score}/100  ` + Object.entries(result.sections).map(([k, v]) => `${k} ${v ?? 'n/a'}`).join('  ') + `  (${result.duration} s) -> work/retention.json`);
}
