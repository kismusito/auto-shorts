# Overlays, effects and visual identity (2026-12-26)

For the overlays/effects agent. Extends `docs/retention-research.md`; does not repeat it.
Tags: **[measured]** study or dataset, **[official]** platform/licensor page, **[third-party]** secondhand, **[practice]** creator folklore, **[proposal]** our choice.

## 0. Recommendations
1. Move captions and text cards up: `captionY` 0.61 (today 0.70 sits where platform ad templates put their UI).
2. Add no new library for effects. `Clip.tsx`/`Overlays.tsx` already cover zoom, punch, focus, whip, flash, dip, labels, hook, grain. Add only a clock stamp, a slow pan and a keyword accent.
3. One identity, the current `aesthetic` preset, with frozen tokens. Evolve one token at a time.
4. The agent enforces caps (section 4); most cuts stay hard cuts.

## 1. What engages: evidence
Nothing found isolates any overlay or effect on short-form retention in an experiment.

**[measured], correlational, none about personal day-in-the-life content**
- 9,654 TikToks from brand/organisation accounts (Estonia), preprint: editing pace and text-overlay function show significant one-variable contrasts for likes, shares and saves; most of 77 variables show no association and model gains are "modest". The contrast does not say "faster is better". https://arxiv.org/html/2606.16053v1
- 2,511 TikTok product ads: shot count and image complexity have an **inverted U** with engagement (likes/comments, not completion; abstract only read). https://www.emerald.com/intr/article/doi/10.1108/INTR-07-2023-0521/1255369/Exploring-user-engagement-behavior-with-short-form

**[third-party], weak**
- "80% more likely to finish with captions" (Verizon/Publicis 2019) is self-reported intent in a US survey; method not seen. https://www.3playmedia.com/blog/verizon-media-and-publicis-media-find-viewers-want-captions/
- Facebook "+12% view time with captions" is an internal test on video ads, relayed by 3Play. Not checked at source.

**[practice], unproven:** animated word highlight beats static captions; a zoom every 2–3 s; whooshes lift retention; emoji captions. Treat as taste, test against own analytics.

**Implication:** legible text and moderate change are defensible. "More effects" is not. Measure with Instagram skip rate / YouTube "stayed to watch", changing one thing per week.

## 2. Safe zones (1080×1920)
These are **ad** templates. No organic-UI spec was found.

| Platform | Top | Bottom | Sides | Source |
|---|---|---|---|---|
| TikTok in-feed ads | 240 | 660 | L 120, R 120 (300 below y=840) | [third-party] measurements of the official template; official page gives no pixels: https://ads.tiktok.com/help/article/tiktok-auction-in-feed-ads , https://clear-cortex.com/insights/tiktok-safe-zones |
| Reels ads | ~269 (14%) | ~672 (35%) | ~65 (6%) | [third-party] attributed to Meta; Meta page not readable (**unverified**) https://www.inro.social/tools/instagram-reels-safe-zone-checker |
| Shorts ads | 288 | 672 | L 48, R 192 | [third-party] attributed to Google's diagram (**unverified**) https://adwave.com/tools/safe-zones ; official diagram: https://support.google.com/google-ads/answer/9128498 |

Another tool gives organic Shorts a much smaller bottom (422), so the bottom is the least certain number.

**[proposal]** Text box for all three: **y 290–1250**. Centred text **x 180–900** (width 720). The strict TikTok right column (x>780 below y=840) still overlaps by 120 px; check with a private test upload and a screenshot on the real phone before narrowing more.
Today: `SAFE` = x 60–960, y 250–1500; `captionY` 0.70 (y=1344), `vlog` 0.68. All three templates put UI there. Changing `SAFE` also affects the retention meter's metric 14, `captionCards`' width and the tests.

## 3. Captions
| Spec | Value | Basis |
|---|---|---|
| Font | Figtree 700 (OFL), bundled as a local file. Today's "Avenir Next" is a macOS system font, so the look depends on the machine | [proposal] https://github.com/google/fonts/tree/main/ofl/figtree |
| Size | 64 px captions, 88 px hook, 38 px label, nothing under 30 px | current `styles.json`; [practice] |
| Position | centre at y 0.61 (two lines span about 1100–1240) | section 2 |
| Words per group | 3 (hard max 4), max 2 lines, ≤17 chars/s | existing research |
| Highlight | active word in `highlightColor`, pop ≤5% (current code gives 5%) | [practice] |
| Keyword accent | at most one per sentence, colour only, never size + colour + shake | [proposal] |
| Case / edge | lowercase, thin stroke + soft shadow, no background box | current preset |
| Silent `daily` cards | same place and font, no per-word animation, ≥1.2 s or chars/17 | user's own words only |

Eye-tracking (n=211, webcam, venue unconfirmed) found two-line subtitles draw more visual attention than one-line; attention is not retention. https://www.researchgate.net/publication/404718176

`captionCards()` in `src/plan.ts` already groups by sentence and pause and avoids orphans. Keep it. `@remotion/captions` `createTikTokStyleCaptions` groups by time window only, so switching would lose that: https://www.remotion.dev/docs/captions/create-tiktok-style-captions

## 4. Effect vocabulary (30 fps)
All frequency limits are **[proposal]** informed by the inverted U and the owner's "visibly edited, not produced". "Exists" = already in code.

| Effect | Timing / amount | Limit per 30–45 s | Use for | State |
|---|---|---|---|---|
| Hard cut | 0 f | default, ≥80% of joins | everything | exists |
| Slow zoom (`zoom`) | 4% over the shot | any shot without another move | static shots | exists |
| Punch-in | 1.08×, instant at a cut | ≤4; in `explainer` alternate on jump cuts | emphasis, hiding jumps | exists (auto only in explainer) |
| Focus ring (`focus`) | ease 3→13 f, max 2.2×, hold ≥1 s | ≤2; Nupi counts as one | phone, detail | exists |
| Pan | animate `cropX` by ≤0.15 over ≥1.5 s | ≤2 | wide iPhone/horizontal sources; not on moving POV | **new** |
| Whip | 4 f in, 3 f out | ≤2, only on time/place jumps | block change | exists |
| Dip to black | 3 f + 3 f | ≤1 | big time jump, night | exists |
| Flash | 4 f, 30% white | ≤1, often 0 | one payoff | exists |
| Speed ramp/`speed` | 2–8× | ≤3 | commute, repetition | exists (constant speed) |
| Clock stamp | `7:42` top-left, 6 f in, hold ≥1 s | 4–6, once per time block | the day's spine | **new** (reuse `Label`) |
| "día N" marker | first 2.5 s | 1 | series identity | exists |
| Progress bar | 6 px top | always | orientation [practice] | exists |
| SFX | 8–10 dB under clip/voice | ≤4; only on whip and clock | punctuation | **new, optional** |

Rules: never two movements at once (zoom + whip + pan); no effect over the Nupi focus except the ring; in the first 3 s only cuts and the hook; never more than 3 flashes per second (WCAG 2.3.1, from memory/secondary, we use ≤1 per video anyway).

**Clock caveat (read in code, not tested):** `scripts/prepare.mjs:163` prefers `creation_time`, normally UTC, over `com.apple.quicktime.creationdate`, which carries the local offset. A clock built on `recordedAt` may be hours off. Prefer the QuickTime tag and convert to local time; glasses exports may have no usable time, so omit the stamp then rather than guess.

## 5. Libraries, templates, assets
**Remotion licence [official]:** free, including commercial use, for individuals, organisations with up to 3 employees, non-profits and evaluation. Otherwise a company licence: Creators $25/seat/month, or Automators $0.01/render with a $100/month minimum (an automated editor like this one likely falls there). Forbidden: selling/relicensing a derivative of Remotion. 5.0 will change terms. https://github.com/remotion-dev/remotion/blob/main/LICENSE.md , https://www.remotion.dev/docs/license/pricing . If Nupi's company has more than 3 people and this becomes its marketing, recheck.

**First-party packages** (same repo, actively pushed; pin to the installed 4.0.549; check each package's licence):
- `@remotion/transitions`: `TransitionSeries`, fade/slide/wipe/zoom-blur/film-burn and more. Overlapping transitions **shorten the total**, which would break `timeline()`, captions and music timing; `Overlay` does not. https://www.remotion.dev/docs/transitions/transitionseries
- `@remotion/sfx` (MIT package, 32 sounds): each sound has its own licence page; `whoosh` is CC0 from freesound. Use only `whoosh`, `whip`, `uiSwitch`, shutters after checking each; skip the meme sounds. URLs are remote, so copy the files locally. https://www.remotion.dev/docs/sfx
- `motion-blur`, `layout-utils` (text fitting), `light-leaks`: available, not needed now.

**GitHub** (metadata from GitHub API today; code not reviewed):

| Repo | Licence, last push | Take |
|---|---|---|
| https://github.com/remotion-dev/template-tiktok | none detected, 2026-11 | reference only, do not copy |
| https://github.com/Fats403/remotion-captions-kit | MIT, 2026-11 | already credited for grouping ideas |
| https://github.com/vshukla7/remotion-captions-themes | MIT, 2026-12, small | highlight animation ideas |
| https://github.com/neutral-Stage/remotion-captioneer | MIT, 2026-10, small | style variants to preview |
| https://github.com/Vincentwei1021/video-shotcraft | Apache-2.0, 2026-12, popular | motion recipe cards; promo-oriented, too produced |
| https://github.com/AgriciDaniel/claude-shorts | MIT, 2026-12 | Claude Code skill structure, boundary snapping |
| https://github.com/haidrrrry/claude-remotion-skill | MIT, 2026-12 | motion-graphics skill wording |
| https://github.com/remotion-dev/skills | no licence detected, 2026-12 | read for Remotion best practice, do not copy |
| https://github.com/reactvideoeditor/remotion-templates | none, 2026-04 | do not copy |

**Fonts:** Figtree, Inter, Instrument Sans are in google/fonts `ofl/` (SIL OFL: embed and render commercially; do not sell the font alone). https://github.com/google/fonts/tree/main/ofl

**SFX [official unless noted]:**
- Mixkit SFX licence: free commercial use inside a larger work; no redistribution standalone or inside a tool/template, so do not commit them to a shareable repo. https://mixkit.co/license/modal/sfxFree/
- Pixabay: free, no attribution, no standalone redistribution. https://pixabay.com/service/license-summary/
- Kenney: commonly stated CC0; page blocked fetching (**unverified**). https://kenney.nl/assets/interface-sounds
- freesound: per file; take CC0 only.

Platform music libraries are not licensed for files rendered locally (not checked here); add trending audio in-app.

## 6. Identity spec: "diario" [proposal]
Warm, quiet, a field journal. It extends `aesthetic`; no new preset.

```json
{
  "fontFamily": "Figtree, \"Avenir Next\", sans-serif",
  "fontWeight": 700,
  "captionColor": "#F6F1E7",
  "highlightColor": "#E9C9A0",
  "accent": "#E9C9A0",
  "nupiAccent": "#F3E3C8",
  "strokeColor": "rgba(28,20,14,0.6)",
  "strokeWidth": 0.03,
  "lowercase": true,
  "uppercase": false,
  "captionSize": 64,
  "captionY": 0.61,
  "hookSize": 88,
  "wordsPerCaption": 3,
  "zoomDefault": "in",
  "zoomAmount": 0.04,
  "grade": "saturate(0.9) contrast(1.05) sepia(0.14) brightness(1.02)",
  "vignette": 0.35,
  "grain": 0.08,
  "titleBg": "rgba(20,16,12,0.35)",
  "nupiChip": false
}
```
Only `fontFamily`, `fontWeight` and `captionY` differ from today. `voiceId`/`voiceSettings` stay as they are. `Style` is typed from `aesthetic`, so no new keys are needed; effect timings and caps belong in the agent's skill, not in `styles.json`.

Signature elements, always identical: "día N" marker, clock stamp with the sand dot, sand active word, hard cuts, one whip per time jump.

Nupi's app is light with a dark green (about #3D6B48 by eye from `brand/nupi/ref-1.png`, not sampled). Do not use it in overlays: the app should stand out by itself.

**Evolution rule:** change one token or one element per block of about 10–14 episodes, only if analytics or the owner justify it, and log date and reason. `vlog`, `motivacional` and `minimal` stay for explicit requests; the agent never picks them on its own.

## 7. For the agent skill
- Input: plan, `analysis.json` (recordedAt, shake, camera), transcript. Output: plan fields only, not new components per video.
- Check: caps in section 4, text inside section 2's box, no invented times or words.
- Do not add movement on shaky POV (use the measured shake).

## Open / unverified
Organic safe zones; Meta and Google pixel values; SFX effect on retention; Kenney licence; licences of individual `@remotion/*` packages; whether the owner's use stays within Remotion's free tier.
