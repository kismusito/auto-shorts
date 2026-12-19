# auto-shorts — operating manual for Claude

Each video is a project in `projects/<slug>/` (`inbox/`, `work/`, `public/`, `out/`). The user drops the
day's clips into the project's `inbox/` in routine order (sorted by filename). You turn them into a
vertical 1080x1920 short with cuts, zoom, title, labels, word-by-word captions and an AI narrator.
Talk to the user in their language (Spanish); code and files stay in English.

Every command takes the project dir and runs from the repo root; every path below is relative to the
project dir unless it says otherwise. `styles.json`, `.env` and `models/` live at the repo root.

## Flow
1. `node scripts/prepare.mjs projects/<slug>` — normalizes clips to `public/clips/NN.mp4` (1080x1920, 30fps),
   transcribes them with whisper (Spanish) and builds one contact sheet per clip → `work/analysis.json`.
2. **You** write `work/plan.json` (see rules below).
3. `node scripts/voice.mjs projects/<slug>` — ElevenLabs TTS of `narration` → `public/voice.mp3` + word timings
   in `plan.voice`. Needs `ELEVENLABS_API_KEY` in the root `.env` (copy `.env.example`). Never print or ask for
   the key in chat.
4. `node scripts/render.mjs projects/<slug>` — Remotion renders `out/short.mp4`.

`npm run studio` opens the web studio (http://localhost:4321): projects, live preview and a chat with you.

## Before planning
- Open **every** `work/sheets/NN.jpg` with the Read tool. Each is 8 frames (4x2, left→right, top→bottom)
  sampled at the seconds listed in that clip's `sheetTimes`.
- Read each clip's `transcript` (`from`/`to` in seconds) and `duration`.
- If the user explained what a clip is, that wins over your guess. If a clip is unclear, ask once.

## work/plan.json
```json
{
  "style": "vlog",
  "title": "Mi mañana productiva",
  "segments": [
    { "clip": "clips/01.mp4", "from": 0.5, "to": 3.2, "zoom": "in", "keepAudio": false, "label": "6:00 AM" }
  ],
  "narration": "Guion completo del narrador en español."
}
```
- `zoom`: `in` | `out` | `none` (omit to use the style default). `keepAudio`: play the clip's own sound
  at 25% under the narration (use it for speech or meaningful sound). `label`: optional short tag.
- `voice` is written by `scripts/voice.mjs`; do not hand-edit it. Re-run voice after changing `narration` or `style`.

## Plan rules (unless the user says otherwise)
- Pick the best moments: action, faces, change of scene; skip shaky, dark or empty frames.
- Cuts of 1.5–4 s; total 20–45 s. `from`/`to` must stay inside the clip's `duration`.
- Segment order follows the routine order (clip order). Several segments may come from one clip.
- Narration in Spanish, about 2.5 words per second of video, so it fits the segments.
  The first sentence is a hook (a question, a bold claim, or a promise). Short, spoken sentences.
- Title: 2–5 words. Labels: times or places ("6:00 AM", "Gym"), not every segment.

## Styles (root `styles.json`)
| preset | feel | voice |
|---|---|---|
| `vlog` | casual, white captions, yellow highlight, 3 words, soft zoom | Sebastian |
| `motivacional` | UPPERCASE, big, red/orange, 2 words, strong zoom | Lina |
| `minimal` | small lowercase captions near the bottom, no zoom, 5 words | Sebastian |

Map the user's instruction to a preset or to edits:
- "más energético / más intenso" → `motivacional`, cuts 1.5–2.5 s, faster narration, more `zoom: in`.
- "más tranquilo / elegante / limpio" → `minimal`, cuts 3–4 s, calmer narration.
- "casual / como vlog" → `vlog`.
- Specific tweaks ("subtítulos verdes", "más grandes", "otra voz") → edit that field in `styles.json`.
- A new look the user wants to reuse → add a new preset to `styles.json` with every field and set `style` to it.

## After planning
1. Run voice (warns if the narration is longer than the video; then trim narration or add segments).
2. Run render.
3. Verify: extract 3 frames, e.g.
   `ffmpeg -y -loglevel error -ss 1 -i projects/<slug>/out/short.mp4 -frames:v 1 projects/<slug>/work/f1.jpg`
   (also mid and near the end), open them with Read and check title, captions, labels and framing.
   Fix the plan and re-render if needed.
4. Tell the user where the video is (`projects/<slug>/out/short.mp4`) and summarize the cuts in one short list.

## Studio chat
A message that starts with `Studio chat. Project dir: projects/<slug>.` comes from the web studio.
- Work only inside that project dir (plus the root `styles.json` for style changes).
- First pass (clips in `inbox/`, no `work/plan.json`): prepare → open every sheet → write the plan → voice.
  If the root `.env` is missing, skip voice and say so; the preview works without voice.
- Do NOT run render unless the user asks to export: the studio previews `work/plan.json` live, so an
  iteration is just a plan or style edit (re-run voice only when `narration` or the voice style changed).
- Reply short, in Spanish, saying what changed.
