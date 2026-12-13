---
created: 2026-12-13
updated: 2026-12-13
type: bug
status: fixed
priority: normal
provenance: chat
source_ref: chat:details-recheck-shifts-timeline
closed: 2026-12-13
---

# Opening Details moves messages by inserting a status check above the composer

## Description

Four openings in 0.1.17 moved messages up 73 capture pixels, then back on close. The overlay itself does not resize messages; BrowserConversation renders a separate recheck row in the composer stack on visibleRecovery || details. Composer and draft stayed put. Keep the manual check inside Details instead of inserting a footer row solely for Details. Preserve actual recovery actions, keyboard access and draft. Test opening and closing at the tail and while reading earlier messages.

## Acceptance Criteria

- [x] Details contains the manual check and does not add a composer row.
- [x] Checking from Details keeps it open; Escape and an outside press still dismiss it.
- [x] Desktop and narrow layouts keep the messages and draft in place, at the tail and while reading earlier messages.
- [x] Recovery checks remain available independently of Details.
