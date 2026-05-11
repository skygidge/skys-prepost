# Mac Studio Setup Handoff

You are setting up Sky's PrePost on the Mac Studio at the Insta360 LA head office. The code is already built and pushed to GitHub. Your job is to get it running so Sky can use it from his phone on the local network.

## Step 1: Clone the repo (if not already cloned)

```bash
cd ~
git clone https://github.com/skygidge/skys-prepost.git
cd ~/skys-prepost
```

If already cloned, pull latest:
```bash
cd ~/skys-prepost
git pull
```

## Step 2: Install Node dependencies

```bash
npm install
```

## Step 3: Install system dependencies

```bash
brew install yt-dlp ffmpeg
```

Verify they installed:
```bash
yt-dlp --version
ffmpeg -version
```

Both must be available. The app uses yt-dlp to download YouTube/Drive/Dropbox videos and ffmpeg to extract frames.

## Step 4: Create the .env file

Create `~/skys-prepost/.env` with the Anthropic API key. Ask Sky for the key.

```
ANTHROPIC_API_KEY=sk-ant-XXXXX
```

This is the only secret the app needs. Without it, video analysis will fail with "ANTHROPIC_API_KEY is not configured."

## Step 5: Create the campaigns symlink

```bash
ln -sf /Users/sky/Desktop/CLAUDE/Work/PrePost/Campaigns ~/skys-prepost/campaigns
```

This links the campaigns directory to Sky's Obsidian vault so campaign JSON files are shared between the app and Obsidian. If the Obsidian vault path doesn't exist yet, create it:

```bash
mkdir -p /Users/sky/Desktop/CLAUDE/Work/PrePost/Campaigns
```

## Step 6: Create required data directories

```bash
mkdir -p ~/skys-prepost/data
echo "[]" > ~/skys-prepost/data/history.json 2>/dev/null || true
```

The server creates `server/tmp/` and `data/` on startup automatically, but history.json should exist.

## Step 7: Start the app

```bash
cd ~/skys-prepost
npm run dev
```

This starts both:
- Express backend on port 3001 (serves API + built frontend)
- Vite dev server (hot reload during development)

## Step 8: Find the Mac Studio's local IP

```bash
ipconfig getifaddr en0
```

Sky will open `http://<that-ip>:3001` on his phone (same Wi-Fi network).

## Step 9: Verify it works

1. Open `http://localhost:3001` in a browser on the Mac Studio — you should see the PrePost home screen
2. Navigate to the Admin screen (three dots menu > admin area) — all dependencies should show as installed
3. The app is ready when the home screen loads and admin shows yt-dlp, ffmpeg as installed

## What this app does

It's a PWA that checks promotional YouTube videos against marketing campaign checklists. The flow: pick a campaign checklist, paste a YouTube URL, the server downloads the video, extracts frames, pulls the transcript, sends everything to Claude for analysis, and returns a pass/fail report with timecoded feedback.

## Architecture

- Frontend: React + Vite (PWA)
- Backend: Express on Node.js (port 3001)
- Processing: yt-dlp (download), ffmpeg (frames), whisper.cpp (transcription fallback), Claude API (analysis)
- Data: JSON files in `data/` and `campaigns/`

## Optional: Whisper (for non-YouTube transcription)

YouTube videos get captions via yt-dlp automatically. For camera roll uploads or non-YouTube links, the app falls back to local Whisper transcription. To install:

```bash
brew install whisper-cpp
```

This is optional — the app works without it for YouTube URLs.

## Optional: HTTPS for PWA install

To install the app on a phone home screen (PWA), Safari requires HTTPS. Options:

**Cloudflare Tunnel (recommended):**
```bash
brew install cloudflared
cloudflared tunnel --url http://localhost:3001
```

This gives a public HTTPS URL. Sky can then "Add to Home Screen" from Safari.

**Without HTTPS:** The app still works as a regular webpage in Safari, just can't be installed as a standalone app.

## Troubleshooting

- **"ANTHROPIC_API_KEY is not configured"** — .env file missing or key not set
- **Analysis hangs on "Downloading"** — yt-dlp not installed or YouTube URL not accessible
- **Blank page at localhost:3001** — run `npm run dev` and check for errors
- **Phone can't connect** — ensure phone and Mac Studio are on the same Wi-Fi network
- **Private YouTube videos fail** — yt-dlp uses `--cookies-from-browser chrome`, so Chrome on the Mac Studio must be logged into a YouTube account with access to the video
