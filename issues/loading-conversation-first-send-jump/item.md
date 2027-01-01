---
created: 2026-12-31
updated: 2027-01-02
type: bug
status: testing
priority: normal
provenance: browser-test
source_ref: taskfleet:01mb5yb3e5g7j4mkvc8a9fgvdy/browser-finding:loading-conversation-first-send-jump
originating_run: 01mb5yb3e5g7j4mkvc8a9fgvdy
originating_run_kind: spinoff
lane: unlaned
preparation: ready
---

# First send while a conversation is still opening can jump from the bottom to the top

## Description

On a phone-width screen, a conversation that already has a URL can still be opening. The shell lets you press Send and keeps the message until it can send it. During that handoff, the reading area can jump from the bottom to the top. The first message briefly appears near the message box and can be rebuilt in the new position. No second delivered message was observed.

## Reproduction

Use the synthetic Chromium lab at 390 × 900. On `7f1f2c58e`, run `lab-first-message-flicker.spec.ts --grep '390 opened'` repeatedly with `OH_CPU_THROTTLE=4 OH_REPLY_DELAY_MS=250`. Seed `51c17c86eaa4d39c` is an example of the same shift measured on a build that fixes the separate post-reply footer flash. The original fixture waited for `?conversation=pi:` and an enabled Send but did not wait for `.ah-conversation-frame[data-view="opened"]`. That allows a press while the status read is still pending. To target the fault in a new regression, hold the first status response, send in the loading shell, then let it open.

The unrepaired commit still records the opening transition: the first frame shows the loading placeholder and the timeline starts near y=754; the stream then moves from y=77 to y=83.75 while the first-send header and top-aligned timeline appear. Those baseline cases measured about 0.747 total shift. In a separate ordinary-jitter trace on the footer-fixed build, the first message moved from y=760 to y=165.75, was mounted twice, and total shift was 0.589. The stack stayed at 100 px throughout that trace, so the footer warning and blank worker reservation do not explain this jump.

## Expected

The shell can continue to keep a press made before the conversation is ready. Opening the conversation should not move the waiting message across the page or replace its visible bubble. Verify this separately from sending after the empty conversation is ready.
