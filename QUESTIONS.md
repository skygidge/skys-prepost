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

## Sky's confirmed answers — December 7, 2026

These answers supersede the earlier open wording. They are requirements for a future change, **not a claim that the live code already implements them**. Do not ask these questions again unless Sky changes the requirements.

- Q1: The sponsor segment must start **before 3:00**, regardless of the video's length. The first-third alternative is not wanted.
- Q2: There is **no three-minute minimum sponsor-segment duration**. The old duration requirement was a misunderstanding and must be removed.
- Q3: CTAs must be spoken or shown on screen **in the video**. Description/pinned-comment links alone do not count. Spoken/on-screen versions of one CTA are one event even if not simultaneous. A later separate reminder counts as a second CTA even with identical wording. Do not treat the old 30-second heuristic as a newly confirmed requirement.
- Q4, demonstration/BTS: At least **four features** are required. Every feature discussed must have matching footage demonstrating it. The feature demonstration and BTS can be the same footage; do not require two separate clips.
- Q5: A1 means Antigravity A1. The 20% requirement applies to the **entire video**. Positive reference footage has already been supplied; Sky's night-skyscraper clip is a confirmed **0% A1** negative. Aerial viewpoint alone is not A1 evidence; Sky emphasizes the processed-360 look.
- A1 detection design: Sky delegated finding a better approach to Codex. Reference-based positive/negative comparisons, motion evidence and explicit uncertainty were proposed; a specific new classifier design has not yet been implemented or separately approved. A later unchanged-prompt run giving 0% does not prove the false-positive problem fixed.
- Q6: **Display only** title/description; do not judge them. For YouTube, auto-fill when available and leave both fields editable.
- Q7: Rename to **A1 Deep Integration 5 Rules Check – Xinkai Wang** (this supersedes the initial "No" to a different proposed name).
- Q9, disclosure: Keep sponsorship disclosure and sponsor-segment timing as **separate checks**. Disclosure must clearly say **"This is sponsored by Antigravity"** or equivalent naming Antigravity. Spoken disclosure or clear on-screen text is acceptable.
- Q14: The actual campaigns path on this Mac is already established by the approved release: `/Users/insta360macstudio/Desktop/CLAUDE/Work/PrePost/Campaigns`. Do not ask Sky to choose the obsolete other-machine path.
- Q17: Resolved by the release goal: one permanent verified full-precision medium.en model in prod models/, shared with staging by symlink.
- Q18: Already reviewer-approved and shipped: sequential 8 MiB chunks, up to400, total capped3 GiB. Not an unanswered question.
- Q16: The old 95%-full finding is stale. The later release check showed70% used/273 GiB available. No cache cleanup is needed for this release, and other-app data remains outside scope without new authorization.

## Follow-up answers — December 7, 2026, after the questionnaire

- Official A1 feature list: **defer and bring up later**. Sky expects the list later; do not repeatedly ask during this session.
- Cost: **accuracy takes priority; no app-enforced spending cap for now**. Keep a reviewable per-operation cost record. Existing usage logging provides estimates per API call but keeps only the last1000 entries; durable, clearly labeled cost reporting is a follow-up requirement. Do not confuse estimates with the actual Anthropic balance.
- Report: **requirements only; no tone/sentiment or unrelated product inventory**. Disclosure remains a requirement as confirmed above.
- Archived briefs: Sky said to save them somewhere in GitHub and not spend time on them. **Do not delete them.** Before publishing actual brief contents, confirm the intended destination/access because the current repository is public. This answer does not authorize publishing private runtime reports, footage, credentials or billing data.
- Access protection: **defer that priority for now**. No new access-control work requested today.
- Website: keep the mobile/desktop website, including desktop drag-and-drop. They are responsive views/routes of the same app, not separate hosting products. The long-term future of the separate dev testing copy was not clearly distinguished in Sky's answer; clarify later if needed, not repeatedly now.
- Retention: **video files should be deleted after five days**. This is a requirement to implement/test later; no video purge was performed while recording answers. Deletion of saved report JSON was not requested.
- Obsolete tooling: removal of the obsolete pip yt-dlp copy is authorized; retain the working Homebrew downloader and unrelated software/data. This is not blanket permission to delete anything described as old. **Completed:** user pip yt-dlp2025.10.14 uninstalled; its launcher no longer exists; Homebrew yt-dlp2026.12.06 remains installed. No server restart or unrelated cleanup was performed.
- Threshold: **19.74% is acceptable**. Keep rounding before the20% comparison; strict unrounded rejection is not wanted.
- Hosting: **stay on this Mac Studio for now**.
- Separate request: check Mac Studio health and show where the actual Anthropic API credit balance can be viewed. Billing/usage data must remain out of this public Git repository.
- Billing verification completed privately in the signed-in Anthropic Billing page. No billing amount, payment details or address is committed here. No funds were purchased or auto-reload settings changed by Codex.

## Questionnaire history (answered or deferred above; do not ask again)

1. **Official features (remaining part of Q4; saved at Sky's request):** Is there an official list of A1 features to check against, or should PrePost identify whichever features the creator discusses?
2. **Analysis cost (Q8):** Should accuracy or lower cost take priority, and what spending limit should the app enforce?
3. **Extra report sections (remaining part of Q9):** Do you want tone/sentiment and product inventory in the Deep Integration report, or keep it focused on the requirements and disclosure?
4. **Archived briefs (Q10):** Keep them recoverable, or offer permanent deletion?
5. **Access protection (Q11):** Who should be allowed to use the app, and should access protection be the next priority?
6. **Staging (Q12):** Keep dev.skysprepost.app as a permanent testing environment?
7. **Video retention (Q13):** How long should uploaded originals and playable report videos be retained? Should saved reports remain after their videos expire?
8. **Old downloader installation (Q15):** May the obsolete pip-installed yt-dlp be removed, leaving the working Homebrew installation?
9. **Strict threshold (Q19):** Should an unrounded19.74% fail the20% requirement even if its displayed percentage rounds to20%?
10. **Hosting (new Q20):** Keep hosting on this always-on Mac Studio, or plan a move to hosting that does not depend on the office computer?

