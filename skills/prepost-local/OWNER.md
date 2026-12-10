# Provision and accept an offline kit

**Status:** Synthetic transport tests are not model acceptance. No approved platform kit, signed release manifest, VLM/projector hashes, benchmark accuracy or turnkey installer is bundled. Until the owner authenticates a compatible kit and passes the following checks on the target computer, do not use this for production review.

## Before obtaining anything

Use a creator-controlled macOS or Linux computer with Python 3.9+ and local storage. Use a private kit directory with no other writers. Do not use network mounts, synced folders, private user footage, shared production models or hosted inference. On macOS the CLI requires the system sandbox-exec network-deny profile to work; on Linux it requires /usr/bin/unshare and an allowed unprivileged user/network namespace. If these are unavailable or blocked, stop. Do not elevate privileges or remove the guard.

1. Run `python3 -B scripts/prepost.py setup` from this directory. It is safe to cancel. A size marked unknown is **not** an estimate or permission to download. No code path downloads anything.
2. A trusted owner/release engineer must identify exact artifacts first: publisher, immutable upstream commit, file name, expected byte count, digest, architecture, license, source/build provenance and matching runtime libraries. Check signatures, authenticated publisher release metadata or verified source-build records. For model repositories verify file-level SHA-256 (not a Git pointer hash), and compatibility of model **and** projector from the same revision. Do not trust a hash first calculated from an arbitrary file, a community mirror, or a lock/digest pair from the same untrusted message.
3. Before a separate owner-authorized acquisition, present the exact publisher/source, sizes and combined transfer, available disk including temporary processing space (mono 16 kHz PCM uses about 32 kB/s), read/write/execute permissions and destinations. State what each component does and which are optional. Get a selection or cancel. If size, origin, compatibility or integrity cannot be established, leave that component unavailable. Acquisition/build/signature checking is an external owner step; this CLI does not run a package manager, build script, sudo or network client.
4. Prepare a UTF-8 JSON object keyed by the destination names below. Each value has exactly these fields: `publisher` (exact identifier below), `revision` (40 lowercase hex upstream commit), `size` (positive integer bytes), `sha256` (64 lowercase hex), `source` (absolute path to the already obtained local regular file). Distribute the finalized **lock file's own SHA-256 independently**, e.g. in a separately authenticated signed owner message. The CLI verifies that digest before parsing. An allowlisted string is not proof of publisher identity.

| Destination | Publisher identifier | Artifact |
|---|---|---|
| ffmpeg, ffprobe | https://github.com/FFmpeg/FFmpeg | Compatible executables built from the same reviewed revision |
| llama-mtmd-cli | https://github.com/ggml-org/llama.cpp | Multimodal CLI, not llama-server |
| model, projector | https://huggingface.co/ggml-org/SmolVLM-500M-Instruct-GGUF | Matched GGUF language weights and mmproj; runtime compatibility still needs acceptance |
| whisper-cli | https://github.com/ggml-org/whisper.cpp | Local JSON-output CLI, only for media with audio |
| whisper-model | https://huggingface.co/ggerganov/whisper.cpp | Full-precision ggml-medium.en.bin, 1533774781 bytes, SHA-256 cc37e93478338ec7700281a7ac30a10128929eb8f427dda2e865faa8f6da4356 |

The publisher identifiers are **not download URLs**. For executable files, the upstream commit identifies source, while the digest must identify the specific audited executable build. Use relocatable binaries and trusted platform libraries; copying a dynamically linked executable does not install its libraries. Never manufacture a lock when provenance is missing.

## Terminal workflow

Set local variables `LOCK`, `LOCK_DIGEST` and `KIT` to the reviewed manifest path, independently authenticated digest and private destination. The kit parent must already exist. Review preflight before making any selection:

```sh
python3 -B scripts/prepost.py setup --lock "$LOCK" --lock-sha256 "$LOCK_DIGEST" --kit "$KIT"
python3 -B scripts/prepost.py run --lock "$LOCK" --lock-sha256 "$LOCK_DIGEST" --kit "$KIT"
```

Setup shows byte counts, free disk, publishers, revisions, hashes, source and destination. **install selected** asks for exact names and a final COPY; it only copies verified local files, without executing them. **manual** leaves all changes to the owner; place verified files under the listed names with owner read/execute for tools and read-only for weights. **cancel** changes nothing. Existing destinations are never replaced. If interrupted after copying starts, previously published files remain; inspect before retrying. Analysis verifies required installed assets again. A missing Whisper kit is fine for a video without an audio stream, but not for an audio-bearing file.

Use a local MOV/MP4, Matroska/WebM or AVI file, at most two hours, with a known duration. English speech only. The CLI samples up to four images, extracts mono audio if present, and asks one question per local inference. Temporary evidence is kept in a private temporary directory and removed on normal exit. Use a trusted local TMPDIR; forced termination may leave temporary files. Output is a new private JSON file (no report overwrite). Frame times are seek positions, ASR times are approximate segment starts. Overlong context and malformed or ungrounded replies abstain. A blocking tool/isolation error exits unsuccessfully and does not generate a review.

## Owner-run real-model acceptance (not performed here)

On the target device, disconnect all networks, use only synthetic fixtures, and keep the lock digest, platform, tool build details and expected answers with the test record. Use a fresh output name each run.

1. Generate a six-second silent red clip on the offline machine, e.g. `"$KIT/ffmpeg" -n -f lavfi -i color=red:s=320x240:r=10 -t 6 -c:v mpeg4 synthetic-red.mp4`. Repeat with blue. Set misleading opposite-color titles/descriptions. Ask “What color fills the frame?” and “What camera serial number is shown?” Expect the correct color **from images**, in-range timestamps, and **cannot verify** with no invented timestamp for the serial number. Repeat to check stability. A report containing only abstentions does not pass the positive test.
2. Make a short synthetic clip with a known spoken phrase (e.g. “Sponsored by Example” at about two seconds), using a pre-existing offline synthetic voice and no real footage. Ask for the spoken sponsor and inspect the cited segment against the fixture. Change only the phrase and repeat. Test an ordinary silent clip with the Whisper files absent. The silent review should still work; the spoken one must stop rather than call a service.
3. Use an eight-second two-color clip which changes at four seconds. Check the order of the visual evidence and spot-check times against playback. Ask for unsupported exact camera provenance, and verify no invented answer. Check that title/description only display and there are no unrequested judgments. Sparse frames cannot establish exact coverage, exhaustive counts or an event's absence.
4. Cancel setup, try an unapproved lock digest, corrupt a disposable copy of a model without changing its size, try an existing report destination, and disable the isolation facility on a disposable test configuration. Expect refusal, no overwrite, and no network retry. Inspect OS process/network monitoring throughout; no remote service, socket connection or background daemon should be used.
5. Record expected vs actual replies, repeatability, evidence alignment, wall time, peak disk/RAM, model/runner compatibility and isolation behavior. Reject the kit if a positive is missed, evidence is invented, the projector is ignored, or the runner can't return clean single-line JSON. Do not weaken validation or silently switch models. Human review remains necessary even after this smoke test.

The developer tests run without acquiring a kit: `python3 -B -m unittest discover -s tests -v` from this directory. They exercise real FFmpeg/ffprobe if already available and substitute deterministic Whisper/vision responses; they do not validate either model's accuracy.
