---
name: shorts-audio
description: Audio decisions for a short — the clips' own sound as the soundtrack of the silent daily, ambient moments, music and loudness. Use when analysing clip audio or setting keepAudio, ambient or music in a plan.
---
# Audio

Inputs per clip in `work/analysis.json`: `transcript`, `words`, `audio.meanDb`, `audio.maxDb`, `audio.silences`.

The `daily` short is silent: no AI voice. Its soundtrack is the clips' real sound, which plays by default (60%).
- Prefer clips with real sound worth hearing when choosing between equal pictures.
- Ambient moments: pick 1–3 per episode of 0.8–1.5 s where the real sound is satisfying (coffee pouring, weights, keys, pen on paper, a door). Set `ambient: true` (100%).
  Good candidates are loud and clean (`maxDb` above −12, no speech in `transcript`).
- `keepAudio: false` mutes a clip: windy or distorted ones (`maxDb` at 0 with `meanDb` above −12 usually means clipping or wind), or speech that is not part of the story.
- Clips where the user speaks: use the line only if it is short and adds something; mark the segment `ambient: true` and keep the whole sentence (use `words` for exact in/out times). Their words may also become a text card.
- Music: only if the project has a track (`public/music.*`). It plays at `music.volume` (0.10–0.14) under the clips, with no ducking. Cut on the beat when the tempo is known (120 BPM = a cut every 0.5 or 1 s).
- If every chosen clip is silent and there is no music, the short is mute: say so. Never invent or generate sound.
- The final render is normalized to −14 LUFS; do not compensate volumes by hand.
- Legacy narrated plans only: `keepAudio: true` plays a clip at 25% under the narrator, the narrator stays silent at most 1.2 s outside ambient moments, music sits at least 7 LU under the voice, and `node scripts/voice.mjs <projectDir>` makes the voice (a draft system voice without an ElevenLabs key).
