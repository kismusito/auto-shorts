---
name: shorts-clipping
description: Rules for choosing moments, pacing and structure when condensing up to ~100 day-in-the-life clips into one vertical short, including the Nupi spotlight. Use when scouting clips or building/editing segments in a plan.
---
# Clipping and pacing

Evidence and thresholds: `docs/retention-research.md`. Plan fields: `docs/plan-schema.md`.
Footage is mostly POV from smart glasses (wide, shaky, hands in frame) plus some iPhone.

## Choosing the moment inside a clip
- Take the 0.6–1.5 s where the action peaks or completes (pour, lift, door opens, pen touches paper). Start mid-action, cut before the motion settles.
- Never use the first or last 0.3–0.5 s of a clip (camera settling), dark frames (`frames[].brightness` < 40), or clips with `shake` > 6.
- `duplicateOf` in `analysis.json` lists near-identical clips. Never use two clips that are duplicates of each other: keep the better one.
- Prefer shots where the day looks good: light, order, calm, hands doing something. The viewer should want this life.

## Horizontal clips
- A clip with `width > height` in `analysis.json` loses two thirds of its frame when cropped to 9:16. When the subject fits in that vertical slice and the clip is sharp, prefer `fit: "cover"` with the scout's `cropX` (the subject's centre): it fills the screen. Otherwise use `fit: "blur"` (whole frame over a blurred copy of itself).
- `focus` boxes are measured after the crop: convert the scout's box as `docs/plan-schema.md` explains.
- Do not alternate `cover` and `blur` shot by shot: keep runs of the same fit so the frame does not jump.

## Structure for a daily short (25–45 s)
1. Frame 0 = the most striking or moving shot of the whole day (not the chronological first), with `hook.text` on it.
2. The order follows the story the copywriter returns (its text cards), not the clock: the day can open on its end and jump in time. Use a discreet `label` ("6:10", "gym") where it helps the viewer follow a time jump.
3. Show 20–40 clips out of ~100. Leave the rest out without regret.
4. End on the calmest, most satisfying shot, under the last text card. No outro. Prefer a last shot that matches the first so the video loops.

## Rhythm (gentle but never still)
- Montage shots 0.6–1.5 s. One or two breathing shots of 2–3.5 s. No shot over 4 s.
- Something must change on screen at least every 2.5 s: a cut, a `transition`, a `label`, a `focus` punch-in or a `speed` change.
- Vary it: 3–5 quick shots, then one held shot. Uniform cuts feel flat.
- Repetitive activity (reps, typing, steps): a burst of 3–6 shots of 0.3–0.6 s.
- Commute and walking: `speed` 2–6 instead of long shots.
- Transitions: `cut` by default. `whip` or `dip` only between time blocks. `flash` at most twice. Never aggressive.
- Unique clips per 10 s: at least 6.

## Nupi spotlight (the user's app — a companion, never an ad)
- The user brings the phone close to the camera when using Nupi. Mark that segment `nupi: true` and set `focus` to the phone screen box (normalized x, y, w, h) so the edit eases in and highlights it.
- Hold it 1.2–2.5 s so the screen can be read. Same gentle treatment every episode.
- Aim for one Nupi moment per episode, two at most. It is never the first shot and never the hook.
- Never invent, mock or describe a screen that is not in the footage. If no clip shows the phone close up, there is no Nupi moment in that episode.
- Any other phone close-up (not Nupi) may use `focus` without `nupi`.

## Explainer format
- Follow the user's speech: keep complete sentences and drop filler and repeated takes. `voice.mjs` cuts the pauses of 0.4 s or more and makes the jump cuts.
- Shots of 2–6 s, none over 8 s. Open on the sentence that states the payoff, not on a greeting.

## Brand safety on the phone screen (from the Nupi playbook)
- If a real bank or other brand logo/name is readable on the phone screen (e.g. Bancolombia, Davivienda, BBVA), do not use that moment: pick another range of the clip or skip it, and tell the user.
- Reference screenshots of the real app are in `brand/nupi/` — use them only to recognise the app, never as footage.
