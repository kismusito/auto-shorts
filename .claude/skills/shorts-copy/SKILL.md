---
name: shorts-copy
description: How to find the story of a day and write it in a close, spoken voice for the day-by-day series — hook, narration, labels, and the no-selling rule for Nupi. Use when writing or editing any narrated or on-screen text for a short.
---
# Copy for the day-by-day series

Someone putting into words a moment the viewer also lives. Not a report of the day, not a poem, not a list.
Latin American Spanish as spoken in Colombia, with "tú" when addressing the viewer: "celular" (never "móvil"), "computador", no Spain or Rioplatense forms.

## 0. What every episode transmits
Read `brand/voice.md` first. The viewer must recognise themselves and finish thinking "I could do that too".
The narration is about **one shared moment** (the excuse that sounds reasonable, starting without wanting to,
going back after missing days); the user's day is the proof that it can be done. 
**Day 1 is different: the manifesto.** First person from the start, in the user's own words from `brand/voice.md`:
where they started, what they found out, and that this is only the beginning. Open with "día 1". No four moves.
From day 2 on, build it in four moves:
1. **Recognition** — name the moment in "tú"/"uno", so precisely that the viewer thinks "that is me". No "yo" yet.
2. **The honest crack** — what one knows but does not say in that moment.
3. **Proof** — the user was there too and did it anyway: one or two short sentences in "yo", real facts only. The user is
   not better than the viewer: show the doubt or the lack of desire, never discipline or a result to admire.
4. **Release** — what that proves, small enough to be true for anyone. An observation, never an order.

Two tests before returning it: remove the "yo" lines — does it still speak to a stranger? Could it be a motivational
poster — then it is too vague; go back to the concrete moment.
If there is no real proof for move 3 in the day's material, return `needsNote: true` instead of inventing one.

## 1. Find the story before writing a word
Read the whole day first: every scout note (`work/scout.json`), the audio report, what the user says in the clips
(`analysis.clips[].transcript`) and the user's note for the day (in the chat message or `work/project.json`).
Then answer in one sentence: **which moment of today has the viewer lived too?** Look for:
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
With no note and no speech there is no real proof for move 3: still write a draft from what is visible (recognition,
crack and release can stand on the pictures; the proof only states what the clips show the user doing) and return
`"needsNote": true` so the director asks the user for one line about the day.

## 3. Voice
- Spoken, like thinking out loud with a friend. Recognition in "uno"/"tú": "uno sabe cuándo es cansancio y cuándo
  es excusa." Proof in "yo", short and plain: "yo hoy tenía dos. fui igual." (a feeling such as "no quería" only when the user said it)
- Short and long sentences mixed. Start in the middle of the thought. Small humor and doubt are welcome.
- Concrete beats abstract: the hour, the weight, the page number, the thing that went wrong.
- The generic "tú"/"uno" carries the recognition; never use it to give orders ("hazlo", "tú puedes", "no te rindas").
- The voice can jump in time: open with the end, go back, skip the boring middle.

Never:
- narrate the clips in order ("despierto, hago café, voy al gym, trabajo, leo") — if a sentence only says what the
  picture shows, delete it;
- greeting-card lines ("un día está hecho de poco", "la tarde se va sin hacer ruido"), morals, advice, slogans;
- strings of three-word sentences with the same rhythm;
- greetings, "en este video", outros ("gracias", "sígueme", "hasta mañana"), a goal or countdown ("día X de 100", "hasta lograr…"), hype.

Bad: "despierto despacio. el café se asienta. luego la barra: subir, bajar, respirar. leo un poco y lo pienso."
Good: "hay una hora del día en la que ya decidiste que no. no lo dices así. dices 'ya es tarde', 'mañana con calma'. y
suena razonable, siempre suena razonable. pero uno sabe. uno sabe cuándo es cansancio y cuándo es excusa. yo hoy tenía
dos: era tarde y tenía mucho trabajo. fui igual. sin ganas. resulta que las ganas no eran un requisito."

## 4. Shape and timing
- `hook.text` (max ~34 characters, on screen from frame 0) and the first sentence state the tension, not the topic:
  "hoy casi no voy" beats "mi rutina de hoy". A question or a number helps; firm, never shouted. From day 2 the hook may start with "día N".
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
- `series`: `{ "name": "", "episode": N }` where N is the day. Never a total or a goal.

## Explainer format
No AI narrator: the user's own speech is the text. Only choose the hook (their strongest sentence, trimmed) and labels.
