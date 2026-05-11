# Session 2 Handoff — Mac Studio Setup Complete

## What was done (2026-05-11)

All steps from HANDOFF.md executed on the Insta360 LA Mac Studio (`insta360macstudio`).

### Installed
- Homebrew (`/opt/homebrew/bin/brew`) — must run `eval "$(/opt/homebrew/bin/brew shellenv)"` before using brew commands
- Node.js (pre-existing at `~/opt/node/bin/node`)
- yt-dlp, ffmpeg, whisper-cpp, cloudflared (all via Homebrew)
- Whisper medium.en model at `/opt/homebrew/share/whisper-cpp/models/ggml-medium.en.bin`
- GitHub CLI authenticated as `skygidge`

### Configured
- `.env` has `ANTHROPIC_API_KEY` set
- Campaigns symlinked: `~/skys-prepost/campaigns` → `/Users/insta360macstudio/Desktop/CLAUDE/Work/PrePost/Campaigns`
- `data/history.json` initialized
- Frontend built (`npm run build` → `dist/`)
- Custom PWA icon (Pre/Post text, orange+white on dark background)

### Code changes (not yet committed)
- `server/lib/transcribe.js` — changed `whisper-cpp` → `whisper-cli` on lines 83 and 103 (Homebrew installs the binary as `whisper-cli` now)
- `server/routes/admin.js` — same rename on line 53
- `generate-icon.mjs` — icon generation script (can be deleted)
- `canvas` added as devDependency
- New icon PNGs in `public/` and `dist/`

### Domain & Tunnel
- **Domain:** `skysprepost.app` — bought on Cloudflare, account `Sgidge@gmail.com`
- **Named tunnel:** `skys-prepost` (ID: `5a2e7648-de35-4468-9acd-9f06bd01fb63`)
- **Config:** `~/.cloudflared/config.yml` routes `skysprepost.app` → `localhost:3001`
- **Credentials:** `~/.cloudflared/5a2e7648-de35-4468-9acd-9f06bd01fb63.json`

## How to start the app

Both commands must be running. Open two Terminal windows:

**Terminal 1 — App server:**
```bash
cd ~/skys-prepost && npm start
```

**Terminal 2 — Cloudflare tunnel:**
```bash
eval "$(/opt/homebrew/bin/brew shellenv)" && cloudflared tunnel run skys-prepost
```

The app is then live at **https://skysprepost.app**

On the local network: `http://192.168.1.93:3001` (IP may change)

## Current limitations

- **Temporary setup** — both processes die if Terminal is closed or Mac restarts. Needs a persistent solution (launchd agents, pm2, or similar).
- **No auto-start on boot** — must manually run the two commands above after every reboot.
- **Whisper binary rename** — code changes for `whisper-cli` are local only, not committed/pushed yet.
- **Tunnel depends on this machine** — Cloudflare forwards traffic to this Mac Studio. If it's off, the site is down. For true hosting, the app would need to be deployed to a cloud server.

## Next steps to consider

1. **Persist the processes** — set up launchd agents or pm2 so the app and tunnel survive reboots
2. **Commit the whisper-cli fix** — push the code changes to GitHub
3. **Cloud deployment** — move to a VPS, Railway, Fly.io, etc. for real hosting instead of tunneling to a desk machine
4. **PWA install banner** — not implemented; users must manually Add to Home Screen via Safari
