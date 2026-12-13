---
created: 2026-12-13
updated: 2026-12-13
type: bug
status: untriaged
priority: normal
provenance: chat
source_ref: chat:unread-below-count-includes-above
---

# New below counts the entire unread batch even when nothing unread is below

## Description

On 0.1.17 the downward chip repeatedly says 38 after scrolling up from the end. Two additional bubbles appear on one descent; on another the last reply is already fully visible and the chip still says 38. Conversation uses sinceAway.remaining.length for the entire return batch; useNewSinceAway checks a document-end gap, not unread items below. Exact 38 keys unknown. Count and target only unread items in the indicated direction, hide the downward unread chip when none are below, preserve intentionally skipped unread gaps above and ordinary jump-to-latest. Test slight up-scroll after reaching the tail, a tall reply, and unread gaps both ways.
