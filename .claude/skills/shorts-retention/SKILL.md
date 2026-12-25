---
name: shorts-retention
description: How to measure and fix the predicted retention of a short with the retention meter (scripts/retention.mjs). Use after writing or changing a plan, and when the user asks why a video drags or how to make it hold attention.
---
# Retention loop

1. Run `node scripts/retention.mjs <projectDir>`; it writes `work/retention.json` (score, sections, metrics with `status` and `fix`, risk `curve`).
2. Fix in this order — hook (40% of the score), pacing (30%), text (20%; voice and captions in legacy narrated plans), ending (10%):
   - Hook fails → change the first shot to a moving or striking one, shorten the first shot to ≤ 1.5 s, put 2–4 cuts in the first 3 s, rewrite `hook.text` as a question or number.
   - Long shot or long gap without a visual event → trim, split with another clip, or add a `speed`, `focus`, `label` or block `transition` there. Look at the `curve` peaks to find where.
   - Flat rhythm (variation < 0.2) → alternate bursts and held shots.
   - A card too short to read (metric 20) or too fast (21, > 15 chars/s) → hold it longer on its shots or use fewer of the user's words; never reword it.
   - Fewer than 3 or more than 6 cards (22) → ask the copywriter for another selection of the user's words, or ask the user for a note.
   - A card under the hook at frame 0 (23) → start it after the hook (about 1.6–2 s).
   - Duration outside 15–45 s → trim or add segments.
   - Ending → no outro words, end on a card that echoes the hook, match the last shot to the first.
   - Legacy narrated plans: words per second out of 2.6–3.0 or a narration ending away from the video end → adjust the narration and re-run the voice.
   - Metric 19 (sales language) must always be `good`. Rewrite the line; never argue with it.
3. Re-run the meter. Stop when the score is ≥ 80 with no `fail`, or after 3 rounds; report what is still weak.

The thresholds are creator-practice heuristics (see `docs/retention-research.md`), not guarantees. The tone of the
series wins over the meter: never add hype, aggressive effects, a goal or a countdown to raise the score.
For `format: "explainer"` the script relaxes the shot lengths and skips the montage metrics (cuts, variation, pace, labels): the user's speech sets the rhythm. Never ask for words the user did not say.
