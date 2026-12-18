---
created: 2026-12-17
updated: 2026-12-18
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: Repeatable Chromium release gate and integrated browser suite observations
source_ref: taskfleet:01ma1yb4dq5x6x0y7pamjbwkyx/browser-gate-observations
originating_run: 01ma1yb4dq5x6x0y7pamjbwkyx
originating_run_kind: spinoff
closed: 2026-12-18
commits:
- hash: 6d7dbbd08
  summary: Anchor the path under a wrapped workspace name
- hash: 81cb03b88
  summary: Index the reply display experiment
- hash: e56e08d6e
  summary: Check AI route identities after a failed seed
---

# Release browser checks fail on workspace strip geometry and settings expectations

## Description

In the Chromium suite, closing the workspace-name editor can leave the strip label at a different position and height. The 0.1.21 candidate repeated the failure in `web/tests/attention-sound.spec.ts:57` at the geometry assertion (line 127): height 32 → 62 and y 54 → 43. Check whether a person sees unexpected movement or whether the test is comparing different layout states.

The preceding full Chromium suite also failed `web/tests/settings-search.spec.ts:39` (settings index coverage for reply-display-hint) and `web/tests/site-ai-key.spec.ts:197` (AI choices on the failed-seed route, 13 observed versus 12 expected). Check the intended settings and onboarding behavior before changing either assertion.

Run the three focused Chromium cases, explain each root cause, and fix any confirmed behavior regression or stale test while keeping the original coverage. The release candidate must pass the full gate again after the fixes.

## Resolution

### 2026-12-18T06:05:11Z · @issuectl

All three changes shipped in v0.1.21: keep the workspace path anchored under a wrapped name, index the reply display experiment, and assert the actual AI routes rather than a stale count after site-key seeding fails. The exact tagged tree passed the full clean gate on December 17, 2026.
