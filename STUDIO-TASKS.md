# Studio Tasks — for Claude Code on the Mac Studio

_Written 2026-06-17 from a laptop session. You are running on `insta360macstudio`, the live server._

This file exists because two jobs can only be done here, on the server: updating yt-dlp (a
system binary) and verifying the chunked-upload fix against the real Cloudflare tunnel. The
laptop session could not reach this machine.

## Access restrictions (unchanged)

Touch only:
1. `~/skys-prepost/` (read + write)
2. `/Users/sky/Desktop/CLAUDE/Projects/Work/Campaigns/` (read + write)

Nothing else on the system. Exception: **Task 1** runs a `pip`/`yt-dlp` command — that is the
whole point of doing it here, and it is explicitly authorized below.

## Ops you'll need

- Express on `:3001`. Cloudflare tunnel `skys-prepost` via `cloudflared`.
- launchd agents (auto-start + KeepAlive): `com.skysprepost.server`, `com.skysprepost.tunnel`.
- Logs: `~/skys-prepost/logs/`.
- Restart server: `launchctl kickstart -k gui/$(id -u)/com.skysprepost.server`
- Restart tunnel: `launchctl kickstart -k gui/$(id -u)/com.skysprepost.tunnel`
- Deploy is automatic: push to `main` → webhook → `git pull` + `npm run build` → server exits →
  KeepAlive restarts it.
- Health: `https://skysprepost.app` and `/api/campaigns` should both return 200.
- `HTTP 530 / error 1033` = tunnel down (not a code bug); kickstart the tunnel.

---

## Task 1 — Update yt-dlp (priority, server-only)

**Why:** The installed yt-dlp is old and `yt-dlp -U` fails because it was pip-installed. This
only affects **private** videos needing cookie auth — public videos already work via the
no-cookie-first fallback in `server/lib/download.js`. So it's safe to do anytime.

**Do:**

```bash
# upgrade in place (matches the current install method)
python3 -m pip install --upgrade yt-dlp
# if it complains "externally-managed-environment":
python3 -m pip install --upgrade --break-system-packages yt-dlp

# verify — should print 2026.06.09 or newer (that's the laptop's current version)
yt-dlp --version
which yt-dlp
```

**If the version is still old after upgrading:** the binary on `PATH` isn't the pip one. Run
`which yt-dlp` and check what's actually first on `PATH`. The laptop now runs the Homebrew build
(`/opt/homebrew/bin/yt-dlp`, current); if this machine has Homebrew, `brew install yt-dlp` and
making sure `/opt/homebrew/bin` precedes the stale pip path is the cleaner long-term fix. Don't
leave two copies fighting on `PATH`.

No server restart needed — the pipeline shells out to `yt-dlp` fresh on every run.

**Optional sanity check:** analyze a public YouTube link through the app and confirm a report
comes back.

---

## Task 2 — Chunked upload (implemented 2026-12-07)

Implemented with sequential 8 MiB chunks, retry-safe streamed assembly, 400-chunk/3 GiB limits, jobs API, cancellation and bounded cleanup. Real staging golden test passed all accuracy, duration and SHA-256 checks through the public tunnel. Production verification/report IDs are recorded in HANDOFF.md CP5. The older proposal below is retained for history; today's PLAN-2026-12-07.md and review log supersede its 80 MB chunk size and append-based design.

### The actual bug

Camera-roll uploads fail at ~5% with "Upload failed". Root cause is **not** the app — it's
**Cloudflare's free plan capping request bodies at 100 MB**. The current client
(`analyzeUpload` in `src/api.js`) sends the entire video as one multipart POST to
`/api/analyze/upload`. Through the tunnel, Cloudflare rejects any body over 100 MB with a
**530** before it ever reaches Express. Link sources (YouTube/Drive/Dropbox) work because the
server downloads the file itself — those bytes never traverse the tunnel inbound.

A 530 from upload = this cap. A 502 would be a code/server bug. Don't chase the wrong layer.

### The fix

Slice the file client-side into sub-100 MB chunks, append them into one file server-side, then
hand off to the **existing** `pendingUploads` → `/api/analyze/stream` path with **zero changes**
to the streaming half. The SSE stream, `runPipeline`, and the uploaded-file branch
(`server/routes/analyze.js:98-105`) all stay exactly as they are. Only byte *delivery* changes.

### Client — rewrite `analyzeUpload` (`src/api.js:118`)

- `const CHUNK_SIZE = 80 * 1024 * 1024` — 80 MB, comfortable margin under the 100 MB cap.
- `const uploadId = crypto.randomUUID()`.
- Loop chunks **sequentially** (`await` each — order matters for naive append), sending raw
  bytes as `application/octet-stream`:
  - `POST /api/analyze/upload-chunk?uploadId=&index=&total=&campaignId=` with
    `body: file.slice(start, end)` and the existing `AbortController` signal.
  - Progress: map the upload across **0–12%** to match today's "Uploading…" → "Processing…"
    feel: `onProgress({ step: 'Uploading video...', progress: Math.round((index+1)/total*12) })`.
  - Retry a failed chunk up to 2× before giving up (absorbs transient 530s).
- The **final** chunk's response returns `{ jobId }`. From there open the EventSource exactly
  as the code does today — `new EventSource('/api/analyze/stream?jobId=&campaignId=')` — and
  leave that block untouched.
- `cancel()`: `controller.abort()` the in-flight chunk, then close the ES (as now).

No changes to `src/screens/CameraRoll.jsx` (its 3 GB pre-check stays) or
`src/screens/Loading.jsx` (the `onProgress` contract is unchanged).

### Server — add `POST /upload-chunk` (`server/routes/analyze.js`)

- New `partialUploads` Map: `uploadId → { partPath, nextIndex, total, bytes, campaignId, created }`.
- **Stream** the body to disk, do not buffer it:
  `req.pipe(createWriteStream(join(PATHS.tmp, uploadId + '.part'), { flags: 'a' }))`, await
  `'finish'`. `express.json()` (global in `server/index.js`) ignores `application/octet-stream`,
  so the raw request stream arrives intact — don't add `express.raw`, it would buffer 80 MB per
  request in memory.
- Guards:
  - Validate `uploadId` matches a UUID regex before building any path (no traversal).
  - Reject out-of-order index with **409** (client retries the chunk).
  - Track running `bytes`; reject if it exceeds 3 GB.
  - Require `campaignId`.
- On the final chunk (`index === total - 1`): close the stream, mint `jobId`, then
  `pendingUploads.set(jobId, { path: partPath, campaignId, created: Date.now() })` — that is the
  **exact shape** `/stream` already consumes at `server/routes/analyze.js:200`. Delete the
  `partialUploads` entry. Return `{ jobId }`.
- Add a sweeper for abandoned `.part` files (~15-min TTL), mirroring the existing 5-min
  `pendingUploads` cleanup, so cancelled uploads don't accumulate.
- Keep the old `/upload` route for now as a local-network fallback; retire it later.

### Test (must be done here — only the tunnel reproduces the bug)

1. **Single chunk** (<80 MB) from the phone PWA → full report, end to end.
2. **Multi-chunk** (~300 MB) from the phone PWA **through `skysprepost.app`** — the real failure
   path. Confirm: no 530, reassembled `.part` size == original, pipeline produces a report.
3. Cancel mid-upload → the `.part` file gets swept.
4. Out-of-order / forced chunk failure → 409, then retry succeeds.

### Deploy

Two options:

- **Safe:** build and run on a branch locally first —
  `git checkout -b chunked-upload`, edit, `npm run build`,
  `launchctl kickstart -k gui/$(id -u)/com.skysprepost.server`, test through the tunnel from the
  phone, **then** merge to `main` and push (which re-triggers the webhook build).
- **Direct:** commit on `main` and push; the webhook pulls + builds + restarts on its own. Only
  do this once you've verified locally — `main` is live.

Either way, end on a clean working tree and a green `https://skysprepost.app` / `/api/campaigns`.

---

## Report back

When done, note: yt-dlp's new version; whether chunked upload passed all four tests; the
commit(s) pushed; and anything you changed beyond this plan.
