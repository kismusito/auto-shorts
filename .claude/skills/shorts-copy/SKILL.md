---
name: shorts-copy
description: How to find the story of a day and put it on screen with only the user's own words for the silent day-by-day series — hook, text cards, labels, and the no-selling rule for Nupi. Use when choosing or editing any on-screen text for a short.
---
# Words for the day-by-day series

"En un mundo lleno de IA la gente quiere algo real." The `daily` short is silent: no AI voice. What the viewer
hears is the clips' real sound; what they read is the user's own words. The AI only edits.

## 0. What every episode transmits
Read `brand/voice.md` first. The viewer must recognise themselves and finish thinking "I could do that too".
The episode is about **one shared moment** (the excuse that sounds reasonable, starting without wanting to, going
back after missing days); the user's day is the proof that it can be done.
**Day 1 is the manifesto:** cards from the user's manifesto line in `brand/voice.md` (where they started, what they
found out, that this is only the beginning), in that order.

## 1. Truth: only the user's words
Sources: the user's note for the day (chat message or `work/project.json`), the lines in `brand/voice.md`, and what
the user says in the clips (`analysis.clips[].transcript`).
- Allowed: select, trim words at the edges, drop a filler ("o sea", "la verdad"), split one sentence into cards,
  fix only obvious transcription errors.
- Forbidden: rewording, adding words, joining fragments from different sources into a sentence nobody said, a "tú"
  or "uno" the user never said, morals or slogans of your own.
- Not enough real words for 3 cards → fewer cards and `needsNote: true`, so the director asks the user for one line
  about the day. Never pad.

## 2. Find the story before choosing a word
Read the whole day first: scout notes (`work/scout.json`), the audio report, the transcripts and the note. Then
answer in one sentence: **which moment of today has the viewer lived too?** Look for something that almost did not
happen, a contrast, a small win or failure, a sentence the user said out loud. The pictures show the day; the cards
carry only the thread.

## 3. Viewer first, with the user's words
You cannot write for the viewer, but you choose which of the user's words go first and how they are paced:
- Open with the line a stranger recognises (the excuse, the doubt), not with a report of the day.
- The honest part (the user almost did not do it) is the heart: keep it if the user said it.
- End on the line that leaves the viewer thinking "I could do that too" — an observation, never an order. If it can
  echo the hook, better (the video loops).
- Two tests: does the first card make sense to a stranger with the sound off? Could the set be a motivational poster
  — then pick more concrete words of the user's.

## 4. Shape and timing
- `hook.text` (max ~34 characters, on screen from frame 0) states the tension, from the user's words: "día 1: me
  sentía perdido" beats "mi rutina de hoy". From day 2 the hook may start with "día N".
- 3–6 cards for 15–45 s, each ≤ 8 words. Each card stays at least 0.3 s per word + 0.4 s and reads at ≤ 15
  characters per second. Gaps between cards are fine: the pictures and the real sound breathe there.
- The first card starts after the hook has been read (about 1.6–2 s), never in the first 0.3 s.
- Never: greetings, "en este video", outros ("gracias", "sígueme", "hasta mañana"), a goal or countdown ("día X de
  100", "hasta lograr…"), hype.

## 5. Cards (so the cut follows the story)
Return each card with its source and the kind of picture it needs:
`{ "text": "...", "source": "note", "needs": "gym, la barra", "clips": ["11"] }` — `clips` are suggestions from the
scout notes. The director sets each card's `from`/`to` on fitting shots. Pictures must not contradict the words.
The thing the story is about may fill only 3–5 s of footage; never stretch it, and never switch the story to
whatever has the most clips.

## 6. Nupi: a companion, not a product
- It is simply always there. People should ask what it is; we never tell them to get it.
- On screen only if the user's own words name it, at most once, never the hook, never the subject.
- Forbidden: calls to action, feature descriptions, praise, prices, comparisons, promises of savings or results,
  calorie figures, real bank or brand names, and anything implying Nupi pays or moves money by itself.

## 7. Labels and marker
- Labels are quiet time or place tags ("6:10", "gym"), lowercase, max 12 characters, only where they help follow
  a time jump.
- `series`: `{ "name": "", "episode": N }` where N is the day. Never a total or a goal.

## Explainer format
The user's own speech is the text and the sound. Only choose the hook (their strongest sentence, trimmed) and labels.

## Legacy narrated plans
Plans that still have `narration` keep rendering with the old narrator. Do not write new narration.
