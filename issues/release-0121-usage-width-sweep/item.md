---
created: 2026-12-17
updated: 2026-12-17
type: bug
status: untriaged
priority: normal
provenance: other
provenance_detail: Clean Chromium browser ordinary test run
source_ref: taskfleet:01ma1yb4dq5x6x0y7pamjbwkyx/usage-settings-width-sweep
originating_run: 01ma1yb4dq5x6x0y7pamjbwkyx
originating_run_kind: spinoff
---

# Settings width sweep sometimes cannot open Usage after synthetic sign-in

## Description

On the 0.1.21 clean gate, `web/tests/settings-width-sweep.spec.ts:35` case `kaytto: narrowing settings never moves a value back beside its label` failed before geometry: after synthetic GitHub sign-in then direct navigation, `settings-section-kaytto` appeared twice hidden as an empty heading, then was absent for the rest of the five-second wait. The neighboring sections completed. Confirm whether the direct Usage route is lost for a real person or a synthetic setup/feature visibility race. Keep the width-sweep coverage.

## Comments

### 2026-12-17T14:41:10Z · @agent

Reproduced the exact Chromium case at `81f088995` on Linux AMD64 and again on the unfixed worktree. The frozen trace shows `/settings/usage` and the signed-in session returning 200, then `GET /api/v1/account/preferences` returning 200 with `experimental: {}`. The empty heading appears while preferences are loading; Settings replaces the URL when the successful reply confirms Usage is off. This is a missing opt-in in the sweep, not an OAuth timing race. With only the test opt-in added, the exact case passes against the unchanged frozen product bundle. The sweep now also checks that the Usage body rendered before it starts measuring; the width list and geometry checks are unchanged.

A separate real navigation defect was reproducible on the frozen bundle: with the opt-in saved (`PUT` 200 with `subscription-usage: true`), returning one 503 for the first preferences read on the direct URL also bounced to `/settings`. The route was treating a failed read as an opt-out. It now stays on Usage while eligibility is unknown or the read fails, shows a brief status, and opens the view when the normal preferences poll succeeds. Confirmed opt-out still returns to Settings.

The code/test commit cherry-picks cleanly onto `81f088995` with no OIDC changes; both the exact width case and the 503 recovery regression passed there. The full settings width sweep and experiment specs (29 cases) and the desktop and phone Usage lab cases (2 cases) passed on the worktree. The held release gate is still for the release driver to rerun.

### 2026-12-17T14:45:20Z · @agent

The held clean-gate machine reproduced the original width-sweep failure. Candidate 1dc7fb9a0226e90c3777999e656480ac2bce0615 takes only the test's explicit Usage opt-in and heading/body readiness, plus the independent operator-guide fixture fixes. The 503 recovery change remains on main for its next release; the candidate does not include that production change. A new complete gate will decide the candidate.
