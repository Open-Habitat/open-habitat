---
created: 2026-12-22
updated: 2026-12-24
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: Observed clean release gate failure and held-VM reruns
source_ref: taskfleet:01madfhahxx53jtbpaeazfa4qk/gate-retained-conversation-reading-place
originating_run: 01madfhahxx53jtbpaeazfa4qk
originating_run_kind: spinoff
closed: 2026-12-24
commits:
- hash: 17f26eb5f5885c16c1722262ec12555774353616
  summary: Preserve the writable reading place when history shrinks
---

# Release gate loses the reading place on a rapid return to a conversation

## Description

The clean Linux amd64 release gate at `391b197c2` failed the synthetic lab case `lab-retained-switch.spec.ts:169` on the second return to the long conversation. The right conversation, draft, focus and caret were already verified. The reading-position predicate then stayed false for five seconds: either the first visible history row or its vertical offset did not match the pre-switch sample. This leaves the reading-place behavior unqualified; it does not yet distinguish test sampling from a product ordering bug.

On the same held VM, three unmodified isolated runs with the gate replay seed and zero reply delay passed. A three-worker, nine-run repetition passed eight times; one run stayed at the bottom after the test wheel input and failed earlier, before the sampling step. These are inconclusive for the gate failure and are not grounds for an exception.

Trace the source and restored row identity and offset, the stored place, and the ordering of user scroll, deferred history and layout. If the test sampled the wrong pre-switch position, prove the exact mismatch and fix the fixture without weakening the behavior assertion. If the product changed or lost the saved place, add deterministic coverage of the ordering and fix the affected writable conversation path.

## Comments

### 2026-12-22T00:32:25Z · @release-driver

Held-VM browser diagnostics reproduced the same assertion twice in separate 15-run batches (3 failures each), with Chromium throttled only after the history fixture completed. A failing trace recorded a valid stored native row (reply 47, offset −184.03 px), then deleted it when the synthetic history height shrank from 46093 to 43774 px and scrollTop was clamped from 43774 to its new maximum 43055 px. The return remained at that maximum for all polls, on request 49. Passing traces returned to reply 47 at −183.66 px after the same shrink. The failure is a real loss of saved place, not merely a test comparing a different sample; the fix still needs to distinguish an actual scroll to bottom from a layout clamp.

## Resolution

### 2026-12-24T04:21:23Z · @issuectl

The saved row was really erased by a height clamp. The landed deterministic regression preserves the exact row and offset across an immediate return, and both clamp cases fail with the original code.
