---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: fixed
priority: normal
provenance: release-gate
source_ref: taskfleet:01majhqbtfrx1yv3hepmypq2x7/gate-selectors-language-options
originating_run: 01majhqbtfrx1yv3hepmypq2x7
originating_run_kind: spinoff
closed: 2026-12-24
commits:
- hash: 1f68c8e1824603d3aec690cf728acf2a0f26eaa9
  summary: Expect the selectable language catalog
---

# Settings browser tests still expect the old language menu

## Description

On a clean gate at `e2d5e1e354fc462353c88b3a56ef10e034c4f714`, both the `fi-FI` and `en-US` cases of `web/tests/settings-selectors.spec.ts:13` fail at line 65: four language menu entries expected, six rendered. The product correctly adds Simplified and Traditional Chinese from its selectable catalog. The test also assumes End selects `en-GB`; the last entry is now `zh-TW`.

Update the language-specific assertions to represent the offered catalog and its last choice, without altering the independent four-entry theme assertion. Retain the narrow layouts, accessibility, focus and keyboard checks; run both locale cases. Do not remove the two intended Beta options to satisfy the old test.

## Resolution

### 2026-12-24T04:10:52Z · @issuectl

The landed test uses the selectable catalog and last language while keeping the independent theme check. Both locale cases passed.
