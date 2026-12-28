---
created: 2026-12-28
updated: 2026-12-28
type: bug
status: untriaged
priority: normal
provenance: other
source_ref: taskfleet:01max25gd4x9a1ht23mj9erv1x/browser-finding:phone-first-message-layout-jump
originating_run: 01max25gd4x9a1ht23mj9erv1x
originating_run_kind: spinoff
---

# The timeline jumps when the first message is sent on a phone

## Description

On a 390 px-wide phone view, send the first message from a workspace’s new-conversation start page while the conversation is still opening. The timeline moves from low in the viewport to below the header as the first waiting message appears. The composer can stay still while the reading area jumps.

The synthetic browser case is `lab-first-message-flicker.spec.ts`, `first message layout 390 creating`. It holds the create request until there is an opening bubble. On baseline `f99151304`, three runs under 4× CPU throttling and up to 60 ms reply jitter (seed `first-review-focused`) all moved the timeline from y=453.5 to y=95.75 CSS px. Total shift was 0.066–0.070, over the existing budget of 0.05. The message and composer checks after the handover held. The movement is in the new start page’s transition to the first waiting message, not in deferred Stop or in a recovered draft.

Keep the visible reading area steady through that transition on a phone, without changing where the initial composer sits or weakening the layout check.
