---
created: 2026-12-23
updated: 2026-12-23
type: bug
status: duplicate
priority: normal
provenance: other
source_ref: taskfleet:01maj67h7cna8ce94d76mykvg5/schedule-substitution-fixture
originating_run: 01maj67h7cna8ce94d76mykvg5
originating_run_kind: spinoff
closed: 2026-12-23
duplicate_of: schedule-substitution-test-fixture
---

# Schedule model substitution test fails since the handoff model change

## Description

`TestScheduleWillNotSendOnSubstitutedPiModel` (`internal/daemon/schedule_model_linux_test.go`) fails on every run on `main` with "fixture did not substitute the ready model".

The test makes a fake Pi that starts on another model by replacing the text `model=dict(provider=provider,id=model),thinkingLevel="off"` in `heldFakePi` (`internal/daemon/held_linux_test.go`). Commit 6a661bdb6, which lets a handoff continue on a chosen model, changed that script, so the text is no longer there and the test stops before it checks anything.

Reproduce: `go test -run '^TestScheduleWillNotSendOnSubstitutedPiModel$' ./internal/daemon` with the prepared Pi test dependencies.

Impact: the daemon package and the Go gate are red, and nothing currently proves that a scheduled run refuses to send when Pi came up on a different model than the schedule names.

Likely fix: update the replaced text to the script's current form.

## Comments

### 2026-12-23T21:17:35Z · @intake

Duplicate of schedule-substitution-test-fixture
