---
created: 2026-12-30
updated: 2027-01-02
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: Observed while running the clean release gate on a disposable Linux VM
source_ref: taskfleet:01mb0wgkb6fnddhjcvzxdt32hj/workspaces-archive-paging-fixture
originating_run: 01mb0wgkb6fnddhjcvzxdt32hj
originating_run_kind: spinoff
lane: unlaned
preparation: ready
closed: 2027-01-02
commits:
- hash: 96f82e8ce
  summary: 'test(web): isolate the two archive pagination triggers'
---

# Workspace archive browser test combines automatic pagination with its button click

## Description

On the clean gate for `cd5287a8afa34cbcdfb01a940337c7c7d0ef9474`, `lab-workspaces-page.spec.ts:204` failed at line 290: after Playwright clicked `workspaces-show-older`, the synthetic archive showed 180 rows instead of the expected 120. Ordinary Chromium, Go/contracts and packaging passed; this was the only lab failure. The archive pagination implementation and the test are unchanged from v0.4.0.

The fixture checks the initial 60 rows, then assumes the button click is the only pagination signal. Playwright scrolls the button into view in order to click it. The product also loads a page when that same sentinel approaches the viewport; it is configured with a 400 px root margin. If the automatic load is rendered first, an ensuing click can request the next batch from the newest state. The test should distinguish the two intended signals rather than require an exact combined count that can legitimately advance twice.

Prove manually triggered pagination and automatic viewport pagination independently. Keep the existing initial-limit check, row identity/order and unseen-tail recap bounds, workspace filtering, and accessibility checks. Verify that neither signal inserts duplicates or fetches recaps for the unseen end of the synthetic archive. Fix the fixture without changing product pagination.

## Resolution

### 2027-01-02T00:06:18Z · @issuectl

Already fixed on main by 96f82e8ce, which exercises automatic and button archive pagination separately.
