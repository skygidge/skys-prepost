# PrePost staging: one-page checks and timestamped reports

Owner: Sky. Candidate environment: dev.skysprepost.app. Production is separate.
For the reviewed commit ranges and evidence, see the Status and Review logs in
[HANDOFF.md](../HANDOFF.md). A staging PASS never authorizes a push. Sky owns
the production window; production must have no active or queued scans before release.

## What changed

After login, Home and /upload open Check a Video directly. Select a saved set
of requirements or Add / Custom. An optional **preset title** names the reusable
requirements; **video title** describes only this submission. Custom briefs are
saved on Run Check. Edits create copies; unchanged selections reuse the original.
YouTube reports use an embedded player with timestamped external links as fallback.
Uploads use the authenticated local player. Existing reports are not rewritten.

## Walk Sky through these one at a time

Use only a non-sensitive clip you have permission to test. Real scans call the
configured AI service and incur usage. The offline skill is a separate product.

1. Open staging on desktop and sign in normally. No extra tap should be needed
   to see **Check a Video**. Confirm the requirements selector, editable text,
   file input, YouTube field, Run Check and small History link. The requirements
   editor is about three times its previous height. “Name video (optional)” names
   this submission, not the preset. There is no description input. A blank YouTube
   name uses the YouTube title; check #8 also shows the YouTube description if
   available. A typed name wins. An unnamed upload has no metadata fallback.
2. Select A1. Read its sponsorship timing requirement: it must **start before
   3:00**, not last three minutes. Don't modify the preset in the shared vault.
3. Prepare an embeddable unlisted clip with a title card first visible around
   0:10. Choose Add / Custom, title it **Title Card Check**, and enter
   “Does the title card appear before 0:15? Give the evidence and timestamp.”
   Paste the link and run. Expect the typed title, an **Answered** result with
   evidence supporting **Yes** (not a compliance percentage), and a timestamp that
   brings the embedded video to the card. Listen/watch; don't just inspect the URL.
4. Select the saved check, change 0:15 to 0:05, leave the copy title blank and
   rerun the same clip. Expect an AI-titled copy, **Answered** with evidence
   supporting **No**, and no compliance percentage. Confirm the original is
   unchanged. For a negative compliance control, explicitly require that the
   card **must** appear before 0:05: expect a missing requirement and 0/1 passed.
5. **Physical iPhone Safari: verified on Dec 10, before CP11.** Sky uploaded from
   Photos and opened the report; tapping the CTA at 0:06 sought to the on-screen
   CTA. Server-side inspection confirmed the unchanged preset was reused.
   These observations were not repeated on subsequent staging builds.
6. **iPhone Safari History playback: PASS (Sky, Dec 10).** Sky reopened the saved
   uploaded-video report and confirmed tapping its 0:06 CTA worked. This was the
   native player, not the YouTube embed. For desktop, reopen the YouTube report, tap two
   distinct timestamps on a multi-finding report, and verify both moments.
   If Safari blocks automatic playback, the time should still be correct when
   you press Play. For an embed-disabled test expect a timestamped YouTube link.

Record outcomes, device/browser, candidate SHA and any failed step in HANDOFF.md.
Do not put unlisted URLs, media, screenshots of private reports, credentials or
individual reports in Git. Do not substitute mocked or phone-sized Chrome tests
for Sky's actual device and live review.

## Reproducible developer checks

Run `node --test` and `npm run build` from staging. With an existing Playwright
and Chrome installation, run `node scripts/check-form-smoke.mjs dist`; set
`PLAYWRIGHT_MODULE` to the installed Playwright entry point and `CHROME_BIN`
to the Chrome executable if not discoverable. The script serves loopback-only
synthetic fixtures and blocks external requests. Never point it at a real API.
The form smoke also reopens two synthetic Deep Integration reports from History
in a phone-sized Chromium window. The newer report separates the four automatic
checks from the A1 estimate; the historical report retains its five-rule score.
This browser smoke is not a physical-device result. Sky separately verified
native History playback on iPhone as noted above. On Dec 10 Sky confirmed that
the simulated out-of-credits screen displays on the iPhone and that its Back to
History button returns to History. Both device checks preceded the body-text resize.
