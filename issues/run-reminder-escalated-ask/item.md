---
created: 2026-12-10
updated: 2026-12-10
type: bug
reporter: jari
status: open
priority: normal
provenance: maintainer
source_ref: chat:2026-12-10/reminder-escalated
lane: unlaned
---

# Run reminder fires for a run blocked on an escalated question

## Description

Report from a pilot installation (10.12.2026). The agent escalated a worker's blocking question with 'taskfleet run escalate --extend' and ended its turn. Habitat then posted 'A Taskfleet run you started is still working, and nothing is waiting for it'. The run was waiting on the person, not working, so the reminder told the agent to start a wait. An escalated ask no longer returns from run wait, so that wait only returns once the person has answered and the run has settled. Expected: no reminder while a run's ask is escalated to the person, or one that names the open question and says the run waits for the person's answer.
