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
    const held = seg.focus || seg.nupi || seg.ambient;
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
