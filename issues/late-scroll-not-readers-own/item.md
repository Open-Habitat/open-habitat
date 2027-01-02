---
created: 2027-01-02
updated: 2027-01-02
type: bug
status: open
priority: normal
preparation: ready
lane: unlaned
---

# On a busy page a scroll upwards is not taken for the reader's own

## Description

When the page was busy for more than 0.6 seconds right after the reader turned the wheel, the view moved up but *Jump to latest* did not appear and following could pull the view back. The gesture was remembered for a fixed time, which ran out before the browser had dispatched its scroll. Reproduced with a real mouse wheel in Chromium and a page held for 850 ms, 2027-01-02.

The gesture now lasts until two frames have been drawn after its time, so the scroll that it caused is always seen first.

## Acceptance Criteria

- [x] A scroll dispatched late after the reader's gesture counts as the reader's.
- [x] A scroll that comes after the gesture has passed does not.

A page that shrinks during the delay can clamp the view to its new end first. That scroll no longer uses up a gesture upwards.
