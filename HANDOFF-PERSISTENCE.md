# Mac Studio Persistence Setup

The app and Cloudflare tunnel currently die when Terminal closes or the Mac restarts. This handoff sets up launchd agents so both start automatically on boot and stay running.

## Step 1: Pull latest code

```bash
cd ~/skys-prepost && git pull
```

This pulls the whisper-cli binary rename fix (supports both `whisper-cli` and `whisper-cpp` automatically).

## Step 2: Create the app launchd agent

Create `~/Library/LaunchAgents/com.skysprepost.server.plist` with this content:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>Label</key>
    <string>com.skysprepost.server</string>
    <key>ProgramArguments</key>
    <array>
        <string>/Users/insta360macstudio/opt/node/bin/node</string>
        <string>/Users/insta360macstudio/skys-prepost/server/index.js</string>
    </array>
    <key>WorkingDirectory</key>
    <string>/Users/insta360macstudio/skys-prepost</string>
    <key>EnvironmentVariables</key>
    <dict>
        <key>PATH</key>
        <string>/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin</string>
        <key>NODE_ENV</key>
        <string>production</string>
    </dict>
    <key>RunAtLoad</key>
    <true/>
    <key>KeepAlive</key>
    <true/>
    <key>StandardOutPath</key>
    <string>/Users/insta360macstudio/skys-prepost/logs/server.log</string>
    <key>StandardErrorPath</key>
    <string>/Users/insta360macstudio/skys-prepost/logs/server.err</string>
</dict>
</plist>
```

**Important:** Verify the node path first with `which node`. If it's different from `/Users/insta360macstudio/opt/node/bin/node`, update the plist accordingly.

## Step 3: Create the tunnel launchd agent

Create `~/Library/LaunchAgents/com.skysprepost.tunnel.plist` with this content:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>Label</key>
    <string>com.skysprepost.tunnel</string>
    <key>ProgramArguments</key>
    <array>
        <string>/opt/homebrew/bin/cloudflared</string>
        <string>tunnel</string>
        <string>run</string>
        <string>skys-prepost</string>
    </array>
    <key>EnvironmentVariables</key>
    <dict>
        <key>PATH</key>
        <string>/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin</string>
    </dict>
    <key>RunAtLoad</key>
    <true/>
    <key>KeepAlive</key>
    <true/>
    <key>StandardOutPath</key>
    <string>/Users/insta360macstudio/skys-prepost/logs/tunnel.log</string>
    <key>StandardErrorPath</key>
    <string>/Users/insta360macstudio/skys-prepost/logs/tunnel.err</string>
</dict>
</plist>
```

## Step 4: Create log directory and load agents

```bash
mkdir -p ~/skys-prepost/logs

launchctl load ~/Library/LaunchAgents/com.skysprepost.server.plist
launchctl load ~/Library/LaunchAgents/com.skysprepost.tunnel.plist
```

## Step 5: Verify both are running

```bash
launchctl list | grep skysprepost
curl -s http://localhost:3001/api/admin/status | head -c 100
```

The first command should show both agents. The second should return JSON from the app.

Check https://skysprepost.app loads in a browser.

## Managing the services

**Stop:**
```bash
launchctl unload ~/Library/LaunchAgents/com.skysprepost.server.plist
launchctl unload ~/Library/LaunchAgents/com.skysprepost.tunnel.plist
```

**Restart:**
```bash
launchctl unload ~/Library/LaunchAgents/com.skysprepost.server.plist
launchctl load ~/Library/LaunchAgents/com.skysprepost.server.plist
```

**View logs:**
```bash
tail -50 ~/skys-prepost/logs/server.log
tail -50 ~/skys-prepost/logs/server.err
tail -50 ~/skys-prepost/logs/tunnel.log
```

## After code updates

When you pull new code, restart the server:
```bash
cd ~/skys-prepost && git pull && npm run build
launchctl unload ~/Library/LaunchAgents/com.skysprepost.server.plist
launchctl load ~/Library/LaunchAgents/com.skysprepost.server.plist
```
