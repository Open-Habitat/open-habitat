---
created: 2026-12-22
updated: 2026-12-24
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: Observed clean release gate failure and held-VM reruns
source_ref: taskfleet:01madfhahxx53jtbpaeazfa4qk/gate-rename-settled-reply-mark
originating_run: 01madfhahxx53jtbpaeazfa4qk
originating_run_kind: spinoff
closed: 2026-12-24
commits:
- hash: bde9327efbafdacc662d79e6ae75a66f4f5c4b8a
  summary: Resume the clock before checking rename convergence
---

# Release gate sees a settled renamed conversation with the waiting mark

## Description

A clean Ubuntu amd64 gate on `1c0f43a13` failed `conversation-rename-convergence.spec.ts:7`. After a deliberately delayed pre-creation catalog snapshot, the new native title was visible in the correct row, but its settled reply stayed marked `done` (waiting) instead of `you` for the whole assertion. A focused rerun on the same VM passed once and reproduced the same mismatch twice, independent of the full browser-suite load.

Separate the test clock and event-order assumptions from product behavior. Check whether the released snapshot or a later ordinary refresh names the reply, whether the actual browser knows the conversation settled, and whether starting the real clock restores the expected mark without a reload. Do not equate an isolated pass with proof that the test is at fault. Fix the fixture only if the missing condition is artificial; otherwise preserve title and reply attention through the actual ordering.

## Comments

### 2026-12-22T01:24:42Z · @release-driver

Confirmed fixture defect. The test pauses the browser clock to prove the missing-catalog diagnostic but leaves it paused during the reply-convergence assertion. In failing runs the server already reported an idle conversation with the correct native title and a last reply. With the browser showing `done` and two snapshot reads, advancing 992 ms in the virtual clock left both unchanged; advancing another 8 ms allowed the journal’s one-second agent invalidation timer to send the third snapshot, and the same view changed to `you` without navigation or reload. Resuming the clock immediately after the diagnostic and before releasing the held snapshot preserved both assertions and passed 12/12 on the held gate VM. Keep the existing timeout and assertions.

## Resolution

### 2026-12-24T04:10:52Z · @issuectl

The landed fixture fix resumes journal time before releasing the held read; the release-driver experiment passed 12/12 without changing the assertions.
