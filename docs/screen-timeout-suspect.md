# Suspect: the screen timeout, not the status code

Written 2026-12-10. This is a hypothesis with a test, not a diagnosis.

## What the code does

`page/index.js` calls `this.httpRequest({ …, timeout: HTTP_TIMEOUT_MS })` with
`HTTP_TIMEOUT_MS = 10000`, then waits for the response to render the result screen.

The app never calls `setScreenKeep`, `setBrightScreen`, or `setWakeUpRelaunch` —
there are no matches anywhere in `page/` or `app-side/`. The only declared permission
is `device:os.keyboard`.

## What the platform does

By default the watch screen turns off and, in Zepp OS's own words, "the system will
exit the Mini Program after 10s"
([hmApp.setScreenKeep](https://docs.zepp.com/docs/reference/device-app-api/hmApp/setScreenKeep/)).
Third-party recorders explicitly hold the screen awake for this reason, and
Gadgetbridge's capture of the same watch shows the assistant session closing 21–36 s
after it started
([PR #7233](https://codeberg.org/Freeyourgadget/Gadgetbridge/pulls/7233)).

So the app's own 10 s HTTP budget and the platform's 10 s exit budget are the **same
number**, racing on the same clock. If the endpoint is slow, the mini program can be
torn down before `onComplete` fires.

## Why this matters for ledger #10

Claim #10 currently says: "if the runtime drops the status code, the app reports
success anyway." That was written by observing a success report on a request whose
status we could not see. A mini program killed mid-request would produce exactly that
appearance — no status code, no error, and whatever the last UI state was.

Two different faults, one symptom. Before the release notes blame the platform, this
one needs ruling out.

The window is wider than the HTTP timeout alone. Dictation of several minutes is
possible on this screen (measured 2026-12-10, see `dictation-limits.md`), transcription
runs before the request, and the screen sleeps during both. So the unprotected stretch
is **transcription + request**, not just ten seconds.

## The test

`demo/receiver.mjs --delay 8000` in the film repo replies after eight seconds.

1. Set the endpoint, keep the watch screen on, send. Result screen should appear.
2. Same, but lower the arm and let the screen sleep after the send.
3. Repeat with `--delay 12000` (past the HTTP timeout) and note what the watch shows.

Expected if the hypothesis holds: with the arm lowered, the result never appears, and
the app may show success with no status code. That is the same signature as #10.

## The likely fix

Call `setScreenKeep(true)` (or `setBrightScreen`) when the action begins, and release
it when the request settles or the error screen renders. Cheap, low-risk, and it makes
the 10 s timeout meaningful — a timeout the user cannot see is not a timeout.

Do not ship this as "fixes the status code bug" until the test above separates the two.
