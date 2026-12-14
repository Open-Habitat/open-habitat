---
created: 2026-12-14
updated: 2026-12-14
type: feature
status: open
priority: normal
provenance: chat
source_ref: taskfleet:01m9swe2aazn038t6t9p7947xf/implementation:acknowledge-failed-schedule-run
originating_run: 01m9swe2aazn038t6t9p7947xf
originating_run_kind: spinoff
---

# Acknowledge a failed schedule run from its timeline

## Description

Opening schedule details must not dismiss a failed-run notice. The chosen design is Aikajana, direction 2 of design-system/prototypes/rounds/2026-12-14-ajon-kuittaus-3/.

## Acceptance Criteria
- [ ] Acknowledgment affects only the cited failed run, persists across reload, and leaves history and other blockers intact.
- [ ] Rail, list and details agree; a newer failed run still asks for attention.
- [ ] Schedule details show the actual known reason and chronological times, or explicitly leave unknowns unknown, on desktop and phone in Finnish and English.
