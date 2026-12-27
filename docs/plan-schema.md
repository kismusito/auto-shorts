# Contracts: analysis.json, plan.json (v2), retention.json

Shared contract between the scripts, the Remotion composition, the studio UI and the agents.
All times in seconds. All paths project-relative. Unknown fields are ignored; every v2 field is optional so v1 plans still render.

## work/analysis.json (written by `scripts/prepare.mjs`)
```json
{
  "generatedAt": "ISO",
  "clips": [{
    "id": "07", "source": "IMG_0412.MOV", "file": "clips/07.mp4", "duration": 6.4, "width": 1080, "height": 1920,
    "camera": "glasses | iphone | unknown",
    "recordedAt": "ISO or null",
    "hasAudio": true,
    "transcript": [{ "from": 0.0, "to": 2.1, "text": "..." }],
    "audio": { "meanDb": -24.1, "maxDb": -3.0, "silences": [{ "from": 1.2, "to": 2.0 }] },
    "shake": 0.9, "stabilized": false, "duplicateOf": ["12"],
    "exposure": { "gamma": 1.06, "contrast": 1.05 }, "hashes": ["e4e9e9e1e3e1e1e1"],
    "frames": [{ "t": 0.4, "brightness": 112 }],
    "sheet": "work/sheets/07.jpg", "sheetTimes": [0.4, 1.2]
  }]
}
```
`width`/`height` are the normalized clip's size: 9:16 sources (and narrower) are cover-cropped to 1080x1920; portrait
sources wider than 9:16 (3:4 glasses: 1080x1440) keep their whole frame, 1080 wide; horizontal sources
(`width > height`) keep their whole frame inside 1920x1080. A contact sheet always shows the normalized clip.
Clips are numbered by capture time (those without one go last, in filename order); `recordedAt` carries the local
offset when the file has it.
HDR sources (HLG, PQ) are converted to BT.709.
`shake` is the source's camera jitter (static 0–1.3, walking about 4, a moving train about 19; avoid > 6).
`stabilized: true` means the clip had mild shake (2–6) and was steadied, with an 8% crop, because it measurably helped.
`duplicateOf` lists clips that show nearly the same picture: never use two of them in one short.
`exposure` is the correction already applied (`eq` gamma/contrast, 1 = untouched). `hashes` is internal (one perceptual
hash per second, behind `duplicateOf`).
`frames[].brightness` is the 0–255 luma average at each sheet time (dark frame < 40).

## work/plan.json (written by the director agent; `voice` by `scripts/voice.mjs` for legacy narrated plans)
```json
{
  "style": "aesthetic",
  "series": { "name": "", "episode": 1 },
  "hook": { "text": "¿Cuánto cabe en un día?" },
  "title": "optional, legacy title card (avoid: a title card first hurts the hook)",
  "segments": [{
    "clip": "clips/07.mp4", "from": 1.2, "to": 2.3,
    "speed": 1,
    "zoom": "in | out | none",
    "fit": "cover | blur",
    "cropX": 0.5,
    "cropY": 0.5,
    "panTo": 0.7,
    "clock": "7:42",
    "transition": "cut | whip | flash | dip",
    "label": "6:00",
    "focus": { "x": 0.32, "y": 0.40, "w": 0.36, "h": 0.42 },
    "nupi": true,
    "keepAudio": false,
    "ambient": false
  }],
  "texts": [{ "text": "decidí empezar este camino", "from": 2.0, "to": 5.5 }],
  "narration": "legacy: full narrator script in Spanish (absent in silent plans)",
  "music": { "file": "music.mp3", "volume": 0.12 },
  "voice": { "file": "voice.mp3", "duration": 31.2, "words": [{ "text": "Hola", "start": 0.1, "end": 0.4 }] }
}
```
- Segment output length = `(to - from) / speed`. `speed` 0.5–8 (speed ramps for commute/walking).
- `fit`: `cover` (default) fills the 9:16 frame and crops the rest — a horizontal 16:9 clip keeps a vertical slice 32% of
  its width, a 3:4 clip 75%. `blur` shows the whole frame, centered, over a blurred enlarged copy of itself; use it for
  clips wider than 9:16 whose subject does not fit in that slice.
- `cropX` (0–1, default 0.5): the subject's centre across the clip's width. With `cover` on a horizontal clip the slice
  is centered there and stops at the frame's edges. No effect on 9:16 clips or with `blur`.
- `cropY` (0–1, default 0.5): the same across the clip's height; only matters when the clip is taller than the canvas
  (vertical and 3:4 clips in a weekly video).
- `panTo` (0–1, optional): `cropX` eases to this value over the shot. `cover` only; do not combine with `focus`.
- `clock` (optional): small time stamp at the top right, e.g. `"7:42"`. Only from the clip's `recordedAt` when it
  carries a local offset (not `Z`); never guessed. Consecutive segments with the same value show one stamp.
- `transition` applies at the start of the segment (default `cut`).
- `focus`: normalized box (0–1, top-left origin) of the region to spotlight inside the 1080x1920 frame, that
  is, after the crop. A box measured on the whole frame (contact sheet) of a clip wider than 9:16 has to be converted,
  with `s = 0.5625 · height / width` (16:9: 0.316; 3:4: 0.75). With `cover`, `left = clamp(cropX − s/2, 0, 1 − s)`,
  `x' = (x − left) / s`, `w' = w / s`, `y` and `h` unchanged; with `blur`, `y' = (1 − s)/2 + s·y`,
  `h' = s·h`, `x` and `w` unchanged. In a weekly (16:9) frame
  a clip taller than 16:9 swaps the axes, with `s = 0.5625 · width / height` and `cropY` for `cropX`. The
  composition eases from the full frame into that box (never upscaling more than 2.2x) and draws a soft highlight
  around it. Used when the phone is brought close to the camera.
- `nupi: true` marks a segment where the Nupi app is on screen; it gets the same gentle, consistent treatment every
  time (focus + subtle highlight). No badge text unless the style sets `nupiChip`.
- `texts` (silent daily): on-screen cards with the user's own words, `from`/`to` in seconds of the output timeline.
  They must be in order, non-overlapping, inside the video and non-empty (`retention.mjs` refuses the plan otherwise).
  Each card shows in the caption style and place, fading in and out over 6 frames. A plan with `texts` and no
  `narration` is **silent**: no voice, no word captions, `voice` is ignored.
- `ambient: true`: the clip's own sound plays at full volume (narration should pause there).
  All clip sound fades over 3 frames at the segment's edges.
- `keepAudio: true`: the clip's own sound at 25% under the narration. In a silent plan every clip plays at 60% by
  default (ambient at 100%); `keepAudio: false` mutes one.
- `hook.text` is on screen from frame 0 for at least 1.5 s, inside the safe rectangle.
- `series` renders as a small quiet marker ("día 1"); `episode` is the day. Never a total, goal or countdown.
- `music.file` is relative to the project's `public/`; omitted when there is no track. `music.volume` is its
  level under speech and `ambient` shots; in gaps of 0.5 s or more it rises to twice that (+6 dB).
- Silent plans: `voice.mjs` makes nothing and exits 0; `--snap-only` moves internal cuts onto card starts with the
  same tolerances. Music, if any, stays at `music.volume` (no ducking: there is no narrator).
- Legacy narrated plans: after the voice is made, `voice.mjs` moves the cuts of a `daily` plan onto phrase or word starts (at most 0.25 s), so
  `to` values change; `node scripts/voice.mjs <projectDir> --snap-only` does only that. Shots with `focus`, `nupi` or
  `ambient` are never shortened.
- Safe rectangle for all text on 1080x1920: x 60–960, y 250–1500.

## work/retention.json (written by `scripts/retention.mjs`)
```json
{
  "score": 78,
  "sections": { "hook": 85, "pacing": 70, "voice": 80, "ending": 60 },
  "metrics": [{ "id": 5, "name": "Time to first cut", "value": 1.9, "unit": "s", "status": "warn", "good": "≤ 1.5 s", "fix": "Shorten the first shot." }],
  "curve": [{ "t": 0, "risk": 0.1 }],
  "duration": 32.4
}
```
Silent plans have a `text` section instead of `voice` (same 20% weight): metric 14 plus reading metrics 20 (each card
≥ 0.3 s per word + 0.4 s), 21 (≤ 15 chars/s), 22 (3–6 cards) and 23 (no card in the first 0.3 s under the hook); voice
metrics 11–13 are absent, 1 and 3 are `na`, and the duration range is 15–45 s.
`status`: `good | warn | fail | na`. `curve` samples predicted drop-off risk (0–1) every 0.5 s (high where no
visual event happens for long, where narration is silent, or a shot runs long). Metrics, ranges and weights come
from `docs/retention-research.md` section 7. A "visual event" is a cut, a transition, a label appearing, a focus
punch-in, a speed change, or the hook text; caption word pops do not count.

## Formats
`plan.format`: `"daily"` (default), `"explainer"` or `"weekly"`.
- `weekly`: the horizontal 1920x1080 YouTube video of a week, built in a project made by
  `node scripts/week.mjs projects/week-YYYY-WW projects/<day> [projects/<day>...]` (all day clips hard-linked with
  ids like `dia-1-07`, capture order, each with `day` and, when the day was scored, `bucket`, discards included).
  It behaves like a silent daily (`texts`, which may be `[]`); `retention.mjs` skips it. Text sits in the lower third
  inside x 96–1824, y 60–1020. `render.mjs` writes it to `out/short.mp4` too.
- `daily`: dense aesthetic montage of the day's clips, **silent**: the clips' real sound (plus music only if the
  project has a track) and `texts` cards built only from the user's own words. No AI narrator. Plans that still
  carry `narration` + `voice` are legacy and keep rendering with the narrator and captions from `voice.words`.
- `explainer`: the user explains something they do. Fewer, longer shots (2–6 s allowed, max shot 8 s), the user's
  own voice is the main audio (`keepAudio`/`ambient` semantics do not apply: clip audio plays at full volume), no AI
  narrator by default, and captions come from the clips' own speech: each segment may carry
  `words: [{ "text": "...", "start": 0.2, "end": 0.5 }]` with times relative to the segment's output start.
  `voice.mjs` fills them from `analysis.clips[].words` (whisper, clip time) and splits each segment at pauses of 0.4 s
  or more, and at sentence ends once a shot has run 2 s; segments with `focus`, `nupi` or `ambient` are not split. It can
  run again after any edit. Punch-in zooms alternate on each jump cut. Retention thresholds for
  pacing are relaxed for this format (see retention script).
