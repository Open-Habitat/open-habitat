---
created: 2026-12-28
updated: 2027-01-02
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: Observed in the v0.4.0 release gate and on its held VM
source_ref: taskfleet:01maz0h1jjxy85wgt2qrw3d357/gate:lab-default-model-update
originating_run: 01maz0h1jjxy85wgt2qrw3d357
originating_run_kind: spinoff
lane: unlaned
preparation: ready
closed: 2027-01-02
commits:
- hash: 9a55fc7b1
  summary: 'test(web): await the settled default model update in the lab test'
---

# Wait for the background default model check in the lab layout test

## Description

The release gate rejected v0.4.0 candidate `05fc3a151` on `web/tests/lab-default-model-update.spec.ts:17`, at 390 px in English. After sign-in the test immediately gives the notice five seconds to be fully in view, although the native default-model check is a background operation. Ordinary Chromium, including its equivalent synchronization test, passed.

Two of eight exact-tree focused repeats failed at the same assertion. In their traces the first catalog responses correctly reported a pending check and the old model; a later response carried the newer model and the update notice near the assertion deadline. With Chromium throttled and the trace observing the same open page after that assertion, all 16 timed-out runs displayed the `moved` notice without a reload, navigation or a retry of the check. The layout test turned valid delivery into a gate failure.

Make the lab test observe the completed catalog response carrying the managed update, as `web/tests/default-model-update.spec.ts` already does for the background check. Keep its independent full-viewport, undo, dismiss and accessibility assertions. Verify that a missing notice still fails and repeat the narrow case under load.

## Resolution

### 2027-01-02T00:06:17Z · @issuectl

Already fixed on main by 9a55fc7b1, which waits for the managed catalog update before the layout assertion.
