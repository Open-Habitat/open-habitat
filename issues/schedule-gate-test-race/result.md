# The reconcile goroutine nothing joined is now joined by the fixture

## Cause

A wake or schedule change answers its request and moves the timers
afterwards: `scheduleWakes()` was `go c.reconcileWakes()`, and the timer's
`/due` call started `go c.processDueWakes(context.Background())`. Nothing
counted these goroutines, so nothing could wait for them. `reconcileWakes`
reads the site's facts through `scheduleGate()` (`c.site`, or the package's
`siteOriginPath` when no fixture is set), the clock and the home.

- In `TestScheduleAgentCommandsGateAndLimits` the reconcile of the last
  schedule change was still running when the test replaced `c.site`.
- A reconcile left by any wake or schedule test ran on after its test had
  returned, and read `siteOriginPath` while
  `TestAgentSiteUntrustedFileIsUnavailable` wrote it.

It is a fixture defect, not a shutdown ordering bug: the product never
reassigns those fields, and the daemon's exit ends a reconcile, whose state
is the wakes file the next start reads again. Shutdown is unchanged.

## Fix

The controller counts this detached work (`detachWakeWork`,
`ConversationController.wakeWork`). The held-conversation fixture's stop
waits for it, so no reconcile outlives its test, and the two tests that
change a fixture field mid-test (`c.site`; `c.wakeDeliver` and `c.wakeClock`
in `TestDueWakesAreReadAgainBeforeEachDelivery`, the same race not yet
observed) wait for it first. No wait was lengthened.

## Verification

- `umask 077; timeout 1200 ./scripts/test-focused.sh --area go --go-package
  ./internal/daemon` (the whole package under `-race`), three runs in a row
  on the final code: all three `ok` (417 s, 446 s, 457 s), no `DATA RACE`
  report in any log. A fourth clean run (506 s) preceded a review fix to
  the archive stop and is not counted.
- The schedule, wake and site tests alone, race build, 10 repeats in 8
  processes side by side: all passed.
- Logs: `/var/tmp/agent-keep/v0111-gate-fixes/full.{1,2,3}.log`.

## Decisions for later review

- **Production does not wait on `wakeWork`.** Alternative: have
  `shutdown()` wait for it. A reconcile calls the user manager with a 45 s
  bound, and waiting would change how a daemon stop behaves for no gain,
  since the next start reconciles from the stored wakes.
