---
created: 2026-12-22
updated: 2026-12-22
type: bug
status: untriaged
priority: normal
provenance: other
provenance_detail: Observed clean release gate failure and held-VM reruns
source_ref: taskfleet:01madfhahxx53jtbpaeazfa4qk/gate-rename-settled-reply-mark
originating_run: 01madfhahxx53jtbpaeazfa4qk
originating_run_kind: spinoff
---

# Release gate sees a settled renamed conversation with the waiting mark

## Description

A clean Ubuntu amd64 gate on `1c0f43a13` failed `conversation-rename-convergence.spec.ts:7`. After a deliberately delayed pre-creation catalog snapshot, the new native title was visible in the correct row, but its settled reply stayed marked `done` (waiting) instead of `you` for the whole assertion. A focused rerun on the same VM passed once and reproduced the same mismatch twice, independent of the full browser-suite load.

Separate the test clock and event-order assumptions from product behavior. Check whether the released snapshot or a later ordinary refresh names the reply, whether the actual browser knows the conversation settled, and whether starting the real clock restores the expected mark without a reload. Do not equate an isolated pass with proof that the test is at fault. Fix the fixture only if the missing condition is artificial; otherwise preserve title and reply attention through the actual ordering.
