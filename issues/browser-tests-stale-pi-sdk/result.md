# Result

The browser checkout still had Pi SDK 1.11.0 in `internal/daemon/pi-device-test/node_modules`, while the core pin and production helpers required 1.12.0. Playwright's preflight saw `dist/index.js` and let the suite start. The helpers refused the mismatched SDK at request time. This was not a fallback to an installed Pi command, and it does not call for reverting the pin.

With the same checkout's recap settings helper and Node 22.24.0, using separate empty synthetic homes, Pi SDK 1.11.0 returned `{"saved":false}` (exit 1) and wrote no settings file. Pi SDK 1.12.0 returned `{"saved":true}` (exit 0) and persisted `openHabitat.recap.level` as `short`.

Playwright setup now prepares the fixture in its own checkout, as does a fresh manual lab. The prebuilt gate still prepares it once. Playwright checks the same pin as the standalone synthetic host before starting any cases. With a stale fixture whose entry file exists, both preflight and direct host startup refused it and reported `found "1.11.0", want "1.12.0"` with the lockfile reinstall command. The release runtime and helpers are unchanged.

Separately, the gateway's site-text snapshot outage test now uses the shared audit fixture. Teardown drains writes before the audit directory is removed; closing a buffered channel alone did not wait for those writes. The focused audit tests passed with `-race`, and the outage test passed 100 repeats with `-race`.

The pin's focused Go selections passed (29 daemon and 6 host tests), using Node 22.24.0, Pi 1.12.0 and the pin's amd64 core build. Browser-host Go tests passed with `-race`, including the regression check for a stale SDK with its entry file still present.

## Browser replay

Reran all 18 spec files named in the completed ordinary log (49 original failures). With the corrected Pi fixture and standalone Node 22.24.0, 262 of 263 cases passed, including 48 of the previously failing cases. The remaining case, question-answer dictation, also failed three isolated repeats with the correct Pi. `23a3bc133` had made any named Composer field opt out of page shortcuts; question answers are named too. The opt-out is now explicit and only the icon wish requests it. The entire dictation spec passed (12 cases), the previously failing case passed three further repeats, and the icon-wish lab case still passed. The two focused component suites also passed (100 tests).

These are focused synthetic runs, not a clean-gate receipt, live upgrade, or live-provider check.
