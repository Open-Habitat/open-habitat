---
created: 2026-12-23
updated: 2026-12-23
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: worker run
source_ref: taskfleet:01maj8v1tr3088eqj2c09rpaxy/schedule-substitution-test-fixture
originating_run: 01maj8v1tr3088eqj2c09rpaxy
originating_run_kind: spinoff
closed: 2026-12-23
---

# Schedule model substitution test fails: its fixture text no longer matches

## Description

`TestScheduleWillNotSendOnSubstitutedPiModel` in `internal/daemon/schedule_model_linux_test.go` fails on `main` at once with "fixture did not substitute the ready model".

The test replaces the literal text `model=dict(provider=provider,id=model),thinkingLevel="off"` in the shared fake Pi. Commit `6a661bdb6` changed that line in `held_linux_test.go` to `thinkingLevel=thinking`, so nothing matches.

Effect: `scripts/test-focused.sh --area go --go-package ./internal/daemon` is red, and the rule that a schedule never sends its prompt on a substituted model is untested.

Reproduce: `go test -count=1 ./internal/daemon -run TestScheduleWillNotSendOnSubstitutedPiModel`.

## Acceptance Criteria

- [x] The fake Pi reports a different ready model, and the schedule test verifies startup refusal without prompt delivery.

## Resolution

### 2026-12-23T21:16:31Z · @issuectl

The repaired fixture passed the focused verification; see result.md.
