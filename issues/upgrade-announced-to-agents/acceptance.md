# Upgrade notice acceptance — isolated fixtures

December 7, 2026 · tested `303b74341d2f1ee71be818ca06888ccc66afbee5`.
This supplements [result.md](result.md). The fixture checks passed; installed
acceptance remains open. No live upgrade or service restart was performed, and
no product code or fixtures were changed.

## What passed

- **Browser (6/6):** `OH_BROWSER_WORKERS=2 ./scripts/test-focused.sh --area browser --spec upgrade-notice.spec.ts --spec rest-card.spec.ts --spec rail-interrupted-turn.spec.ts`.
  The synthetic host injected a two-minute schedule. Chromium showed the local
  deadline and countdown, kept the unsent draft and left Send enabled. A
  withdrawal displayed cancellation. A fresh schedule reaching its deadline
  displayed starting, not completion; unknown was shown separately, and
  clearing the schedule removed the banner without losing the draft. The
  spec checks the draft in the same page, not across an actual outage or a
  reload, and checks that Send is enabled rather than sending the draft.
  The companion browser specs covered the rail after a simulated interrupted
  turn versus an answered conversation, and the resting-conversation UI.
- **Host and notice record:** `./scripts/test-focused.sh --area go --go-package ./internal/host`
  and the same command for `./internal/upgradenotice` passed with the race
  detector. The host driver substitutes a fake wait and stop: staging preceded
  the announcement, quiescing followed the countdown without waiting for
  agents, and cancellation withdrew the schedule without closing entry or
  creating an active journal entry. Retrying produced a new schedule with a
  full lead. Notice parsing and file trust passed in temporary directories;
  this was not a distinct-UID check on an installed host.
- **Daemon (8 selected tests):**
  `GOFLAGS='-v -run=Test(UpgradeNotice|HeldUpgradeNotice|RestartCutTurn|BranchScanTellsARestartCut|CensusCarriesTheAnnouncementsReach|HistoryShowsTheAnnouncement|QueuedUpgradeNotice|RestartCatchUp)' ./scripts/test-focused.sh --area go --go-package ./internal/daemon`
  passed with the race detector. `TestRestartCutTurnIsWokenAndOnlyIt` injected
  restart-marked history into a synthetic conversation, then checked that the
  next daemon instance woke it exactly once with `turn_cut` and the new
  version. The finished (idle) and person-stopped conversations stayed asleep.
  This checks wake eligibility from recorded history, not whether a real
  service stop leaves that history behind. The broader daemon package run
  exceeded the worker's 230-second command limit and was stopped; no full
  daemon package result is claimed for this run.
- **Pi companion (5/5):** `node --test internal/daemon/pi-device-test/upgrade-notice.test.mjs`.
  With fake Pi hooks and a temporary companion socket, an active turn got one
  steer and counted as told after a simulated delivery event. An idle agent
  got an advance turn only if it had processes to lose; otherwise the notice
  was held for the next turn and dropped on withdrawal or expiry. This is
  advance notice, separate from the post-restart wake of a cut turn.

The focused browser runner used the host-wide suite lock; the Go checks used
the standard focused Go locks. All checks used `umask 077`. No clean-gate
receipt was produced.

## Remaining installed acceptance

Use an approved staging installation and a predecessor that already reads
upgrade notices, plus a qualified successor and the operator's required
maintenance and interruption approvals. The first upgrade **into** the feature
release can exercise the cut-turn wake, but its old daemons cannot announce
it beforehand. Use a subsequent upgrade to exercise the full path.

1. With an unsent draft, an active native Pi turn, and an idle conversation,
   cancel a scheduled staging attempt before the deadline. Confirm that the
   predecessor keeps serving, no stop occurs, the banner withdraws, and the
   draft remains intact.
2. Start a fresh scheduled attempt. Observe the banner and a steer actually
   reaching native Pi during a running turn. Record when the stop began,
   whether a queued steer reached the model, whether the draft survives
   outage and reconnect, and that only the turn cut by the restart wakes
   with the successor version. Verify the successor is actually serving;
   the banner reaching its deadline is not evidence that it is.
3. On staging, verify with distinct mapped Linux UIDs that a user can read
   the advisory record as intended but cannot modify or replace it.

Keep the issue in testing pending that evidence. The reported uncertainty
about an aborted tool batch draining a queued steer remains unverified.
