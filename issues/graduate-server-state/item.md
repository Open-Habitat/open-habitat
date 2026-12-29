---
created: 2026-12-29
updated: 2026-12-29
type: improvement
reporter: jari
status: in-progress
priority: normal
provenance: chat
source_ref: taskfleet:01mazzx3bs3tw7ahrsq53ev7jy/graduate-server-state
originating_run: 01mazzx3bs3tw7ahrsq53ev7jy
originating_run_kind: spinoff
---

# Make Server state an ordinary administrator feature

## Description

## Acceptance Criteria

- [ ] Server state needs no experiment switch. Old choices and site masks stay readable but have no effect.
- [ ] Only current administrators can see or use Server state, including history, warnings and their own work. Do not expose anyone else’s work.
- [ ] History is collected by default; disk writes append one minute at a time and retention is explained.
- [ ] Remove Open btop and restore the ordinary terminal path.
- [ ] Match the work chooser’s left and right inner spacing.

## Decisions

### 2026-12-29T04:11:40Z · @jari

29.12.2026: Server state ships normally, for administrators only. Remove Open btop: the Server page does that job.
