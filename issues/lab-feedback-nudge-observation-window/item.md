---
created: 2026-12-28
updated: 2027-01-02
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: Observed in the v0.4.0 release gate; timing hazard reproduced on its held VM
source_ref: taskfleet:01maz0h1jjxy85wgt2qrw3d357/gate:lab-explain-follow-feedback
originating_run: 01maz0h1jjxy85wgt2qrw3d357
originating_run_kind: spinoff
lane: unlaned
preparation: ready
closed: 2027-01-02
commits:
- hash: 4c291fe85
  summary: 'test(web): arm the general feedback nudge watch before clicking outside'
---

# Observe the brief feedback nudge before clicking outside the draft

## Description

The v0.4.0 gate on `05fc3a151` failed `web/tests/lab-explain-follow.spec.ts:69` (Finnish general feedback). It clicked outside the open draft and waited for `general-nudge`. The snapshot still showed the dialog and all draft text, but no nudge. The failure was not seen in eight exact repeats or 120 instrumented repeats at several levels of contention. The original gate did not trace the pointer or the DOM transition, so the cause of that occurrence is not proved.

There is a specific race in the test: the browser starts a 2.4 s lifetime when it shows the nudge, but the test only attaches the assertion after awaiting the click RPC. A controlled 2.9 s pause in the runner after the click, without any production code or browser clock changes, reproduced the same missing-element assertion four times. Browser-side observation showed the nudge had rendered and expired each time. Arming the same visibility assertion before clicking passed four times with the same runner pause, and the assertions still tested draft retention, accessibility and sending.

Arm visibility observation before the outside click. Do not waive a missing nudge, lengthen the product lifetime just for the test, or otherwise weaken the journey. Verify with a delayed test observer and report if another cause emerges.

## Resolution

### 2027-01-02T00:06:17Z · @issuectl

Already fixed on main by 4c291fe85, which arms the nudge observation before the outside click.
