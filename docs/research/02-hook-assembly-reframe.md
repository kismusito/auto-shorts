# Research 02: hook/scoring, day assembly, smart reframing (2026-12-26)

Extends `docs/retention-research.md` (hook, pacing and structure rules are not repeated). Tags: [official], [3rd]
secondary source, [unverified]. Claude runs only through the local Claude Code subscription.

## 0. Meta glasses video: the footage is vertical, not horizontal

| Fact | Status |
|---|---|
| Records portrait only; reviews report no landscape mode | [3rd], consistent; no official statement found |
| 3:4, 1440×1920 at 1080p (not 9:16) | [3rd]/[unverified]: official pages gave no pixel size |
| 3K raster (≈2203×2938 or 2208×2944) | [unverified] |
| Gen 2 / Oakley Meta: up to 3K at 30 fps, or 1080p at 60 fps | [official] |
| Default clip 30 s; extend in Meta AI app to 3 min, 5 min on Vanguard | [official]; other sources say the default is now 3 min |
| 5 min at 1080p30 on Gen 2+ (Aug 2026 update) | [3rd], release note not read |
| Stabilization low / medium / high / auto | [official] |

No real glasses file is in `projects/` (all test clips are re-encoded samples, mostly 1920×1080). **First step:
ffprobe one original glasses clip** (size, rotation, fps).

Sources: https://www.meta.com/ai-glasses/learn/guide-shooting-pov/ ·
https://www.framesandfeatures.com/answers/how-long-can-meta-glasses-record/ ·
https://oxivue.com/guides/how-long-can-meta-glasses-record ·
https://www.androidpolice.com/ray-ban-meta-gen-2-review/ · https://freeimgenai.com/meta-glasses-video-aspect-ratio

Consequences:
- **Vertical short:** 3:4 → 9:16 keeps 75% of the width. A per-shot horizontal offset is enough; no tracking.
- **Weekly horizontal video:** the real problem. A full-width 16:9 window keeps 42% of the height (1440×810,
  upscaled 1.33× to 1080p). From 3K, if the raster is right, it is ≈2200×1240 and needs no upscale. So: **record 3K**,
  choose a vertical offset per shot, fall back to pillarbox over blur, and shoot planned wide shots with the iPhone
  in landscape. Tradeoff: 3K is capped at 3 min.
- **Bug for the redesign:** `scripts/prepare.mjs` cover-crops every non-horizontal source to 1080×1920, so glasses
  clips lose 12.5% per side before anyone chooses a framing (plus 8% more when stabilized). Keep 3:4 whole (like
  horizontal sources) and render the weekly video from `inbox/` originals.
- Only landscape sources (iPhone, other cameras) need real tracking.

## 3. Agent: hook and scoring

### Practices
- **Gates in code, taste in the model.** ffmpeg metrics (already in `analysis.json`) reject; Claude scores what it
  can see and hear. Models never measure shake or brightness.
- Score against anchored 0–5 descriptors, not a single "virality score". The clippers below publish no validation of
  theirs [unverified as predictors].
- LLM judges show position bias, worse on near ties (https://arxiv.org/html/2406.07791v9; text judging, not video).
  So: batch ~10 clips for absolute scores, then compare only the top ~5 hook candidates, in two different orders.
- Egocentric summarization does better picking a connected, diverse chain than the best isolated shots (Lu & Grauman,
  CVPR 2013: https://openaccess.thecvf.com/content_cvpr_2013/html/Lu_Story-Driven_Summarization_for_2013_CVPR_paper.html).
  Hence: select by score *and* coverage.
- Never delete. "Discarded" is a label with a reason; `weekly` footage is a first-class output.

### Reuse

| Project | Licence, activity | Take |
|---|---|---|
| existing `clip-scout`, `audio-analyst`, `analysis.json` | ours | 80% of this agent: add subscores, `subject`, `weekly` |
| https://github.com/mutonby/openshorts | MIT core (`cloud/` commercial); 2026-12; ~10.9k★ | "Score every candidate, then shortlist globally" (`docs/architecture/clip-selection.md`); vision fallback for silent footage; its LLM defaults to Gemini |
| https://github.com/Anil-matcha/AI-Youtube-Shorts-Generator | MIT; 2026-12 | Editable scoring criteria, overlap de-duplication |
| https://github.com/AgriciDaniel/claude-shorts | MIT; 2026-12 | Closest stack: Claude Code skill + Remotion; skill layout, hook overlay |
| https://github.com/Breakthrough/PySceneDetect | BSD-3; 2026-12 | Only if long clips need splitting; ffmpeg `scdet` does it without Python |
| https://github.com/FujiwaraChoki/supoclip | **noncommercial licence** | Do not copy |

Skip aesthetic/VQA models (improved-aesthetic-predictor, DOVER, IQA-PyTorch): a Python/torch stack to answer what
Claude already sees in the contact sheet.

**Recommendation:** extend clip-scout; put weighting and selection in a small Node script (deterministic, testable,
re-runnable without the model). Tradeoff: contact sheets miss motion between frames; add frames only for finalists.

### Rubric (0–5 each; 0 = absent, 3 = clear, 5 = would stop a stranger)

| Criterion | Weight | 5 means |
|---|---|---|
| `visual` | 25 | understood in one glance, unusual or beautiful |
| `action` | 20 | something starts and completes inside the range |
| `story` | 20 | advances the day's thread (decision, obstacle, result) |
| `emotion` | 15 | face, reaction, effort, or a true sentence in the user's words |
| `craft` | 10 | sharp, stable, lit, clean sound |
| `novelty` | 10 | not seen earlier today or in the last 7 days |

`score = Σ weight × value / 5`. **Gates** (not scores): `shake` > 6, brightness < 40, duplicate, readable
bank/private data, other people's faces or private screens without consent → excluded (privacy also from `weekly`).
**Hook** is ranked apart: `0.4·visual + 0.3·action + 0.3·open_question`; it must be paid off by a later clip; never a
Nupi screen. Buckets: `short` (top by score with ≥1 per time block, 20–40 clips), `weekly` (score ≥ 40, or useful
long speech), `discard` (the rest, still on disk). Weights are a starting guess: recalibrate from the user's
analytics and their manual overrides.

### I/O
Input: `analysis.json`, contact sheets, last 7 days' `scores.json` summaries. Output `work/scores.json`:
```json
{ "day": 12,
  "clips": [{ "id": "07", "block": "mañana", "what": "…",
    "sub": { "visual": 4, "action": 3, "story": 5, "emotion": 2, "craft": 4, "novelty": 3, "open_question": 4 },
    "score": 72, "moments": [{ "from": 1.2, "to": 2.3, "why": "…" }],
    "bucket": "short", "reason": "…", "gate": null,
    "subject": { "label": "manos y taza", "x": 0.6, "y": 0.7 } }],
  "hook": { "id": "31", "from": 2.0, "to": 3.4, "payoffClip": "88", "alternates": ["12", "40"] } }
```
Pitfalls: score inflation (require anchors and a `why`); all winners from one activity; silent POV clips
under-scored because the transcript is empty; a payoff invented from footage that doesn't show it; user overrides
lost on re-run (store them apart).

## 4. Agent: day assembly

### Practices
- Spine = `recordedAt`. Two allowed departures: a **cold open** (hook first, then jump back) and the **payoff moved
  to the end**. Anything else needs a written reason and a time label.
- Keep cause before effect; group by time block; never interleave two places shot for shot.
- The text cards (copywriter) define the thread; pictures serve the cards, as the existing skill already says.
- One place for order: this replaces "order follows the story, not the clock" in `shorts-clipping`.
- iPhone and glasses clocks may disagree: check offsets and timezone before sorting; missing `recordedAt` → filename order.

### Reuse
The existing copywriter + director + retention-critic are the right shape; no new dependency. Ideas:
https://github.com/browser-use/video-use (MIT, 2026-10; already credited),
https://github.com/WyattBlue/auto-editor (Unlicense, active; silence cutting, already covered by `voice.mjs`),
https://github.com/mli/autocut (Apache-2.0; edit by editing a transcript),
https://github.com/mutonby/shortcast (Apache-2.0, 2026-06).

**Recommendation:** Claude returns an ordered list of clip ids and roles; code validates (ids exist, ranges inside
clips, no duplicates, chronology with only the two exceptions, duration) and writes `plan.json`. Tradeoff: strict
validation limits creativity; `"reorder": "reason"` is the escape hatch.

### I/O
Input: `scores.json`, `recordedAt`, text cards, target duration. Output `work/assembly.json`:
```json
{ "beats": [
    { "role": "hook", "id": "31", "from": 2.0, "to": 3.4, "reorder": "cold open, payoff in 88" },
    { "role": "block", "label": "6:10", "id": "02", "from": 0.6, "to": 1.6, "card": 0 },
    { "role": "payoff", "id": "88", "from": 0.5, "to": 3.0 }],
  "weekly": ["05", "09"], "dropped": [{ "id": "44", "why": "repeats 02" }], "seconds": 34.2 }
```
Pitfalls: opening chronologically (weak hook); hook clip reused unintentionally; unlabelled time jumps read as
errors; a day with no payoff → say so and end on the calmest shot rather than fabricate one.

## 5. Agent: smart reframing

### Practices (AutoFlip, https://research.google/blog/autoflip-an-open-source-framework-for-intelligent-video-reframing/)
- Decide per shot: **stationary**, **panning** (constant speed) or **tracking**. Reset at every cut.
- Weight targets; smooth the path; mark some regions *required*; if they cannot fit, pad with blur instead of cutting.
- Dead zone and jump confirmation: openshorts holds still while the subject is within 25% of the crop width and
  requires a big jump to repeat ~3 detections (`main.py`, `SmoothedCameraman`).
- POV specifics (judgement, [unverified]): default stationary, because the head already moves the camera and a
  moving crop adds nausea. Follow hands + held object, then faces, then the phone; a centre crop loses hands low in
  frame.
- The same subject box drives both outputs: x for 9:16, y for 16:9.

### Reuse

| Project | Licence, activity | Take |
|---|---|---|
| Apple Vision (face, hand pose, attention saliency) https://developer.apple.com/documentation/vision/cropping-images-using-saliency | macOS framework | Detectors via one Swift script; no dependency (`swift` present) |
| https://github.com/google-ai-edge/mediapipe | Apache-2.0; 2026-12 | Portable alternative. AutoFlip itself lives here but is a C++/Bazel legacy solution: don't build it |
| https://github.com/AhmedHisham1/pyautoflip | MIT; 2026-11; 24★ | AutoFlip in Python with vendored UNISAL (Apache-2.0; upstream archived). Best quick trial |
| https://github.com/mutonby/openshorts | MIT core | `reframe_v2.py`: analyse ≤640 px, render with ffmpeg `sendcmd`; camera logic |
| https://github.com/KazKozDev/auto-vertical-reframe | MIT; 2026-10; 32★ | Per-scene subject ranking (segmentation, face, pose, saliency) |
| https://github.com/fralapo/FrameShift | MIT; 2026-06; small | One static crop per scene: the simple baseline |
| https://github.com/algometrix/vertical_video_convertor | MIT; 2026-07; tiny | Sticky main-subject switching |
| https://github.com/kamilstanuch/Autocrop-vertical | **no licence**; 2026-02 | Read only |
| https://github.com/ultralytics/ultralytics (used by several) | **AGPL-3.0** | Avoid linking it |

**Recommendation, two steps.** (1) Now: one static crop per segment (`cropX`, new `cropY`, `fit`) from the median
of Vision boxes at 3–5 fps over the chosen range; Claude picks which candidate is the subject from the sheet. This
covers all glasses footage for the short. (2) Only if landscape talking/action shots still lose the subject: add a
keyframed path (dead zone, max pan speed, cut reset) rendered in Remotion. Tradeoff: Vision is Mac-only; MediaPipe
is portable but adds Python. Faces are weak cues in POV (the user is rarely visible), hence hands + saliency + Claude.

### I/O
Input: segment ranges, source files with real size, `subject` from scoring, output aspects.
Output `work/reframe.json`:
```json
{ "07": { "source": { "w": 1440, "h": 1920 }, "from": 1.2, "to": 2.3,
  "target": "hands", "confidence": 0.8,
  "9x16": { "mode": "static", "cropX": 0.58, "fit": "cover" },
  "16x9": { "mode": "static", "cropY": 0.66, "fit": "cover" },
  "keyframes": null } }
```
Low confidence or required boxes wider than the window → `fit: "blur"`.

Pitfalls: jitter and whip pans; switching between two faces; tracking bystanders; saliency locking onto bright
windows or screens; crop applied before rotation metadata; `focus` boxes not re-converted after a crop change
(see `plan-schema.md`); stabilization crop stacking with reframe crop and softening 1080p; checking framing on one
frame only (check first, middle, last).

## Similar end-to-end projects
openshorts (most complete), https://github.com/fralapo/clippyme (MIT, 2026-10),
https://github.com/GrepCut/OpenClipper (MIT, 2026-12, local-first desktop), claude-shorts (same agent stack).
All cut one long video into clips; none found that builds one story from a day of POV clips, so assembly stays ours.
