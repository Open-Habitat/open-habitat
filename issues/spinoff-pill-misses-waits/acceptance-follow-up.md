# Agentit pill acceptance follow-up

**Passed on December 7, 2026**, at `5c4151892`: the Agentit pill distinguished three workers with pending waits from one working worker without a wait, and clicking it opened the panel.

The loopback-only browser host used a fresh synthetic home and a fresh browser context for each repetition. Its fake Taskfleet served 2,404 runs in the whole-home list (5,441,652 bytes, above the old 4 MiB limit): 2,400 completed runs from another synthetic session and four working runs belonging to the open conversation. The creator-scoped list returned those four runs. The fake Pi companion reported three pending `taskfleet run wait <id> --output json --check-in 30m` records over its process bridge. Neither browser API response was mocked: the real daemon served the spinoff and process inventories from those fixtures.

All three Chromium repetitions passed:

- The spinoffs API was `available` and returned exactly the four working runs. The process API was `available` and returned running, wake-capable waits for the expected three run IDs.
- The closed pill reported four working, three waited and one unwaited. It drew three waited working marks, no unknown marks, and no separate process pill for the waits.
- Clicking the pill changed `aria-expanded` from `false` to `true` and showed four worker rows, with `data-waited=true` on exactly the three expected rows. Closing the panel collapsed the pill again.

The temporary spec ran with `./scripts/test-focused.sh --area browser --spec pill-acceptance.spec.ts` under the shared browser lock and `umask 077`, using one worker, three repetitions, and 0–60 ms reply jitter (seed `pill-followup`). Separately, `go test ./internal/daemon -run '^TestSpinoffsReadALongTaskfleetHistory$' -count=1 -v` passed; that existing test checks the daemon's large reply read directly, including when a fake CLI returns the full list even for a scoped query.

This verifies the normal available-list path with pending waits, not wait completion, a live Pi companion, or an installed host. No live accounts or Taskfleet history were used for testing. The temporary fixture and runner changes were removed; only this evidence was committed. No new issue was warranted.
