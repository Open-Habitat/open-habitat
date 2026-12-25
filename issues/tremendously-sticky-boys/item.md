---
created: 2026-12-26
updated: 2026-12-26
type: bug
status: untriaged
priority: normal
provenance: other
provenance_detail: found while auditing the v0.1.27 changelog
source_ref: taskfleet:01maqjmva25befzb6r6ffj3vvh/changelog-audit:schedule-help-browser-controls
originating_run: 01maqjmva25befzb6r6ffj3vvh
originating_run_kind: spinoff
lane: unlaned
preparation: ready
---

# Schedule help says the browser can only run, pause, resume and delete

## Description

The `open-habitat agent schedule update --help` text says "In the browser the person can only run now, pause, resume and delete." The agent skill also tells agents that on the Schedules page the person can pause, resume, run now or delete a schedule. The Schedules page also lets the person choose a schedule's model and fallback, so an agent following that wording tells the person those controls are not available in the browser.

Evidence:
- `internal/cli/help_details.go`, the `agent schedule update` Input text, says "only run now, pause, resume and delete".
- `internal/cli/agent/SKILL.md` under "Recurring work: a scheduled run" lists only pause, resume, run now and delete.
- `web/src/app/SchedulesPage.tsx` includes the model and fallback pickers; its header comment lists "sets a model", and the v0.1.27 schedule fallback work adds the fallback picker.

Expected: the help and skill name the controls the Schedules page really offers, including choosing the model and fallback, instead of saying the person can only run, pause, resume and delete.
