---
created: 2026-12-10
updated: 2026-12-10
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: v0.1.14 r4 release gate failure
source_ref: taskfleet:01m9efdban06rbbfkf97x01wvc/gate-r4:immediate-goal-setup-race
originating_run: 01m9efdban06rbbfkf97x01wvc
originating_run_kind: spinoff
related: ['@immediate-goal-title-under-load']
closed: 2026-12-10
---

# Immediate goal convergence spec races the cold workspace render

## Description

The v0.1.14 r4 lab browser gate timed out before it could launch the goal. Under throttling, the workspace click changes the URL while the large seeded rail still shows the previous view and the start-page request has not begun. The five-second setup expectation measures unrelated cold rendering, not first-turn convergence.

## Resolution

### 2026-12-09T23:21:06Z · @issuectl

The spec now waits for the selected workspace landing and its start-page goal in both tabs before launching. Five unthrottled runs and a post-rebase rerun passed. The separate post-click title failure under throttle remains tracked in @immediate-goal-title-under-load.
