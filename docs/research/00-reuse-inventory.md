# Reuse inventory for the 8-stage agent pipeline

Read-only survey of the current repo. `path:line` points at the starting point of each item.

## Summary

The repo is a solid engine for one stage chain: ingest → scout → cards → plan → Remotion render, for **one vertical
daily per project folder**. Stages 3, 4 and 6 are mostly there; 1, 2 and 5 are partial; 7 and 8 do not exist.

## 1. Classifier

**Reuse**
- Camera (iPhone/glasses/unknown) `scripts/prepare.mjs:45`; rotation-aware orientation `:117`; recording time `:163`.
- Per-clip metrics: duration, shake, exposure, loudness, silences, hashes, duplicates, contact sheet `:87`, `:110-167`.
- `clip-scout` returns content, time block, quality, phoneClose, nupi, skip `.claude/agents/clip-scout.md:16-40`.
- Parallel batches of ~10 clips `.claude/skills/shorts-director/SKILL.md:27`.

**Missing:** a category/route field (POV, talking-to-camera, screen, b-roll, horizontal/vertical intent), a persisted
schema for `scout.json` (not in `docs/plan-schema.md`), and face/person presence.

**Conflicts:** format (`daily`/`explainer`) is chosen per project (`studio/server.mjs:31`, director `SKILL.md:31`),
not per clip.

## 2. Cleanup

**Reuse**
- HDR → BT.709, bounded auto-exposure, conditional stabilisation `scripts/prepare.mjs:56`, `:121-139`.
- Spanish word-level transcription (whisper-cli, `ggml-small`) `prepare.mjs:16`; sentences `:33`.
- Silence detection (−35 dB, 0.4 s) `prepare.mjs:151`; pause/sentence jump cuts and caption timing
  `scripts/snap.mjs:50` (`tighten`), `:76` (`cutSpeech`).
- Audio fades `src/Clip.tsx:42`; final two-pass loudnorm `scripts/render.mjs:25-35`.
- `audio-analyst` flags clipped/windy clips and sentences `.claude/agents/audio-analyst.md:22-24`.

**Missing**
- Audio denoise/wind reduction (only mute-or-keep, `shorts-audio/SKILL.md:13`).
- Filler-word cutting: no code; only an instruction to agents.
- Face, plate, screen and document detection and blur: nothing. The only blur is the background fill
  (`src/Clip.tsx:64`).
- Silence cutting applies only to `explainer`; daily clips are not cleaned.

**Conflicts:** readable bank/brand names are handled by skipping the moment, not blurring
(`shorts-clipping/SKILL.md:48`). Cleanup today is non-destructive metadata plus a normalized copy; a blur stage must
write a new media file (keep the original) before any later stage or publishing reads it.

## 3. Hook / scoring / discard

**Reuse**
- Scout `quality`, `aesthetic`, `moments`, `skip` `clip-scout.md:34-40`; discard rules `shorts-clipping/SKILL.md:12-13`.
- Retention meter (hook 40%, pacing 30%, text 20%, ending 10%) `scripts/retention.mjs:9`, `analyze()` `:24`; risk
  curve `:201`; UI `studio/ui/src/Retention.tsx`.
- `copywriter` hook from the user's words `.claude/agents/copywriter.md:25-34`; `retention-critic` `:10-25`.
- Evidence: `docs/retention-research.md`.

**Missing:** a per-clip combined score and ranking, a persisted keep/discard list with reasons, visual hook candidates.

**Conflicts:** hook text may only be the user's words (`shorts-copy/SKILL.md:17-25`); no hype (`CLAUDE.md:15`). The
meter scores a finished montage, not raw clips.

## 4. Day assembly

**Reuse**
- Plan contract (segments, texts, hook, series, music) `docs/plan-schema.md:34-92`; types `src/plan.ts:11-41`;
  validation `:47`; timeline `:63`.
- Director procedure `shorts-director/SKILL.md:24-34`; cut snapping `scripts/snap.mjs:14`.
- Live preview and iteration `studio/server.mjs:92`, `studio/ui/src/Timeline.tsx`.

**Missing:** chronological sort. Clip ids follow filename order (`prepare.mjs:181`, `:200`), not `recordedAt`, which
may be null or in another timezone. No multi-source merge (glasses + iPhone names interleave wrongly).

**Conflicts:** current rule is the opposite of "mostly chronological": story order, open on the most striking shot
(`shorts-clipping/SKILL.md:22-23`, `shorts-director/SKILL.md:31`). Target is 15–45 s (`retention.mjs:157`).

## 5. Smart reframing horizontal ↔ vertical

**Reuse**
- Horizontal sources keep the whole frame inside 1920x1080 `prepare.mjs:116-125`.
- `fit: cover|blur`, `cropX` `src/plan.ts:15-16`, `cropPosition()` `:116` (tested, `scripts/selftest.mjs:63-67`).
- Animated `focus` punch-in `src/Clip.tsx:8-16`; scout picks fit/cropX `clip-scout.md:36-37`.

**Missing:** subject/face tracking (`cropX` is one static value per segment); any vertical → horizontal path (needed
by stage 8).

**Conflicts:** vertical is hard-coded: `src/plan.ts:4-7` (W, H, SAFE), `src/Root.tsx:10-11`,
`studio/ui/src/Stage.tsx:66`, `studio/ui/src/styles.css:38`, `retention.mjs` safe-area check (`1920` literals), focus
conversion formulas in `docs/plan-schema.md:66-72`. Vertical sources are **cover-cropped at ingest**
(`prepare.mjs:125`), so non-9:16 pixels are lost before anyone can reframe.

## 6. Overlays, subtitles, zooms, transitions, brand

**Reuse**
- Captions and text cards `src/Captions.tsx:7`, `:18`; phrase-aware splitting `src/plan.ts:87`.
- Hook, day marker, label, title, vignette/grain, progress bar `src/Overlays.tsx:31-111`.
- Ken Burns, whip/flash/dip, Nupi spotlight `src/Clip.tsx:23-85`.
- Composition and music ducking `src/Short.tsx:12`, `src/plan.ts:119`.
- `styles.json` (`aesthetic` default), live-reloaded in studio `server.mjs:72-80`.

**Missing:** a single brand identity (no logo, bundled font, intro/outro or thumbnail template; fonts are system
fonts); speech subtitles inside a `daily`; voice over b-roll (`odd/tasks/auto-shorts.md:103`).

**Conflicts:** four presets and "a style request becomes a new preset" (`CLAUDE.md:26-27`) vs one identity.
`daily` shows cards only, no speech subtitles (`src/plan.ts:80`).

## 7. Publisher (TikTok, Reels, Shorts, metadata, thumbnail)

**Reuse:** final MP4 at −14 LUFS with faststart `scripts/render.mjs:30`; series/hook fields in the plan; voice profile
`brand/voice.md` and word rules in `shorts-copy` for titles and descriptions; contact sheets as thumbnail candidates.

**Missing:** everything else: metadata schema, thumbnail render, platform APIs/OAuth, scheduling, approval step,
publish log, per-platform variants.

**Conflicts**
- "Do not render unless the user asks" (`shorts-director/SKILL.md:22`) and the agent tool allowlist
  (`studio/server.mjs:23-28`) block unattended runs. Posting is outward-facing and should keep a human approval.
- Metadata must obey no-invention, no hype and no Nupi CTA (`CLAUDE.md:14-17`); "only the user's words" needs a
  decision for titles/descriptions/hashtags.
- Subscription-only rule (`CLAUDE.md:5-6`, env stripped at `server.mjs:108`): unattended runs must use the CLI.

## 8. Weekly long YouTube video

**Reuse:** each day's `analysis.json`, scout notes, transcripts and plan; `cutSpeech`; Remotion components; loudnorm.

**Missing:** week manifest, cross-project clip index, 16:9 composition and safe areas, long-form structure (chapters,
intro, description timestamps), long-form scoring.

**Conflicts**
- One folder = one day: episode assigned at creation (`server.mjs:312-314`); layout `CLAUDE.md:22-24`.
- "Work only inside the project dir" (`CLAUDE.md:20`, director `SKILL.md:8`).
- Clip ids (`01`, `02`…) collide across days; render takes one `--public-dir` (`render.mjs:17`).
- Retention meter and schema assume ≤ 60 s shorts; no weekly format in `FORMATS` (`server.mjs:31`).

## Cross-cutting rule changes needed

- `CLAUDE.md:3-4`: "vertical 1080x1920 shorts" only.
- `CLAUDE.md:18-19`: two formats, no AI voice (keep; decide how weekly fits).
- `docs/plan-schema.md`: needs aspect/canvas, classification, blur regions, discard reasons, publish metadata, week.
- Studio UI/server: one-project, one-short view; no pipeline status across stages.
- Ingest renumbering invalidates cache and plan references when a clip is inserted mid-list (`prepare.mjs:196`);
  chronological late uploads will hit this.

## Unfinished work in `odd/tasks/auto-shorts.md`

All checkboxes T1–T27 are done. Still open:
- Never tested on real footage: glasses/iPhone, HDR, Nupi focus, camera detection, real clip sound, speech
  (`:72`, `:86`, `:97`, `:102`).
- Live ElevenLabs untested (`:33`, `:72`); only relevant to legacy narrated plans.
- Not built: user's voice over b-roll; captions for speech inside a daily (`:103`).
- Native review deferred (`:65`, `:72`); Engram mirror noted pending (`:33`); series name pending (`:61`).

Third-party policy to keep for new reuse: MIT/Apache or ideas only, credited in `THIRD_PARTY.md`
(`odd/tasks/auto-shorts.md:77`).
