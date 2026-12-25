---
created: 2026-12-25
updated: 2026-12-25
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: Observed in a full daemon test run during archive-names-sharing-end
source_ref: taskfleet:01map098xj78ver81yapj7550c/observed-defect:archive-stop-uncertain-race
originating_run: 01map098xj78ver81yapj7550c
originating_run_kind: spinoff
lane: unlaned
preparation: ready
closed: 2026-12-25
---

# Archiving can leave a reaped Pi marked uncertain after a failed commit

After an archive stops a conversation's processes and Pi, a failure before the
annotation commits returns `archive_process_stop_failed` or
`archive_commit_failed` and leaves the conversation active. The stopped Pi's
exit reader can then mark the conversation `uncertain` instead of `stopped`,
so the next message is refused with 409 `control_uncertain` rather than
starting Pi again.

## Evidence

`internal/daemon/archive_linux.go` fences the conversation with
`session.state = "stopping"`, stops Pi with `closeForArchive`, and only then
sets `session.state = "stopped"`. `internal/daemon/pi_events_linux.go` runs its
final state switch after Pi's output reader ends; a state that is not
`starting`, `start_failed`, `stopped` or `dead` becomes `uncertain`.

Observed once in a full `internal/daemon` run as
`TestArchiveStopAndCommitFailureKeepsConversationActive`:

```
archive_processes_linux_test.go:294: send after failed commit: 409
{"error":{"code":"control_uncertain",...}}
```

The test had stubbed `archiveSaveVisibility` to fail after the agreed process
and Pi stopped. The same test passed on targeted reruns, so the window is a
race between the exit reader and the archive's assignment of `stopped`.

## Expected

A failed archive leaves the conversation `stopped` after its Pi was reaped, and
a later message starts Pi again as the test expects. The conversation must not
be left `uncertain` merely because the exit reader ran during the archive's
`stopping` state.
