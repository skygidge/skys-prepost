# Agent entry point — Sky's PrePost

Read [PROJECT_INTRO.md](PROJECT_INTRO.md) before working on this project.
It is the current orientation and separates shipped behavior from pending owner
requirements. This file applies to Codex and other agents that support AGENTS.md.
Claude Code also has an entry notice in CLAUDE.md. Agents that do not load either
convention must be explicitly directed to PROJECT_INTRO.md.

## Startup checklist

1. Confirm the checkout, branch, working-tree status and recent commits. Do not
   assume production and staging are interchangeable.
2. Read PROJECT_INTRO.md, then the confirmed-answer sections of QUESTIONS.md,
   then the newest relevant status/review entries in HANDOFF.md.
3. Read CLAUDE.md for iOS/WebKit/design rules and the relevant source/tests.
4. Use a task-specific plan when current. PLAN-2026-12-07.md and the “TODAY”
   section of HANDOFF.md describe the completed December7 release, not today's
   task or a recurring deadline. Preserve their evidence; do not replay the release.
5. State material conflicts or missing authority before changing live behavior.
   Recording a requirement in documentation does not implement it.

## Non-negotiable safety and deployment rules

- Production is ~/skys-prepost on main, port3001, behind skysprepost.app.
  Do feature work in ~/skys-prepost-staging (currently deep-integration, port3002)
  or a suitable isolated worktree. Documentation edits do not require a restart.
- Publishing a push can trigger the live webhook even for a non-main branch.
  A deploy interrupts scans. Obtain approval, check authenticated active/queued
  jobs, preserve runtime data, then verify install/build/restart—not just HTTP200.
  Confirm any current deployment freeze; do not apply December7 clock times daily.
- Never print, log or commit .env, actual passwords, API/session/webhook secrets,
  Cloudflare credentials, user media/reports or billing details. Never print
  .git/config or run git remote -v; the remote URL may contain a token.
- Preserve data/history.json, data/api-usage.json, data/bugs/, campaigns, models
  and report media. Back up before any authorized operation that touches them.
  Archive campaign briefs via the API. No destructive reset/clean or unilateral purge.
- On this Mac, campaign files are under
  /Users/insta360macstudio/Desktop/CLAUDE/Work/PrePost/Campaigns.
  Historical /Users/sky paths belong to another machine.
- Limit writes to this project/staging and authorized campaign files.
  System software, Cloudflare settings, other apps' caches and power settings
  require task-specific authority; a historical allowance is not a standing mandate.
- Keep the shared full-precision Whisper medium.en model outside Homebrew's
  versioned directories. Staging shares production's model by symlink.
- Shared-password protection is intentional. Signed-out APIs returning401 are
  expected. Public health is /login returning200; use legitimate sign-in for
  protected checks. Do not disable auth to make tests/health checks pass.
- Do not substitute a familiar retired model for the checked-out model setting.
  Verify configuration and current API support before changing model or pricing.

## Review, tests and handoff

Before every phase and commit, run the owner's standing review check:

```sh
sed -n '/^### Review log/,$p' ~/skys-prepost-staging/HANDOFF.md | tail -40
```

Also inspect the bounded Review log section because the first command can show
legacy documentation at the end of the file instead of the latest actual review.
Fix new FIX NEEDED items before continuing. A GO applies to its reviewed change,
not unrelated later edits. Claude's December7 watcher is off; do not invent a
review or imply that another agent is monitoring. Establish a new checkpoint
cycle for new implementation. Explicit owner overrides must be recorded.

Run node --test and npm run build for implementation changes; install with
npm install --include=dev --no-audit --no-fund when building under production mode.
Check real Safari/iPhone behavior as appropriate and label untested flows honestly.
Paid golden-video/API tests require the task's scope and authorized credentials.

Record changes and verification in HANDOFF.md, preserving reviewer entries.
At an agreed checkpoint, use the owner's message:
“CHECKPOINT N READY. Please tell Claude: Review CPN in HANDOFF.md”.
Do not re-ask settled questions from QUESTIONS.md.

## Historical instructions

The original dated release instructions are preserved in
[docs/archive/AGENTS-2026-12-07.md](docs/archive/AGENTS-2026-12-07.md).
Use them as release history, not new authorization to deploy or alter the system.
