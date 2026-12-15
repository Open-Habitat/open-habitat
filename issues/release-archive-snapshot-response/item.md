---
created: 2026-12-14
updated: 2026-12-15
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: Clean release gate, Chromium on a synthetic server
source_ref: taskfleet:01m9ttjd0rgr9d1my3f84frdyk/release-gate:archive-held-snapshot-response
originating_run: 01m9ttjd0rgr9d1my3f84frdyk
originating_run_kind: spinoff
closed: 2026-12-15
---

# Archive regression test loses the held snapshot response during navigation

## Description

## What happened

The v0.1.19 clean gate on `20f271ea9` failed `web/tests/archive-row-leaves-once.spec.ts:95` at line 76, reading the held snapshot's body after archiving the open conversation from its header. The held request resolved with HTTP 200, but Chromium's response-body lookup failed after the page navigated. The spec never got as far as checking the snapshot's archived states and that the rail row disappeared just once.

## Why it matters

The scenario protects against an archived conversation briefly reappearing in the rail when a snapshot and archive overlap. Losing the response with navigation makes that check fail for a harness reason rather than establishing whether the rail behavior worked, and blocks releases. Retain the single selected held request, its archived-state assertions and the real rail observation; do not make replacement reads or remove the coverage.

## Acceptance Criteria

- [x] The test checks the archived states of the original held snapshot across navigation and verifies that the rail row leaves once.

## Resolution

### 2026-12-15T05:06:13Z · @issuectl

Test fixed in ae2a18559 (v0.1.19). The harness retains the single held response across navigation and delivers it to the page. The archived-state and single row removal checks passed in the final clean Chromium gate. No product change.
