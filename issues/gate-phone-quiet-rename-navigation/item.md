---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: fixed
priority: normal
provenance: release-gate
source_ref: taskfleet:01majhqbtfrx1yv3hepmypq2x7/gate-phone-quiet-rename-navigation
originating_run: 01majhqbtfrx1yv3hepmypq2x7
originating_run_kind: spinoff
closed: 2026-12-24
commits:
- hash: 3eae999f835b2e3940351344b5a35f305d416536
  summary: Tie the drawer to the committed router location
- hash: bacebc7e2c3bee0149cfe3b263ec008a80584898
  summary: Wait for route selection and sweep the folding band
---

# Mobile rename regression test reopens navigation before the route settles

## Description

On a clean gate at `e2d5e1e354fc462353c88b3a56ef10e034c4f714`, `web/tests/lab-phone-quiet-rename.spec.ts:11` timed out at line 49. The rename button initially resolved but became unstable and detached. The failure snapshot showed the expected conversation already selected and the mobile drawer closed. The test did not reach its resize or React-error assertions.

The test clicks a quiet conversation and immediately reopens the mobile drawer without waiting for navigation to commit. `Navigation.tsx` intentionally closes the drawer when the location key changes, so a drawer opened before that commit can disappear again. Wait for the selected route and fully closed drawer before reopening, and locate the same conversation by stable identity. Keep the resize, draft and error assertions: this test must still catch the quiet-list folding loop.

## Resolution

### 2026-12-24T04:10:52Z · @issuectl

The drawer follows the committed router location; the browser fixture waits for the selected route. Throttled browser runs and the folding-guard negative control demonstrate that the test still catches the intended failure.
