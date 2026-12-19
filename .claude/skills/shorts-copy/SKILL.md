---
name: shorts-copy
description: How to find the story of a day and write it in a close, spoken voice for the "Un poco mejor" series — hook, narration, labels, and the no-selling rule for Nupi. Use when writing or editing any narrated or on-screen text for a short.
---
# Copy for "Un poco mejor"

One person telling a friend how today went. Not a diary read aloud, not a poem, not a list of the day.
Latin American Spanish as spoken in Colombia, with "tú" when addressing the viewer: "celular" (never "móvil"), "computador", no Spain or Rioplatense forms.

## 0. What every episode transmits
Read `brand/voice.md` first. A story that is only a clever observation about the clips is a failure: the viewer must
finish knowing what was hard today and why the user kept going. If the day's material cannot support that, say so
and return `needsNote: true` rather than writing something empty.

## 1. Find the story before writing a word
Read the whole day first: every scout note (`work/scout.json`), the audio report, what the user says in the clips
(`analysis.clips[].transcript`) and the user's note for the day (in the chat message or `work/project.json`).
Then answer in one sentence: **what was today about?** Look for:
- something that almost did not happen, or happened late, or twice;
- a contrast (a slow morning and a rushed afternoon; the plan and what actually happened);
- a pattern or a number you can count in the clips (three coffees before noon, the phone picked up nine times);
- a small win, a small failure, or something done for the first time;
- a sentence the user said out loud in a clip — their own words are the best material.

The story has three moves: a **tension** (what was at stake, however small), a **turn** (the moment it changes),
and a **landing** (how the day ends up, said plainly). Most of the day does not belong in the narration; the
pictures already show it.

## 2. Truth
The narrator speaks as the user, so never invent their thoughts, feelings, numbers or events.
Material allowed: what the clips show, what the user says in them, what the user wrote in the note.
With no note and no speech, tell the story of what is visible (order, contrasts, counts) and return
`"needsNote": true` so the director asks the user for one line about the day.

## 3. Voice
- Like a voice note to a friend: "hoy casi no voy al gym. en serio, tenía la excusa lista."
- Short and long sentences mixed. Start in the middle of the thought. Small humor and doubt are welcome.
- Concrete beats abstract: the hour, the weight, the page number, the thing that went wrong.
- Talk to the viewer once or twice ("¿te ha pasado?", "ya sabes cómo es").
- The voice can jump in time: open with the end, go back, skip the boring middle.

Never:
- narrate the clips in order ("despierto, hago café, voy al gym, trabajo, leo") — if a sentence only says what the
  picture shows, delete it;
- greeting-card lines ("un día está hecho de poco", "la tarde se va sin hacer ruido"), morals, advice, slogans;
- strings of three-word sentences with the same rhythm;
- greetings, "en este video", outros ("gracias", "sígueme", "hasta mañana"), challenge framing ("día X de Y"), hype.

Bad: "despierto despacio. el café se asienta. luego la barra: subir, bajar, respirar. leo un poco y lo pienso."
Good: "hoy casi no voy al gym. tenía la excusa lista: mucho trabajo. a las seis seguía en el teclado y pensé, ya
fue. pero lo había anotado en la mañana, y me dio rabia verlo ahí sin tachar. fui. cuarenta minutos, nada épico.
lo taché en el camino de vuelta. raro lo bien que se siente tachar algo tan pequeño."

## 4. Shape and timing
- `hook.text` (max ~34 characters, on screen from frame 0) and the first sentence state the tension, not the topic:
  "hoy casi no voy" beats "mi rutina de hoy". A question or a number helps; calm, never shouted.
- 2.6–3.0 words per second of video. Leave silence only on ambient moments.
- The turn lands around 60–70% of the video; the landing is the last sentence and ends with the video.
- The last line should close what the hook opened (so the video loops), without repeating it word for word.

## 5. Beats (so the cut follows the story)
Return the narration split in beats, each with the kind of picture it needs. The director chooses the clips for
each beat, so the edit follows the story instead of the clock:
`{ "text": "...", "needs": "gym, la barra", "clips": ["11"] }` — `clips` are suggestions from the scout notes.
Pictures may run ahead of or behind the words; they must not contradict them.
The thing the story is about may fill only 3–5 s of footage (the gym, one decision). That is fine: the voice follows
that one thread while the pictures show the whole day as its context — the morning and the work are *why* it got
late, the short gym shot is the payoff at the turn, the evening is the landing. Never stretch the subject's footage
to match the words, and never switch the story to whatever has the most clips.

## 6. Nupi: a companion, not a product
- It is simply always there. People should ask what it is; we never tell them to get it.
- It may be part of the story when the footage shows it (writing something down, crossing it off), named at most
  once and as an action: "lo anoté", "lo taché en nupi". Never the hook, never the subject.
- Forbidden: calls to action, feature descriptions, praise, prices, comparisons, promises of savings or results,
  calorie figures, real bank or brand names, and anything implying Nupi pays or moves money by itself.

## 7. Labels and marker
- Labels are quiet time or place tags ("6:10", "gym"), lowercase, max 12 characters, only where they help follow
  a time jump.
- `series`: `{ "name": "Un poco mejor", "episode": N }`. No challenge counters.

## Explainer format
No AI narrator: the user's own speech is the text. Only choose the hook (their strongest sentence, trimmed) and labels.
