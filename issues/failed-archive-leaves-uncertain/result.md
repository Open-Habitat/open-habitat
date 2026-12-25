# Result: a failed archive leaves a reaped Pi stopped

## What changed

- **One reap-proof state rule.** `settleStoppedLocked` in
  `internal/daemon/held_linux.go` turns `stopping` or `uncertain` into
  `stoppedState(s)` after a deliberate close proves the child was reaped; a
  new start is not overwritten. Archive's successful Pi stop and
  `releaseArchiveFence` use it, so a failure after Pi was reaped leaves
  `stopped` even when the output reader marked the handle `uncertain` first.
- **Other deliberate stops audited.** `closeUnneeded` (cancelled lazy starts)
  had the same conditional window and now settles a reaped child to stopped.
  `closeEmpty`'s failure defer only settles the child when this call had a
  live child that is now reaped; otherwise a refusal restores the prior state
  (`idle`, `stopped` or `start_failed`) and leaves a live `uncertain` handle
  alone. `releaseArchiveFence` likewise restores `prior` only from `stopping`,
  never overwriting a live `uncertain`. `closeStopping` (room, idle and
  handoff stops) already handled `uncertain`; `stop` already set the reaped
  state unconditionally. `stop` now uses the same helper so it cannot
  overwrite a different state. Handoff stops its idle source through
  `stopIfIdle` and `closeStopping`, so it needed no separate change.
- **Deterministic ordering tests.** Test-only hooks pause the exit reader and
  exit watcher at their final state switch, or pause archive after
  `closeForArchive` proved the reap, so
  `TestArchiveFailedCommitWithExitReaderRaceLeavesStopped` forces the output
  reader to write `uncertain` before archive and the exit watcher run.
  `TestCloseUnneededReapWinsOverEOF` covers the cancelled lazy-start path.
  Neither test sleeps or retries.

## Proof

- **Seen failing before the fix.** With the old conditional archive/fence
  checks restored:
  `TestArchiveFailedCommitWithExitReaderRaceLeavesStopped` failed with
  `failed archive left state "uncertain", want stopped`. With `closeUnneeded`'s
  old `stopping`-only condition restored:
  `TestCloseUnneededReapWinsOverEOF/uncertain` failed with
  `after reaping: uncertain, want stopped`. With the first closeEmpty defer
  restored, `TestCloseEmptyRefusalKeepsReapedStartFailedState` failed with
  `refused close changed a reaped start_failed handle: ... "stopped"`.
  Restored the fixes and all pass.
- Focused Go package `./internal/daemon` (`scripts/test-focused.sh --area go
  --go-package ./internal/daemon` under `umask 077`): targeted new and
  neighbouring tests passed before and after the review fixes; the full
  package run (1029 s) ran the new archive tests and failed only the unrelated
  `TestParticipantImageSendRechecksMembershipAtQueueCommit` TempDir cleanup
  (`directory not empty`), which passed on its own targeted rerun. The full
  package was not rerun after the review fixes; the affected tests were.
  That unrelated flake was filed separately through intake.
- Focused web checks (`scripts/test-focused.sh --area web`) passed after the
  rebase: biome, tsc and 333 files / 2936 tests.
- Browser focused specs after the review fixes: `archive-processes.spec.ts`
  9, `archive-sharing.spec.ts` 13 and `archive-workers.spec.ts` 20 all passed
  (42 tests) at 1440 and 390 px in Finnish and English.
  `conversation-handoff.spec.ts` failed 24 cases because its synthetic host
  fixture still searches `host-context.mjs` for a literal removed by the
  parallel agent-guide rewrite; filed as `achingly-new-watch`. Its process
  dialog assertion was updated to say the handoff note has no Restore sentence,
  but could not be run through that fixture.
- Screenshots of the dialog copy (only people, only helper, everything
  together at 1440 and 390 px, Finnish and English) are under
  `~/.local/state/oh-conductor/shots/archive-dialog-text/`.

## Limits and decisions for later review

- **Archive's own success path also settles before the exit watcher.** The
  deferred fence release handles every failed archive, and the explicit settle
  after `closeForArchive` makes the success path and the paused-reader test
  independent of the watcher's scheduling.
- **Test hooks are package variables**, like `archiveSaveVisibility`, so the
  tests can hold the reader and watcher at the race instead of relying on
  timing. They default to no-ops; no production path changes.
- **`closeEmpty`'s failure defer settles only a child this call reaped**;
  an already-reaped `start_failed` handle keeps its prior state on refusal, and
  a live `uncertain` handle is not turned back into `idle`.
- The unrelated participant-image cleanup flake is not touched here.
