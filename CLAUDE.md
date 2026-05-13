# Sky's PrePost
### `skys-prepost`

## IMPORTANT: Access Restrictions

Claude Code should ONLY read from and write to these two locations:

1. **Project directory:** `~/skys-prepost/` (read + write)
2. **Obsidian vault (campaigns only):** `/Users/sky/Desktop/CLAUDE/Work/PrePost/Campaigns/` (read + write)

Do NOT access, modify, or create files anywhere else on the system. The Obsidian vault root is at `/Users/sky/Desktop/CLAUDE/` but Claude Code should only touch the `Work/PrePost/Campaigns/` subfolder within it.

## Target Platform

Primary: **iOS Safari PWA** (Add to Home Screen on iPhone)
Secondary: Desktop Safari / Chrome

All CSS and UI changes MUST account for WebKit/iOS Safari behavior first — not as an afterthought. Claude Preview uses Chromium, which behaves differently. Common iOS Safari gotchas to always handle upfront:

- **Buttons:** need `-webkit-appearance: none` — Safari's default button chrome clips text descenders
- **Text selection:** need both `-webkit-user-select: none` AND `-webkit-touch-callout: none` for long-press
- **Icons:** use SVG, never Unicode glyphs — font/glyph support varies across iOS devices
- **Vendor prefixes:** always include `-webkit-` variants for `user-select`, `appearance`, `backdrop-filter`, `overflow-scrolling`, etc.
- **PWA caching:** service worker caches aggressively — users need hard refresh (Shift+reload) or incognito after deploys
- **Touch interactions:** test for `touchstart`/`touchend`/`touchmove`, not just mouse events
- **Safe areas:** respect `env(safe-area-inset-*)` for notch/home indicator spacing
- **100vh bug:** use `100dvh` instead of `100vh` (iOS Safari toolbar changes viewport height)

When writing CSS fixes, include the WebKit-specific version from the start. Do not ship a fix tested only in Claude Preview without considering Safari differences.

## What This Is

Sky's PrePost is a personal web app (PWA) that checks promotional YouTube videos against marketing campaign checklists before they get posted. It extracts frames and transcripts from a video, sends them to Claude for analysis, and returns a pass/fail report with timecodes and copy-paste feedback messages.

Built for internal use at Insta360's LA office. Primary users: Sky (Video Director) and Cache Bunny (manager). Not a public product.

## Folder Structure

```
~/skys-prepost/                              <- PROJECT ROOT (all code lives here)
|-- CLAUDE.md                                <- this file
|-- package.json
|-- vite.config.js
|-- reference/                               <- design references (read-only for building)
|   |-- skys-prepost-v6.jsx                  <- interactive mockup (UI spec)
|   |-- assets/                              <- exported graphics from Claude Design
|   |-- design/                              <- Claude Design handoff bundle (if used)
|-- public/
|   |-- icon-192.png
|   |-- icon-512.png
|-- src/
|   |-- App.jsx                              <- main frontend (port from mockup)
|   |-- components/
|   |-- api.js                               <- frontend API client
|-- server/
|   |-- index.js                             <- Express server entry
|   |-- config.js                            <- kill switch flag, paths, API keys
|   |-- routes/
|   |   |-- analyze.js                       <- POST /api/analyze
|   |   |-- video.js                         <- GET /api/video/:id
|   |   |-- campaigns.js                     <- GET/POST /api/campaigns
|   |-- lib/
|   |   |-- download.js                      <- URL detection + yt-dlp/drive/dropbox
|   |   |-- extract.js                       <- ffmpeg frame extraction
|   |   |-- transcribe.js                    <- captions + whisper fallback
|   |   |-- analyze.js                       <- Claude API analysis
|   |-- tmp/                                 <- temporary video/frame storage (auto-cleanup)
|-- data/
|   |-- history.json                         <- saved report results (small JSON)
|-- campaigns/ -> SYMLINK to Obsidian vault  <- see below

/Users/sky/Desktop/CLAUDE/Work/PrePost/Campaigns/   <- CAMPAIGN JSON FILES
|-- x5-launch.json
|-- go-ultra-summer.json
|-- ace-pro-2-collab.json
|-- motoamerica.json
```

### Campaign Symlink
Create a symlink so the app reads campaigns from the Obsidian vault:
```
ln -s /Users/sky/Desktop/CLAUDE/Work/PrePost/Campaigns ~/skys-prepost/campaigns
```
This means campaigns can be edited in Obsidian and the app picks up changes immediately.

## Architecture

```
Phone (PWA in Safari, "Add to Home Screen")
  | HTTPS
Cloudflare Tunnel (or Tailscale)
  |
Mac Studio backend (Express)
  |-- yt-dlp (YouTube/Drive/Dropbox downloads)
  |-- ffmpeg (frame extraction)
  |-- Whisper local (transcription fallback)
  |-- Claude API (vision + text analysis)
  |
JSON response -> React frontend renders report
```

## User Flow

1. Open app on phone (PWA, fullscreen)
2. Select campaign (or create new from brief)
3. Select video source: paste link (YouTube/Drive/Dropbox/raw URL) or pick from camera roll
4. Wait for analysis (10-30 seconds, progress shown)
5. View report: sponsorship disclosure check (legal, always first), score ring, checklist pass/fail with timecodes, tone and sentiment, bonus positives, negative product mentions, products inventory, combined copy-paste feedback
6. Copy feedback, send to creator

## Core Features

### Video Processing Pipeline
- URL detection: parse link to determine source (YouTube, Drive, Dropbox, raw)
- YouTube private videos: supported via `yt-dlp --cookies-from-browser chrome`
- Frame extraction: ffmpeg, smart interval sampling
- Transcription: yt-dlp pulls YouTube captions first; Whisper (local) as fallback
- Analysis: Claude API vision + text against checklist + tone/sentiment + product inventory + sponsorship check

### Campaign Checklists
- Stored as JSON in Obsidian vault (symlinked into project)
- Each item: description, required (bool), suggested placement
- New campaigns created by uploading PDF/TXT/MD brief or pasting text; Claude parses into checklist

### Universal Sponsorship Disclosure Check (LEGAL)
Runs on EVERY video regardless of campaign. Scans transcript and on-screen text for FTC-required disclosure ("Sponsored by Insta360", "#ad", "paid partnership", etc.). If missing, prominent legal warning at top of report with copy-paste reminder.

### Report Output
- Embedded HTML5 video player with timecode seeking
- Pass/fail badges with confidence %
- Copy-paste feedback messages per missing item and combined
- Tone summary, bonus positives, negative product mentions (with copy-paste)
- Products mentioned inventory (name, verbal/visual, timecode)
- History: saved results JSON (small, no video storage)

### Kill Switch
- Config flag in `server/config.js`: `ENABLED=true/false`
- Toggleable via Telegram bot command
- When off: returns "Maintenance mode" to all users
- Only Sky controls this

### Credits / About
"..." menu on every screen opens overlay: "Built by Sky Gidge", contact info, version, "Powered by Claude"

## Design

### Brand Tokens
- Background: gradient #2F2E2B to #121211
- Primary accent: Insta360 Gold #FFD200
- Text: #F2F0EB / rgba(255,255,255,.55) / rgba(255,255,255,.28)
- Pass: #34D399, Fail: #FF4D4D, Info: #60A5FA, Products: #FBBF24
- Surfaces: rgba(255,255,255,.045) + 1px rgba(255,255,255,.07) border
- Font: Helvetica Neue / SF Pro Display

### Design References
- `reference/skys-prepost-v6.jsx` -- interactive React mockup with all screens
- `reference/assets/` -- exported graphics from Claude Design (app icon, custom elements)
- `reference/design/` -- Claude Design handoff bundle (if available)

When building the frontend, check `reference/assets/` and `reference/design/` first. If polished assets exist there, use them instead of recreating from the mockup.

## Tech Stack

- Backend: Express (Node.js)
- Frontend: React + Vite
- PWA: vite-plugin-pwa
- Dependencies: yt-dlp, ffmpeg, whisper.cpp (all via brew), @anthropic-ai/sdk

---

## Build Sessions

The project is divided into sessions. Each session is one focused Claude Code sitting. Complete one before moving to the next.

### Session 1: Project Setup
Goal: Scaffolded project, all dependencies installed, dev server running.
- Initialize Node project with package.json
- Set up Vite + React frontend scaffold
- Set up Express backend scaffold
- Install all npm dependencies
- Install system deps: `brew install yt-dlp ffmpeg`
- Create the symlink to Obsidian campaigns folder
- Create `server/config.js` with kill switch flag and paths
- Verify: `npm run dev` starts both frontend and backend
- Done when: You see the dev server running and a blank React app loads in browser.

### Session 2: Download Pipeline
Goal: Paste any supported URL, server downloads the video to `server/tmp/`.
- Build URL detection (YouTube, Drive, Dropbox, raw)
- Implement yt-dlp download with cookie auth support
- Implement Google Drive direct download
- Implement Dropbox direct download
- Implement raw URL download
- Build POST /api/analyze endpoint (just the download step for now)
- Done when: You can POST a YouTube URL and see the .mp4 appear in `server/tmp/`.

### Session 3: Frame Extraction + Transcription
Goal: Downloaded video is split into frames and transcribed.
- ffmpeg frame extraction (smart intervals, key frames)
- yt-dlp caption extraction
- Whisper.cpp local fallback transcription
- Wire into the analyze endpoint (download then extract then transcribe)
- Done when: POST a URL, get back a folder of frame images + a transcript text file.

### Session 4: Claude API Analysis
Goal: Frames + transcript + checklist go to Claude, structured results come back.
- Build the Claude API prompt (frames as images, transcript as text, checklist as requirements)
- Include sponsorship disclosure check in prompt
- Include tone/sentiment analysis in prompt
- Include product inventory in prompt
- Parse Claude's response into structured JSON
- Wire into analyze endpoint (full pipeline: download then extract then transcribe then analyze)
- Save results to `data/history.json`
- Done when: POST a URL + campaign ID, get back a full structured JSON report.

### Session 5: Frontend Core App
Goal: Port the mockup into a real React app with real API calls.
- Port home screen, campaign list, source select, link input, camera roll
- Wire up to real POST /api/analyze endpoint
- Real progress streaming (server-sent events or polling)
- Campaign creation flow (upload brief or paste text, call Claude to parse)
- Use design assets from `reference/assets/` and `reference/design/` if available
- Done when: Full flow works: pick campaign, paste link, see loading, get real results.

### Session 6: Frontend Results + Video Player
Goal: Results page matches mockup, video player with timecode seeking works.
- Embedded HTML5 video player (server streams video via GET /api/video/:id)
- Timecode buttons seek player to exact second
- All report sections: sponsorship, checklist, tone, positives, negatives, products
- Copy-paste feedback buttons
- History page (reads from data/history.json)
- Credits / About overlay
- Done when: Full report renders with working video player and timecoded seeking.

### Session 7: PWA + Networking + Polish
Goal: Installable on phone, accessible outside local network.
- PWA manifest (name, icons, theme color, fullscreen)
- App icons (use assets from reference/ or generate)
- Service worker via vite-plugin-pwa
- Cloudflare Tunnel setup (or Tailscale fallback)
- Kill switch implementation
- Error handling, loading states, edge cases
- Test on iPhone via "Add to Home Screen"
- Done when: Boss can open a URL on their phone, tap "Add to Home Screen", and use the full app.

---

## Notes

- Claude API cost per check: ~$0.05-0.15 depending on frame count
- Whisper runs locally on Mac Studio, no API cost
- No authentication needed (private network)
- Single link input field handles all URL types (backend detects)
- Sponsorship disclosure check is universal, not per-campaign
- Campaign JSONs live in Obsidian vault via symlink
- History saves results JSON only (few KB each), not videos
- Videos in server/tmp/ should auto-cleanup after 24 hours
