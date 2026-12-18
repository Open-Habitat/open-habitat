---
created: 2026-12-17
updated: 2026-12-18
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: Clean release browser-lab observations
source_ref: taskfleet:01ma1yb4dq5x6x0y7pamjbwkyx/lab-model-header
originating_run: 01ma1yb4dq5x6x0y7pamjbwkyx
originating_run_kind: spinoff
closed: 2026-12-18
commits:
- hash: 35f81507f
  summary: Match saved assistant model and provider
---

# Lab header shows an unknown model for retained synthetic conversations

## Description

The 0.1.21 clean gate reproduced the same mismatch across four desktop header widths in `web/tests/lab-desktop-header.spec.ts:18`: the active model chip said “Malli ei tiedossa” with `synthetic/fake-pi` rather than the seeded “Extended Preview.” `web/tests/lab-model-menu.spec.ts:13` also failed after reload, showing an unknown label and a `synthetic/`-prefixed identifier instead of the model just selected in the header.

Confirm whether this is a fixture projection mismatch or a real regression in how the app retains the active model identity and thinking tier; preserve real provider identity and keep synthetic fixture labels out of the production UI. Fix the source of the mismatch and rerun both lab specs at their configured widths.

## Resolution

### 2026-12-18T06:05:11Z · @issuectl

Fixture-only repair shipped in v0.1.21. Both lab specs passed with saved assistant provider/model fields aligned with the catalog and no product change. The exact tagged tree passed the full clean gate on December 17, 2026.
