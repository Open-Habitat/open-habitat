---
created: 2026-12-13
updated: 2026-12-13
type: bug
status: fixed
priority: normal
provenance: chat
source_ref: chat:unread-below-count-includes-above
closed: 2026-12-13
---

# New below counts the entire unread batch even when nothing unread is below

## Description

On 0.1.17 the downward chip repeatedly says 38 after scrolling up from the end. Two additional bubbles appear on one descent; on another the last reply is already fully visible and the chip still says 38. Conversation uses sinceAway.remaining.length for the entire return batch; useNewSinceAway checks a document-end gap, not unread items below. Exact 38 keys unknown. Count and target only unread items in the indicated direction, hide the downward unread chip when none are below, preserve intentionally skipped unread gaps above and ordinary jump-to-latest. Test slight up-scroll after reaching the tail, a tall reply, and unread gaps both ways.

## Acceptance Criteria

- [x] The downward unread chip appears only when there are unread row ends below the viewport, and its number counts just those rows.
- [x] Each press moves down to the first qualifying row, including moving to the end of a tall reply when its start is already reached.
- [x] Skipped unread gaps remain marked; the existing dwell-to-read and jump-to-latest behaviors are preserved.

## Implementation Notes

The downward action uses the same end-of-row threshold as the read dwell. It measures the marked rows after scroll and resize, and rechecks the first match on activation. The divider still summarizes the entire return batch; unread rows above the viewport are not removed from it.

## Tests Run

- [x] Host-backed synthetic Chromium: `conversation-return.spec.ts`, `tall-reply-scroll.spec.ts`, and `reply-view-file.spec.ts`. The regression verifies the exact destination and stable scroll position across three presses after scrolling up, read dwell at the end of the tall reply, and no unread chip after a tiny up-scroll with the last reply fully visible.
- [x] Focused Vitest: `useNewSinceAway.test.ts` and `ConversationV2.test.tsx`, including the jump-to-latest fallback with an unread gap above. Web type check and touched-file Biome check passed.
