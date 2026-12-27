# Feature: agent pipeline
Objective: turn the editor into the staged agent pipeline of `docs/agent-pipeline.md`. Branch: `feat/agent-pipeline`.
Delivery: ask-on-risk, local commits only. Tests: `npm test` (Node). Engram mirror: pending (save refused by auto mode).

## Specs
- S1 Import keeps a non-9:16 portrait source (glasses 3:4) whole instead of cropping it, and clips are numbered in
  capture-time order (local time when the file carries it), filename order when there is no time.
- S2 Agent 1 only classifies: "Debe entender qué está pasando y qué es lo que quiere decir cada uno de los clips."
- S3 Agent 2: audio, transcript, and on talking-to-camera clips "debe cortar los silencios, cortar muletillas".
  Runs after agent 1. No blur step ("Quitemos el paso del difuminado").
- S4 Agent 3: "decide qué clips se descartan y clasifica cada uno con un score", picks the hook and winners.
  Discarded clips stay on disk for the weekly video.
- S5 Agent 4: one main video of the day, "más que todo cronológico", with freedom to reorder for story.
- S6 Agent 5: horizontal footage goes vertical "que tenga un point of view, que esté enfocando algo", and the
  horizontal version keeps working.
- S7 Agent 6: captions, time-of-day and highlight overlays, zooms, pans, transitions, small animations; visibly edited,
  not heavily produced; one visual identity across videos.
- S8 Agent 7: "deja al final, cuando el video, un archivo de texto con los títulos, descripciones y yo me encargo de
  publicarlos manualmente", plus hashtags and the thumbnail moment. Invent nothing. No platform APIs.
- S9 Weekly horizontal YouTube video from the week's footage, including discarded clips.

## Tasks
- [x] T1 import and order (S1), delegated, commit 81b41c9
- [x] T2 classifier and hook scorer, score and chronology checks (S2, S4, S5), delegated, commit 2506c2f
- [x] T3 filler cutting (S3), delegated, commit 93805fa
- [x] T4 publish package (S8), delegated, commit f9684f3
- [x] T5 reframing (S6), commit 7b14b29
- [x] T6 overlays and identity (S7), commit 7b14b29
- [x] T7 director orchestration, CLAUDE.md, plan schema (S2-S8), commit 8a1b2fd
- [x] T8 weekly video (S9), commit 7b14b29

## Log
- L1 (2026-12-26, voice): "Sí, empieza con todo el workflow."
- Earlier spoken requirements are quoted in the specs; the design draft is `docs/agent-pipeline.md`.
- T1-T4 run in parallel (disjoint files); each writer reads this document up to here.
- Not available: real glasses or iPhone footage. Bundling the Figtree font needs a download the user has not approved.
- Verification (independent): 5 blockers (reused or lost clip ids, week into a day folder, privacy gate dropped in the
  weekly, talking shots not cut in dailies), fixed in 97d27a3 and rechecked. `npm test` 21 tests pass.
- Open: nothing tried on real glasses or iPhone footage or with the agents on a real project; reframing is a static crop
  (no tracking, no Apple Vision); fillers whisper does not transcribe stay; Figtree not bundled; studio cannot create a
  weekly project from its UI. Risk: items 1 (clip ids) and 2 (studio allowlist runs score, publish and week).
