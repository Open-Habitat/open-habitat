---
created: 2026-12-28
updated: 2026-12-28
type: bug
status: in-progress
priority: normal
provenance: other
source_ref: taskfleet:01max25gd4x9a1ht23mj9erv1x/browser-finding:phone-first-message-layout-jump
originating_run: 01max25gd4x9a1ht23mj9erv1x
originating_run_kind: spinoff
---

# The timeline jumps when the first message is sent on a phone

## Description

On a 390 px-wide phone view, send the first message from a workspace’s new-conversation start page while the conversation is still opening. The timeline moves from low in the viewport to below the header as the first waiting message appears. The composer can stay still while the reading area jumps.

The synthetic browser case is `lab-first-message-flicker.spec.ts`, `first message layout 390 creating`. It holds the create request until there is an opening bubble. Under 4× CPU throttling and up to 60 ms reply jitter (seed `first-review-focused`), the timeline moves from y≈453 to y≈96 CSS px. Total shift was 0.066–0.070, over the existing budget of 0.05. The message and composer checks after the handover held.

This is not an old fault: the case passed on v0.3.0 (`cbe54418a`) and fails since `713433fd4` put the workspace start page into the new conversation. Sending removes the start page (or its folded line) and the empty area’s layout rule in `NewConversationStartPage.css` (`.ah-conversation-stream:has([data-testid="new-conversation-start"]…)`) in the same step as the waiting message appears. Before the start page the same step was still, and a workspace without a start page is still.

Keep the visible reading area steady through that transition on a phone and at 1440 px, both with the page folded behind its line and in a workspace without a start page, without moving the composer or weakening the layout check.
