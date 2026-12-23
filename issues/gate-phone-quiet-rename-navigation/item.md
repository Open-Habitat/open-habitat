---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: untriaged
priority: normal
provenance: release-gate
source_ref: taskfleet:01majhqbtfrx1yv3hepmypq2x7/gate-phone-quiet-rename-navigation
originating_run: 01majhqbtfrx1yv3hepmypq2x7
originating_run_kind: spinoff
---

# Mobile rename regression test reopens navigation before the route settles

## Description

On a clean gate at `e2d5e1e354fc462353c88b3a56ef10e034c4f714`, `web/tests/lab-phone-quiet-rename.spec.ts:11` timed out at line 49. The rename button initially resolved but became unstable and detached. The failure snapshot showed the expected conversation already selected and the mobile drawer closed. The test did not reach its resize or React-error assertions.

The test clicks a quiet conversation and immediately reopens the mobile drawer without waiting for navigation to commit. `Navigation.tsx` intentionally closes the drawer when the location key changes, so a drawer opened before that commit can disappear again. Wait for the selected route and fully closed drawer before reopening, and locate the same conversation by stable identity. Keep the resize, draft and error assertions: this test must still catch the quiet-list folding loop.
