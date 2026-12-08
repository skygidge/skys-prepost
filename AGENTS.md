# AGENTS.md — instructions for Codex (and any coding agent) in this repo

## Today: Mon 2026-12-07, deadline 6:00 PM PST

You (**Codex**) are the **builder** for today's release. **Claude Code** is the **reviewer** and runs on the same Mac Studio. You two talk through **`HANDOFF.md`** (section "TODAY"). Sky (the owner) relays "go check" messages between you.

**Read in this order before touching anything:**
1. `PLAN-2026-12-07.md`: the approved plan (phases P0–P6, exact specs, tests, cut lines). Follow it.
2. `HANDOFF.md` → "TODAY": the checkpoint protocol, where to write status, and the exact message to give Sky at each checkpoint.
3. `CLAUDE.md`: project rules (iOS Safari home-screen app is the primary target; ice/HUD design system in `src/index.css`).
4. `QUESTIONS.md`: open questions for Sky. Append new ones there; don't block on them. Pick the interpretation in the plan and note it.

## Checkpoints: you tell Sky when Claude should check

At each checkpoint (CP1–CP5 in the plan's schedule), do these two things:
1. Add a **Status log** entry in the live `HANDOFF.md` (format is in that file).
2. Tell Sky, in your chat, exactly:
   > 🔎 **CHECKPOINT N READY.** Please tell Claude: "Review CPN in HANDOFF.md"

Keep working on the next phase while Claude reviews. Read the **Review log** before starting each new phase and fix any `FIX NEEDED` items first. **CP4 is a hard gate:** do not merge to `main` until the Review log says `CP4: GO`, or Sky explicitly overrides in chat.

## Hard rules

- **Live server.** `~/skys-prepost` on `main` *is* production (https://skysprepost.app). Every push to `main` triggers a webhook that pulls, builds, and restarts the server, killing any check in progress. Do feature work on branch `deep-integration` in the worktree `~/skys-prepost-staging` (served at `https://dev.skysprepost.app`, port 3002). Only P0's hotfix and P6's merge go to `main`.
- **No pushes to `main` after 5:35 PM** (demo freeze), unless Sky asks.
- **Secrets:** never print, log, or commit `.env`, the Anthropic key, `DEPLOY_WEBHOOK_SECRET`, or `~/.cloudflared/*`. **Never run `git remote -v` or print `.git/config`.** The prod remote URL has an embedded GitHub token; `git push` works without you seeing it.
- **Don't destroy user data:** keep `data/history.json` (real saved reports; back it up before any git operation that touches it), `data/api-usage.json`, `data/bugs/`, and the campaigns folder. Archive briefs via `POST /api/campaigns/:id/archive`; never delete them.
- **Allowed paths today:** `~/skys-prepost/**`, `~/skys-prepost-staging/**`, the campaigns folder `/Users/insta360macstudio/Desktop/CLAUDE/Work/PrePost/Campaigns`, one ingress rule in `~/.cloudflared/config.yml`, `brew upgrade yt-dlp`, `launchctl kickstart` of `com.skysprepost.server` / `com.skysprepost.tunnel`. Nothing else on the system.
- **Claude model IDs in the plan are real** (Dec 2026), e.g. `claude-opus-5-5`; don't swap in older ones. The old `claude-sonnet-4-20250514` is retired, which is why every analysis has failed since June.
- **Ops cheat-sheet:** restart the app with `launchctl kickstart -k gui/$(id -u)/com.skysprepost.server`; restart the tunnel with `launchctl kickstart -k gui/$(id -u)/com.skysprepost.tunnel`; logs are in `~/skys-prepost/logs/`. Public health is `/login` →200; APIs intentionally return401 without a site session and200 after login. The webhook now installs with `--include=dev` before building. Keep local auth config in ignored .env; never bypass site protection for health checks.
