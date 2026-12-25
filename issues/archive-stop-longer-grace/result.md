# Result: a stopping archive process gets ten seconds outside the writer

## What changed

- **Writer against stops.** `archiveInput` still takes the workspace writer for the pre-checks and again for the commit, but releases it while an ordinary archive stops its processes and Pi. The per-conversation archive fence protects the conversation meanwhile; a second archive of the same conversation refuses with `archive_in_progress` instead of racing. On retaking the writer it re-checks the workspace mapping, the archive annotation and the session/wake/handoff conditions before committing. Once stopping began the retake and proof permit run on a detached context (a closed tab cannot cancel the commit), and after stops the retake waits up to 15 seconds for a real holder.
- **About ten seconds, quick at once.** `process-extension.mjs` gives a work process a 10 s SIGTERM grace (automatic `taskfleet run wait` processes keep SIGKILL with a 250 ms wait). Because the bundled `pi-processes` reports a kill only after its whole sleep, the companion watches the process group and returns as soon as it ends, so a quick process still finishes the archive at once. The companion socket allows 15 s for `archive_stop` and its kill request lasts 15 s, so a slow exit and an ignored SIGTERM both cross the socket intact.
- **Refusal text and return.** The confirmation heading asks *Arkistoidaanko keskustelu?* / *Archive this conversation?* instead of repeating the button. Process-specific archive refusals render once in their own words (no generic "archive was not changed" prefix), and a refusal after stops returns a conversation-origin archive to its conversation (`fromRoute`) rather than leaving the person on the workspace page. Finnish, US/UK English, Japanese, Simplified and Traditional Chinese texts are updated.
- **Old pages.** Archive replies and refusal details omit the new `directory` field; only handoff carries it, so an older open page's archive schema still validates.

## Proof

- Go daemon package with race detector: `scripts/test-focused.sh --area go --go-package ./internal/daemon` — passed (1000 s).
- Go CLI package: `scripts/test-focused.sh --area go --go-package ./internal/cli` — passed (52.8 s).
- Companion Node tests: `node --test internal/daemon/pi-device-test/conversation-handoff.test.mjs internal/daemon/pi-device-test/process-extension.test.mjs` — 16 passed, including a real child exiting after 6.5 s over the socket and a stubborn child given the full 10 s grace.
- Contracts: `scripts/test-focused.sh --area contracts` — passed (146 schemas, 235 fixtures, 52 scenarios).
- Web static/unit: `scripts/test-web-fast.sh` — passed (check, typecheck, 2885 tests).
- Browser: `archive-processes.spec.ts` 9 passed at 1440 and 390 px in Finnish and English; the 36-test conversation-handoff + archive specs passed in the combined run. Screenshots were written under the run's evidence.
- **Seen failing before the fix:** the two new Node grace tests fail against the pre-fix 1 s companion (`the stubborn process was not given the full grace`); with `releaseWriter()` removed, `TestArchiveStopsOutsideWriterSoOtherConversationsContinue` failed (`other operations waited 2.012944019s`) and `TestArchiveCommitSurvivesACancelledRequestAfterStops` failed with `409 archive_commit_failed`.

## Limits and decisions for later review

- **15 s writer retake after stops.** Choice: wait up to 15 s once processes/Pi are stopped, then refuse with `archive_commit_failed` carrying `stopped_processes`. Alternative: keep the 2 s queued-writer wait. Why: stopping is irreversible and a long clone/delete holding the writer should not lose the committed archive after work stopped; the person is not blocked before stopping.
- **Early group watch.** Choice: companion polls its own process records and returns when the group is gone while a `command:kill` promise settles later. Alternative: await the fixed grace. Why: `pi-processes` always sleeps the full timeout, which would make a quick process wait 10 s. The pending kill's later status transition is harmless (the Pi is shut down on archive success; a later context notification does not trigger a turn).
- **Archive reply directory omitted.** Choice: strip `directory` for archive wire replies and send it only on handoff. Why: older open pages validate archive process instances with `additionalProperties: false`.

## Decisions for later review

- 15 s commit retake and detached commit context (alternative: 2 s / request context).
- Group-watch early return with a pending kill reply.
- Archive wire omits directory; handoff carries it.
