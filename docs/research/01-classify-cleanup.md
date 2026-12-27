# Agents 1 and 2: Classifier and Cleanup

Checked 2026-12-26. Target: this Mac (M4 Pro, 24 GB, macOS 27). Licence and activity figures come from the GitHub API (last push date). Nothing was installed or benchmarked, so all speed and quality expectations are **unverified**.

## Recommendation in short

1. **Classifier**: extend the existing `clip-scout` agent. No new tool or model.
2. **Transcription**: keep whisper.cpp, try a larger model, and find fillers from audio as well as text.
3. **Faces and plates**: EgoBlur plus YuNet as a union, padded over time, followed by a mandatory human review sheet.
4. **Screens and text**: Apple Vision OCR in a small Swift CLI.
5. **Order**: transcribe all clips, but blur only the ranges the short actually uses (plus handles). This is far cheaper than blurring about 100 clips a day. It is still automatic, as a step before render.

## Already in the repo

- `scripts/prepare.mjs`: normalize, camera, shake, duplicates, loudness, `silencedetect` (-35 dB, 0.4 s), contact sheets, whisper.cpp word timestamps (`ggml-small.bin`, `-l es`).
- `scripts/snap.mjs` `cutSpeech`: splits explainer segments at pauses of 0.4 s or more and writes captions. Filler removal belongs here.
- `clip-scout` and `audio-analyst` agents already return most classifier fields.

## Agent 1: Classifier

**Practice**: deterministic facts come from scripts, meaning comes from the model, and the model only labels. It picks no moments for the edit and writes no copy. Run batches of about 10 clips in parallel, as `clip-scout` does. Feed it the sheet and the transcript, and require `unsure` instead of guesses. For talking or fast-changing clips, add more frames rather than a video model.

| Option | Licence, last push | What we would take | Verdict |
|---|---|---|---|
| `clip-scout` + Claude Code reading sheets | in repo | everything | **Use** |
| [mlx-vlm](https://github.com/Neywa-Labs/mlx-vlm) + [Qwen3-VL](https://github.com/QwenLM/Qwen3-VL) | MIT, 2026-12-24; Apache-2.0, 2026-01-30 | local captions, raw faces stay on the Mac | Fallback only if privacy requires it |
| [ml-fastvlm](https://github.com/apple-aiml-research/ml-fastvlm) | custom code and model licences, 2026-09-11 | fast local captions | Skip, licence needs reading |
| [PySceneDetect](https://github.com/Breakthrough/PySceneDetect), [TransNetV2](https://github.com/soCzech/TransNetV2) | BSD-3, 2026-12-23; MIT, 2023-12-04 | shot splits | Skip: clips are single takes (assumption) |

**Tradeoff**: classification sends contact-sheet frames to Claude before anything is blurred. If that is unacceptable, run the face pass on the sheets first (cheap, a few hundred stills) or use a local VLM.

**Input**: `{ "projectDir": "projects/x", "clips": ["07","08"] }` plus `work/analysis.json` and the sheets.

**Output** (`work/classify.json`, per clip):
```json
{ "id": "07", "type": "pov | talking_to_camera | screen | ambient",
  "what": "manos sirviendo café", "meaning": "arranque de la mañana", "activity": "cocina",
  "block": "mañana", "people": "none | background | interacting",
  "speech": "none | to_camera | conversation | background",
  "sensitive": ["face", "plate", "screen", "document", "minor", "home_address"],
  "quality": 4, "confidence": "alta | media | baja", "unsure": null }
```
`type` routes the clip: only `talking_to_camera` gets filler removal. `sensitive` is a hint; detectors still run on every used clip.

## Agent 2: Cleanup

### Transcription and fillers

Whisper tends to drop fillers. Priming it with `--prompt` helps inconsistently and can cause hallucinated words ([study](https://arxiv.org/pdf/2506.04076), [community thread](https://huggingface.co/spaces/openai/whisper/discussions/30)). Spanish-specific behaviour is **unverified**.

| Tool | Licence, last push | Notes |
|---|---|---|
| [whisper.cpp](https://github.com/ggml-org/whisper.cpp) | MIT, 2026-12-11 | Installed. CLI has `--prompt`, `--carry-initial-prompt`, `--dtw`, `--vad` (confirmed in local `--help`) |
| [parakeet-mlx](https://github.com/senstella/parakeet-mlx) + [Parakeet v3](https://huggingface.co/nvidia/parakeet-tdt-0.6b-v3) | Apache-2.0 code, CC-BY-4.0 model, 2026-12-25 | Spanish, word timestamps. Filler retention undocumented: test it |
| [CrisperWhisper 2.0](https://github.com/nyrahealth/CrisperWhisper) | MIT code, **non-commercial weights**, 2026-12-14 | Built for verbatim. Vendor-reported ten-language disfluency F1 87.8; the eight non-English/German sets are synthetic. Spanish figure **unverified**. Its [licence](https://huggingface.co/nyralabs/CrisperWhisper2.0_large/blob/main/LICENSE.md) likely excludes monetized or product-promoting videos |
| [yap](https://github.com/finnvoor/yap) (Apple SpeechAnalyzer) | CC0, 2026-11-21 | Word timestamps, on-device. Filler retention **unverified** |
| [WhisperX](https://github.com/m-bain/whisperX) | BSD-2, 2026-12-24 | Forced alignment; heavy Python stack |
| [whisper-timestamped](https://github.com/linto-ai/whisper-timestamped), [stable-ts](https://github.com/jianfch/stable-ts) | AGPL-3.0; MIT but **archived** | Skip |
| [silero-vad](https://github.com/snakers4/silero-vad) | MIT, 2026-11-26 | Speech regions independent of the transcript |
| [auto-editor](https://github.com/WyattBlue/auto-editor) | Unlicense, 2026-12-27 | Loudness/motion cutting only, no fillers. Already covered by our code |
| [TEN VAD](https://github.com/TEN-framework/ten-vad) | Apache-2.0 **with non-compete conditions** | Skip |

**Choice**, in this order:
1. Record 5 real clips, count fillers by hand, and compare: current `small`, `large-v3-turbo` with a Spanish filler prompt, Parakeet, yap. Pick by filler recall and timing error.
2. Whatever wins, add **gap detection**: speech reported by VAD (start with whisper.cpp `--vad`) with no transcribed word over it is a probable "eh/mmm". Check against word-timestamp drift, which `tighten()` already compensates.
3. Two filler tiers. Auto-cut: `eh, em, mm, ah` and immediate repeats or false starts. Context-dependent, decided by Claude from the timed words: `este, o sea, pues, bueno, entonces, como, digamos, tipo, ¿no?, ¿sí?`. "Este video" must survive.
4. Cut between words with about 80 to 150 ms of padding, keep about 150 ms of breathing pause, use the existing 3-frame audio fades, and alternate punch-in on jump cuts (already done). These numbers are starting points, not sourced.

Never cut automatically inside a daily-format card quote: the series requires the user's own words.

### Faces, people, plates

| Tool | Licence, last push | Take | Caveat |
|---|---|---|---|
| [EgoBlur](https://github.com/facebookresearch/EgoBlur) | Apache-2.0, 2026-11-14 | face and plate detectors trained for head-worn cameras; README lists macOS 14/15 | Device picker is **CUDA or CPU only** (`gen2/script/utils.py`), so no MPS without patching. About 104M parameters, about 400 MB per model. [Download](https://www.projectaria.com/tools/egoblur) requires email and licence acceptance (the user's call) |
| [YuNet](https://github.com/opencv/opencv_zoo/tree/main/models/face_detection_yunet) | Apache-2.0 repo, 2026-10-20 | very light second detector, every frame | Faces about 10 to 300 px only: large talking-head faces need downscaling |
| [deface](https://github.com/ORB-HD/deface) | MIT, **archived** (2024-10) | ellipse blur, mosaic, `--keep-audio` design; threshold 0.2 default | Per-frame, no tracking, unmaintained |
| Apple [Vision](https://developer.apple.com/documentation/vision) face/person detection | macOS built-in | free, fast third detector or person masks | Recall on our footage **unverified** |
| [InsightFace/SCRFD](https://github.com/deepinsight/insightface) | MIT code, **models non-commercial** | face embeddings to exempt the user | Licence blocks the models |
| [ultralytics](https://github.com/ultralytics/ultralytics), [yolo-face](https://github.com/akanametov/yolo-face) | AGPL-3.0; GPL-3.0 | none | Avoid copyleft |
| [open-image-models](https://github.com/ankandrew/open-image-models) | MIT, 2026-07-27 | light plate detector | Training-lineage licence **unverified** |
| [roboflow/trackers](https://github.com/roboflow/trackers), [norfair](https://github.com/tryolabs/norfair), [ByteTrack](https://github.com/FoundationVision/ByteTrack) | Apache-2.0 (2026-12-22); BSD-3 (2025-04); MIT (2024-06) | multi-object tracking | Optional |
| [understand-ai/anonymizer](https://github.com/understand-ai/anonymizer) | Apache-2.0, **archived** | none | Dead |

**Choice**: EgoBlur ∪ YuNet, both at low thresholds (a false blur is cheap, a missed face is not). EgoBlur's camera-RGB default of 0.67 is tuned for Aria: lower it. Gen1 versus Gen2 is meant to match Aria hardware; Meta Ray-Ban and iPhone match neither, so test both. Then link boxes by overlap, fill gaps, extend each track about 0.5 s forwards **and backwards**, dilate boxes about 1.3x, and blur with ffmpeg or OpenCV. A short IoU linker is enough; add `trackers` only if it fails.

**Who not to blur**: on talking-to-camera clips, exempt the largest, central, persistent face. Never exempt by size alone on POV clips.

**Output**: write `public/clips-clean/<id>.mp4`, never overwrite `inbox/` or the originals.

### Screens, documents, private text

Use Vision [`RecognizeTextRequest`](https://developer.apple.com/documentation/vision/recognizetextrequest) from a small Swift CLI (Spanish support: query `supportedRecognitionLanguages` at runtime). Sample about 2 fps, and match emails, phones, IDs, card and account numbers, money and addresses with a few regexes. [Presidio](https://github.com/data-privacy-stack/presidio) (MIT, 2026-12-24) is the heavier option if names matter. Default: blur any phone or monitor showing text, except an allowed region.

**Nupi shows money, tasks and body data.** The project highlights that screen, so it needs an explicit rule: a demo account, or OCR-blur of amounts and names inside the highlight.

Also scan the transcript for spoken names, numbers and addresses, and mute those spans and their captions. Bystander conversations should be muted by default.

### Contract

**Input**: `{ "id": "07", "file": "clips/07.mp4", "type": "talking_to_camera", "ranges": [{"from":1.0,"to":6.5}], "allow": ["self_face","nupi_screen"] }`

**Output** (`work/cleanup.json`, per clip):
```json
{ "id": "07", "cleanFile": "clips-clean/07.mp4",
  "words": [{ "text": "eh", "start": 2.10, "end": 2.34, "kind": "word | filler | gap" }],
  "cuts": [{ "from": 2.05, "to": 2.40, "reason": "filler | silence | repeat", "auto": true }],
  "blurs": [{ "kind": "face | plate | screen | text", "track": 1, "from": 0.0, "to": 6.5, "minScore": 0.31, "boxes": "work/blur/07.json" }],
  "mute": [{ "from": 4.0, "to": 4.8, "reason": "phone number" }],
  "review": { "sheet": "work/blur/07.jpg", "needsHuman": true, "why": "low-score track, gap of 12 frames" } }
```

## Pitfalls

- **Recall is never 100%.** Motion blur, profiles, partial or small faces, reflections, night, and printed or on-screen faces all miss. The EgoBlur [paper](https://arxiv.org/abs/2308.13093) reports over 90% recall on its benchmarks, on other footage. Require a human review sheet before export.
- Detect on the **final crop and frame rate** that will render, and re-run when ranges change. Horizontal clips keep a different frame.
- `focus` punch-ins enlarge up to 2.2x: faces that looked anonymous become legible. Blur before zoom, with enough strength (solid or coarse mosaic beats light blur).
- Stabilisation and crops move boxes: blur the normalized clip, not the source.
- Cache blur by clip and range, or 100 clips a day will re-encode repeatedly.
- Blurring a face does not remove identity: voice, name, tattoo, uniform, house number, location.

## Privacy law (basics, not legal advice)

- EU: publishing identifiable people online to an unrestricted audience falls outside the household exemption (CJEU [Buivids C-345/17](https://fra.europa.eu/en/caselaw-reference/cjeu-case-c-34517-judgment)). Journalistic or expressive grounds may apply but are a case-by-case judgment.
- Spain, [LO 1/1982](https://www.boe.es/buscar/act.php?id=BOE-A-1982-11196): art. 7.5 protects image in private life; art. 8.2.c allows merely accessory appearance in public events. That is narrow.
- Colombia, [Ley 1581 de 2012](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=49981): identifiable images are treated as personal data requiring prior, express, informed authorization, with a domestic exception (read via secondary summaries, verify).
- Practical default: blur everyone who has not agreed, always blur minors, mute others' conversations, avoid filming in private places, and offer takedown. Which law applies depends on where the user films and publishes (not established).

## Not verified

Read only through search summaries, not the page itself: the Whisper prompt study and thread, the EgoBlur paper recall figure, Buivids, the Apple Vision docs and Ley 1581. No tool was run. Filler retention for Spanish on every engine, EgoBlur CPU speed and recall on Meta glasses footage, Apple Vision recall, and EgoBlur Gen2 weight terms beyond the Apache-2.0 statement (there is also a separate model agreement) all need testing or reading before adoption. A 20-clip hand-labelled set would settle most of it.
