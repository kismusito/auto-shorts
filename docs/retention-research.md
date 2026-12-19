# Retention research (2026-12-19)

Source of truth for the director skills and the retention meter. Evidence tags: [official] platform
docs/statements, [data] dataset with numbers (vendor data is unaudited, directional), [practice] creator
consensus. Most numeric pacing thresholds are [practice]; no rigorous public study joins shot-level cuts to
retention curves. Calibrate against the user's own analytics.

## 1. Hooks (first 1–3 s)
- TikTok for Business: content proposition in the first 3 s, hook within 6 s. [official, ads]
- Instagram "Skip rate" = views skipped within the first 3 s; YouTube "Stayed to watch". 0–3 s is the window both measure. [official]
- Virlo day-in-the-life dataset (11,611 videos), share beating 2x the account's usual views, baseline 18% [data, vendor]:
  verbal hook — question 28.7%, shock statement 22%, how-to 19.6%, bold claim 17.9%, story tease 16.6%, none 16.7%;
  first frame — aesthetic 23.1%, motion/action 22.5%, text on screen 18.5%, talking to camera 14.8%.
- Rules [practice]: frame 0 is the most striking/moving shot of the day (not the chronological first), then cut back to
  the morning; hook text on screen from frame 0; voice starts within 0.5 s; question or number + second person
  ("¿Cuánto cabe en un día?", "100 clips, 1 día, 40 segundos").
- Mistakes [practice]: greeting/intro, logo or title card first, static/dark first shot, hook never paid off, hook text > ~2 s to read.

## 2. Pacing and clipping [practice unless noted]
- Montage shots 0.6–1.5 s; breathing/payoff shots 2–3.5 s (max 1–2 per video); no shot over 4 s.
- A visual event (cut, zoom, label, caption pop, speed ramp) at least every 2–3 s.
- Vary rhythm: 3–5 fast shots then one held shot.
- ~100 clips: group into 5–8 time-of-day blocks; show 20–40 clips, not all; bursts of 0.3–0.6 s shots (3–6 per burst)
  for repetitive activity; speed ramps 2–8x for commute/walking; a time label per block; optional running counter ("37/100").
- Best 1–2 s in a clip: peak motion or completed action, face/reaction, stable and well lit; start mid-action, cut before motion settles.
- Cut: first/last 0.3–0.5 s of each clip, shake, dark frames, near-duplicates, dead air.

## 3. Structure (20–60 s) [practice]
- Open on the most unusual moment → back to morning → timestamped blocks → one narrated thread (goal, problem or number) → end on the result.
- Open loop in the hook, paid off in the last 3–5 s; a micro-payoff every 8–10 s. Stakes can be small.
- No outro or goodbye. End on the payoff within the final 1.5 s.
- Loop: last line flows into the first, or last shot matches the first. Replays count on TikTok/Instagram; YouTube
  "engaged views" exclude loops [official].

## 4. Captions and text
- 1–3 words per card (up to 5 for calm styles), max 2 lines, active word highlighted, 1 emphasized keyword per sentence. [practice]
- Reading speed: ≤ 17 chars/s (Netflix Spanish) [official, other medium]; TikTok ads allow 5–10 words/s as an upper bound.
- Safe rectangle on 1080x1920: x 60–960, y 250–1500. Captions at 60–72% of height. [practice, third-party templates]
- Captions ≥ ~60 px, hook/title 80–120 px, stroke or shadow. Hook text ≥ 1.5 s on screen; labels ≥ 1 s.

## 5. Audio
- Spanish narrator: 2.6–3.0 words/s (from 5.4 syll/s normal read-aloud pace [data]); > 3.3 hurts intelligibility, < 2.2 drags.
- No narrator gap over 1.2 s unless a deliberate ambient moment. [practice]
- Ambient moments: 1–3 per video, 0.8–1.5 s at full clip volume with narration paused (pour, weights, keys). [practice]
- Beat sync: cuts within ±2 frames of the beat; 120 BPM → cut every 1–2 beats in montage. [practice]
- SFX: whoosh on block transitions/speed ramps, pop on labels, ≤ one every 2–3 s, 6–10 dB under the voice. [practice]
- Master −14 LUFS integrated, −1 dBTP. Music −15 dB under voice, never less than 7 LU. [practice / data]

## 6. Platform signals
- TikTok [official]: interactions + video info; finishing a video start to end is a strong signal.
- YouTube Shorts [official]: no ideal length; engaged views exclude loops; don't delete and repost.
- Instagram [official, Mosseri 2025]: watch time, likes per reach, sends per reach (sends weigh more for non-followers) → design for sendability.
- Length: vendor data conflicts; 25–45 s is a defensible default for a dense montage; 60 s+ only if event density holds.

## 7. Retention meter metrics [practice heuristics]
| # | Metric | Good | Fail |
|---|---|---|---|
| 1 | Time to first spoken word | ≤ 0.5 s | > 1.0 s |
| 2 | Hook text visible at t=0 and readable (chars / 17 ≤ duration) | yes | absent |
| 3 | Hook sentence ends by | ≤ 3 s | > 4 s |
| 4 | Hook has a question, digit or second person | ≥ 1 of 3 | 0 |
| 5 | Time to first cut | ≤ 1.5 s | > 2.5 s |
| 6 | Cuts in first 3 s | 2–4 | 0 |
| 7 | Median shot length | 0.8–1.8 s | > 2.5 s |
| 8 | Max shot length | ≤ 3.5 s | > 4.5 s |
| 9 | Longest gap without a visual event | ≤ 2.5 s | > 4 s |
| 10 | Shot-length variation (std / mean) | 0.35–0.8 | < 0.2 |
| 11 | Narration words/s (Spanish) | 2.6–3.0 | < 2.2 or > 3.3 |
| 12 | Longest narrator silence | ≤ 1.2 s | > 2 s unless flagged ambient |
| 13 | Caption coverage / peak chars per second per card | ≥ 95% / ≤ 17 | < 80% / > 21 |
| 14 | Text inside safe rectangle | 100% | any overlap |
| 15 | Total duration; narration end vs video end | 25–45 s; ±0.7 s | < 15 or > 60 s; tail > 1.5 s |
| 16 | Ending links to hook; no outro words ("gracias", "sígueme", "hasta") | link present | outro detected |
| 17 | Progress cues (time labels or counter) | ≥ 1 per 8 s | none |
| 18 | Unique clips per 10 s | ≥ 6 | < 3 |

Weights: hook (1–6) 40%, pacing (7–10, 17–18) 30%, voice and captions (11–14) 20%, ending (15–16) 10%.

## Not verified
YouTube −14 LUFS (secondary sources); TikTok Creative Codes PDF stats; Instagram replay counting (press only).

## Sources
- https://newsroom.tiktok.com/en-us/how-tiktok-recommends-videos-for-you/
- https://ads.tiktok.com/help/article/creative-best-practices?lang=en
- https://support.google.com/youtube/answer/12220281
- https://techcrunch.com/2023/08/25/youtube-demystifies-the-shorts-algorithm-views-and-answers-other-creator-questions/
- https://techcrunch.com/2025/03/26/youtube-is-changing-how-youtube-shorts-views-are-counted
- https://www.socialmediatoday.com/news/instagram-shares-algorithm-2025/738034/
- https://developers.facebook.com/blog/post/2025/12/03/instragram-api-updates/
- https://virlo.ai/tiktok-formats/day-in-the-life
- https://buffer.com/resources/longer-tiktoks-get-more-views-data/
- https://www.socialinsider.io/blog/how-long-are-tiktok-videos/
- https://quso.ai/research/video-retention-benchmarks
- https://partnerhelp.netflixstudios.com/hc/en-us/articles/217349997-Castilian-Latin-American-Spanish-Timed-Text-Style-Guide
- https://www.coli.uni-saarland.de/Phonetics/icphs/ICPhS1991/12_ICPhS_1991_Vol_4/p12.4_246.pdf
- https://salford-repository.worktribe.com/OutputFile/1488623
- https://reap.video/blog/short-form-video-safe-zones
