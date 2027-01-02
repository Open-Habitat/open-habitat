---
created: 2026-12-30
updated: 2027-01-02
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: Observed while running the clean release gate on a disposable Linux VM
source_ref: taskfleet:01mb0wgkb6fnddhjcvzxdt32hj/schedule-scope-gate-startup-budget
originating_run: 01mb0wgkb6fnddhjcvzxdt32hj
originating_run_kind: spinoff
lane: unlaned
preparation: ready
closed: 2027-01-02
commits:
- hash: cd5287a8a
  summary: 'test(daemon): match the schedule scope fixture to Pi readiness'
- hash: 6ece996c9
  summary: 'test(daemon): clear an orphaned lock between the frozen-clock Pi runs'
---

# Ordinary Pi schedule fixture uses a shorter startup budget than production

## Description

On the clean gate for `799e25c847e5c3485e874a4b87507c484fe9ef02`, `TestScheduleScopeInertOnOrdinaryNativeConversation` was the only failing Go test. In the poisoned-module comparison replay, the native Pi `get_state` request expired with `Pi acceptance uncertain: timeout`; the daemon test binary completed in order and the other gate phases passed. Two earlier isolated full race runs of the same product code did not hit it.

This test is meant to prove that ordinary conversations do not import the schedule scope plugin, including through wake and restart, not to impose its own startup service-level objective. Its cold-start check uses a literal 15-second deadline; ordinary production readiness uses `piReadyTimeout` (30 seconds). Diagnose whether the Pi becomes ready within the production budget under a controlled delayed start. If so, use the production readiness budget for the fixture's startup only. Preserve the three native history comparisons, prompt and settle bounds, and the negative control if ordinary code imports the poisoned plugin. Do not waive the gate or change the real readiness policy to make this fixture pass.

## Resolution

### 2027-01-02T00:06:17Z · @issuectl

Already fixed on main by cd5287a8a and 6ece996c9, which use the production readiness budget and clean up the frozen-clock lock.
