# Result (verification pending)

`TestRemovalAfterCancelWaitsForThePass` waited for the account removal response. Removal waits for the native pass, not for the login goroutine: the goroutine closes `pass` before reacquiring the catalog write lock and still does refusal bookkeeping and reconciliation before closing `done`. The next test could mutate its temporary remote MCP registry while that bookkeeping still read it.

The test now captures its exact attempt and joins `done` in cleanup, before the fixture and its temporary home are torn down. Cleanup cancels and releases the fixture even if an earlier assertion fails. The removal assertions still hold the pass open and exercise the real removal handler.

## Verification

The focused Go race checks did not start: the host-wide Go test lock remained busy through the bounded wait and retry. The issue stays open pending the ten normal and three constrained repeats. Queue logs: `/var/tmp/agent-keep/enormously-envious-income/`.

## Decisions for later review

Join the test's worker rather than changing the registry or making production removal wait longer. The removal contract only requires that native work stop before removal; the fixture needs the stronger lifetime guarantee because the package's later tests share the registry. Self-reviewed as test-only work with no daemon behavior or authority changes.
