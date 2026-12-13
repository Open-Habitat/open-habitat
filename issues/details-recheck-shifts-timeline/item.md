---
created: 2026-12-13
updated: 2026-12-13
type: bug
status: untriaged
priority: normal
provenance: chat
source_ref: chat:details-recheck-shifts-timeline
---

# Opening Details moves messages by inserting a status check above the composer

## Description

Four openings in 0.1.17 moved messages up 73 capture pixels, then back on close. The overlay itself does not resize messages; BrowserConversation renders a separate recheck row in the composer stack on visibleRecovery || details. Composer and draft stayed put. Keep the manual check inside Details instead of inserting a footer row solely for Details. Preserve actual recovery actions, keyboard access and draft. Test opening and closing at the tail and while reading earlier messages.
