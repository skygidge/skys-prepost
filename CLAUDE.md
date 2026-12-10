# Sky's PrePost
### `skys-prepost`

## Start here — current project orientation

Before working, read [PROJECT_INTRO.md](PROJECT_INTRO.md), [AGENTS.md](AGENTS.md),
the confirmed answers in [QUESTIONS.md](QUESTIONS.md), and the latest relevant
entries in [HANDOFF.md](HANDOFF.md). The introduction separates implemented
behavior from pending requirements. Dated December7 deadlines and older build
notes below are historical; they are not a new task or authority to deploy.
Shared-password protection, chunked uploads and the current network-only service
worker supersede old statements about no authentication, a100MB cap or offline caching.

## IMPORTANT: Access Restrictions

Keep project writes scoped to these locations unless Sky explicitly expands the task:

1. **Project directory:** `~/skys-prepost/` (read + write)
2. **Staging worktree:** `~/skys-prepost-staging/` (read + write)
3. **Obsidian vault (campaigns only):** `/Users/insta360macstudio/Desktop/CLAUDE/Work/PrePost/Campaigns/` (read + write)

Do not modify unrelated apps, caches, system configuration or other vault folders.
Read environment-owned agent instructions when required; historical permissions
for a specific release are not blanket authorization for new system changes.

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
|   |-- main.jsx                             <- app entry, mounts App + PWA auto-update
|   |-- App.jsx                              <- root component + screen router
|   |-- index.css                            <- all styles (ice/HUD design system)
|   |-- api.js                               <- frontend API client
|   |-- components/ui.jsx                    <- shared UI components
|   |-- screens/                             <- Home, Campaigns, Source, LinkInput,
|   |                                           CameraRoll, Loading, Results, History,
|   |                                           NewCampaign, Admin
|-- server/
|   |-- index.js                             <- Express server entry
|   |-- config.js                            <- kill switch flag, paths, API keys
|   |-- routes/
|   |   |-- analyze.js                       <- POST /api/analyze (+ /upload, SSE /stream)
|   |   |-- video.js                         <- GET /api/video/:id (byte-range)
|   |   |-- campaigns.js                     <- GET/POST /api/campaigns
|   |   |-- admin.js                         <- status, kill switch, media browser, bug reports
|   |-- lib/
|   |   |-- download.js                      <- URL detection + yt-dlp/drive/dropbox
|   |   |-- extract.js                       <- ffmpeg frame extraction
|   |   |-- transcribe.js                    <- captions + whisper fallback
|   |   |-- analyze.js                       <- Claude API analysis
|   |   |-- usage.js                         <- Claude API usage tracking
|   |-- tmp/                                 <- video/frame storage (kept, NOT auto-cleaned)
|-- data/
|   |-- history.json                         <- saved report results (small JSON)
|-- campaigns/ -> SYMLINK to Obsidian vault  <- see below

/Users/sky/Desktop/CLAUDE/Projects/Work/Campaigns/   <- CAMPAIGN JSON FILES
|-- x5-launch.json
|-- go-ultra-summer.json
|-- ace-pro-2-collab.json
|-- motoamerica.json
```

### Campaign Symlink
Create a symlink so the app reads campaigns from the Obsidian vault:
```
ln -s /Users/sky/Desktop/CLAUDE/Projects/Work/Campaigns ~/skys-prepost/campaigns
```
This means campaigns can be edited in Obsidian and the app picks up changes immediately.

## Architecture

```
Phone (PWA in Safari, "Add to Home Screen")
  | HTTPS
Cloudflare Tunnel (cloudflared, launchd-managed on the Mac Studio)
  |
Mac Studio backend (Express, :3001)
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
- New campaigns created by uploading a `.txt`/`.md` brief or pasting text; Claude parses into checklist. (PDF upload is NOT supported — paste the text instead.)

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
- Config flag in `server/config.js`: `ENABLED` (in-memory, defaults `true`)
- Toggleable via `POST /api/admin/toggle` — driven from the Admin screen in the app (long-press the topbar dot to reach it)
- When off: all requests return 503 `{ error: 'Maintenance mode' }`
- Resets to `true` on server restart (not persisted to disk)

### Credits / About
"..." menu on every screen opens overlay: "Built by Sky Gidge", contact info, version, "Powered by Claude"

## Design

The app shipped with an "ice/HUD" design system (not the original gold mockup below) — dark blue-black panels, ice-blue accent, corner brackets, scanline texture, monospace HUD labels. Tokens live in `:root` at the top of `src/index.css`:

- Backgrounds: `--void #03040a`, `--surface #0a0d18`, `--panel #0d1020`
- Borders: `--border rgba(120,200,255,.10)`, `--border-bright rgba(120,200,255,.35)`
- Accent (ice): `--ice #78c8ff`, `--ice-soft #a8d8ff`
- Secondary accent (gold): `--gold #c8a96e`
- Status: `--ok #6ad7a0` (pass), `--no #ff6b6b` (fail)
- Text: `--white #f0f4ff`, `--mid #6a7490`, `--muted #3a4055`
- Fonts: `--f-display 'Chakra Petch'`, `--f-mono 'DM Mono'`, `--f-body 'Syne'`

### Design References
- `reference/skys-prepost-v6.jsx` -- original interactive React mockup (gold theme; superseded by the ice/HUD system actually shipped, but still useful for screen flow/layout reference)
- `reference/assets/`, `reference/design/` -- Claude Design handoff bundle, if present

Treat `src/index.css` as the source of truth for current visual style, not the mockup's color values.

## Tech Stack

- Backend: Express (Node.js)
- Frontend: React + Vite
- PWA: vite-plugin-pwa
- Dependencies: yt-dlp, ffmpeg, whisper.cpp (all via brew), @anthropic-ai/sdk

---

## Build Sessions

**All 7 sessions below are complete — the app is live at [skysprepost.app](https://skysprepost.app).** Kept as a record of how it was built. For current outstanding work, see `HANDOFF.md`.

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
- Videos in server/tmp/ are kept indefinitely (auto-cleanup was removed — see HANDOFF.md)
- Cloudflare's free plan caps request bodies at 100MB — camera-roll uploads of real videos currently fail at that ceiling (link-based sources are unaffected; see HANDOFF.md)
