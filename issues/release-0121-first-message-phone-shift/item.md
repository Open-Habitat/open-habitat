---
created: 2026-12-17
updated: 2026-12-17
type: bug
status: untriaged
priority: normal
provenance: other
provenance_detail: Clean release browser-lab measurement
source_ref: taskfleet:01ma1yb4dq5x6x0y7pamjbwkyx/narrow-first-message-layout
originating_run: 01ma1yb4dq5x6x0y7pamjbwkyx
originating_run_kind: spinoff
---

# First message on a narrow phone can shift the layout during conversation creation

## Description

In the clean Chromium lab suite the first message can move the layout while creating a conversation at 390 px. `web/tests/lab-first-message-flicker.spec.ts:54` case “first message layout 390 creating” measured 0.06642586528569167 cumulative layout shift where the test requires less than 0.05 (line 321). The 390 px opened case in the same run measured 0.01187. The preceding run did not list this failure, so this is an intermittent observation, not a confirmed application root cause.

Identify the moving element and timing. Fix a visible regression if present; if it is measurement or setup noise, preserve the original first-message coverage and prove why that event is unrelated. Do not simply raise the threshold.
