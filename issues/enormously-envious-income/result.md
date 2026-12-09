# Result

`TestRemovalAfterCancelWaitsForThePass` waited for the account removal response. Removal waits for the native pass, not for the login goroutine: the goroutine closes `pass` before reacquiring the catalog write lock and still does refusal bookkeeping and reconciliation before closing `done`. The next test could mutate its temporary remote MCP registry while that bookkeeping still read it.

The test now captures its exact attempt and joins `done` in cleanup, before the fixture and its temporary home are torn down. Cleanup cancels and releases the fixture even if an earlier assertion fails. The removal assertions still hold the pass open and exercise the real removal handler.

## Verification

The harvest run waited for the shared Go test lock, then ran `./scripts/test-focused.sh --area go --go-package ./internal/daemon/integrations` with the race detector. The `-run` filter selected `TestRemovalAfterCancelWaitsForThePass` and `TestRemoteMCPEntryDrivesDerivedLists`; both passed in ten normal runs and three more with `GOMAXPROCS=1`. The unfiltered package passed with the race detector as well. Logs: `/var/tmp/agent-keep/enormously-envious-income/`.

## Decisions for later review

Join the test's worker rather than changing the registry or making production removal wait longer. The removal contract only requires that native work stop before removal; the fixture needs the stronger lifetime guarantee because the package's later tests share the registry. Self-reviewed as test-only work with no daemon behavior or authority changes.
