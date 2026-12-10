---
created: 2026-12-10
updated: 2026-12-10
type: bug
reporter: jari
status: fixed
priority: normal
provenance: maintainer
source_ref: chat:2026-12-10/reminder-escalated
lane: unlaned
closed: 2026-12-10
---

# Run reminder fires for a run blocked on an escalated question

## Description

Report from a pilot installation (10.12.2026). The agent escalated a worker's blocking question with 'taskfleet run escalate --extend' and ended its turn. Habitat then posted 'A Taskfleet run you started is still working, and nothing is waiting for it'. The run was waiting on the person, not working, so the reminder told the agent to start a wait. An escalated ask no longer returns from run wait, so that wait only returns once the person has answered and the run has settled. Expected: no reminder while a run's ask is escalated to the person, or one that names the open question and says the run waits for the person's answer.

## Acceptance Criteria

- [x] Suppress the reminder for an escalated open ask without suppressing working runs or non-escalated asks.

## Tests Run

- [x] `node --test internal/daemon/pi-device-test/wait-reminder.test.mjs` (seven passing; new case failed before the fix).
- [x] `./scripts/test-focused.sh --area go --go-package ./internal/daemon`.

## Implementation Notes

See `result.md` for the timeout behavior and rationale.
