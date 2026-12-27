# Agent pipeline: design draft (2026-12-26)

Implemented on `feat/agent-pipeline` (see `odd/tasks/agent-pipeline.md`), not yet tried on real footage. The flow comes from a voice conversation; confirm it before building.
Details, sources and unverified claims live in [research/](research/). The research predates the decisions below: its
blur and auto-publishing parts no longer apply.

## Flow

| # | Agent | Does | Starting point | Output |
|---|---|---|---|---|
| 1 | Classifier | What happens in each clip and what it means | extend `clip-scout` | `work/classify.json` |
| 2 | Cleanup | Audio, transcript, silences and fillers | `prepare.mjs`, `snap.mjs` | `work/cleanup.json` |
| 3 | Hook and scoring | Score, hook, keep / weekly / discard (never delete) | extend `clip-scout`, weights in a script | `work/scores.json` |
| 4 | Day assembly | Chronological, except cold open and payoff | `copywriter`, `shorts-director` | `work/assembly.json` |
| 5 | Reframing | Point of view per shot, vertical and horizontal | `cropX`, `fit`; add Apple Vision | `work/reframe.json` |
| 6 | Overlays and effects | Captions, clock, zooms, few transitions, one identity | `Overlays.tsx`, `Clip.tsx` | plan fields |
| 7 | Publish package | Titles, descriptions, hashtags, cover frame | new | `out/publish.txt`, `out/cover.jpg` |
| 8 | Weekly | 16:9 YouTube video from the week | new composition | `projects/week-YYYY-WW/` |

Agent 2 starts when agent 1 finishes. Agent 8 runs once a week.

## What the research changes

- **Glasses record vertical** (3:4, third-party sources). The hard case is the weekly 16:9 video, not the short.
  Record 3K and check one real file with `ffprobe` first.
- **`prepare.mjs` crops 3:4 to 9:16 on import**, losing width before anyone picks a framing. Fix before agent 5.
- **No experiment isolates what each effect adds to retention.** Keep effects few and test with own analytics.
- **Licences:** skip Ultralytics (AGPL) and CrisperWhisper weights (non-commercial). Remotion is free for individuals
  and companies of up to 3 people.

## Rules in the repo that this design changes

- Vertical-only is hard-coded (`CLAUDE.md`, `src/plan.ts`).
- "Order follows the story, not the clock" becomes "mostly chronological".
- One folder per day is not enough for the weekly video.
- Four style presets become one identity.
- "Render only when asked" blocks unattended runs.

## Suggested build order

1. Fix the import crop; add a chronological sort (check the capture time zone).
2. Agents 1 and 3 (mostly existing code).
3. Agent 2: transcript, silences and fillers.
4. Agents 4, 5 and 6.
5. Agent 7: the text file and cover frame.
6. Agent 8.

Steps 2 to 4 need real glasses and iPhone clips to be judged; nothing has been tried on real footage yet.

## Decisions

- **No blur step** (2026-12-26): nothing blurs people, plates or screens. The user reviews the video before posting.
- **Manual publishing** (2026-12-26): no platform APIs, accounts or third-party publisher. The pipeline ends with the
  video and a text file of titles and descriptions; the user posts them.
- **Titles and descriptions** may use words the user did not say, but invent nothing: no facts, claims or footage that
  the day does not show. On-screen cards stay the user's own words.

## Open decisions

1. Series name.
