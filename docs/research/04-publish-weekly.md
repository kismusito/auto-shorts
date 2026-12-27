# Research: Publisher (agent 7) and Weekly (agent 8)

Checked 2026-12-26. **[V]** = read on the source page; **[S]** = secondary source or search summary; **[U]** = unverified, judgement or heuristic. Limits and prices change: re-check before building.

## 0. Recommendation

1. **Do not build your own TikTok app.** TikTok rejects apps for private/personal use. Publish TikTok through an already-approved third party: **Buffer** (free plan, API, local file upload).
2. **YouTube direct with the official API** is now viable: the private lock for unverified projects was lifted (revision history, 2 Nov 2026). It is free and allows custom thumbnails.
3. **Instagram:** Buffer first. Own app later only if needed.
4. **Do not self-host Postiz or Mixpost** for this: you still need your own platform apps, so the TikTok problem remains.
5. **Weekly:** no ready-made tool fits. Reuse this repo (analysis/scout/plan JSON + Remotion) and add one 1920x1080 composition.

## 1. Platform APIs (own app)

### TikTok Content Posting API
- [V] Unaudited apps post only `SELF_ONLY`, the account must be private at posting time, max 5 users per 24 h. [Guidelines](https://developers.tiktok.com/doc/content-sharing-guidelines)
- [V] Same page: a utility to upload to accounts you or your team manage is **not acceptable** for the audit. [App review](https://developers.tiktok.com/doc/app-review-guidelines): "Apps must not be for private or personal use", and a developed website with privacy policy and terms is required.
- [V] Direct Post UX is mandatory: show creator name, privacy dropdown with no default, unchecked interaction boxes, music consent, preview, explicit consent. Silent auto-posting would not pass.
- [V] About 15 posts/day per creator; 6 requests/min per token. `is_aigc` flag, `brand_organic_toggle`, caption ≤2,200. Cover is **only** a frame offset (`video_cover_timestamp_ms`). `FILE_UPLOAD` needs no hosting; `PULL_FROM_URL` needs a verified domain. [Reference](https://developers.tiktok.com/doc/content-posting-api-reference-direct-post)
- [V] Tokens: access 2 h, refresh 180 days. [Tokens](https://developers.tiktok.com/doc/oauth-user-access-token-management)
- [V] Alternative "upload to inbox": the user finishes the post in TikTok; max 5 pending drafts per 24 h. [Upload](https://developers.tiktok.com/doc/content-posting-api-get-started-upload-content). [U] It still needs `video.upload` approval, so a personal app would likely be rejected too. [Sandbox](https://developers.tiktok.com/doc/add-a-sandbox) excludes public posting.

### YouTube Data API v3
- [V] "Videos uploaded from unverified API projects are not restricted to private viewing mode" ([videos resource](https://developers.google.com/youtube/v3/docs/videos); [revision history](https://developers.google.com/youtube/v3/revision_history), 2 Nov 2026, reversing the 2020 lock). Many blogs are now stale. Test with one upload.
- [V] Quota: `videos.insert` has its own bucket, 100 uploads/day; `thumbnails.set` costs 50 of 10,000 daily units. [Quota](https://developers.google.com/youtube/v3/determine_quota_cost)
- [V] `status.publishAt` schedules (video must be `private`); `status.containsSyntheticMedia` discloses AI. Title ≤100, description ≤5,000, tags ≤500 chars.
- [V] `thumbnails.set` works on Shorts, after processing has succeeded. [Docs](https://developers.google.com/youtube/v3/docs/thumbnails/set). Custom thumbnails require a verified channel; recommended 2160x3840 for Shorts, 3840x2160 for long videos. [Help](https://support.google.com/youtube/answer/72431)
- [V] OAuth: in "Testing" status, refresh tokens die after **7 days**; also expire after 6 months unused. [OAuth](https://developers.google.com/identity/protocols/oauth2). A "Personal mode" app (own account only) needs no verification and shows no warning. [Exemptions](https://support.google.com/cloud/answer/7454865)
- [V] Shorts = vertical/square up to 3 min; Shorts over 1 min with a copyright claim are blocked globally. [Shorts](https://support.google.com/youtube/answer/15424877)

### Instagram (Reels)
- [V] Needs a professional (business/creator) account. [Publishing](https://developers.facebook.com/docs/instagram-platform/content-publishing)
- [V] For your own account, Standard Access needs **no App Review**. [App review](https://developers.facebook.com/docs/instagram-platform/app-review)
- [V] Video hosting: Meta fetches a public `video_url`, **or** resumable upload of a local file, which is only for Facebook Login for Business (so a linked Facebook Page).
- [V] Rate limit: the guide says both 100 and 50 posts per 24 h; irrelevant at 1/day.
- [V] Specs: MP4/MOV, H.264/HEVC, moov at front, ≤300 MB, 3 s–15 min, 9:16. Caption ≤2,200. `cover_url` (public JPEG) beats `thumb_offset` (ms). `is_ai_generated` flag. [Media reference](https://developers.facebook.com/docs/instagram-platform/instagram-graph-api/reference/ig-user/media)
- [V] Token: 60 days, refreshable after 24 h; lapses if not refreshed. [Login](https://developers.facebook.com/docs/instagram-platform/instagram-api-with-instagram-login/business-login)

## 2. Third-party and self-hosted

| Tool | Licence / price | Notes |
|---|---|---|
| [Buffer](https://buffer.com/pricing) | Free: 3 channels, 10 queued posts each, 5 API keys | [V] [API](https://developers.buffer.com/reference.md) has TikTok/Instagram/YouTube metadata with `isAiGenerated`; [files up to 1 GB upload directly](https://developers.buffer.com/guides/hosting-media.html). No custom thumbnails; frame offset for Instagram/TikTok only. |
| [Upload-Post](https://www.upload-post.com/pricing.md) | Free 10/month without TikTok; $24/mo ($16 yearly) | [V] Local multipart upload, privacy, AI flags, TikTok cover, YouTube thumbnail ([API](https://docs.upload-post.com/api/upload-video)). Young vendor: [U]. |
| [Post for Me](https://www.postforme.dev/pricing) | from $10/mo | [S] Can post with their platform credentials. Repo licence [U] (GitHub returned Not Found). |
| [Postiz](https://github.com/gitroomhq/postiz-app) | AGPL-3.0, self-host free; [cloud from $29 ($23 yearly)](https://postiz.com/pricing) | [V] v2.31.0, 2026-12-23, ~44k stars, API/CLI/MCP. Self-host needs own apps, HTTPS, verified domain ([TikTok](https://docs.postiz.com/providers/tiktok)), Postgres, Redis, Temporal. |
| [Mixpost](https://github.com/inovector/mixpost) | AGPL-3.0; [Pro $299 once, cloud from $29](https://mixpost.app/pricing) | [V] v3.0.1, 2026-12-18. Free Lite has **no** TikTok/Instagram/YouTube. |

[U] That Buffer publishes TikTok publicly and automatically for this account follows from it being an approved client; confirm with one real post. Ayrshare was skipped as too expensive for one user [S].

## 3. Phased plan

**Phase 0 (no accounts, build now).** `publish.mjs` reads `out/short.mp4` + `work/publish.json` (per platform: caption, title, hashtags, cover offset ms, AI flag, scheduled time) and writes `out/cover.jpg` with ffmpeg. The user posts by hand from it.

**Phase 1.** Buffer adapter for TikTok + Instagram + YouTube. User does once: create the account, connect channels, put the API key in `.env`. Plain `fetch`, no SDK.

**Phase 2.** If YouTube thumbnails matter, move YouTube to the direct API (OAuth Personal mode).

**Phase 3, only if Buffer limits or cost hurt:** own Instagram app. TikTok stays third-party.

Guardrails:
- One human approval per day in the studio before anything goes public; the agent prepares, a button publishes.
- Store returned post IDs in `publish.json` and refuse to re-post the same platform (idempotency). After a timeout, check status before retrying.
- Surface token expiry and failures in the studio; never fail silently.
- Keys only in `.env`; never print them.

### AI disclosure
- [V] YouTube requires it for realistic altered/synthetic content; AI help with scripts, titles, thumbnails, captions and cloning your **own** voice for voiceover are exempt. [Policy](https://support.google.com/youtube/answer/14328491)
- [S] TikTok requires labels for realistic AI-generated or significantly AI-edited content; minor edits are exempt. [TikTok](https://support.tiktok.com/en/using-tiktok/creating-videos/ai-generated-content)
- Rule: silent daily with real footage and the user's words → flag `false`. Synthetic narrator (legacy `voice.mjs`), generated music as the focus, or generated imagery → `true`.

## 4. Metadata and cover practice (Spanish)

Rules for the publisher agent. Text comes from the day's real cards and transcript; no invented claims, no Nupi pitch, no calls to action.

- **All:** one line that restates the hook in the user's words; "día N" kept.
- **YouTube:** [V] accurate, short, key words first, episode number at the end, sparing caps/emoji ([tips](https://support.google.com/youtube/answer/12340300)). E.g. "<user's phrase> · día 4". 1–3 hashtags [U]. `madeForKids=false`, category 22.
- **Instagram:** [S] max **5 hashtags** since Dec 2025 ([Social Media Today](https://www.socialmediatoday.com/news/instagram-implements-new-limits-on-hashtag-use/808309/)); the API reference still says 30. Use 3–5 specific ones.
- **TikTok:** [U] short caption, 3–5 specific hashtags, natural searchable words.
- **Cover:** [U] one sharp, bright, clear subject (hands, face, action), readable at thumbnail size, text within the centre. Simplest: pick an offset inside the first 1.5 s of the final short, so the hook text is the title of the cover (the only option for TikTok). Candidates: 3–5 frames; rank by sharpness and `analysis.json` brightness, the agent looks and picks. Keep the profile grid consistent ("día N" in the same place).
- Retention rules for the short itself already live in `docs/retention-research.md`.

## 5. Weekly horizontal video

### Format [U: heuristics, tune with retention graphs]
- 8–12 min to start; shorter is fine. Never pad.
- 0:00–0:30 cold open: the week's best moment plus what was at stake, in the user's words. [V] YouTube reports the share still watching at 30 s; title and thumbnail must match the opening ([retention](https://support.google.com/youtube/answer/9314415)).
- Then a story arc, not seven equal blocks: one thread or question, chapters by day or theme, skip weak days, a new visual event or turn every 30–60 s, room for longer real-sound scenes, close on what changed and what is next.
- Chapters [V]: first at `00:00`, ≥3, each ≥10 s, ascending; needs chapter access ([help](https://support.google.com/youtube/answer/9884579)). Compute timestamps from the plan, never from the model.
- Silent like the daily; spoken parts are the user's own footage with `voice.mjs`-style captions.

### Data to keep per day
Most already exists in `projects/<slug>/work/`: `project.json` (episode), `analysis.json` (recordedAt, transcript, audio, shake, duplicates, brightness), `scout.json` (what, block, quality, aesthetic, moments, skip), `plan.json` (used segments, cards). **Discarded = in analysis but not in `plan.segments`**, so nothing extra to classify. Add only:
- `date` (ISO) in `project.json`;
- every clip scouted, not only candidates (check the director does this);
- `publish.json` (post IDs; later, performance numbers typed in or fetched);
- optional per scout entry: `people`/`private: true`, so the weekly never surfaces sensitive discarded footage.

Retention: keep `public/` normalized clips and the JSON; do not auto-delete originals. No database: the weekly agent globs 7 project dirs. Write its output to `projects/week-YYYY-WW/` with segments referencing day-qualified clip paths.

Privacy: discarded clips may contain bystanders, screens, messages or money data. Review the weekly cut before publishing.

### Source orientation risk
The daily pipeline cover-crops vertical sources to 1080x1920. In 16:9 those need blur-fill (the existing `blur` idea, inverted) or two/three clips side by side. If originals are wider than 9:16, re-normalize from `inbox/`. Decide this before building.

### Reusable projects
| Project | Licence, last activity [V, GitHub API] | Use |
|---|---|---|
| This repo + [Remotion](https://github.com/remotion-dev/remotion) v4.0.551 | custom licence, free for individuals [U]; active | New `Weekly` composition. **Primary choice.** |
| [whisper.cpp](https://github.com/ggml-org/whisper.cpp) | MIT, 2026-12 | Local transcripts (check what `prepare.mjs` already uses). |
| [auto-editor](https://github.com/WyattBlue/auto-editor) | Unlicense, 2026-12 | Optional silence cutting; `voice.mjs` mostly covers it. |
| [PySceneDetect](https://github.com/Breakthrough/PySceneDetect) | BSD-3, 2026-12 | Only if long takes need splitting. |
| [editly](https://github.com/mifi/editly) | MIT, last push 2025-05 | Skip. |
| [vidpipe](https://github.com/htekdev/vidpipe) | [U] | Ideas only; shorts-oriented, relies on other LLM providers. |

A search found no open-source "week of footage → long recap" tool [S].

Upload: the same direct YouTube adapter (`videos.insert`, `thumbnails.set`, chapters in the description). Buffer cannot set the custom thumbnail a long video really needs, so Phase 2 becomes required once the weekly ships.

## 6. Blockers and open decisions
- TikTok own-app route is closed for personal use: depends on a third party.
- User actions required: accounts, channel verification, professional Instagram account, OAuth consent, API keys.
- Orientation of glasses footage for 16:9 (check real files).
- The series name is not chosen; it affects titles and covers.
