# Deploy — Mac Studio Persistence Config

These are the launchd agent configs installed on the Insta360 LA Mac Studio (`insta360macstudio`). They make the app and tunnel auto-start on boot and restart if they crash.

## What's here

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

## Logs

```bash
tail -50 ~/skys-prepost/logs/server.log
tail -50 ~/skys-prepost/logs/server.err
tail -50 ~/skys-prepost/logs/tunnel.log
```
