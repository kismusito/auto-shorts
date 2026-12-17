# auto-shorts

## Objective
Turn the day's routine clips (dropped in order into `inbox/`) into a vertical 1080x1920 short with cuts, animations, word-by-word captions and an AI narrator, following a style the user names in chat.

## Flow
1. `npm run prepare-clips` — normalize clips to 1080x1920/30fps, transcribe (whisper-cli, Spanish), build one contact sheet per clip → `work/analysis.json`.
2. Claude reads the analysis + contact sheets + user's instructions and writes `work/plan.json` (segments, narration, overlays, style).
3. `npm run voice` — ElevenLabs TTS with timestamps → `public/voice.mp3` + word timings into the plan.
4. `npm run render` — Remotion renders `out/short.mp4`.

## Constraints
- Voice: ElevenLabs API, key in `.env` (`ELEVENLABS_API_KEY`), never in chat or git. Without a key the render still works, silent narration.
- Default voices: Sebastian `bnes5tb6xZ5GxqUjhUSq`, Lina `yfUfwZTRubVrsUZWqzwp`.
- Whisper model: `models/ggml-small.bin`.
- Remotion 4.0.549 (npm min-release-age blocks newer).
- Delivery strategy: ask-on-risk. Forecast ~450 authored lines.

## Tasks
- [x] T1 Scaffold + ingest script (`scripts/prepare.mjs`) — route: delegated (2+ non-trivial files)
- [x] T2 Remotion composition: cuts, zoom, captions, title, overlays, styles — route: delegated
- [x] T3 Voice script (`scripts/voice.mjs`) + `CLAUDE.md` workflow — route: delegated
- [x] T4 End-to-end test with synthetic clips — route: inline

## Acceptance
- Synthetic clips in `inbox/` → `out/short.mp4` 1080x1920 with captions and title.
- Changing `style` in the plan changes captions/colors/voice.

## Progress
- T1-T3 written by delegated writer; tsc clean; voice.mjs exits 1 with clear message without key.
- T4: Spanish `say` clips -> whisper transcribed correctly; vlog render 1080x1920 6.8s with title, labels, highlighted captions, progress bar (frames inspected).
- Deviations: no drawtext in local ffmpeg (sheet times in `sheetTimes`); last segment freezes if narration is longer.
- Pending: live ElevenLabs call untested (no key yet). Engram mirror pending (auto mode could not save).

## Next step
User adds `.env` key, drops real clips, asks for a style.
