---
name: shorts-retention
description: How to measure and fix the predicted retention of a short with the retention meter (scripts/retention.mjs). Use after writing or changing a plan, and when the user asks why a video drags or how to make it hold attention.
---
# Retention loop

1. Run `node scripts/retention.mjs <projectDir>`; it writes `work/retention.json` (score, sections, metrics with `status` and `fix`, risk `curve`).
2. Fix in this order — hook (40% of the score), pacing (30%), voice and captions (20%), ending (10%):
   - Hook fails → change the first shot to a moving or striking one, shorten the first shot to ≤ 1.5 s, put 2–4 cuts in the first 3 s, rewrite `hook.text` as a question or number.
   - Long shot or long gap without a visual event → trim, split with another clip, or add a `speed`, `focus`, `label` or block `transition` there. Look at the `curve` peaks to find where.
   - Flat rhythm (variation < 0.2) → alternate bursts and held shots.
   - Words per second out of range → rewrite the narration to the duration (2.6–3.0 w/s) and re-run the voice.
   - Narration ends early or late → trim or add segments so it ends within 0.7 s of the video end.
   - Ending → remove outro words, echo the hook, match the last shot to the first.
   - Metric 19 (sales language) must always be `good`. Rewrite the line; never argue with it.
3. Re-run the meter. Stop when the score is ≥ 80 with no `fail`, or after 3 rounds; report what is still weak.

The thresholds are creator-practice heuristics (see `docs/retention-research.md`), not guarantees. The tone of the
series wins over the meter: never add hype, aggressive effects or a challenge counter to raise the score.
For `format: "explainer"` the pacing thresholds are relaxed by the script.
