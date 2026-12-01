# Handoff — Sky's PrePost

_Updated 2026-11-30._

## Read this first

**PrePost needs one computer running all the time as its server.** Phones and laptops do not
run the app. They just open a web page, and every check happens on that one computer.

```
Phones / laptops  ──►  skysprepost.app  ──►  Cloudflare Tunnel  ──►  THE SERVER (Mac Studio)
                                                                    ├─ downloads the video
                                                                    ├─ pulls frames + transcript
                                                                    └─ asks Claude for the report
```

Today that server is the **Insta360 LA Mac Studio** (`insta360macstudio`).

- **If the Mac Studio is off, asleep, or offline, the app is down for everyone.** Visitors see
  Cloudflare "Error 1033". Keep it powered on, awake, and on the network.
- The app restarts itself after a reboot or crash (see "Keeping it running" below). Nobody needs
  to start it by hand.
- Moving it to another computer means repeating the full setup below on that machine *and*
  pointing the Cloudflare Tunnel at it.

### Just want to use it?

Open **https://skysprepost.app** on your phone. In Safari, tap Share → **Add to Home Screen**.
That's all. You don't need this code.

### Getting the code (no GitHub account needed)

This repo is public. Anyone can clone it, no account or login:

```bash
git clone https://github.com/skygidge/skys-prepost.git
```

Or on the repo page, click the green **Code** button → **Download ZIP**.

To get later updates: `cd skys-prepost && git pull`. (Pushing changes back needs Sky to add you
as a collaborator. Ask if you want that.)

## What the server needs

| Thing | Why | How |
|---|---|---|
| A Mac, always on | Runs everything | Mac Studio today. Set Energy Saver to never sleep. |
| Homebrew, Node.js | Run the app | https://brew.sh, then `brew install node` |
| yt-dlp, ffmpeg, whisper-cpp | Download video, grab frames, transcribe | `scripts/setup.sh` installs these |
| Anthropic API key | The analysis itself (~$0.05–0.15 per check) | Put it in `.env` as `ANTHROPIC_API_KEY=...` |
| Campaign checklists folder | The briefs videos are checked against | `campaigns` link → a folder of `.json` files. Samples are in `seed/campaigns/`. |
| Cloudflare Tunnel (`cloudflared`) | Makes `skysprepost.app` reach this Mac from anywhere | Tunnel named `skys-prepost`, on Sky's Cloudflare account |

## Setting up a server from scratch

```bash
cd skys-prepost
./scripts/setup.sh          # installs tools, asks for API key + campaigns folder
npm run build               # builds the web app
npm start                   # serves it on http://localhost:3001
```

Then install the auto-start agents and tunnel. See [deploy/README.md](deploy/README.md).

## Keeping it running (Mac Studio)

- Two launchd agents start on boot and restart on crash:
  `com.skysprepost.server` (the app, port 3001) and `com.skysprepost.tunnel` (Cloudflare).
- Logs: `~/skys-prepost/logs/`
- Restart the app: `launchctl kickstart -k gui/$(id -u)/com.skysprepost.server`
- Restart the tunnel: `launchctl kickstart -k gui/$(id -u)/com.skysprepost.tunnel`
- Health check: `https://skysprepost.app` and `https://skysprepost.app/api/campaigns` return 200.

**Troubleshooting**

| You see | Meaning | Do |
|---|---|---|
| Error 1033 / HTTP 530 | Tunnel down or Mac Studio offline | Check the Mac is on; restart the tunnel |
| HTTP 502 | App crashed or bug | Check `logs/server.err`; restart the app |
| "Maintenance mode" | Kill switch is off | Turn it back on in the Admin screen, or restart the app |

**Updates deploy themselves:** a push to `main` on GitHub triggers the Mac Studio to pull, rebuild
and restart. If an update doesn't appear, check `logs/server.log` for a failed `git pull`.

## Next steps

1. **Chunked upload (not built).** Camera-roll uploads over ~100 MB fail because Cloudflare's free
   plan caps uploads at 100 MB. Workaround: paste a Drive/Dropbox/YouTube link instead. The full
   plan is in [STUDIO-TASKS.md](STUDIO-TASKS.md). Build and test it on the Mac Studio, because only
   the real tunnel reproduces the bug.
2. **Update yt-dlp on the Mac Studio.** Only private YouTube videos need this:
   `python3 -m pip install --upgrade yt-dlp` (add `--break-system-packages` if it complains).
3. **Add a password to the Admin screen and analysis endpoints.** Right now anyone who knows the
   URLs can use them.
4. *Optional:* a friendlier outage page instead of Cloudflare's raw Error 1033.

## Gotchas

- Primary target is iOS Safari as a home-screen app. Read CLAUDE.md "Target Platform" before any
  UI change, and test in real Safari.
- Uploaded videos in `server/tmp/` are kept forever. Watch the disk.
- The kill switch lives in memory and resets to ON whenever the app restarts.
- `data/history.json` (saved reports) and `.env` are local to the server and not in the repo.
