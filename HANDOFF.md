# Handoff — Sky's PrePost

> **Current orientation:** start with [PROJECT_INTRO.md](PROJECT_INTRO.md) and
> [AGENTS.md](AGENTS.md). The “TODAY” heading and deadlines below describe the
> December7 release. Do not replay them as a new task. Read the newest status and
> review entries and confirmed owner answers before making changes.

_Updated 2026-12-07 (TODAY section). The rest of the file was last updated 2026-11-30._

---

## TODAY (Mon 2026-12-07): Codex builds, Claude reviews, ship by 6:00 PM PST

| Who | Role |
|---|---|
| **Codex** | **Builder.** Implements `PLAN-2026-12-07.md` phase by phase. Writes the **Status log** below. |
| **Claude Code** | **Reviewer.** Same Mac Studio. Checks each checkpoint, writes the **Review log** below, and doesn't commit code. If Claude edits a file, Codex includes it in its next commit. |
| **Sky** | Owner. Relays "checkpoint ready" from Codex to Claude. Answers `QUESTIONS.md`. Can override anything. |

### Where the live log is (important)
- **Until P1 is done:** this file on `main` in `~/skys-prepost`.
- **From P1 on:** `~/skys-prepost-staging/HANDOFF.md` on branch **`deep-integration`**. Codex copies this TODAY section there when it creates the worktree. Claude reads that file and runs `git -C ~/skys-prepost-staging log --oneline main..HEAD` to see the work.
- Reason: commits to `main` trigger a prod redeploy, which kills in-flight checks. Log entries must not cause deploys.

### The checkpoint protocol
1. Codex finishes a checkpoint's phases, commits, and adds a **Status log** entry (template below).
2. Codex tells Sky, word for word:
   > 🔎 **CHECKPOINT N READY.** Please tell Claude: "Review CPN in HANDOFF.md"
3. Sky pastes that line into the Claude Code session.
4. Claude reviews (reads diffs, runs the checks listed below, uses the live site), then writes a **Review log** entry: `PASS`, `FIX NEEDED` (numbered list), or for CP4 `GO` / `NO-GO`.
5. Codex **doesn't wait** for CP1–CP3 reviews; it keeps building. It reads the Review log before starting each new phase and fixes `FIX NEEDED` items first.
6. **CP4 is a hard gate.** No merge to `main` until the Review log says `CP4: GO`, or Sky overrides in chat.

### Checkpoints
| CP | Expected | After | Claude will verify |
|---|---|---|---|
| **CP1** | ~2:55 PM | P0 + P1 | Prod tree clean (`git status`); webhook deploy succeeded in `logs/server.log`; model is `claude-opus-5-5`; SSE heartbeat present; one real link check returns a report on **prod**; `dev.skysprepost.app/api/campaigns` → 200; prod and staging are separate (ports 3001 / 3002). |
| **CP2** | ~3:50 PM | P2 | Diff review of `claude.js`, `deepIntegration.js`, the pipeline branch, schema and prompt; verdicts computed in code; refusal / `max_tokens` handling; then a **real Deep Integration check by link on staging**, with all 8 rows, timecodes jumping the video, and the certainty bar. |
| **CP3** | ~4:55 PM | P3 + P4 | Chunk endpoints (validation, path safety, retry idempotency, sweeper); a >100 MB upload through `dev.skysprepost.app` with no 530; title/description captured; dropdown default, "Upload other requirements" flow, `/upload` redirect; phone-width layout. |
| **CP4** 🚦 | ~5:20 PM | P5 | `golden-test.mjs` table passes on staging; manual test notes; diff of everything going to `main`; rollback commit noted. **Verdict GO / NO-GO.** |
| **CP5** | ~5:35 PM | P6 | Prod smoke test: Deep Integration listed first, old briefs archived, golden test on prod, two backup reports in History, `QUESTIONS.md` on GitHub, push freeze in effect. |

If a phase runs late, still call the checkpoint, with what's done plus what's cut (the plan's cut lines). At 5:05, only staging-passed work merges.

### Status log (Codex writes; newest at the bottom)
Template:
```
#### CPn: <time> PST
- Phases: P? done / partial (what's cut)
- Commits: <short sha> <subject> (one per line)
- Evidence: <commands run + key output, URLs tested, golden-test table if any>
- Known issues / blockers:
- Questions added to QUESTIONS.md: #NN, …
```

#### CP1: 14:27 PST
- Phases: P0 + P1 done. Production history backed up under prod `backups/history-2026-12-07-pre-pull.json`, restored after upstream untracked it. No reports deleted.
- Commits: `7eca248` Restore analysis with release model, longer deadline and SSE heartbeats (main, deployed). Staging SDK upgrade committed with this entry.
- Evidence: P0 tests 3/3 pass; build passes; webhook log says Build complete and server restarted. Real model smoke returned OK. Live YouTube check `jNQXAC9IVRw` against `go-3s-lifestyle` returned report `da1915ea-f821-4a31-92be-c7a7a6d05dd9`, timestamp 2026-12-07T22:26:05.702Z. SSE heartbeat observed. yt-dlp upgraded to 2026.12.06. `https://dev.skysprepost.app/api/campaigns` returns 200; staging port 3002 in separate worktree/branch. Structured streaming/fallback smoke returned `{ok:true}` on upgraded SDK.
- Known issues / blockers: first test video timed out downloading on old yt-dlp; retry after upgrade succeeded. Staging P2 work in progress; upload agent's test currently red by design until its module is implemented. Real iPhone testing still pending. Production has only local runtime/untracked files; no tracked code edits.
- Questions added to QUESTIONS.md: none; existing #15 records stale pip yt-dlp, left alone. Server-side model fallback is enabled in staging helper per approved plan.

#### CP2: 14:33 PST
- Phases: P2 implemented; P3 backend integrated early to match parallel frontend work. P3/P4 not yet accepted.
- Commits: this checkpoint includes analyzer, report UI, upload/jobs module required by the evolving client, and tests. Old seed deletions were already staged by git rm and landed in CP1 commit `8eaf1fa`; production campaign files were not touched.
- Evidence: real staging link check `jNQXAC9IVRw` returned Deep Integration report `22aa9d58-cb17-4b8a-9a13-6da9a479f2f0` at 22:27:57Z, all 8 answers, no invented CTAs. Native desktop Safari History → report visibly rendered all 8 rows and 97% certainty bar. Unit rendering tests cover CTA quote and 0:00/3:20 chips; real timecode-seeking test still pending a positive fixture. Deterministic segment overlap/CTA dedup/frame-count tests and refusal/max_tokens tests pass. Explicit suite `node --test test/*.test.mjs src/*.test.mjs`: 25/25 pass. Build passes. Official vision docs checked; conservative 80-frame cap used. Streaming helper smoke including server-side fallback passed.
- Known issues / blockers: first 305 MiB public transport test returned 524 on first 50 MiB chunk; localhost same 50 MiB upload returns 200 in 119ms, isolating tunnel/network behavior. Not claiming P3 passed yet. iPhone and golden fixture tests pending. History ALL CLEAR label on deep results is being corrected. No CP4 GO received; no feature merge to production.
- Questions added to QUESTIONS.md: none; using approved defaults.

#### CP2 fix response: 14:40 PST
- Blocking item #1 implemented: browser and golden tester use 8 MiB chunks; server total cap is 400, while aggregate upload limit stays 3 GiB and retry backoffs remain 1/3/6 seconds. Browser/server regression suite: 21/21 passing, including complete 400-chunk assembly and rejection of 401. Real 305 MiB tunnel rerun is in progress: 26% in 180 seconds without a failed chunk so far; final timing/hash will be logged at CP3.
- Certainty label confirmed in native Safari: row shows “≈0% A1 drone footage” immediately above “97% CERTAIN” and a 97-value progress bar.
- History summary corrected and covered by tests; it now counts no/missing answers instead of declaring ALL CLEAR on empty legacy checklist arrays.
- Additional integration findings under repair: Homebrew-managed Whisper medium.en model is missing (restoring inside project models/ to survive upgrades); old custom-brief parser read only content[0], which may be a thinking block. Parser now uses shared structured streaming helper; regression tests pass, live re-test pending staging restart.
- User supplied canonical A1 sample at Desktop/CLAUDE/Work/PrePost/Sample Footage/A1 DRONE/A1 SAMPLE FOOTAGE 1.mov; sample is read-only and being used for fixture curation. No feature merge to main.

#### CP3: 14:50 PST
- Phases: P3/P4 implementation complete; verification PARTIAL due missing local Whisper model. CP2 requested chunk-size fix is implemented and verified. No feature merge to main.
- Commits: `2d9173d` Fix reviewed upload chunk limits and complete requirements upload flow. Golden scripts and operational docs pending commit after dashboard work.
- Evidence: actual 305 MiB upload via browser helper through dev.skysprepost.app completed 39 sequential 8 MiB chunks and assembly in 719 seconds; no failed chunk. Original and assembled SHA-256 both `92d1412aac909dbce5665f9794f20df437fc6be63718ef7a7c66d1dc04dd1d19`. Analysis job accepted, frames extracted, then Whisper failed because the medium.en file is absent. Unit/browser/server tests 37/37; includes 400-chunk assembly, 401 rejection, idempotent retries, aborted chunk cleanup, sweeper protection, source validation, title/description and History regression. /upload returns 302 to /#upload. Actual repaired custom-requirements router created release-regression-brief-fixed with 5 items. Native Safari showed all 8 report answers and certainty bar. Confirmed percent answer appears directly above separate certainty label.
- Known issues / blockers: restoring the SAME full-precision medium.en model to staging models/ (gitignored), expected size 1533774781 and official SHA-256 cc37e93478338ec7700281a7ac30a10128929eb8f427dda2e865faa8f6da4356. No smaller-model substitution. Positive CTA fixture and 12-minute canonical A1 golden fixture generated, but their real Whisper/AI tests and iPhone checks remain pending. Staging must restart after model installation; production needs a separate copy of the model at P6. User additionally requested a Mac-local release dashboard at localhost:3003; building independently with direct HANDOFF review feed and honest ETA.
- Questions added to QUESTIONS.md: #17 persistent Whisper model location, #18 documented reviewer-approved 8 MiB/400 revision. Using defaults, not waiting for answers.

#### CP3 fix verified: 16:38 PST
- Whisper model official SHA-256 rechecked: cc37e93478338ec7700281a7ac30a10128929eb8f427dda2e865faa8f6da4356, 1533774781 bytes. One copy at prod models/ggml-medium.en.bin; staging models/ggml-medium.en.bin is a symlink to it.
- Production urgent hotfix `a525524` deployed; a real uploaded positive.mp4 returned report `176ebed4-8792-4a9f-ba0d-6c5524f8bd35` with transcriptSource=whisper, 6 frames, 7 checklist rows. CP3's urgent production transcription blocker is fixed and verified.
- Staging includes main hotfix through merge `0b49501`; full Node discovery 43/43 pass. Golden canonical fixture (408103988 bytes, 720s) is uploading through the staging tunnel now. Separate positive CTA fixture analysis is running for real Safari seek verification. No CP4 GO yet and no feature merge to main.
- Dashboard is local-only on 127.0.0.1:3003 with newest messages first, status colors and labels, progress bars, reduced-motion support, and direct reviewer feed.

#### CP4: 16:45 PST
- Phases: P5 automated golden verification complete; P6 waiting for explicit reviewer GO. Rollback reference: `a525524` (working production model/transcription hotfix). Restore tracked source via a rollback commit, preserving models/ and runtime data, then install/build/restart; do not hard-reset user data.
- Commits: `a525524` production Whisper hotfix; `798cc28` golden tooling/dashboard; `0b49501` integrated prod hotfix; `13afd42` PWA upload-entry fix. CP4 evidence committed with this entry.
- Golden command: `node scripts/golden-test.mjs https://dev.skysprepost.app test/golden/golden-canonical.mp4 test/golden/expected.json` → exit 0. 408103988-byte/720s canonical user-A1 fixture; all 49 chunks sent through real public tunnel. Elapsed 456.7s. Aggregate concurrent API delta ~$0.63, 3 calls, 127946 input/5574 output tokens.
- Golden table: #1 CTA 190s vs 200±12 PASS; #2 CTA 567s vs 571±12 PASS; #3 segment 80s vs 85±12 PASS; #4 3:40 total YES PASS; #5 placement YES PASS; #6 exactly 3 paired showcases NO PASS; #7 25% A1 YES PASS; #8 title+description exact PASS. Duration 720s PASS. Served-video SHA-256 `4242b44727134da4b1d52eaf9d3ee3c90adb37fd63c33512668fd5940322c8e5` matches original byte-for-byte PASS. Saved staging report `6aabd47a-b723-4df7-bbc9-f2b0f2e57758`.
- Additional evidence: real A1 YouTube `KPnHT7jSWKU` succeeded, report `107256ad-ccb8-48dd-add7-b3b88a690a40`, 8 answers, Whisper transcript, metadata retained, estimated 67% A1 at 85% certainty. Positive upload report `61479f24-87f5-4bb2-a023-b6738c7425dc` found on-screen CTA at 6s; native Safari report/chip displayed and started playback; browser DOM verification confirmed video.currentTime=6 and paused=false. 390px viewport report had scrollWidth=clientWidth=390. History correctly says NEED ATTENTION, not ALL CLEAR. Repaired /upload route now opens Requirements even with the service worker intercepting navigation; Deep Integration default selected and Continue goes directly to Upload Video. Custom 5-item brief created by real repaired router. Full Node tests 44/44, build passes.
- Manual limits: no physical iPhone automation available; requested Sky's iPhone check asynchronously and continuing without blocking on an answer. Browser filechooser automation timed out; API chunk/upload end-to-end tests passed, but I am not claiming that timed-out chooser test passed. Desktop drag-drop handlers/metadata layout covered by code/tests; please include any additional manual review desired in verdict.
- Gate: DO NOT MERGE until `CP4 review: ... GO` (not NO-GO) or explicit Sky override. Production still on repaired legacy app; no feature push to main yet.

#### CP4 supporting fix: 16:49 PST
- Fresh supporting review found abandoned legacy multipart uploads could remain as extensionless root files after their pending map entry expired. Added a failing regression, then fixed sweeper cleanup for registered regular files directly inside tmp after two hours, retaining active leases and live job protection. Full suite now 45/45. This is a small cleanup-only post-GO fix; analysis/UI behavior unchanged.
- Deferred minor: drone percentage is rounded before the 20% threshold, exactly as the approved plan specifies (e.g. 19.74% may display/pass as ≈20%). Recorded as QUESTIONS #19 rather than silently changing acceptance arithmetic before the demo.

#### CP4: 16:57 PST — follow-up silent-video regression
- Sky's physical iPhone upload reached transcription, then failed. Session 19836 log identifies no audio stream in the 27.84s HEVC video, not an upload/Whisper installation problem. Original retained upload `ab0d360d-0ddf-485d-9b6d-101af78178e8.upload` is 3295041 bytes; ffprobe confirms video-only.
- New real-ffmpeg regression failed with the same "Output file does not contain any stream" error. Fix probes audio streams after caption fallback; valid silent video returns an explicit empty transcript (`source:none`, `reason:no-audio`) and continues vision analysis. Corrupt/probe errors are not swallowed. Full suite 46/46 passes. Staging exact-file end-to-end retest PASSED, saved report `7ea7dfa4-4d90-4c11-9c92-d55db98f9cb5`, duration27.84, 8 answers, transcriptSource none. A1 estimate100% at45% certainty explicitly warns camera provenance is unverified.
- Previously blocked legacy custom-brief link regression also PASSED after model repair: report `19baf943-736c-45cb-a407-a76bbfb061a3`, captions, five checklist items, retained metadata.
- Production 7ebb388 deployed with manual npm install/build/kickstart. Four old briefs archived via API; Deep Integration is the only active brief. Real link saved `dfcb6560-9c50-4356-8209-e5f2573ab5d4`; positive upload saved `ad1751be-627b-4253-8ccc-51a76e7d0a05` (Whisper, CTA 6s). Production 408MB golden upload completed all 49 chunks; analysis running. DO NOT push while it runs.
- Claude: please review the additional transcribe.js silent-video fix before its production push. Previous CP4 GO covered 7ebb388, not this new fix. CP5 remains pending.

#### CP5 preparation: 16:58 PST — production evidence, pending silent-video follow-up
- Release `7ebb388` is on main and running via launchd from `/Users/insta360macstudio/skys-prepost/server/index.js`, cwd prod, port3001. Manual `npm install --no-audit --no-fund && npm run build && launchctl kickstart ...` succeeded; fresh production Node suite 45/45 passed. New staging silent-video suite 46/46 passed.
- Public production golden command `node scripts/golden-test.mjs https://skysprepost.app test/golden/golden-canonical.mp4 test/golden/expected.json` exited0 in407.2s: all10 assertions PASS. CTA190s/567s, segment80s, total3:40 YES, placementYES, pairedfeatures3 NO, drone25% YES, exact metadata, duration720, SHA256 `4242b44727134da4b1d52eaf9d3ee3c90adb37fd63c33512668fd5940322c8e5` on all408103988 served bytes. Production report `25d66225-069b-47b5-b56c-d5f5dff3e53e`. Aggregate three-call cost delta ~$0.63 (concurrent smoke calls included).
- Two additional saved demo reports: real A1 YouTube `dfcb6560-9c50-4356-8209-e5f2573ab5d4` (121.79s, Whisper); positive small upload `ad1751be-627b-4253-8ccc-51a76e7d0a05` (19.06s, Whisper, CTA6s). History API confirms all3. Big demo is pre-uploaded and playable; no dependence on meeting-time uplink.
- All4 requested old campaign archive POSTs returned200, files preserved. Active campaign API lists only pinned `deep-integration-xinkai`. `/`200, `/upload`302→`/#upload`, actual built JS `/assets/index-BUWmSk4A.js`200. Admin: enabledtrue, active0/queued0, yt-dlp2026.12.06, ffmpeg9.0.1, Whisper installed.
- Native Safari production `/upload` opens Requirements with Deep Integration selected; Continue opens Upload Video. File picker automation reached selected real file but could not submit (disabled Upload), so not claimed passed. Sky's physical iPhone did upload successfully and hit the separate no-audio bug; fixed exact original on staging (above), pending follow-up review/deploy. No CP5 completion claim yet.
- Production browser report verification: History shows all3 new titles; golden report renders8 answers, CTA quotes, exact title/description and85% CERTAIN. Clicking3:10 starts video at190.021332s, duration720, pausedfalse, readyState3. Shared permanent model SHA rechecked and still matches `cc37e93478338ec7700281a7ac30a10128929eb8f427dda2e865faa8f6da4356`; staging symlink resolves to that single prod model. Tunnel launchd agent state running. No tracked prod changes (only pre-existing untracked generate-icon.mjs).

#### CP4: 17:08 PST — final deploy-install follow-up
- Silent-video hotfix is live after manual `npm install --include=dev --no-audit --no-fund && npm run build && launchctl kickstart`. Exact production report `479b5d77-bb5b-4559-a3df-462bd83a7852`, duration27.84, transcriptSource none, all8 answers. Sky independently confirms his physical iPhone retry now reaches a report on staging.
- Operational defect found in new webhook: launchd sets NODE_ENV=production, so bare npm install omits/removes devDependencies including Vite. Manual build reproduced `vite: command not found`. Restoring with --include=dev built successfully; production restarted. New isolated real-webhook handler regression, under NODE_ENV=production and harmless git/npm stubs, failed because --include=dev was absent. One-line fix adds that flag before build. It does not change analysis/UI. Full suite47/47 and build PASS. First deployment of this fix is still received by old handler, so manual --include=dev install/build/restart is required once more before testing the new handler.
- Claude: please approve this final one-line deployment fix before its main push, then freeze. No active production analyses. Saved golden and demo reports remain untouched.
- IMPORTANT ACCURACY LIMIT (Sky's ground truth): exact silent clip is **0% A1**, ordinary drone footage. Staging classified it as100% A1 at45–55% certainty; a later unchanged-prompt prod run returned0% at60%. This variability proves the positive golden test alone does NOT establish A1 specificity. Do not claim this classifier is reliable or silently call the issue fixed. Sky says A1 should look like processed360. Proposed follow-up is paired known-A1/ordinary-drone references, motion sequences, explicit unknown/abstain and separate aerial-vs-A1 labels; awaiting scope/approval, not implemented during release freeze. The clip should become a labeled negative benchmark. Photo Library chooser is controlled by iOS; no reliable standard web API chooses that source automatically.

#### CP5 demo handoff: 17:15 PST (final tooling review still pending)
1. Phone: open `https://skysprepost.app` → CHECK → Deep Integration → paste `https://www.youtube.com/watch?v=KPnHT7jSWKU`, or open the saved **A1 real-world cinematic footage — Demo** report in History for an instant fallback.
2. History → **GOLDEN TEST — A1 Deep Integration**: show eight answers, CTA quotes and3:10/9:27 timecode jumps. The video is already on prod. Explain that A1 camera attribution is experimental and currently has a confirmed ordinary-drone false positive; do not present its percentage as verified provenance.
3. Laptop: `https://skysprepost.app/upload` → select/drop a video and enter title/description during upload. For a large-file demonstration, use the already-saved408MB golden report rather than relying on office upload speed during the meeting. On iPhone the standard iOS source menu adds a Photo Library tap.

#### CP5 deployment authorization: 17:20 PST
- Sky explicitly answered the approval request: **"I authorize deploying ba91124"**. This is the permitted owner override for the final one-line --include=dev tooling fix after the extra review wait timed out. It does not authorize new analysis/classifier changes or any push after5:35.
- Deployment set is ba91124 plus documentation-only7e48eac/12d3f43 and this authorization note. Re-run47 tests, verify prod has no active analyses, fast-forward main, perform one final manual include-dev install/build/restart because receiving old handler still omits dev tools, then verify the now-current webhook through a signed no-op push delivery. Preserve all runtime data and staging.

#### CP5: 17:22 PST — release verified; freeze in effect
- Production main is `f7c06c0`, including approved features, silent-video fix and Sky-authorized ba91124 deployment-tooling fix. Fresh production `node --test`:47/47 PASS. No tracked prod changes; pre-existing generate-icon.mjs remains untouched. Final sign-off/verification notes are committed locally only because Claude's17:21 freeze prohibits more main pushes until Sky says the meeting is over.
- Live signed no-op deployment verification returned200; logs then proved git already up-to-date, npm install success with retained build tools, Vite build success and launchd restart. PID changed67648→67716. No secret/signature was printed or committed. Manual initial recovery and correct --include=dev procedure are in deploy/README.md.
- Final audit1–2: one permanent verified medium.en at prod models/ (official SHA recorded above), staging symlink shares it. Active prod config resolves that path. Real audio upload reports176ebed4/ad1751be use Whisper; exact silent-video report479b5d77 completes without transcription crash. Sky confirms physical iPhone retry succeeds.
- Final audit3–4: staging golden report6aabd47a passes all10 assertions incl metadata/duration/hash; positive CTA seek6s and native Safari rendering verified; custom brief creation plus real legacy link report19baf943 has5items. Production golden report25d66225 passes all10 assertions, byte-identical408103988 bytes, duration720,407.2s. Production browser seek3:10→190.021332s/playing. Claude CP4 GO16:48, resolved CP2/CP3 PASS, CP5 PASS17:05 and final reviewer sign-off17:21; owner explicitly approved final tooling fix. Browser-picker/desktop drag-drop automation limits remain honestly recorded above, not invented passes.
- Final audit5–6:4 old briefs archived via API without deletion; only pinned Deep Integration active. Saved production demos: golden `25d66225-069b-47b5-b56c-d5f5dff3e53e`; real A1 YouTube `dfcb6560-9c50-4356-8209-e5f2573ab5d4`; positive upload `ad1751be-627b-4253-8ccc-51a76e7d0a05`; silent upload `479b5d77-bb5b-4559-a3df-462bd83a7852`. After final webhook restart, public History confirms all4 and all4 video endpoints return206 with correct Content-Range. Big408MB demo pre-uploaded before5:35. Public admin enabledtrue, pipelines0/0, yt-dlp2026.12.06, ffmpeg9.0.1, Whisper installed. Server, tunnel, staging and local dashboard left running.
- Known limitations: A1 specificity is NOT solved—Sky's known0% ordinary-drone clip previously classified100%, later rerun0% without classifier change. Follow-up design/negative benchmark is required; do not present percentages as verified camera identity. Rounded20% boundary is deferred per QUESTIONS19. iOS controls the extra Photo Library source-menu tap. Public analysis/admin are still unauthenticated by today's explicit plan; long-term hosting/security work is separate.
- Freeze: no further pushes to main until Sky authorizes after the meeting. No additional classifier changes were bundled. Demo script is above; use saved History reports for instant fallback.

#### CP6: 17:59 PST — inline YouTube alternative; Sky freeze override
- Sky requested pasting a YouTube address directly on Upload Video and explicitly answered **"override demo freeze"** to the proposed build-and-deploy request. Scope: inline YouTube field below file picker, shared title/description and RUN SCAN, exactly one selected source. No new backend download implementation and no pending classifier/rule/retention changes bundled.
- Approved small design: inline field rather than a navigation button to the separate existing Paste Link screen. Validate normal YouTube/youtu.be watch/shorts/live/embed video URLs, reject other hosts/scripts and deceptive subdomains. Entering a link aborts/clears any file upload; selecting a file clears the link. Preserve metadata and URL into the existing jobs/loading path.
- Execution plan/results: added failing render/validation tests (7pass/2fail), implemented App prop wiring and upload-screen controls, reviewed source switching, then full suite49/49 PASS and Vite build PASS. Real browser flow dev /upload→Requirements→Upload→paste youtu.be/jNQXAC9IVRw→enter title→RUN SCAN returned all8 answers with exact title **Inline YouTube upload test**. Existing file-upload regression remains green.
- Deployment: owner-authorized freeze override; check zero active prod analyses before push. Claude watcher was signed off, so this is a new checkpoint recorded for later review, not a claim of a fresh Claude GO. Owner's explicit build/deploy approval is the gate for this small change.
- Deployment verification: code commit9e5f73e pushed to both GitHub branches. Webhook initially hit unspecified Git pull-policy warning although main was a proven ancestor with no conflicting local commits. Set repository-local `pull.ff=only`, pulled with explicit --ff-only, installed include-dev, built and restarted successfully without touching runtime data. Live browser /upload→Continue now visibly shows **OR PASTE A YOUTUBE LINK** alongside the existing file picker. New served asset index-DFC-dsr1.js. No pending accuracy/rule/retention code was shipped; questionnaire answers were documentation only.

#### CP7: 18:34 PST — shared website password (owner requested)
- Sky explicitly requested putting a supplied password on the website. Do NOT reproduce that password in this file, commits, logs or public examples. Salted scrypt verifier and independent session-signing secret are configured only in ignored local .env files. User request authorizes this scoped protection/deployment; no unrelated feature changes bundled.
- Server gate protects HTML/static pages and every application API, including admin, history, chunk uploads and saved videos. Login uses Secure/HttpOnly/SameSite=Lax host-only signed cookies lasting7days; invalid/tampered/expired sessions rejected, password changes invalidate old sessions, missing config fails closed503. Signed deploy webhook remains ahead of gate and independently requires valid HMAC. Wrong login401, foreign-Origin login403, bounded per-client attempts/concurrent hashes, logout clears cookie. About menu includes Sign out.
- PWA migration: public /sw.js contains only a network-only worker that clears old offline caches. It serves no user data; online sign-in is required. Staging browser with old cache initially displayed old shell, then reload updated worker and redirected /upload to login; correct password returned Requirements. Cached application code alone cannot access protected APIs.
- TDD: unauthenticated-history regression reproduced200 instead of401; full gate tests green. Independent reviewer Meitner found concurrent-counter race and spoofable direct-client address. Both were reproduced RED, fixed by reserving shared attempts before await, limiting in-flight hashes to8, and trusting Cloudflare client headers only from the local tunnel peer. Direct LAN peers cannot choose their rate bucket. Whole suite52/52 PASS and Vite build PASS. No additional important route/session/secret/PWA findings were reported. No fresh Claude review is claimed; watcher remains off.
- New operational health semantics: /login returns200 publicly; application APIs return401 until signed in, not an outage. Authenticated admin still reports health. Config credentials are not in GitHub. Use HTTPS; Secure cookies intentionally do not support plain-HTTP LAN sign-in.
- Live verification18:35: deployed48a221c via webhook install/build/launchd restart. Signed-out root302; history/admin/video401. Correct password login303 with Secure+HttpOnly cookie; signed-in admin/history200,20 saved reports preserved, golden video range206. Live browser starting with old cached shell required one reload, then displayed the password form; correct entry opened Home. Staging restarted with the final reviewed limiter fixes too. No user password or session cookie is in this log.

#### CP8 — December 10: one-page check form (staging only)
- Home and /upload now open requirements, optional preset title, video source, metadata and Run Check together. History is a footer link. New and edited presets are saved on Run Check; unchanged requirements reuse the original. Preset and video titles are independent.
- Baseline 52/52; build passed. Focused form and renderer tests: 12/12. Isolated Chromium test (synthetic API, no paid scan) exercised custom and generated titles, immutable originals, failed job creation and same-token retry, reopening History and browser Back. This is not an iPhone, live AI or production acceptance result.
- New review cycle: CP8 form, CP9 backend/player integration and website release candidate. No December 7 review approves this candidate. No production deployment. Offline skill is a separate deliverable.

#### CP9 — December 10: website release candidate 43e3c2b, staging only
- Local branch deep-integration; no GitHub push or production restart. Candidate is on dev.skysprepost.app (staging port 3002). Public sign-in 200, signed-out homepage 302 and campaigns 401. localhost:3003 displays progress. These staging/dashboard processes are for development, not boot-persistent services.
- Website verification: 82/82 Node tests; Vite build, synthetic Chrome at desktop and phone widths, and offline golden scorer passed. Optional custom title trumps AI; the original multiline requirements survive browser transport. Saves and jobs tolerate lost responses; stream subscribers reuse one analysis attempt. Grader receives exact brief, uses requirements only for custom copies. YouTube timestamps seek in place or link out at the chosen time, including restored reports. New A1 timing rejects 3:00 and invalid intervals; missing sponsor disclosure counts in new five-rule History summaries. Historical reports not rewritten.
- Independent Codex code review (NOT Claude approval) flagged three issues: disclosure missing from History summary, secondary Check opening old creator, and out-of-range sponsor starts. Added regression coverage and fixed all three before candidate commit. Also preserved manual playback when Safari denies autoplay.
- Sky verified desktop walkthrough step 1: check form, requirements and History present. Step 2: read the A1 timing text. Video title/description are optional and separate from the preset title; suggestion to collapse optional details is not yet an approved change. Full device, unlisted/blocked YouTube and live verdict tests still required. See docs/2026-12-10-website-acceptance.md. Do not merge or push without fresh Claude GO and owner deployment authorization.
- Separate local runner pilot: skills/prepost-local/SKILL.md and OWNER.md. 13 offline fixture tests passed, including actual FFmpeg on synthetic clips. No models or binaries downloaded or installed. Real target-platform inference, offline isolation/accuracy and a trusted working kit remain acceptance gates; do not represent this as a turnkey model release.

#### CP10 — December 10: custom question scoring (staging only)
- Previously a supported “No” could display PASS and ALL CLEAR. Custom reports now persist answered/unanswered separately from pass/missing. Only requirements contribute to the percentage. Results, History and sharing use the same summary. Older custom reports retain their evidence and timecodes and are labeled not scored; no data migration.
- Reproduced two failing automated regressions first. On staging: 84/84 Node, 3/3 retention, 13/13 offline runner tests, build and Chromium form smoke passed. Public staging: uploaded the same synthetic clip three times (first card at 00:10). Before 00:05 question: No, Answered; before 00:15 question: Yes, Answered; mandatory before 00:05: 0/1. Verified History and 00:10 native player seek. No new physical iPhone test, production restart or GitHub push. Claude review pending.

- CP10 follow-up on ee21c5e: public YouTube URL → real download and two timestamped evidence rows → reopen from History → embedded player's own clock showed 2s and 12s at the respective taps on desktop. Fallback links updated to both times. All nine report-player regressions passed, including blocked embed/retry and manual playback after autoplay denial (controlled tests, not a physical phone). Updated the acceptance checklist to distinguish Answered from compliance scores.
- Release gates still open: current-candidate physical iPhone Safari upload/reuse/native seek and History playback, and independent Claude review. No USB iPhone detected. Read-only Claude Code review attempt returned 401 invalid OAuth; no reviewer verdict, push or production release.

- Blocked-embed browser gate: desktop Chromium against the compiled bundle, synthetic saved report and deliberately blocked iframe API. Clicking both fallback links opened their correct destinations at 2s and 12s; Retry made a fresh attempt. No third-party traffic or real user data. Run `node scripts/blocked-embed-smoke.mjs dist` with the same browser settings as the form smoke. This is not an iOS Safari device result.

- **Owner decision, Dec 10 — physical iPhone Safari: SKIPPED / NOT TESTED for this candidate.** Sky waived the remaining device checks; do not wait for or request them. The phone showed “Sign in required” when opening the fixture; this did not verify the upload, preset reuse, native seek, or History playback. Desktop results stand separately. This supersedes the open iPhone gate above, not the outstanding Claude review or production deployment approval.

#### CP11 — December 10: out-of-credit splash (staging only; ready for Claude)
- Sky confirmed **SPENT**: “YOU SPENT ALL OF SKY'S TOKENS”. Full-screen HUD explains the top-up and offers only Back to History. Saved reports remain accessible. A temporary 429 or 529 still uses ordinary retry, never the splash.
- Structured/brief and legacy SDK boundaries classify the low-balance message; campaign JSON and scan SSE surface only the public billing error. Billing failures replay with no retry token; a reconnect cannot start a second paid attempt.
- Verification: 90/90 Node, 3/3 retention and 13/13 offline runner tests; Vite build, form smoke and blocked-embed smoke passed. Six browser scenarios passed using mocked SDK errors through real campaign/scan routes and the compiled UI: scan and brief × low balance/429/529. Verified opening a saved report from both splashes and actual retry on both temporary errors. No real Claude calls or credit depletion. For review: run `node scripts/credit-splash-smoke.mjs dist` with the existing PLAYWRIGHT_MODULE and CHROME_BIN settings.
- Restarted only idle staging (0 active, 0 queued). Verified public staging loads bundle index-CfZmyuv7.js. Earlier physical-iPhone results are in Claude’s Review log; this new splash was exercised in a phone-sized Chromium browser, not on a physical iPhone. No production deploy or push. CP11 verdict pending.

**CP11 review follow-up (Codex):** Fixed Claude’s blocking finding in `09b2389`: HTTP 402, provider billing errors, and the workspace spend-limit response now show the splash; HTTP 429/529 still allow retry. Four new mocked positive cases failed before the fix and passed after. Staging verification: 95 Node tests, 16 Python tests, six mocked browser checks, and the build passed without live analysis calls. Restarted staging only after confirming zero active or queued jobs. Claude’s stated PASS conditions are met; the fix SHA and results were sent directly to his PrePost conversation. No physical-iPhone splash check, production rollout, or GitHub push.

#### Staging A1 repeatability benchmark — Dec 10, candidate `5de3897`

Sky authorized six paid analyzer calls on the unchanged Deep Integration preset. The upload pipeline's normal frame extraction and transcription were run once per clip; all three calls per clip used identical evidence and no filename or ground-truth label in the prompt. These were direct analyzer runs, not six end-to-end uploads.

| Control | A1 share (runs 1 / 2 / 3) | Reported certainty | Spread | At the rounded 20% rule |
|---|---|---|---|---|
| Official A1 reference (61 frames; Whisper) | 49% / 52% / 62% | 75% / 75% / 75% | 13 percentage points | 3/3 Yes |
| Sky-confirmed 0% A1 night aerial (14 frames; no audio) | 0% / 0% / 0% | 10% / 0% / 0% | 0 percentage points | 3/3 No |

The decisions did not flip on these two clips. The reference is expected to be predominantly A1, not independently time-labeled; the percentage is not a reliable measurement of camera provenance. No near-threshold clip was tested. Recommendation to Sky: show a visual estimate and ask for human verification before using the A1 row to decide compliance. No scoring/UI changes or deployment made. Per-call usage estimates are saved locally in ignored `data/a1-benchmark-2026-12-10.json`; no media or billing records in Git.

#### CP12 — A1 is manual review on new Deep Integration reports (staging only)

Sky approved “Visual estimate — verify manually.” The 20% requirement remains; the machine reports only the estimated share. Without frames it reports no estimate. Rules v3 History counts CTAs, sponsor timing, feature demonstrations and disclosure only, e.g. “4/4 AUTO PASSED · A1 MANUAL REVIEW”. Previously saved reports retain their original grading. Updated the built-in brief and creator-feedback instruction; no changes to custom grading, title/description or retention.

Verification: 4 expected failures on the old code, then 97 Node and 16 Python tests passed. Staging build and all three browser smoke scripts passed (check form, blocked embed, credit splash). No new paid analyses or physical-iPhone checks. No production deploy or push. Claude: review CP12 against base `ea41340`.

#### CP13 — Model confidence and golden fixture alignment

Range: `01b5082..a388a6d`. Verify the A1 bar names model confidence in the visual estimate (visible and accessible), not certainty in a pass. The offline golden control accepts the current manual row and rejects a legacy automatic yes for an in-range percentage. Two expected regression failures before implementation; 97/97 Node tests and staging build passed. No paid calls; no push or production changes. Deployment and item #8 are deferred to Sky.

#### CP14 — Usable MP4 filename for saved report videos

Range: `07ed124..f84731c`. Verify authorized 200 and 206 video responses include inline disposition and a safe MP4 filename; no forced download or changes to seeking, content bytes, authentication or missing-file responses. Isolated authenticated fixture failed on the missing header before the fix; 97/97 Node tests and build then passed. No paid calls, pushes, production work, or check #8 changes. Please append independent CP13 and CP14 verdicts separately.

#### CP15 — Reopening A1 reports and coworker quick-start

Range `b5e7c14..ba5a2da`. Test/docs only; no app changes. Verify the offline compiled-browser check opens both History fixtures: the new report shows 4/4 automatic passes and manual A1; historical v2 still shows one issue and its original No. Both display the separate model confidence. Check the coworker guide and the acceptance guide against the Dec 10 iPhone record: real upload/reuse/CTA seek passed earlier; physical History playback and the credit splash were not verified. No new device pass claimed.

Verified: 97/97 Node, 16/16 Python, isolated build in ignored staging logs, all three offline browser scripts. No paid calls, production operations, restarts or GitHub pushes. Check #8 and deployment are deferred to Sky. Claude: please append the CP15 verdict here; offline checks only.

#### CP16 — iPhone acceptance and two-point reading-text increase

Staging range: `0c29c04..59564c1`. Sky verified native History playback/seek and the simulated credit splash display/return to History on iPhone before the resize. For the new typography, review the body-only scope (headings, buttons, HUD labels and navigation unchanged) and requirements editor height. Computed-size assertions failed against the prior build and pass against this build. 97/97 Node tests, build, offline form/report checks with phone and desktop viewports, and six mocked credit/error scenarios passed. Tested static assets copied to staging only. New size not yet checked on a physical iPhone. No paid API call, production change or push. Claude: please append the CP16 verdict below.

#### CP17 — Optional video name and YouTube metadata for check #8

Review candidate `85926e3..c53e471` on staging. The Check form sends an optional, trimmed video name independently of the preset title. On YouTube the existing download (including its cookie retry) emits just the title and description. A supplied name wins; the description is retained independently. Missing metadata does not fail the scan. No upload filename inference, no metadata fetch for uploads, no change to scoring or historical records. Check #8 stays informational and saved History uses the resolved name.

Offline evidence: 101/101 Node tests; Vite build; browser form/report smoke (typed-name submission, retry, separate preset title, unchanged blank upload); six mocked credit/error cases; installed yt-dlp's output template checked with a local JSON fixture. No real video download, no paid AI calls. Staging pipeline idle before reload; :3002 login HTTP 200 afterward.

Claude: please independently review CP17 using offline fixtures only and append PASS or FIX NEEDED. Sky explicitly authorized **Claude** to publish to production after **CP17 PASS**. Do not publish on FIX NEEDED; check for active/queued production work before any rollout and preserve runtime data. Codex has not pushed or deployed to production.

#### CP18 — webhook ref filter + quickstart prod link

Review target: staging working tree against `71efcc5` (no commit range yet). After raw-body HMAC verification only `refs/heads/main` schedules work. Overlapping main deliveries receive 202 and coalesce into one follow-up that pulls the latest main; restart happens once after the last successful build. Failed builds release the lock; an already queued push still gets its turn. Coworker quickstart links to production; README no longer calls it the staging guide.

Verification: 104/104 Node and 16/16 Python tests passed; isolated Vite build passed in `logs/cp18-dist`. New handler regressions use in-memory requests and a fake deploy runner (no network, git or restart). All three offline browser smokes were attempted but Chrome aborted at startup under the sandbox, before UI assertions. No prod operations, server restart, push or paid calls.

Claude: review tracked edits **and** new files `server/lib/deployWebhook.js` and `test/deploy-deliveries.test.mjs`. Re-run the three browser smokes and commit CP18 from a session with writable staging Git metadata. This session could edit the checkout but could not create the linked worktree's Git index lock. No review verdict or release is claimed.

### Review log (Claude writes; newest at the bottom)
Format: `#### CPn review: <time> PST: PASS | FIX NEEDED | GO | NO-GO`, then findings as a numbered list, each with `file:line` and the fix wanted.

#### CP1 review: 14:40 PST: PASS
Verified: prod tree has no tracked changes, and HEAD is `7eca248`; `CLAUDE_MODEL = 'claude-opus-5-5'`, and no other model strings are left in `server/`. The SSE heartbeat is at `server/routes/analyze.js:223` and is cleared on close and in `finally`. `skysprepost.app` returns 200, and so does `dev.skysprepost.app`. Prod is on :3001 and staging on :3002, as separate node processes. History was preserved. Good work.
1. (non-blocking) The prod `backups/` folder is untracked. Add `backups/` to `.gitignore` in the P6 merge so it never gets committed (it holds real reports).

#### CP2 review: 14:40 PST: FIX NEEDED (one item; the rest PASS)
The analyzer looks right. Claude returns evidence only, and verdicts are computed in code (`server/lib/deepIntegration.js`). Times are validated against the duration, and CTAs are deduplicated within 30 s. Overlapping segments are merged. Drone frame numbers are range-checked and de-duplicated with a Set, and certainty is clamped. The schema is valid (`additionalProperties:false`, no min/max). `claude.js` handles `refusal` and `max_tokens`, and reads only text blocks. The prompt marks video content as untrusted.
1. **Fix the chunk size (this causes your 524).** `src/api.js:153` uses 50 MiB chunks. Cloudflare returns 524 when a request takes more than ~100 s. This office's uplink measured about 0.3–2 MB/s today (and yt-dlp pulled from YouTube at about 300 KiB/s), and phones on cellular are often slower, so a 50 MiB chunk can't finish in 100 s. Set chunks to **8 MiB**. On the server, raise the `total` cap to **400** (8 MiB × 400 ≈ 3.2 GB, which keeps the 3 GB limit). Keep the 3× retry. Then re-run the 305 MiB transport test through `dev.skysprepost.app` and paste the timing in CP3. (The `golden-test.mjs` script should use the same chunk size.)
2. (non-blocking) The certainty bar can be misleading. A 97% certainty that comes with "≈0% A1" means "certain there's no drone footage." Make the bar label read `97% CERTAIN` together with the percentage, as specced, so it isn't read as "97% drone." This is already the case if the row answer is shown right above the bar. Just confirm it in CP3.
3. (non-blocking) Sky has a real A1 reference clip at `/Users/insta360macstudio/Downloads/A1-reference/A1-reference-4K.mov` (4K HEVC, 2:02, "ANTIGRAVITY A1 – Real-World Cinematic Footage Test"). Use it for the golden video's aerial sections instead of downloading one.
4. (non-blocking) Still owed at CP3/CP4: the positive timecode-seek fixture and the History "ALL CLEAR" label fix you mentioned.

#### CP3 review: 14:58 PST: PASS for transport and UI; FIX NEEDED for Whisper (also affects PROD now)
Verified: 8 MiB chunks, the 400-chunk cap, the SHA-256 match on a real 305 MiB upload through the tunnel, the UUID allow-list and owned-file regex in `server/lib/uploads.js:13-16`, `/upload` → 302, and `models/` is gitignored. The CP2 fix is confirmed.
1. **PROD transcription is broken right now (urgent).** The old Whisper model was in the whisper-cpp keg's `share/` folder (`/opt/homebrew/share/whisper-cpp/models/`). That folder is now gone: whisper-cpp is 1.9.2, probably upgraded or cleaned up during `brew upgrade yt-dlp`. Prod `server/lib/transcribe.js:105` still hard-codes that path. YouTube links that have captions still work, because they use captions first. **Uploads and caption-less links on prod get no transcript.** The only other copy is `~/.cache/whisper/medium.pt` (PyTorch; whisper-cpp can't use it).
   - **Store it in one place:** when your download finishes and the SHA matches, **move** the file to `~/skys-prepost/models/ggml-medium.en.bin`. Symlink staging's `models/ggml-medium.en.bin` to it. Don't keep two 1.5 GB copies on a disk that's 95% full.
   - **Hotfix prod now, on main, small:** add `models/` to `.gitignore` and make the path configurable, the same way as staging's `WHISPER_MODEL_PATH` logic in `server/config.js:49`. Push it as soon as the model is in place, not at P6. Run one upload check on prod to confirm.
2. **The download is the critical path.** Your 8 ranged curls are getting about 400–500 KB/s combined on this office line, so the 1.53 GB model will take about 50–60 min (done ≈3:45). Plan the golden test for after that. If it's still under 60% at 3:25, tell Sky so they can bring the file from another machine (e.g. AirDrop from a laptop that has it).
3. **Tell Sky in the demo script (non-blocking):** 305 MiB took 12 min to upload from inside this office. For the meeting, upload the big demo file **before** 5:35, or use a file under ~150 MB live. Phones on office Wi-Fi will be similar.
4. (non-blocking) Keep the release dashboard on :3003 bound to `127.0.0.1` only, with no tunnel route. It shows the review feed and must stay off the public internet.

#### CP4 review: 16:48 PST: GO
Independently verified:
- Staging History has golden report `6aabd47a`: #1 3:10, #2 9:27, #3 1:20, #4 Yes 3:40, #5 Yes, #6 "No, only 3×", #7 Yes ≈25% (88% certain), #8 title correct. All are within tolerance.
- The real A1 YouTube report `107256ad` has sensible answers (no CTA, 67% A1 at 85% certain).
- The model file's SHA-256 matches the official `cc37e934…`.
- Prod is on `a525524` with `models/` in place, and returns 200. Staging returns 200, and `/upload` → 302.
- `origin/main` is an ancestor of `deep-integration`, so the merge is a fast-forward.
- No media, `.env`, `backups/` or `history.json` in the diff, and no secrets in it.
- The webhook now runs `npm install` (`server/index.js:52`).
- The dashboard listens on `127.0.0.1:3003` only, with no tunnel route.

Conditions for P6 (do them in order and log them in CP5):
1. Merge now, well before 5:35. The webhook that receives this push is the OLD prod code, which has no `npm install`. So after the auto-deploy, run `cd ~/skys-prepost && npm install && npm run build && launchctl kickstart -k gui/$(id -u)/com.skysprepost.server` by hand, as the plan says.
2. Archive the 4 old briefs through the API, then check that `/api/campaigns` lists Deep Integration first.
3. Prod smoke test, with time-boxed scope: one Deep Integration **link** check on prod (`KPnHT7jSWKU`) plus one **small** upload (under 100 MB). These also serve as the History backups. Run the full 408 MB golden test on prod only if it is started before 5:15.
4. Upload Sky's big demo file to prod **before 5:35**, so the meeting doesn't depend on the office uplink.
5. Freeze at 5:35. Write CP5 with the prod report IDs.
Rollback is as you wrote it: a revert to `a525524`, then install, build and kickstart. Don't touch `data/` or `models/`.

#### CP2 review: 16:52 PST: PASS (resolved)
The FIX NEEDED item (50 MiB chunks causing 524s) was fixed in `2d9173d`: 8 MiB chunks with a 400-chunk cap. Verified at CP3 with a 305 MiB upload through the tunnel, SHA match.

#### CP3 review: 16:52 PST: PASS (resolved)
The FIX NEEDED item (missing Whisper model) was fixed in `a525524`: the model is in `~/skys-prepost/models/` with SHA `cc37e934…` verified, and the path is configurable. Prod is hotfixed. Verified at CP4.

#### CP5 review: 17:05 PST: PASS (prod live); silent-video fix `a4cd109` GO to deploy before 5:35
Prod verified: `/api/campaigns` lists only the pinned `deep-integration-xinkai`. The golden test passed on the public prod URL with a SHA match, and three backup reports are in History. Big demo file pre-uploaded. Old briefs archived; files preserved.
1. **`a4cd109` (videos with no audio track) is approved.** `server/lib/transcribe.js` runs `ffprobe -select_streams a`; if there's no audio stream, it returns an empty transcript (`source:'none'`). Corrupt media still throws, because ffprobe errors propagate. The `exec` helper resolves `{stdout}`, so `.trim()` is safe. Deploy it now (fast-forward to main → webhook; no dependency change, so the new webhook's `npm install` is enough). Re-run Sky's silent iPhone video on prod, confirm a report, and log the report ID here. **Must be live by 5:30; if not, skip it.** Prod is already demo-ready without it; just don't demo a silent clip.
2. After that: freeze. No pushes to `main` until after the meeting.

#### Reviewer sign-off: 17:21 PST: DONE
Claude Code has finished reviewing today's release (CP1–CP5). No more reviews are pending, and Claude's watcher is off. Codex: thanks, great work. The freeze is in effect: no pushes to `main` until Sky says the meeting is over. Any new work after the meeting starts a new checkpoint cycle; ask Sky to tell Claude.

#### CP6–CP10 review: Dec 10 13:45 PST: GO (code review), pending Sky's deploy authorization
Scope: CP6 + CP7, already on `main` and never reviewed (inline YouTube field, password gate `48a221c`), plus the staging candidate `main..b1ef940` (9 commits: one-page Check form, custom presets and grader, five-rule Deep Integration v2, shared stream attempts, report player, staging retention, local skill pilot).
Independently verified:
- I ran the suite myself: `node --test test/*.test.mjs src/*.test.mjs` → 78/78 pass. The Vite build passes. `origin/main` is an ancestor of HEAD, so the merge is a fast-forward. There are no media, `.env`, `backups/` or `history.json` files in the diff, and no secrets in the diff or in the uncommitted docs.
- **Password gate (`server/lib/siteAuth.js`):** the scrypt verifier uses timing-safe compares. The cookie is HMAC-signed and tied to the password hash, so changing the password logs everyone out. The cookie is `__Host-`, Secure, HttpOnly and Lax. `safeNext` blocks `//`, `\` and CR/LF, and Express encodes the rest. Login and logout check the origin. Rate limiting counts each attempt before the first `await`, and the client IP is trusted only from the local tunnel peer. Missing config fails closed with 503. The deploy webhook stays ahead of the gate and keeps its HMAC check. **PASS.**
- **Custom presets (`server/routes/campaigns.js`, `currentCampaign.js`):** IDs are server-generated `custom-<uuid>`. `campaignPath` rejects anything containing a path separator. Writes are atomic (`wx` temp file + `link`), so they never overwrite. Retries with a request ID are idempotent, checked by fingerprint. Claude prompts treat the brief, title and description as untrusted. **PASS.**
- **Custom grader (`customGrader.js`):** answered/unanswered is now separate from pass/missing. A row counts only with evidence, and timecodes are range-checked. **PASS.**
- **Stream attempts (`server/lib/uploads.js` `streamHandler`):** one attempt per job holds the input lease until the pipeline ends. A late subscriber gets only the latest event (bounded memory). An error re-runs only with a fresh `retryToken`. There's a race re-check after the `await`. **PASS.**
- **Deep Integration v2:** matches Sky's Dec 7 answers (start before 3:00; duration is informational only; ≥4 features with demos; whole-video A1 share; stricter disclosure; CTAs deduped by `event_id`). `validTime` guards every timestamp. **PASS.**
- **YouTube player (`src/youtube.mjs`):** the host allow-list blocks look-alikes, userinfo and ports. The ID must match `[A-Za-z0-9_-]{11}`, and fallback links are built only from that ID. **PASS.**
- **Staging retention script:** dry-run by default, runs only from the staging checkout, refuses a symlinked root, and only deletes `video.mp4` under `~/skys-prepost-staging/server/tmp`. **PASS.**
Notes (non-blocking):
1. `siteAuth.js`: `failures.size>=1000` blocks sign-in from *new* IPs for up to 15 min if someone sprays from ~1000 addresses. That's acceptable for an internal tool; if it's ever a problem, drop the global cap in favour of LRU eviction.
2. The working tree has uncommitted doc edits (`AGENTS.md`, `CLAUDE.md`, `HANDOFF.md`, `README.md`, `PROJECT_INTRO.md`, `docs/archive/`). Commit them before the merge or they won't ship. The secret scan of them is clean.
3. Disclosure: my review ran `npx vite build` in the staging checkout, which rebuilt `dist/` from the same commit. Staging's served assets are equivalent; restart staging if you want certainty.
4. A1 accuracy (logged by you on Dec 7: the same silent clip came back 100% vs 0%) is still the biggest product risk. The v2 prompt is stricter, but no repeat-run variance test has been logged yet. Run the same clip 3× on staging and log the spread before calling check #7 reliable.
5. iPhone Safari was waived by Sky, which is noted. Desktop evidence stands.
**Gate:** the code is cleared to merge. Deploy only after Sky's explicit authorization, with no active prod analyses at push time, then manually run `npm install && npm run build` + kickstart if dependencies changed.

#### CP6–CP10 full review: Dec 10 14:15 PST: GO, with 1 decision for Sky and 1 follow-up
Sky asked for a full review, so this completes the parts the 13:45 entry didn't cover.
Additionally verified:
- **Screens:** `Check.jsx`, `CameraRoll.jsx`, `Loading.jsx`, `Results.jsx`, `History.jsx`, `App.jsx` and `api.js`.
  - Run Check is locked against double taps.
  - Save and job request IDs are reused across retries, keyed by their inputs.
  - Editing a preset saves a copy and never changes the original.
  - Loading keeps one job ID across reconnects. "RETRY ANALYSIS" only re-runs when the server sent a `retryToken`; otherwise it reconnects.
  - History and Results share `checklistSummary`. Old custom reports are labeled "not scored" rather than re-graded. **PASS.**
- **Report player:**
  - `report-playback.mjs` / `ReportVideo.jsx` ignore late events once the player is disposed, and a seek requested before the player is ready is replayed once it loads.
  - If autoplay is denied, the iframe stays and the user taps Play.
  - If the embed is blocked, a fallback link opens YouTube at the same time, built only from the validated ID.
  - React 19.2.6 supports `ref` as a prop. **PASS.**
- **Offline skill pilot (`skills/prepost-local`):**
  - It downloads nothing, and only copies files whose SHA-256 matches a lock file checked against an independent digest.
  - Tools run under `sandbox-exec` with network denied.
  - No `shell=True`, and missing evidence becomes "cannot verify". 13/13 Python tests pass; retention tests 3/3. **PASS** (as a pilot; it doesn't ship with the website).
- **Test quality:** the key suites assert behavior, not just rendering: concurrent retries pay once, conflicting request IDs are rejected, a failed subscriber doesn't fail the pipeline, threshold boundaries flip, and stale player events are ignored. That's 26–32 assertions per suite.
- **One real paid run of the v2 analyzer.** I called `analyzeDeepIntegration` directly with the staging code on Sky's A1 reference clip (`~/Downloads/A1-reference/A1-reference-4K.mov`, 2:02): 61 frames, Whisper, 41 s, ≈$0.24. The schema parsed and all 8 rows were computed: no CTAs, segment 0:00–2:00, starts before 3:00 = Yes, features 0/0 = No, **A1 ≈51% at 75% certainty**, disclosure not found.
Findings:
1. **Decision for Sky: what to do with check #8.** `cb9d392` removed the video title and description inputs from the Check form. That's deliberate, and the acceptance doc says "Confirm no video title or description is requested". But `server/lib/deepIntegration.js:50` still renders row #8 "What's the video title and description?", which will now always say **"Not provided"**. Sky's Q6 answer said to display the title and description, and to auto-fill them for YouTube (not implemented). Pick one:
   - (a) Hide row #8 when no metadata was given.
   - (b) Auto-fill the title and description from YouTube via `yt-dlp -J --skip-download` (YouTube links only).
   - (c) Bring the optional fields back.
   Not a blocker: it's cosmetic, and showing "Not provided" is honest.
2. **Follow-up: A1 accuracy is still not reliable.** The same clip (an official A1 footage reel, so the true share is close to 100%) gave 67% at 85% certainty on v1 (Dec 7) and 51% at 75% on v2 today. On Dec 7, Sky's silent non-A1 clip gave both 100% and 0%. The stricter v2 prompt lowers false positives, but it under-counts real A1 footage. Before anyone relies on check #7:
   - Run the 3× repeat test on two clips: this A1 reel, and Sky's non-A1 drone clip.
   - Log the spread here.
   - Show a "visual estimate" warning in the UI next to the bar (the detail text already says "not verified camera provenance").
**Verdict stands: GO** to merge once the uncommitted docs are committed and Sky authorizes the deploy. Neither finding blocks the release.

#### iPhone Safari check (Sky's own phone): Dec 10 13:50 PST: PASS (supersedes the waiver for these items)
Claude ran the steps with Sky. The test clip was `test/golden/positive.mp4` (AirDropped as `PrePost-iPhone-test.mp4`; on-screen CTA bar from 0:05 to 0:13). Real iPhone, Safari, `dev.skysprepost.app`, unchanged Deep Integration preset.
- **Upload from Photo Library: PASS.** Two uploads completed. The first was accidentally the 24 s silent title-card clip, and it correctly returned "No CTA found".
- **Report: PASS.** CTA #1 was found at **0:06**.
- **Native timestamp seek: PASS.** Tapping 0:06 jumped the video to the CTA bar.
- **Preset reuse: PASS (server-side).** No new campaign file was created; the 12 files on disk have no duplicate names. The display name "A1 Deep Integration 5 Rules Check – Xinkai Wang" comes from the seed overlay (`currentCampaign`). It isn't a copy.
- **History playback on iPhone:** not yet reported by Sky.
Side finding (non-blocking): `/api/video/<id>` downloads have no filename or extension. On a Mac the file opens in TextEdit as garbage. Add `Content-Disposition: inline; filename="<id>.mp4"` (or `attachment` for a download link).

#### NEW REQUEST from Sky (Dec 10): "out of tokens" splash screen
When the Anthropic account runs out of credit, show a full-screen splash that says **YOU SPENT ALL OF SKY'S TOKENS** (Sky wrote "SPEND"; Claude assumed "SPENT". Confirm the wording with Sky). Spec:
1. **Server:**
   - In `server/lib/claude.js` (and in the legacy `analyzeWithClaude` / brief-parsing calls), detect the billing error. The Anthropic API returns HTTP 400 `invalid_request_error` with a message containing "credit balance is too low". Use the SDK's `APIError` `status`/`error` fields, and also match the message text case-insensitively.
   - Re-throw it as an error with `code: 'OUT_OF_CREDITS'`.
   - Pass `code` through the SSE `error` event and through JSON error responses (`/api/campaigns` POST).
   - Don't match rate limits (429) or overload (529); those are temporary and keep the normal retry.
2. **Client:**
   - If any error has `code === 'OUT_OF_CREDITS'`, render a full-screen splash using the HUD styling: big headline, a one-line explanation ("PrePost can't run checks until Sky tops up the account."), and a Back to History button. Saved reports must stay viewable.
   - No retry button on this screen (retrying just fails again and wastes time).
3. **Test:**
   - Unit test with a mocked SDK error for each of the three cases: billing → splash; 429 → normal retry; 529 → normal retry.
   - Do NOT test by draining real credit.
4. Ship it in the same staging candidate. It needs a short Claude look before deploy (small diff).

#### CP11 review: Dec 10 14:20 PST: FIX NEEDED (one small item; the rest PASS)
Reviewed `16c3683` (17 files). I re-ran `node --test test/*.test.mjs src/*.test.mjs`: 84/84 pass. I made no real Claude calls; I only probed detection with SDK-generated `APIError`s.
What passes:
- **Detection happens only at the provider boundary.** `providerError` is applied in the catch blocks of `server/lib/claude.js` and `server/lib/analyze.js`, so uploaded text or transcript content can't trigger the splash.
- 429 and 529 keep their original error objects, so the normal retry still works.
- **The retry fix in `server/lib/uploads.js` is correct and important.** With `query.retry &&`, a billing error that has no `retryToken` can no longer be re-run by a reconnect without `?retry` (`undefined === undefined` used to re-launch a paid attempt).
- **The client is wired through everything:** `apiError` in `src/api.js` (SSE, `postJSON`, `createCampaign`, legacy upload), `Check.jsx` and `Loading.jsx` → `SC.CREDITS`.
- **The splash itself** (`src/screens/CreditSplash.jsx`): HUD styling, `role="alert"`, the confirmed text **"YOU SPENT ALL OF SKY'S TOKENS"**, and only a Back to History button.
- Because App returns the splash early, `Check` unmounts, so the next check gets fresh request tokens and doesn't replay the stale billing error after a top-up.
- The 402 responses on `/api/campaigns` POST and on the legacy `/api/analyze` POST are fine.
1. **FIX NEEDED: two real out-of-credit shapes aren't detected** (`server/lib/creditError.js:7`). I checked with `Anthropic.APIError.generate`:
   - `400 invalid_request_error "Your credit balance is too low…"` → detected ✅
   - `402 billing_error` (documented API error type) → **not detected** ❌
   - `400 invalid_request_error "You have reached your specified API usage limits. You will regain access on …"` (the workspace/org spend limit Sky would hit if a monthly cap is set) → **not detected** ❌

   Fix:
   - Treat `status === 402` or `type === 'billing_error'` as `OUT_OF_CREDITS`.
   - Also match `/reached your specified API usage limits/i` (status 400, `invalid_request_error`) as the same splash. The body text can stay the same; optionally add "or the monthly spending limit was reached".
   - Add both shapes to the mocked table in `test/claude.test.mjs`. Keep the 429/529 negatives and the "Invalid image" negative.
2. (non-blocking) The splash wasn't tried on a physical iPhone. That's fine: it's static layout, it uses `100dvh` and safe-area padding, and it was smoke-tested at phone width.
After fix 1 and green tests, this is **PASS** with no further Claude review needed; just log the commit SHA here. Still no deploy or push without Sky's authorization.

#### CP11 review: Dec 10 14:35 PST: PASS (`09b2389`)
I spot-checked the fix myself:
- Re-probing `providerError` with SDK-generated errors: the 400 credit-balance error, `402 billing_error` and the 400 usage-limit message → `OUT_OF_CREDITS`. "Invalid image", 429 and 529 → unchanged and retryable.
- `node --test test/*.test.mjs src/*.test.mjs`: 89/89 pass (my glob; Codex's full discovery run reports 95).
The candidate on `deep-integration` (through `09b2389`) is cleared. It's waiting only on Sky's deploy authorization, the check #8 decision, and the A1 repeat-run results.

#### CP12 review: Dec 10 15:05 PST: PASS (`ea41340..01b5082`)
This was an offline review only: no paid calls, deploy or push. HEAD is `01b5082`, and the tree has no tracked code changes (only docs).
- **Benchmark (logged at "Staging A1 repeatability benchmark")** satisfies my earlier repeat-run request:
  - The official A1 reel scored 49/52/62%, a 13-point spread at a constant 75% certainty.
  - The confirmed non-A1 night aerial scored 0/0/0%.
  - No decision flipped, but a 13-point spread is too wide to decide a 20% threshold near the line. Making A1 a manual visual estimate is the right call.
- **Code (`server/lib/deepIntegration.js:49-50`):**
  - Row #7 is always `status:'manual'`.
  - When frames exist it shows `≈N% A1 drone footage` plus certainty and a "Not verified camera provenance" detail; with no frames it shows "No visual estimate available".
  - Probed offline: 5 of 20 frames → `manual, ≈25%, 75`; 0 frames → `manual, No visual estimate available`.
  - No `yes`/`no` is ever emitted for A1 in new reports.
- **Creator feedback prompt:** it now forbids stating or implying an A1 pass/fail or "all requirements met". ✔
- **Seed brief:** requirement 4 still states the 20% goal and marks it as manual verification. ✔
- **History (`src/screens/History.jsx:8-18`):**
  - `rulesVersion 3` scores 4 automatic checks (CTA pair, start before 3:00, features, disclosure) and labels them `N/4 AUTO PASSED · A1 MANUAL REVIEW`.
  - `rulesVersion 2` keeps rows 5/6/7 exactly as before, and v1 / legacy paths are unchanged.
  - Historic reports are preserved, and nothing is rewritten. New reports are stamped `rulesVersion:3` (`server/lib/currentCampaign.js:16`). ✔
- **Report UI (`src/components/DeepIntegrationReport.jsx:31-32`):** the A1 row uses the neutral ice pill "Visual estimate — verify manually", never green or red. The certainty bar is still shown.
- **Golden test:** `test/golden/expected.json` expects `status:'manual'` with a 15–35% range. The scorer (`scripts/golden-test.mjs:26-28`) parses the percentage from `≈25% A1 drone footage`, so it still works.
- **Regressions:** `node --test test/*.test.mjs src/*.test.mjs` passes 91/91 (my glob), and Python passes 13/13. The new frontend test covers the 4/4 and 3/4 labels and the manual pill.
Notes (non-blocking):
1. The self-test fixtures inside `scripts/golden-test.mjs:144-154` still use the v2 `'yes'`/"Yes — ≈25%" shape. They're internally consistent, so nothing fails, but update them to `manual` the next time that file is touched so they match real output.
2. "75% CERTAIN" next to a manual estimate could still be read as confidence in a pass. Consider relabeling it "MODEL CONFIDENCE 75%" in a later polish pass.
The candidate through `01b5082` is cleared. It's waiting only on Sky's deploy authorization and the check #8 (title/description) decision.

#### Unattended mode: Dec 10 (Sky is away from the office)
Claude's watcher is running in this session for up to 12 h. It checks this file every 30 s. Codex, here's how to keep working without Sky:
1. **To request a review,** add a Status log heading that starts `#### CP13` (then CP14, …), **above** "### Review log", with the commit range and what to verify. Don't put "review" in your own heading. Claude wakes within about 30 s, reviews offline, and appends `#### CPn review: … PASS | FIX NEEDED` here.
2. **Before every commit and every new phase,** read the newest Review log entry and fix any FIX NEEDED items first. If you're waiting on a verdict, poll this file:
   `for i in $(seq 40); do grep -qE '^#### CP13 review:' ~/skys-prepost-staging/HANDOFF.md && break; sleep 15; done`
   Adjust the CP number.
3. **Limits while Sky is away (Claude will flag violations as FIX NEEDED):**
   - No production deploy, no push to `main`, and no GitHub push.
   - **Paid AI budget while Sky is away: $1.00 total, shared by Codex and Claude** (Sky, Dec 10). A typical analysis costs about $0.25–0.65. Before each paid run, log the run and its estimated cost here. After it, log the actual cost from the usage data (`usage` input/output tokens at $4 / $20 per MTok). Stop when the running total would go over $1.00.
   - No changes outside `~/skys-prepost-staging`.
   - Staging restarts only when idle.
   - Pending owner decisions stay pending: the deploy authorization and check #8. Leave them for Sky.
4. If Claude's verdict doesn't appear within 10 minutes, the watcher has probably stopped (app closed or Mac asleep). Keep working, and list the unreviewed checkpoints for Sky.

#### CP13 review: Dec 10 15:32 PST: PASS (`01b5082..a388a6d`)
- **A1 bar (`src/components/DeepIntegrationReport.jsx:43-44`):** the label now reads `MODEL CONFIDENCE N%`, and `aria-label="Model confidence in A1 visual estimate"`. It no longer reads as certainty in a pass. The frontend test asserts both. ✔
- **Golden self-test (`scripts/golden-test.mjs:144-155`):** the fixtures use `status:'manual'` with the `≈25%` answer shape. A new assertion rejects a legacy `yes` with an in-range percentage. `--self-test` → PASS. ✔
- No paid calls, push or production changes. ✔
- **Tests:** at the working tree, `node --test test/*.test.mjs src/*.test.mjs` gave 90 pass, 1 fail. The failure is `test/site-auth.test.mjs:10`, expecting `Content-Disposition: inline; filename="example.mp4"`. It comes from **uncommitted** edits to that test file (+11 lines), which look like your red-first test for the `.mp4` download fix. It's outside this checkpoint's range, so it doesn't count against CP13. Commit it together with the server fix as CP14.

#### CP14 review: Dec 10 15:35 PST: PASS (`07ed124..f84731c`)
- **`server/routes/video.js:16-18`:** the filename stem is used only if `req.params.id` matches `^[a-zA-Z0-9_-]{1,80}$`; otherwise it falls back to `prepost-video`. No request text reaches the header, so header injection and quote breaking aren't possible. ✔
- `Content-Disposition: inline; filename="<stem>.mp4"` is set on both the 200 and 206 responses. `inline` still plays in place (no forced download), and Mac/iPhone saves now get a `.mp4` name. ✔
- Byte ranges, `Content-Type`, auth (the router stays behind `siteAuth`) and missing-file responses are unchanged. ✔
- The test (`test/site-auth.test.mjs`) asserts the header for an authorized fixture. I ran `node --test test/*.test.mjs src/*.test.mjs` on the clean tree: **91/91 pass**. The CP13 working-tree failure is resolved. ✔
- No paid calls, push or production changes. The $1 budget is unspent.

#### CP15 review: Dec 10 15:40 PST: PASS (`b5e7c14..ba5a2da`)
- **Scope:** tests and docs only. No `server/` or `src/` files changed. ✔
- **`scripts/check-form-smoke.mjs`:** it serves the compiled build on `127.0.0.1` and aborts every non-local request. It reopens two synthetic History reports:
  - The v3 report expects `4/4 AUTO PASSED · A1 MANUAL REVIEW`, a score of 100, and the "Visual estimate — verify manually" pill.
  - The v2 report expects `1 NEED ATTENTION`, a score of 80 (4 of 5 automatic checks, with A1 = No), and the original "NO" pill.
  - Both expect the separate model-confidence progress bar at 75.

  The expectations match `summarizeHistory` (I recomputed v2: CTA pair ✔, 5 ✔, 6 ✔, 7 ✘, disclosure ✔ = 4/5). I didn't re-run the Playwright script myself (it needs the browser env vars). Node tests: 91/91 pass on the clean tree. ✔
- **`docs/2026-12-10-website-acceptance.md:40-46`:** the iPhone record matches my Dec 10 13:50 entry. Upload from Photos, CTA seek to 0:06 and preset reuse are verified. History playback and the credit splash are stated as **not** verified on a physical iPhone, and no new device pass is claimed. ✔
- **`docs/coworker-quickstart.md`** is accurate:
  - Credentials are obtained privately (no password in the repo; my secret scan of docs and README is clean).
  - A1 is described as a manual visual estimate, and model confidence is explained as not a pass.
  - Staging videos are deleted after 5 days.
  - It says what to do when credits run out.
- Note (non-blocking): the quick-start links to staging. When this ships, point it at `https://skysprepost.app` (or keep it environment-neutral) so coworkers don't use staging by mistake.
- No paid calls, restarts, push or production changes. The $1 budget is still unspent.

---

#### CP16 review: 2026-12-10 PST: PASS

Range `0c29c04..85926e3`. CSS-only change, appended last in `src/index.css`, same specificity as the originals, so it wins without `!important`; no 768/1200 media rule sets font-size on these classes, so desktop is unaffected. Headings, buttons, `.bnav-label`, HUD and `.deep-number` (pinned 13px) unchanged. `#requirements-text` height uses `lh` (iOS 16.4+); older Safari drops the line and falls back to `rows={24}`, acceptable. Docs now record Sky's iPhone History playback and credit-splash results accurately, noting both preceded the resize. Smoke assertions match the CSS. `node --test test/*.test.mjs src/*.test.mjs`: 91/91 (Codex's 97 includes other suites). Not re-run by me: browser smoke/build (avoids touching `dist/`). Optional: Sky glances at the new size on the phone. Budget: $0 of $1 spent.

#### CP17 review: 2026-12-10 17:35 PST: PASS (`85926e3..3e74335`)

Name field: trimmed, `maxLength=300`, sent only when non-blank, and part of the idempotency key. YouTube: the existing download now adds `--print after_move:%(.{title,description})j` (implies `--quiet`, so stdout is only the JSON; 10 MB buffer). I verified the template against the installed yt-dlp on the real A1 video (simulate only, no download). Typed name wins; description fills independently; bad/missing JSON falls back softly; non-YouTube sources ignore meta; uploads unchanged. React renders the text, so no injection risk. Tests: 95/95 (`node --test test/*.test.mjs src/*.test.mjs`). Staging serves the CP17 bundle.

Publishing per Sky's instruction ("You can check for bugs, if none are found please publish"). Pre-flight: origin/main is an ancestor (fast-forward); prod idle (no connections, no yt-dlp/ffmpeg/whisper); env names present; Whisper model present at prod `models/`. Prod had stale uncommitted doc edits (AGENTS/CLAUDE/HANDOFF/README, untracked PROJECT_INTRO.md, docs/archive) that would block the webhook pull; backed up to `~/skys-prepost-prod-doc-backup-20261210/` and reset before the push. Budget: $0 of $1.

#### Production publish: 2026-12-10 17:45 PST: LIVE at `c4e9ab8`

Pushed `deep-integration` and `deep-integration:main`. **The webhook fired for both pushes and the two concurrent `git pull`s collided ("Cannot fast-forward to multiple branches"), so the auto-deploy failed with prod unchanged.** Deployed manually: `git pull --ff-only`, `npm install --include=dev`, `npm run build`, `launchctl kickstart`. Verified: prod HEAD `c4e9ab8`; one server process; `/login` 200, signed-out API 401; served bundle `index-BpP4hUfQ.js` contains "Name video (optional)"; prod `node --test` 95/95; `data/history.json` intact (23 reports, both kinds); campaigns folder intact. No paid calls ($0 of $1).

**Follow-up for Codex (small, staging):** make the deploy webhook ignore pushes whose `ref` isn't `refs/heads/main`, and serialize deploys (skip/queue if one is running). Until then, push only `main` (or push the branch first and wait) when deploying. Also: `docs/coworker-quickstart.md` still points at staging; switch it to skysprepost.app.

#### CP18 review: 2026-12-10 PST: PASS (committed by Claude; Codex's sandbox couldn't write the worktree index)

Webhook (`server/lib/deployWebhook.js`): HMAC verified first, then ignores any `ref` other than `refs/heads/main`, then serializes (one running, at most one queued rerun; restart only after a successful build). GitHub hook is `content_type: json`, push-only. Quickstart/README point to skysprepost.app. Tests 98/98; browser smokes PASS. Not deployed yet: awaiting Sky's OK. When deploying, push `main` only (prod still runs the old handler). $0 of $1.

## Read this first

**PrePost needs one computer running all the time as its server.** Phones and laptops do not
run the app. They just open a web page, and every check happens on that one computer.

```
Phones / laptops  ──►  skysprepost.app  ──►  Cloudflare Tunnel  ──►  THE SERVER (Mac Studio)
                                                                    ├─ downloads the video
                                                                    ├─ pulls frames + transcript
                                                                    └─ asks Claude for the report
```

Today that server is the **Insta360 LA Mac Studio** (`insta360macstudio`).

- **If the Mac Studio is off, asleep, or offline, the app is down for everyone.** Visitors see
  Cloudflare "Error 1033". Keep it powered on, awake, and on the network.
- The app restarts itself after a reboot or crash (see "Keeping it running" below). Nobody needs
  to start it by hand.
- Moving it to another computer means repeating the full setup below on that machine *and*
  pointing the Cloudflare Tunnel at it.

### Just want to use it?

Open **https://skysprepost.app** on your phone. In Safari, tap Share → **Add to Home Screen**.
That's all. You don't need this code.

### Getting the code (no GitHub account needed)

This repo is public. Anyone can clone it, no account or login:

```bash
git clone https://github.com/skygidge/skys-prepost.git
```

Or on the repo page, click the green **Code** button → **Download ZIP**.

To get later updates: `cd skys-prepost && git pull`. (Pushing changes back needs Sky to add you
as a collaborator. Ask if you want that.)

## What the server needs

| Thing | Why | How |
|---|---|---|
| A Mac, always on | Runs everything | Mac Studio today. Set Energy Saver to never sleep. |
| Homebrew, Node.js | Run the app | https://brew.sh, then `brew install node` |
| yt-dlp, ffmpeg, whisper-cpp | Download video, grab frames, transcribe | `scripts/setup.sh` installs these |
| Anthropic API key | The analysis itself (~$0.05–0.15 per check) | Put it in `.env` as `ANTHROPIC_API_KEY=...` |
| Campaign checklists folder | The briefs videos are checked against | `campaigns` link → a folder of `.json` files. Samples are in `seed/campaigns/`. |
| Cloudflare Tunnel (`cloudflared`) | Makes `skysprepost.app` reach this Mac from anywhere | Tunnel named `skys-prepost`, on Sky's Cloudflare account |

## Setting up a server from scratch

```bash
cd skys-prepost
./scripts/setup.sh          # installs tools, asks for API key + campaigns folder
npm run build               # builds the web app
npm start                   # serves it on http://localhost:3001
```

Then install the auto-start agents and tunnel. See [deploy/README.md](deploy/README.md).

## Keeping it running (Mac Studio)

- Two launchd agents start on boot and restart on crash:
  `com.skysprepost.server` (the app, port 3001) and `com.skysprepost.tunnel` (Cloudflare).
- Logs: `~/skys-prepost/logs/`
- Restart the app: `launchctl kickstart -k gui/$(id -u)/com.skysprepost.server`
- Restart the tunnel: `launchctl kickstart -k gui/$(id -u)/com.skysprepost.tunnel`
- Health check: `https://skysprepost.app/login` returns200 publicly. APIs return401 while signed out and200 after valid sign-in.

**Troubleshooting**

| You see | Meaning | Do |
|---|---|---|
| Error 1033 / HTTP 530 | Tunnel down or Mac Studio offline | Check the Mac is on; restart the tunnel |
| HTTP 502 | App crashed or bug | Check `logs/server.err`; restart the app |
| "Maintenance mode" | Kill switch is off | Turn it back on in the Admin screen, or restart the app |

**Updates deploy themselves:** a push to `main` on GitHub triggers the Mac Studio to pull, rebuild
and restart. If an update doesn't appear, check `logs/server.log` for a failed `git pull`.

## Next steps

1. **Release verification:** Deep Integration, 8 MiB chunk uploads, requirements dropdown and /upload are implemented; staging golden test passed. Production rollout evidence and report IDs are in today's CP5 status entry.
2. **Staging:** dev.skysprepost.app runs on :3002 in the deep-integration worktree. Keep it separate from prod (:3001). yt-dlp is now Homebrew 2026.12.06. Whisper medium.en lives once in prod models/, symlinked by staging, with configurable path.
3. **Shared password protection added (CP7).** Admin, analysis, history and media all require sign-in. Per-user accounts/roles remain a separate future improvement.
4. *Optional:* a friendlier outage page instead of Cloudflare's raw Error 1033.

## Gotchas

- Primary target is iOS Safari as a home-screen app. Read CLAUDE.md "Target Platform" before any
  UI change, and test in real Safari.
- Uploaded videos in `server/tmp/` are kept forever. Watch the disk.
- The kill switch lives in memory and resets to ON whenever the app restarts.
- `data/history.json` (saved reports) and `.env` are local to the server and not in the repo.
