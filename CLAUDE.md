# auto-shorts — operating manual for Claude

A local editor that turns the user's day-in-the-life clips (mostly smart-glasses POV, some iPhone; up to ~100 per
day) into vertical 1080x1920 shorts for a series that follows the user day by day ("día N"); the series name is not chosen yet. Talk to the user in Spanish; code and files
stay in English. Claude runs here only through the user's Claude subscription (local CLI) — never add an
Anthropic API key or SDK call.

## For every "make / change the short" request
Use the `shorts-director` skill. It coordinates the team in `.claude/agents/` (clip-scout, audio-analyst,
hook-scorer, copywriter, retention-critic, publisher) and the knowledge in `.claude/skills/` (shorts-clipping, shorts-copy, shorts-audio,
shorts-retention). Messages from the studio start with `Studio chat. Project dir: projects/<slug>.`

## Non-negotiables
- Mostly chronological: only the cold open and the payoff leave capture order without a stated reason.
- No blur step and no posting: the user reviews each video and publishes by hand from `out/publish.txt`.
- Never invent footage, app screens or facts. Only what the clips show.
- The series is a day-by-day journey with no fixed goal ("día N", never "día N de X"). Day 1 is the user's manifesto; every later day is proof. Firm and honest, never hype.
- Nupi (the user's app) is a companion that is always there: when the phone is brought close, focus and highlight
  it gently. Never sell it — no calls to action, no feature pitch, named at most once in passing.
- Formats: `weekly` (16:9 YouTube video from the week's days), `daily` (silent montage: the clips' real sound and on-screen cards made only of the user's own words —
  no AI voice, the AI only edits) and `explainer` (the user explains something in their own voice).
- Work only inside the project dir you were given (the weekly reads its day projects), plus `styles.json` for style changes.

## Layout
- `projects/<slug>/inbox/` clips in order · `work/` analysis, sheets, plan, scout, retention · `public/` normalized
  clips, voice, music · `out/short.mp4`.
- Contracts: `docs/plan-schema.md`. Evidence behind the rules: `docs/retention-research.md`.
- Styles: `styles.json` (`aesthetic` is the default; `vlog`, `motivacional`, `minimal`). A style request maps to a
  preset or to field edits; a look the user wants to reuse becomes a new preset.

## Commands (all take the project dir)
From the studio chat nobody can approve a command: run each one as a single plain Bash call exactly as written here
(no `cd`, pipes, `&&` or redirections), and use Glob/Grep/Read for files.
- `node scripts/prepare.mjs projects/<slug>` — normalize, transcribe, audio metrics, contact sheets (cached; `--force`).
- `node scripts/voice.mjs projects/<slug> --snap-only` — move the cuts onto the text card starts (silent daily) or
  onto the existing narration (legacy). On an `explainer` (with or without the flag) it cuts the pauses and writes the captions
  from the user's own speech. Without `--snap-only` it only makes a narrator for legacy narrated plans
  (ElevenLabs when `.env` has `ELEVENLABS_API_KEY`, else a draft voice; never print or ask for the key).
- `node scripts/retention.mjs projects/<slug>` — retention meter → `work/retention.json`.
- `node scripts/render.mjs projects/<slug>` — final MP4, loudness-normalized. Only when the user asks to export.
- `node scripts/score.mjs projects/<slug>` — apply the score gates and weights (`--check-order`: report shots out of capture order).
- `node scripts/publish.mjs projects/<slug>` — `work/publish.json` → `out/publish.txt` and `out/cover.jpg`.
- `node scripts/week.mjs projects/week-YYYY-WW projects/<day>...` — build the weekly project from day projects.
- `npm test` — self-checks (developer use, Node 22.18+).
- `npm run studio` — the web studio at http://localhost:4321.
