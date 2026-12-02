# Rewind leaves a deleted file: fixed

A restore now either brings back every file the agent changed or counts each
one it could not in `file_errors`. The marker row then says how many files
could not be restored. Three paths could previously leave a file in place
while reporting a complete restore:

- **The undo point was held to the recorder's per-turn budget.** The snapshot
  taken just before a person's restore (`restoreWithUndo`) used the recorder's
  2 s budget. On a busy machine it ran out, so nothing came back from the
  snapshot. Only files the per-file copies tracked (edit and write tools) came
  back, and a file a shell command had deleted stayed. The undo point now has
  15 s (`UNDO_TIME_BUDGET_MS`), inside the daemon's 30 s command deadline.
  Recorder boundaries keep 2 s.
- **Files the target snapshot skipped were dropped silently.** Examples are a
  file over the per-file limit, or an unreadable file. Such paths were left to
  the per-file copies, and when no copy had them nothing was reported.
  `restoreWithUndo` now returns them as `deferred` (ignored files excluded).
  The extension counts each one that no copy answers for. The comparison uses
  real folder paths, because the snapshot names files under Git's resolved
  root while the copies use the conversation's folder.
- **A run without a usable snapshot was ignored.** `pathsChangedSince` reports
  `incomplete` when a run in the window has no tree (it ran out of time, or
  ended in another repository). The extension used to discard that flag. It
  now counts it as one error.

The gate's `TestTurnSnapshotsThroughPinnedPi` now requires `"file_errors":0` on
the rewind, the switch, the files-only restore and its undo. A recurrence will
print the response body instead of failing silently later on file contents. The
daemon's `conversation_rewind` log line now carries `restored` and
`file_errors`.

## What was not confirmed

The exact interleaving behind the one observed gate failure was not
reproduced. The restore flow at module level passed 40 of 40 runs under 24 CPU
hogs on 8 cores, and also passed with recorder boundaries injected to run
concurrently or time out. The fix closes the paths that could produce the
observed result and makes any remaining one visible in the test output.

A race was suspected between the rewind and the recorder's end-of-turn
snapshot, which runs after Pi reports the session idle. It is not reachable in
the pinned Pi: `prompt()` is deferred while `agent_settled` handlers run, and
`/oh-rewind` arrives as a prompt. A per-store lock built for it was removed
again, because nothing needs it.

## Verification

- New deterministic tests in `internal/daemon/pi-device-test/rewind-scope.test.mjs`
  drive the production extension. All four fail on the previous code and pass
  now:
  - A switch back on a busy machine: a PATH shim makes `git write-tree` take
    2.5 s, which is past the old budget. The switch must remove the file the
    replaced continuation had deleted and report 0 errors. On the old code it
    left the file.
  - A skipped file that no copy has is counted (old code: 0 errors).
  - A run without a snapshot is counted (old code: 0 errors).
  - A skipped file that a copy restores, through a symlinked conversation
    folder, counts as restored. This covers the path-comparison review
    finding.
- `node --test rewind-scope.test.mjs rewind.test.mjs turn-snapshots.test.mjs`:
  54/54 passed.
- `./scripts/test-focused.sh --area go --go-package ./internal/daemon` (race
  detector): passed in 439 s, including `TestTurnSnapshotsThroughPinnedPi`
  with the new `file_errors:0` checks.
- The fix is in `9ed9d110e`.
- Review: one independent `/llm-review` call (gpt-6-astra), then
  `/assess-findings`. Two findings, both confirmed and fixed in this change:
  the path-comparison mismatch, and one file being counted twice when Git
  could not tell its ignore status.

## Decisions for later review

- **The undo point's budget is 15 s.** Alternatives were no budget, or the
  daemon's full 30 s. 15 s leaves time for the restore itself within the
  daemon's 30 s RPC deadline. A deadline overrun is reported as
  `control_uncertain`, which is worse than a counted error.
- **Errors stay a count on a `done` outcome, not a failed request.** Partial
  restores are already marked in the marker row ("N files could not be
  restored"). Turning them into a failure would hide what did come back. Making
  that row more prominent is a UI decision left open.
- **A run without a snapshot counts as one error on the conversation folder.**
  It does not count as one per file, because which files that run changed is
  unknown.
