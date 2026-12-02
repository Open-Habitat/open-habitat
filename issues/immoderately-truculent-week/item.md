---
created: 2026-11-29
updated: 2026-12-02
type: bug
status: open
priority: normal
provenance: other
provenance_detail: release driver gate observation
source_ref: taskfleet:01m8k2c88m9jjxqr5vxysf18jm/gate-flake:1
originating_run: 01m8k2c88m9jjxqr5vxysf18jm
originating_run_kind: spinoff
lane: gate-flakes
lane_seq: 11
preparation: ready
---

# next-waiting-row composer shortcuts spec loses its quiet row under load

## Description

`web/tests/next-waiting-row.spec.ts:217` "@rail-keyboard composer shortcuts traverse all visible
sections and Shift cycles waiting conversations" failed in a clean release gate (16-vCPU amd64 VM,
load ~10 during the browser phase) at `2d128c023`: the setup step at line 242 waited 30 s for the
quiet conversation's row in `rail-quiet` and it never appeared. Alone on an idle 8-core host it
passed 4/4 at that commit and failed 1/4 at `0eee7a1ae`, so it is a load-sensitive race in the
spec's setup (or in how the quiet section receives the row), not a regression of that range.

Find what the row waits on under load and make the spec wait for the real state (or fix the
product if the row can legitimately go missing). Reproduce with CPU hogs (each under `timeout`)
alongside `OH_BROWSER_WORKERS=2 scripts/test-focused.sh --area browser --spec next-waiting-row.spec.ts`.
