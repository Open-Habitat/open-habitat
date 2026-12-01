# An archive right after a turn left the Pi running: the stop gave up on Habitat's own work

Not the cause of the schedule fixture race; a product defect of its own.

## Cause

When Pi settles a turn the conversation becomes `idle` at once, and Habitat
then publishes the finished turn's history; until that is done the child
carries Habitat's own work (`heldWork` says `habitat`: `settled` with no
`settlement` yet; a title or a recap are the same kind). The archive admits
an idle conversation and starts `stopIfIdle`, which looked once: a child
with any work was left alone. So an archive that landed in that window kept
the archived conversation's Pi in its place under the live limit until the
idle period (ten minutes) ended it.

The test's last archive follows a turn directly, so on a loaded machine it
met that window and waited 15 s for a stop that would never come. Reproduced
with the race build, 10–14 test processes side by side: 2 of 150 and 5 of
280 runs failed, each with `state=idle work=[habitat] settled=true
settlement=nil` at the archive's reply.
`TestArchiveStopsIdlePiButNotBackgroundWork` has the same sequence.

## Fix

`stopIfIdle` waits for Habitat's own work to end (polling, at most a
minute), then stops the child as before. The person's work (a turn, a
question, a command), a replaced or ended child, and a daemon stop end the
wait without a stop. The archive state is read under the controller's lock
in the step that marks the child, so a restore during the wait keeps its
Pi. No test wait was lengthened.

`TestArchiveStopWaitsForHabitatsOwnWork` holds the child with Habitat's work
across an archive and checks that the stop waits and then happens, and that
a restore during the wait keeps the child. It fails on the old code.

## Verification

- The three archive tests, race build, 15–20 repeats in 12–14 processes
  side by side (the load that reproduced the failure): 280 and 180 runs of
  each, 0 failures.
- `umask 077; timeout 1200 ./scripts/test-focused.sh --area go --go-package
  ./internal/daemon`, three runs in a row on the final code: all `ok`, no
  `DATA RACE` report. Logs:
  `/var/tmp/agent-keep/v0111-gate-fixes/full.{1,2,3}.log`.

## Review

Session stop semantics changed, so an independent review ran: one finder
(claude-fable-5-2) and one verifier question on the final diff
(gpt-6-astra). The finder's one finding, that the first version read the
archive state outside the lock before the stop, was confirmed and fixed as
described above; the verifier found no defect in the final diff.

## Decisions for later review

- **Product fix, not a `quiescent` wait in the test.** The test met a real
  window: a person can archive the moment the agent finishes.
- **One minute bound.** A recap can take longer; then the idle watcher
  stops the child as before. Alternative: wait without a bound, which keeps
  a goroutine for as long as Habitat's work hangs.
- **A background process the bridge cannot answer for within 2 s still
  leaves the child running** (`classify` treats it as unknown, never idle).
  Unchanged and not observed here.
