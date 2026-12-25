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

## Phase 2 — Studio (web UI), requested 2026-12-19
Objective: local web studio with projects, live preview, visible agent activity, and a chat to iterate on the video.
Decisions: agent = local `claude -p` (stream-json, resumed per project); preview = `@remotion/player`; server = Node http, no framework; UI = Vite + React.
- [x] T5 Multi-project layout: `projects/<slug>/{inbox,work,public,out}`; scripts take a project dir — route: delegated
- [x] T6 Studio server (`studio/server.mjs`): projects, upload, media, plan SSE, chat via claude CLI, render — route: delegated
- [x] T7 Studio UI (`studio/ui`): project list, player, timeline, activity feed, chat — route: delegated
- [x] T8 Browser check of the studio — route: inline
Forecast: ~700 authored lines (over the 400 heuristic; one coherent feature, no remote/PR, single commit per task group).

## Phase 3 — Viral day-in-the-life editor, requested 2026-12-19
Constraints: Claude runs ONLY through the user's Claude subscription via the local `claude` CLI (never an Anthropic API key; server strips ANTHROPIC_API_KEY from the child env). Up to ~100 short clips per day must fit one TikTok-length short. Attention must never drop.
- [x] T9 Research clipping / retention / virality strategies (read-only, sourced) — route: delegated explorer
- [x] T10 Scale ingest to ~100 clips: parallel + cached normalize, audio metrics (loudness, silence, speech), motion/scene score — route: delegated
- [x] T11 Skills + subagents: director (orchestrator), clip-scout, audio-analyst, copywriter, retention-critic — route: delegated
- [x] T12 Retention meter script + UI panel; richer animations (transitions, emphasis, pattern interrupts) — route: delegated
- [x] T13 End-to-end test with many synthetic clips through the studio chat — route: inline

### Phase 3 additions (user, 2026-12-19)
- Sources: most clips come from Meta smart glasses (POV, wide angle, shaky, hands and phone small in frame); some from the iPhone camera. Ingest must handle both (rotation, HEVC, mixed aspect ratios); record `source` type per clip when detectable from metadata.
- Nupi promotion: many clips show the user writing or doing something in the Nupi app. When Nupi is on screen the edit must give it the spotlight: punch-in/crop to the phone screen region (`focus` box per segment), a callout, and Nupi-aware narration. Never invent app screens. Brand references live in `~/Documents/nupi-ads` (see its PLAYBOOK.md); copy only a few reference images into `brand/nupi/` for the clip-scout.
- [x] T14 `focus` region support in plan + composition (animated punch-in, spotlight/callout), Nupi detection rules in clip-scout skill — route: delegated
- Nupi rule confirmed by user (2026-12-19): never invent anything. The user will bring the phone close to the camera; the editor only detects that moment, focuses (punch-in) and highlights the real footage. No generated or mocked app screens, no fabricated claims about the app.
- T9 done: research saved in `docs/retention-research.md` (sourced, evidence-tagged; thresholds are creator-practice heuristics).
- Series tone (user, 2026-12-19): NOT a challenge or goal chase. Aesthetic, calm, relatable "becoming better" diary. No countdown-to-goal framing, no hype narration. Episode number is a quiet marker, not a challenge counter. Default style must be an aesthetic one (soft, cinematic); pacing stays dense but gentle (cuts and motion, no aggressive effects). Series name pending.
- Nupi as companion, not an ad (user, 2026-12-19): the series is the user's own progress; Nupi just accompanies it. Copy rules: no call to action, no "descarga/link en bio/prueba", no feature pitch, no superlatives about the app, never the hook or the subject of the video. Nupi appears as a natural part of the routine: when the phone is brought close, a gentle punch-in and a subtle highlight; narration may name it at most once, in passing ("lo anoto en Nupi"), or not at all. Retention-critic flags any line that sounds like selling.
- Two formats (user, 2026-12-19): `daily` (aesthetic day montage, AI narrator) and `explainer` (user explains something they do; assumed: user's own voice with captions from their speech, jump cuts on silences). Contract in `docs/plan-schema.md`.
- T5–T7 done by delegated writer (tsc clean, curl checks, chat + resume verified, subscription-only env). T8 done inline: studio opened in browser, project list, player playback, chat history render, no console errors.
- Native review (RDD) deferred: user asked not to stop until finished; offer review of the branch at the end.
- T11 written inline by the parent while the engine writer ran (prose that depends on this conversation's decisions): `.claude/skills/{shorts-director,shorts-clipping,shorts-copy,shorts-audio,shorts-retention}`, `.claude/agents/{clip-scout,audio-analyst,copywriter,retention-critic}`, CLAUDE.md rewritten, `brand/nupi/ref-*.png` references. Not yet exercised end to end.
- Test footage: stock clips (Pexels/Pixabay/Mixkit/Coverr, free licences) into `projects/dia-1` and `projects/dia-2`; YouTube downloads declined (terms of service / copyright).
- Engine (T10, T12 meter+animations, T14 focus) done by delegated writer: 100-clip stress ingest 90 s (cached 0 s), draft `say` voice fallback, retention selftest passes, stress render 1080x1920 at −13.9 LUFS, frames inspected. Parent spot check: selftest + tsc re-run OK. UI retention panel still pending (T15).
- [x] T15 Studio: retention panel, team activity, add clips after plan, agent isolation, allowlist for retention script — route: delegated
- [x] T16 Build dia-1 and dia-2 through the studio chat (director + team end to end) — route: delegated verification + parent browser check
- T15/T16 done by delegated writer; parent browser check on restarted server: dia-1 loads with player, timeline, retention panel (90), chat history; no new console errors. Both days built through the studio chat: dia-1 296 s (93), dia-2 371 s (92), iteration 110 s (90). `fit: cover|blur` added for horizontal sources.
- Known gaps: live ElevenLabs untested (no key; draft `say` voice used); Nupi focus untested on real footage; glasses detection unverified; explainer format not run through chat; chat shows raw Markdown from older replies; director miscounted clips once (15 vs 14) and used a clip the scout marked skip; team view merges second scout wave; RDD review deferred at user's "no pares".
## Next step
User drops real glasses/iPhone clips into a new project, adds `.env` ElevenLabs key, iterates from the chat.

## Phase 4 — Learn from comparable projects, requested 2026-12-19
Repo: private `kismusito/auto-shorts`. Branch `feat/footage-quality`. Source survey: 15 projects; take ideas or MIT code with attribution, nothing from GPL/AGPL/noncommercial/unlicensed repos.
- [x] T17 Colour: HLG/PQ → BT.709 and bounded auto-exposure in `scripts/prepare.mjs` — route: delegated
- [x] T18 Cuts snap to narration phrase/word starts after voice synthesis — route: delegated
- [x] T19 Caption cards break on phrases, no orphan words — route: delegated
- [x] T20 `cropX` subject-aware cover crop for horizontal clips — route: delegated
- [x] T21 Shake score, cross-batch duplicates, gentle stabilisation for mild shake — route: delegated
- [x] T22 Clip-audio edge fades and music ducking — route: delegated
Checks: tsc, selftests for pure logic, dia-1 before/after, rendered frames inspected.
- Phase 4 evidence: tsc and `npm test` pass (parent re-ran); HLG/PQ output now bt709 (synthetic clips); dia-1 cuts on a word start 14→20 of 27, retention 93→93; walking clip shake 3.64→1.87; 100-clip ingest 130 s (old script same day: 130 s). Parent moved aesthetic captions to 0.70 so they clear the picture edge in blur shots, re-rendered dia-1 and inspected 6 frames.
- Open: real iPhone HDR and glasses footage, ducking with a real track, new scout fields through the studio chat; auto-exposure effect is barely visible.

## Phase 5 — Real, not AI: silent daily format (user, 2026-12-19)
User: "en un mundo lleno de IA la gente quiere algo real". Daily videos have no AI voice; on-screen text uses only the
user's own words; real clip sound plus music the user chooses; AI only edits.
Earlier the same day: series became a day-by-day journey ("día N", no goal), day 1 = manifesto (commits e8a6582, 996bcfd).
- [x] T23 Plan `texts` cards + silent render path (no voice, captions from cards, clip sound up) — route: delegated (multi-file)
- [x] T24 Copywriter returns cards cut only from the user's words; director/critic/skills follow the silent format — route: delegated
- [x] T25 Retention meter scores silent plans (reading speed, card timing) instead of voice metrics — route: delegated
Checks: tsc, `npm test` with new asserts, dia-1 rebuilt from the studio chat and rendered, frames inspected.
- Phase 5 evidence: tsc and `npm test` pass (parent re-ran); silent test plan scores 92, legacy dia-1 still 90; voice.mjs exits 0 on silent plans without network; rendered frames show hook, "día 1" marker and centered cards. Stock clips are silent, so real clip sound is untested.

## Phase 6 — Two formats: real clips, and sometimes the user talking (user, 2026-12-24)
User: "la idea es variar, entre clips reales principalmente y a veces yo hablando con mi voz."
- [x] T26 `voice.mjs` on an explainer cuts pauses and writes captions from the user's own speech (`cutSpeech` in `scripts/snap.mjs`) — route: inline
- [x] T27 Retention meter stops scoring the user's speech as a montage; studio wording for the spoken format — route: inline
Evidence: tsc and `npm test` pass. Tested with system-voice speech over stock clips and with synthetic sound under the daily, never with real footage.
Not built: the user's voice running over other clips (b-roll), and captions for speech inside a daily.
