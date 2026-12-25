// Self-checks for the pure logic: exposure, shake, dHash, caption cards, crop, music level, cut snapping and silent plans.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { captionCards, captionWords, cropPosition, isSilent, musicGain, validateTexts } from '../src/plan.ts';
import { dHash, duplicates, exposure, jitter } from './prepare.mjs';
import { cutSpeech, snapCuts } from './snap.mjs';

const near = (a, b, eps = 1e-3) => assert.ok(Math.abs(a - b) <= eps, `${a} should be within ${eps} of ${b}`);

// Exposure: bounded, linear between the anchors, neutral in the middle
assert.deepEqual(exposure(0.1, 0.3), { gamma: 1.1, contrast: 1.08 });
assert.deepEqual(exposure(0.36, 0.575), { gamma: 1.06, contrast: 1.055 });
assert.deepEqual(exposure(0.5, 0.7), { gamma: 1, contrast: 1 });
assert.deepEqual(exposure(0.7, 0.7), { gamma: 0.97, contrast: 1 });

// Shake: a steady pan is not shake, an alternating one is
assert.equal(jitter(Array.from({ length: 60 }, () => [3, 1])), 0);
assert.ok(jitter(Array.from({ length: 60 }, (_, i) => [i % 2 ? 4 : -4, 0])) > 3);

// dHash: one 64-bit value per 9x8 frame, brightness-invariant, flat frames ignored
const picture = (f) => Uint8Array.from({ length: 72 }, (_, i) => f(i % 9, Math.floor(i / 9)));
const ramp = picture((x) => x * 20);
assert.deepEqual(dHash(ramp), ['f'.repeat(16)]);
assert.deepEqual(dHash(picture((x) => 160 - x * 20)), ['0'.repeat(16)]);
assert.deepEqual(dHash(picture((x) => x * 20 + 30)), dHash(ramp));
assert.deepEqual(dHash(picture(() => 16)), []);
const clips = [{ id: '01', hashes: ['ffffffffffffffff'] }, { id: '02', hashes: ['0000000000000000', 'fffffffffffffc00'] }, { id: '03', hashes: ['00000000ffffffff'] }, { id: '04', hashes: [] }];
assert.deepEqual(clips.map((c) => duplicates(c, clips)), [['02'], ['01'], [], []]); // 10 bits apart counts, 32 does not

// Caption cards
const style = { wordsPerCaption: 3, captionSize: 64 };
const say = (text, gaps = {}) => {
  let t = 0;
  return text.split(' ').map((w, i) => ({ text: w, start: (t += gaps[i] ?? 0), end: (t += 0.3) }));
};
const cards = (text, gaps, s = style) => {
  const words = say(text, gaps);
  const out = captionCards(words, s);
  assert.deepEqual(out.flat(), words, 'every word exactly once, in order');
  assert.ok(out.every((c) => c.length <= s.wordsPerCaption + 1));
  return out.map((c) => c.map((w) => w.text).join(' '));
};
assert.deepEqual(cards('el café, el teclado, un lápiz'), ['el café,', 'el teclado,', 'un lápiz']);
assert.deepEqual(cards('tres veces, sí. pero casi'), ['tres veces, sí.', 'pero casi']);
assert.deepEqual(cards('uno dos tres cuatro'), ['uno dos', 'tres cuatro']);
assert.deepEqual(cards('Sí. Eso fue todo hoy.'), ['Sí.', 'Eso fue', 'todo hoy.']); // a one-word sentence stays alone
assert.deepEqual(cards('abre puerta cada noche', { 3: 0.5 }), ['abre puerta', 'cada noche']); // no orphan after the pause
assert.deepEqual(cards('abre puerta cierra ventana vieja', { 2: 0.5 }), ['abre puerta', 'cierra ventana vieja']);
assert.ok(cards('extraordinariamente electroencefalografista otorrinolaringólogo desafortunadamente').length > 1); // two lines at most
assert.deepEqual(cards('y otra vez de noche, en la calle.'), ['y otra vez', 'de noche,', 'en la calle.']); // not "y otra / vez de noche"
assert.deepEqual(cards('manos haciendo otra cosa: el café,'), ['manos haciendo', 'otra cosa:', 'el café,']);
assert.deepEqual(captionCards([], style), []);

// Crop: the CSS position, resolved the way a browser does, matches the subject-centred formula for 16:9 and clamps
const offset = (css, box, image) => {
  const [, pct, px] = css.match(/clamp\(100%, calc\((-?[\d.]+)% \+ (-?[\d.]+)px\), 0%\)/).map(Number);
  return Math.max(box - image, Math.min(0, (pct / 100) * (box - image) + px));
};
const image = (1920 * 16) / 9;
for (const x of [0, 0.1, 0.158, 0.3, 0.5, 0.72, 1]) {
  near(offset(cropPosition(x), 1080, image), -(image - 1080) * Math.max(0, Math.min(1, (x * image - 540) / (image - 1080))), 0.5);
}
assert.equal(offset(cropPosition(0.9), 1080, 1080), 0); // a vertical clip never moves

// Music: base level under speech and ambient shots, twice as loud in long gaps, 0.15 s down and 0.3 s up
const plan = { segments: [{ clip: 'a', from: 0, to: 6 }, { clip: 'b', from: 0, to: 2, ambient: true }, { clip: 'c', from: 0, to: 2 }],
  voice: { words: [{ text: 'a', start: 0, end: 1 }, { text: 'b', start: 1.3, end: 2 }, { text: 'c', start: 4, end: 5 }] } };
const gain = musicGain(plan);
for (const t of [0.5, 1.15, 2, 4, 4.5, 6.5, 8]) near(gain(t), 1);
for (const t of [2.3, 3, 3.85, 9]) near(gain(t), 2);
near(gain(2.15), Math.SQRT2);
near(gain(3.925), Math.SQRT2);
near(musicGain({ segments: plan.segments.slice(0, 1) })(3), 1); // nobody speaks: the plan's own level

// Snapping
const durations = { a: 10, b: 10, c: 10 };
const starts = (segs) => segs.map(((t) => (s) => { const at = t; t += Math.round(((s.to - s.from) / (s.speed ?? 1)) * 30) / 30; return +at.toFixed(3); })(0));
const total = (segs) => segs.reduce((n, s) => n + Math.round(((s.to - s.from) / (s.speed ?? 1)) * 30), 0);
const words = (...at) => at.map(([text, start, end = start + 0.2]) => ({ text, start, end }));
const snap = (segments, w, extra) => {
  const before = { segments, voice: { words: w }, ...extra };
  const copy = structuredClone(before);
  const out = snapCuts(before, durations);
  assert.deepEqual(before, copy, 'the input plan is not mutated');
  assert.deepEqual(snapCuts({ ...before, segments: out }, durations), out, 'idempotent');
  return out;
};
const seg = (clip, from, to, more) => ({ clip, from, to, ...more });
// phrase start (1.2) wins over the nearer word (0.95); the last shot absorbs the drift
let out = snap([seg('a', 0, 1), seg('b', 0, 1), seg('c', 0, 1)], words(['uno', 0.5], ['dos,', 0.95], ['tres', 1.2], ['cuatro', 2.1]));
near(starts(out)[1], 1.2, 0.034); near(starts(out)[2], 2.1, 0.034); assert.equal(total(out), 90);
// speed scales the source range
out = snap([seg('a', 0, 2, { speed: 2 }), seg('b', 0, 1)], words(['uno,', 0], ['dos', 1.1]));
near(out[0].to, 2.2); near(out[1].to, 0.9);
// out of reach, too short, past the clip's end, or shortening a held shot: left alone
for (const [first, w] of [[seg('a', 0, 1), 1.4], [seg('a', 0, 0.6), 0.45], [seg('a', 8.5, 9.65), 1.3], [seg('a', 0, 1, { nupi: true }), 0.9], [seg('a', 0, 1, { ambient: true }), 0.9]]) {
  assert.deepEqual(snap([first, seg('b', 0, 1)], words(['uno', w]))[0], first);
}
// a burst inside one clip never replays frames the next shot shows
assert.ok(snap([seg('a', 0, 1), seg('a', 1.1, 2)], words(['uno', 1.2]))[0].to <= 1.1);
const talk = [seg('a', 0, 1), seg('b', 0, 1)];
assert.deepEqual(snap(talk, words(['uno', 1.1]), { format: 'explainer' }), talk);
// idempotent and length-preserving on many pseudo-random plans
let r = 7;
const rand = (lo, hi) => lo + ((r = (r * 16807) % 2147483647) / 2147483647) * (hi - lo);
for (let n = 0; n < 300; n++) {
  const segments = Array.from({ length: 20 }, (_, i) => { const from = rand(0, 5); return seg('abc'[i % 3], from, from + rand(0.4, 2), i % 7 === 3 ? { ambient: true } : i % 5 === 1 ? { speed: 2 } : {}); });
  let t = 0;
  snap(segments, Array.from({ length: 60 }, () => { const start = (t += rand(0, 0.2)); return { text: rand(0, 1) > 0.8 ? 'x,' : 'x', start, end: (t += rand(0.1, 0.4)) }; }));
}

// Explainer: jump cuts on pauses, captions from the clip's own words
const said = (text, start, end) => ({ text, start, end });
const talkClip = { file: 'a', duration: 10, audio: { silences: [{ from: 1.5, to: 3 }] }, words: [said('uno', 0.5, 1), said('dos.', 1, 2.9), said('tres', 2.9, 3.6), said('cuatro.', 3.6, 5.5), said('cinco', 5.6, 6.5)] };
const speech = (segments, clip = talkClip) => cutSpeech({ format: 'explainer', segments }, [clip]);
let shots = speech([seg('a', 0, 10, { label: 'hoy', transition: 'dip' })]);
assert.deepEqual(shots.map((s) => [s.from, s.to]), [[0.42, 1.65], [2.92, 5.6], [5.6, 6.65]]); // pause cut out; then a cut at the sentence end
assert.deepEqual(shots.map((s) => s.words.map((w) => w.text).join(' ')), ['uno dos.', 'tres cuatro.', 'cinco']);
assert.deepEqual(shots[1].words[0], { text: 'tres', start: 0.08, end: 0.68 }); // relative to the shot
assert.deepEqual(shots.map((s) => s.label), ['hoy', undefined, undefined]);
assert.deepEqual(shots.map((s) => s.transition), ['dip', undefined, undefined]);
assert.deepEqual(speech(shots), [shots[0], ...shots.slice(1)]); // a second run changes nothing
near(speech([seg('a', 2.9, 5.5, { speed: 2 })])[0].words[1].end, 1.29); // speed shortens the caption times too
assert.equal(speech([seg('a', 0, 10, { nupi: true })]).length, 1); // a held shot keeps its range
assert.deepEqual(speech([seg('b', 0, 2, { words: [said('viejo', 0, 1)] })]), [seg('b', 0, 2)]); // no speech: no captions
// a word that whisper placed inside the pause starts where the sound does, so no dead air is left
const late = speech([seg('a', 0, 10)], { ...talkClip, words: [said('uno', 0.5, 1), said('dos', 1, 1.5), said('"tres', 2, 2.6), said('cuatro', 2.6, 3.6), said('cinco', 3.6, 4)] });
assert.deepEqual(late.map((s) => [s.from, s.to, s.words[0].text]), [[0.42, 1.65, 'uno'], [2.92, 4.15, 'tres']]);
const spread = late[1].words;
assert.ok(spread.every((w, i) => w.end - w.start > 0.1 && (!i || w.start >= spread[i - 1].end - 0.002)), 'captions follow one another');
// the last word, placed past the end of the clip, is not lost
const tail = speech([seg('a', 0, 10)], { ...talkClip, audio: { silences: [{ from: 6, to: 9.95 }] }, words: [...talkClip.words, said('seis.', 9, 11)] });
assert.equal(tail.at(-1).words.at(-1).text, 'seis.');
assert.ok(tail.at(-1).to <= 6.16);
// quiet speech reported as silence is kept
assert.equal(speech([seg('a', 0, 10)], { ...talkClip, audio: { silences: [{ from: 0, to: 10 }] } }).flatMap((s) => s.words).length, 5);

// Silent plans: on-screen cards instead of a narrator
const card = (text, from, to) => ({ text, from, to });
const silent = { segments: [seg('a', 0, 1), seg('b', 0, 1), seg('c', 0, 4)], texts: [card('decidí empezar', 1.1, 3), card('esto es solo el comienzo', 3.5, 6)] };
assert.equal(isSilent(silent), true);
assert.equal(isSilent({ ...silent, narration: 'hola' }), false); // a narrated plan keeps the narrator
assert.equal(isSilent({ ...silent, format: 'explainer' }), false);
assert.equal(isSilent({ segments: silent.segments }), false);
assert.deepEqual(captionWords({ ...silent, voice: { words: words(['viejo', 0]) } }), []); // a stale voice never shows in a silent plan
validateTexts(silent.texts, 6);
for (const bad of [[card('a', 2, 3), card('b', 1, 1.5)], [card('a', 0, 2), card('b', 1.5, 3)], [card('a', 5, 7)], [card(' ', 0, 1)], [card('a', 1, 1)]]) {
  assert.throws(() => validateTexts(bad, 6));
}
// snapping a silent plan moves the cut onto the card start (1.1 s), never the cards
out = snapCuts(silent, durations);
near(starts(out)[1], 1.1, 0.034);
assert.equal(total(out), total(silent.segments));

// voice.mjs on a silent plan: exits 0, makes no voice, touches no network and leaves the plan as it was
const project = mkdtempSync(join(tmpdir(), 'auto-shorts-silent-'));
try {
  mkdirSync(join(project, 'work'));
  writeFileSync(join(project, 'work/plan.json'), JSON.stringify({ format: 'daily', style: 'aesthetic', ...silent }));
  const run = spawnSync(process.execPath, ['--import', 'data:text/javascript,globalThis.fetch=()=>{throw new Error("network")}', fileURLToPath(new URL('./voice.mjs', import.meta.url)), project], { encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stdout, /silent/i);
  assert.deepEqual(JSON.parse(readFileSync(join(project, 'work/plan.json'), 'utf8')), { format: 'daily', style: 'aesthetic', ...silent });
  assert.throws(() => readFileSync(join(project, 'public/voice.mp3')));
} finally {
  rmSync(project, { recursive: true, force: true });
}
console.log('selftest: all asserts passed');
