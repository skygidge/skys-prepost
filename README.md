# Sky's PrePost

**[skysprepost.app](https://skysprepost.app)**

**LLMs and coding agents: start with [PROJECT_INTRO.md](PROJECT_INTRO.md) and
[AGENTS.md](AGENTS.md).** They describe the current setup, safe workflow and
confirmed requirements that are not yet implemented. December7 release notes are historical.

Video review system for checking sponsored content against campaign checklists before publishing. Built for Insta360's LA office.

To get started on [the live site](https://skysprepost.app/), see [Check your first video](docs/coworker-quickstart.md).

> **New here? Read [HANDOFF.md](HANDOFF.md) first.** PrePost runs on one always-on computer (the Insta360 LA Mac Studio) that acts as the server. Everyone else just opens [skysprepost.app](https://skysprepost.app). If that computer is off, the app is down.
>
> Get the code, no account needed: `git clone https://github.com/skygidge/skys-prepost.git` (or green **Code** button → **Download ZIP**).

## What It Does

Paste a YouTube link (or upload from camera roll), pick a campaign brief, and the app scans the video for everything the creator was supposed to include. Returns a pass/fail report with timecodes, copy-paste feedback messages, tone analysis, and a legal sponsorship disclosure check.

## Stack

- **Frontend:** React + Vite (PWA, installed via Add to Home Screen)
- **Backend:** Express on a Mac Studio
- **Video pipeline:** yt-dlp (download) + ffmpeg (frame extraction) + Whisper (transcription)
- **Analysis:** Claude API (vision + text against campaign checklist)
- **Campaigns:** JSON files in an Obsidian vault, symlinked into the project

## Supported Video Sources

- YouTube (public videos work directly; private videos fall back to cookie auth)
- Google Drive
- Dropbox
- Direct `.mp4` URLs
- Camera roll or desktop file upload — sequential8MiB chunks, up to3GiB total.
- The Upload Video page also accepts an inline YouTube link.

## Running Locally

```bash
# Install system dependencies
brew install yt-dlp ffmpeg

# Install node dependencies
npm install

# Configure local .env without overwriting existing secrets.
# Anthropic and site-auth settings are required; see deploy/README.md.

# Symlink campaigns from Obsidian vault
ln -s /path/to/your/campaigns ./campaigns

# Start dev server (frontend + backend)
npm run dev
```

## Production

The app runs on a Mac Studio behind a Cloudflare Tunnel. Deploys are triggered automatically via GitHub webhook on push to `main`.

```bash
npm run build    # Build frontend
npm start        # Start production server
```

## Project Structure

```
src/              React frontend
  screens/        Screen components (Home, Campaigns, Results, etc.)
  components/     Shared UI components
  api.js          Frontend API client
server/           Express backend
  routes/         API endpoints (analyze, video, campaigns, admin)
  lib/            Pipeline modules (download, extract, transcribe, analyze)
  tmp/            Video/frame storage, kept indefinitely
campaigns/        Symlink to Obsidian vault campaign JSONs
data/             Saved report history
public/           PWA icons and static assets
```

## How a Check Works

1. User selects a campaign brief (checklist of required talking points)
2. User provides a video (link or upload)
3. Backend downloads the video, extracts key frames, pulls transcript
4. Claude analyzes frames + transcript against the checklist
5. Returns: sponsorship disclosure check, pass/fail per item with timecodes, tone summary, product inventory, and combined copy-paste feedback

## Known Issues & Next Steps

See [PROJECT_INTRO.md](PROJECT_INTRO.md) for the implemented/pending distinction,
[QUESTIONS.md](QUESTIONS.md) for owner decisions, and [HANDOFF.md](HANDOFF.md) for evidence.

## Credits

Built by Sky Gidge. Powered by Claude.
