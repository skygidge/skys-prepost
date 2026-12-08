# Open Questions for Sky

_Started 2026-12-07 by Claude Code while planning the Deep Integration release (see `PLAN-2026-12-07.md`)._
_Codex and Claude: append new questions at the bottom. Sky: answer inline after each one (e.g. `→ ANSWER: ...`)._
_Where the app had to pick an interpretation to ship today, the **current behaviour** is noted so you know what to correct._

## Deep Integration check (Xinkai Wang)

1. **Check #5:** we pass if the first dedicated segment **starts** by `max(duration/3, 3:00)`. Is "appear within" about the start, or must the whole segment fit?
2. **Check #4:** "total dedicated segment" = the **sum** of all Insta360 segments, or one continuous block only?
3. **CTA:** does a pinned comment or description-only link count, or only spoken/on-screen? Should repeats under 30 s apart count as one?
4. **Check #6:** is there an official list of A1 key features to look for? What qualifies as "corresponding BTS"?
5. **Check #7:** "A1 drone" = Antigravity A1? Is the 20% measured over the whole video or only the dedicated segment? Can you share a reference A1 clip to calibrate against?
6. **Check #8:** should we also *check* the title/description (e.g. Insta360 link in the first 2 lines, #ad), or only record them? Should YouTube links auto-fill them?
7. The name says "5 Rules" but there are 8 checks. Rename?
8. Model and cost: Claude Opus 5.5 at roughly $0.30–0.80 per Deep Integration check, with server-side refusal fallback on. Is that OK, or should we use a cheaper model?
9. Keep the Deep Integration report also showing the FTC disclosure check (currently yes)? Add tone and products too?
## App & operations

10. Archived briefs are kept on disk, not deleted. Delete permanently?
11. Admin screen + analysis endpoints have no password (public repo + public site = anyone can spend credit). When do you want protection?
12. Keep `dev.skysprepost.app` staging after today?
13. Uploaded videos are kept forever in `server/tmp/`. Add a compressed playback copy + delete the original after analysis?
14. Docs list the campaigns path as `/Users/sky/...`; on this Mac it's `/Users/insta360macstudio/Desktop/CLAUDE/Work/PrePost/Campaigns`. Which is canonical?
15. A stale pip `yt-dlp` exists at `~/Library/Python/3.9/bin`. OK to uninstall it?
16. Internal disk is 95% full from After Effects cache (~424 GB). Clear it, cap it, or move it?

## Added during build (Codex / Claude append below)

17. Homebrew removed the medium.en model from its versioned share directory. The release now supports `WHISPER_MODEL_PATH` and a gitignored project `models/` folder; restoring the same full-precision medium.en model, not silently substituting a smaller model. Is a shared persistent model directory preferred after today's release?
18. Reviewer-approved change to the original plan: uploads use 8 MiB chunks, up to 400 chunks, still capped at 3 GiB. A 50 MiB public chunk failed with 524; a 16 MiB probe took 65.7 seconds. Keep the smaller default for slow phone uplinks.
19. Drone percentage currently rounds the sampled-frame share before comparing to 20%, as the approved plan specifies. Should a future release compare the unrounded share strictly (e.g. 19.74% would fail rather than show/pass as ≈20%)?

