# Deploy — Mac Studio Persistence Config

These are the launchd agent configs installed on the Insta360 LA Mac Studio (`insta360macstudio`). They make the app and tunnel auto-start on boot and restart if they crash.

## What's here

### Staging-only report video retention

The Mac Studio user agent `com.skysprepost.staging-video-retention` runs at
login/load and hourly while the user session is active. On the first sweep
after five full days it unlinks only regular, singly-linked
`server/tmp/<scan UUID>/video.mp4` copies in the staging checkout. It uses the
later of the video and scan directory creation/modification times so a copied
file with an old source timestamp is not expired early. It never recursively
removes a directory, follows a symlink, edits report history, or contacts YouTube.
Upload-only reports lose local playback; their findings and timestamps remain.
YouTube embeds/links still use the original video, subject to YouTube availability.

Preview counts without deleting: from staging, `/usr/bin/python3 -B scripts/staging_video_retention.py`.
Test with disposable files: `/usr/bin/python3 -B test/staging_retention_test.py`.
Verify the schedule/last exit: `launchctl print gui/$(id -u)/com.skysprepost.staging-video-retention`.
The plist is copied to the Mac user's Library/LaunchAgents directory; the job
is independent of both web servers. No production cleanup is configured.

### Production services

- `launchd/com.skysprepost.server.plist` — runs `node server/index.js` on boot (port 3001)
- `launchd/com.skysprepost.tunnel.plist` — runs `cloudflared tunnel run skys-prepost` on boot (routes skysprepost.app → localhost:3001)

## Where they're installed

These files are copies for reference. The live versions are at:
```
~/Library/LaunchAgents/com.skysprepost.server.plist
~/Library/LaunchAgents/com.skysprepost.tunnel.plist
```

## To reinstall after changes

```bash
cp deploy/launchd/*.plist ~/Library/LaunchAgents/
launchctl unload ~/Library/LaunchAgents/com.skysprepost.server.plist
launchctl unload ~/Library/LaunchAgents/com.skysprepost.tunnel.plist
launchctl load ~/Library/LaunchAgents/com.skysprepost.server.plist
launchctl load ~/Library/LaunchAgents/com.skysprepost.tunnel.plist
```

## Whisper model persistence (December 2026 release)

Homebrew upgrades can remove models placed inside its versioned share directory.
Keep the full-precision `ggml-medium.en.bin` in the project's gitignored `models/`
folder, or set `WHISPER_MODEL_PATH` in the local `.env` to a persistent file.
The app prefers the project model and retains the old Homebrew location as a fallback.
After installing the model, restart the server so it resolves the new location.
Keep one verified copy in production `~/skys-prepost/models/ggml-medium.en.bin`
and symlink staging's `models/ggml-medium.en.bin` to it to conserve disk. It is
intentionally not in Git and must never be replaced with the tiny Homebrew test model.
The upstream medium.en file is 1,533,774,781 bytes with SHA-256
`cc37e93478338ec7700281a7ac30a10128929eb8f427dda2e865faa8f6da4356`.
Verify it before restarting; partial downloads use `.part` names and must not
be treated as usable models.

## Production rebuild and webhook recovery

The launchd server sets `NODE_ENV=production`. A bare `npm install` in that
environment removes development dependencies, including Vite, which is required
to build this app. Always explicitly retain build dependencies:

```bash
cd ~/skys-prepost
npm install --include=dev --no-audit --no-fund
npm run build
launchctl kickstart -k gui/$(id -u)/com.skysprepost.server
```

Before pulling or restarting, confirm there are no active/queued analyses in
`/api/admin/status`; a restart interrupts them. Preserve `.env`, `models/`,
`data/`, campaigns and saved report media. Do not reset or clean runtime data.
The webhook must run that same install command before building, then exit so
launchd restarts it. A webhook HTTP200 only acknowledges receipt: check logs
for successful install, build and restart, and verify the process actually changed.
Do not deploy during the December7 demo freeze without Sky's explicit request.

## Shared site password

`SITE_PASSWORD_HASH` and `SITE_SESSION_SECRET` are required local `.env` settings.
The hash format is `scrypt:<random-salt>:<32-byte-derived-key-as-hex>`; the signing
secret must be cryptographically random and at least32 characters. Never commit
either value or a real shared password. Missing settings fail closed with503.
Both production and staging need configuration before restarting the new server.
Changing the password verifier invalidates existing sessions. Sessions last7days;
About → Sign out clears the browser cookie. Use the public HTTPS URL.

The entire app and its APIs/media require sign-in. `/login` is the public health
page (200); signed-out API requests should return401. `/sw.js` is deliberately
public, network-only bootstrap code that clears old offline caches; it does not
contain app data or credentials. Existing PWA users may need to reload once.
The signed `/api/deploy` webhook remains independent of site sessions and still
requires its own HMAC signature. Do not disable its signature verification.

## Reading logs

```bash
tail -50 ~/skys-prepost/logs/server.log
tail -50 ~/skys-prepost/logs/server.err
tail -50 ~/skys-prepost/logs/tunnel.log
```
