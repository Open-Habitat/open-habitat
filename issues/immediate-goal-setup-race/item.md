---
created: 2026-12-10
updated: 2026-12-10
type: bug
status: open
priority: normal
provenance: other
provenance_detail: v0.1.14 r4 release gate failure
source_ref: taskfleet:01m9efdban06rbbfkf97x01wvc/gate-r4:immediate-goal-setup-race
originating_run: 01m9efdban06rbbfkf97x01wvc
originating_run_kind: spinoff
---

# Immediate goal convergence spec races the cold workspace render

## Description

The v0.1.14 r4 lab browser gate timed out before it could launch the goal. Under throttling, the workspace click changes the URL while the large seeded rail still shows the previous view and the start-page request has not begun. The five-second setup expectation measures unrelated cold rendering, not first-turn convergence.
