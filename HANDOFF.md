# Handoff — Sky's PrePost

_Written 2026-08-24._

## Status

- Site live: `https://skysprepost.app` and `/api/campaigns` both return 200.
- Git: history through `709043a` plus doc updates (2026-11-30), pushed to `origin/main`.
- Deploys are automatic: push to `main` → GitHub webhook → Mac Studio pulls + builds.

## Next steps

### 1. Chunked upload — still not built
Camera-roll uploads fail past ~100MB (Cloudflare's free-plan body cap; link-based sources are unaffected). A full implementation plan exists in **[STUDIO-TASKS.md](STUDIO-TASKS.md)** (written 2026-06-17) — client chunking in `analyzeUpload()` ([src/api.js:118](src/api.js)), a new `POST /upload-chunk` route, server-side reassembly into the existing `pendingUploads` path. That plan requires the Mac Studio (only place that reproduces the tunnel's 100MB cap) — it was handed off but never executed. Do that work there, not on a laptop.
**Workaround meanwhile:** paste a Drive/Dropbox/YouTube link instead of uploading.

### 2. yt-dlp still not updated
`yt-dlp -U` fails (pip-installed). Fix, on the Mac Studio:
```
python3 -m pip install --upgrade yt-dlp
python3 -m pip install --upgrade --break-system-packages yt-dlp   # if "externally-managed"
```
Low priority — public videos already work via the no-cookie-first fallback in [server/lib/download.js](server/lib/download.js). Only private videos need this.

### 3. Optional — friendlier outage page
When the tunnel drops, visitors see Cloudflare's raw "Error 1033" page. Never deployed (dashboard writes are CSRF-blocked via browser session; needs an API token). Low priority — the real fix is keeping the tunnel up.

## Architecture & ops

- Mac Studio (`insta360macstudio`): Express on `:3001`, Cloudflare tunnel `skys-prepost` via `cloudflared`.
- launchd agents (auto-start + KeepAlive): `com.skysprepost.server`, `com.skysprepost.tunnel`. Logs in `~/skys-prepost/logs/`.
- Restart: `launchctl kickstart -k gui/$(id -u)/com.skysprepost.tunnel` (or `.server`).
- **`HTTP 530 / error 1033` = tunnel down, not a code bug** (a code bug would be 502). Kickstart the tunnel first.

## Gotchas

- iOS Safari PWA is the primary target — see CLAUDE.md's "Target Platform" section before any CSS/UI change. Verify in real Safari, not just Chromium preview.
- Videos in `server/tmp/` are kept forever (auto-cleanup removed). Disk usage grows unbounded — revisit if it becomes a problem.
- Access restriction: only touch `~/skys-prepost/` and the Obsidian campaigns folder (`/Users/sky/Desktop/CLAUDE/Projects/Work/Campaigns/`).
- Kill switch is in-memory (`server/config.js` `ENABLED`) — resets to `true` on every server restart, not persisted.

## Recent history

- `709043a` — STUDIO-TASKS.md written (chunked-upload + yt-dlp plan), not yet executed
- `2924413` — yt-dlp no-cookie-first fallback; removed 7-day tmp auto-cleanup
- `593dda8` — friendlier creator feedback tone in the analysis prompt
- `653ce37` — added README
- `54273cc` — v1.1 version sync, admin video byte-range support, share-report button
