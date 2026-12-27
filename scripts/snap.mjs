// Move the cuts of a daily plan onto the narration: the nearest phrase start within 0.25 s, else the nearest word start within 0.2 s.
// A silent plan snaps onto the starts of its text cards instead (each card counts as a phrase).
import { FPS, isSilent, segFrames } from '../src/plan.ts';

const PHRASE = 0.25;
const WORD = 0.2;
const MIN_SHOT = 0.5;
const CLIP_TAIL = 0.3;

const nearest = (times, at, reach) => times.filter((x) => Math.abs(x - at) <= reach).sort((a, b) => Math.abs(a - at) - Math.abs(b - at)).slice(0, 1);

// `durations`: clip file -> seconds. Returns new segments. Counts in rendered frames, so rounding neither adds up nor
// makes a second run move anything.
export function snapCuts(plan, durations) {
  const words = isSilent(plan) ? plan.texts.map((c) => ({ text: `${c.text}.`, start: c.from, end: c.to })) : plan.voice?.words ?? [];
  if (plan.format === 'explainer' || !words.length) return plan.segments;
  const starts = words.map((w) => w.start * FPS);
  const phrases = starts.filter((_, i) => !i || /[.,;:?!…]$/.test(words[i - 1].text) || words[i].start - words[i - 1].end >= 0.4);
  // A cut already on a word stays there
  const targets = (at) => [...nearest(starts, at, 0.6), ...nearest(phrases, at, PHRASE * FPS), ...nearest(starts, at, WORD * FPS)].map(Math.round);

  let planned = 0; // frame where the cut was
  let start = 0; // frame where the current shot starts now
  return plan.segments.map((seg, i, all) => {
    const speed = seg.speed ?? 1;
    const length = segFrames(seg);
    const next = all[i + 1];
    planned += length;
    const held = seg.focus || seg.nupi || seg.ambient || seg.speech;
    let end = (durations[seg.clip] ?? seg.to) - (next ? CLIP_TAIL : 0);
    // Never replay frames that the next shot of the same clip shows
    if (next?.clip === seg.clip && next.from >= seg.to - 0.01) end = Math.min(end, next.from);
    const longest = Math.max(length, Math.floor(((end - seg.from) / speed) * FPS + 0.05));
    const shortest = held ? length : MIN_SHOT * FPS;
    const fits = (at) => at - start >= shortest && at - start <= longest;

    const cut = next
      ? [...targets(planned), planned, ...targets(start + length)].find(fits) ?? start + length
      : start + Math.min(longest, Math.max(Math.min(length, shortest), planned - start)); // the last shot absorbs the drift
    const frames = cut - start;
    start = cut;
    return frames === length ? seg : { ...seg, to: +(seg.from + (frames / FPS) * speed).toFixed(3) };
  });
}

const DEAD_AIR = 0.4;

// Whisper stretches words over the pauses around them, or places them inside: move them to where the audio really sounds.
// When over a quarter of the words fall in "silence", the voice is just quiet, so the silences are ignored.
const tighten = (clip) => {
  const words = (clip.words ?? []).map((w) => ({ ...w, start: Math.min(w.start, clip.duration), end: Math.min(w.end, clip.duration) }));
  // A pause at the end of the clip has no speech after it
  const silences = (clip.audio?.silences ?? []).map((s) => (s.to >= clip.duration - 0.1 ? { from: s.from, to: Infinity } : s));
  const inside = (w, s) => s.from <= w.start && s.to >= w.end;
  const lost = words.map((w) => silences.some((s) => inside(w, s)));
  if (lost.filter(Boolean).length > words.length / 4) return words;
  const moved = words.map((word) => silences.reduce((w, s) => {
    if (s.to <= w.start || s.from >= w.end) return w;
    const edge = s.to === Infinity ? s.from : s.to;
    if (inside(w, s)) return { ...w, start: edge, end: edge };
    return s.from - w.start > w.end - s.to ? { ...w, end: s.from } : { ...w, start: s.to };
  }, word));
  // A phrase with a misplaced word gets its time shared out by word length, so its captions do not pile up
  for (let a = 0, b = 0; a < moved.length; a = b) {
    while (++b < moved.length && moved[b].start - moved[b - 1].end < DEAD_AIR);
    if (!lost.slice(a, b).some(Boolean)) continue;
    const letters = moved.slice(a, b).reduce((n, w) => n + w.text.length, 0);
    const pace = (moved[b - 1].end - moved[a].start) / letters;
    for (let i = a, at = moved[a].start; i < b; i++) moved[i] = { ...moved[i], start: at, end: (at += moved[i].text.length * pace) };
  }
  return moved;
};

// Sounds that are never words. "este", "o sea", "pues" and the like carry meaning, so they stay.
const isFiller = (w) => /^(e+h+|e+h*m+|m{2,}|a+h+)$/.test(w.text.toLowerCase().replace(/\P{L}/gu, ''));

// Explainer: caption words of every segment from the clip's transcript, and a jump cut at each pause of 0.4 s or more
// and at sentence ends once a shot has run 2 s. A word belongs to a segment when its middle is inside; words are never cut in half.
// Fillers are cut out too, except in held shots.
export function cutSpeech(plan, clips) {
  return plan.segments.flatMap(({ words: _, ...seg }) => {
    const clip = clips.find((c) => c.file === seg.clip);
    const words = clip ? tighten(clip) : [];
    const said = words.flatMap((w, i) => ((w.start + w.end) / 2 >= seg.from && (w.start + w.end) / 2 <= seg.to ? [i] : []));
    if (!said.length) return [seg];
    const speed = seg.speed ?? 1;
    const caption = (ids, from, to) => ids.map((i) => {
      const at = (t) => +((Math.min(to, Math.max(from, t)) - from) / speed).toFixed(3);
      return { text: words[i].text.replace(/["“”«»]/g, ''), start: at(words[i].start), end: at(words[i].end) };
    });
    if (seg.focus || seg.nupi || seg.ambient) return [{ ...seg, words: caption(said, seg.from, seg.to) }];

    const shots = [];
    for (const i of said) {
      if (isFiller(words[i])) continue;
      const shot = shots.at(-1);
      const pause = shot && words[i].start - words[i - 1].end >= DEAD_AIR;
      const sentence = shot && /[.?!…]$/.test(words[i - 1].text) && words[i - 1].end - words[shot[0]].start >= 2;
      if (!shot || pause || sentence || isFiller(words[i - 1])) shots.push([i]);
      else shot.push(i);
    }
    // A little air around the speech, never reaching into the neighbouring word
    const out = (i) => Math.min(words[i].end + 0.15, words[i + 1]?.start ?? clip.duration);
    const { label, transition, ...rest } = seg;
    return shots.map((ids, n) => {
      const from = +Math.max(ids[0] ? out(ids[0] - 1) : 0, words[ids[0]].start - 0.08).toFixed(3);
      const to = +out(ids.at(-1)).toFixed(3);
      return { ...rest, ...(n === 0 && label && { label }), ...(n === 0 && transition && { transition }), from, to, words: caption(ids, from, to) };
    });
  });
}

// Daily: only the shots marked `speech` (the user talking to the camera) lose pauses and fillers; no captions are added
export const cutDaily = (plan, clips) =>
  plan.segments.flatMap((seg) => (seg.speech ? cutSpeech({ segments: [seg] }, clips).map(({ words: _, ...shot }) => shot) : [seg]));
