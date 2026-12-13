---
created: 2026-12-13
updated: 2026-12-13
type: bug
reporter: conductor
status: fixed
priority: normal
provenance: chat
source_ref: chat:2026-12-13/bb-FE2A45
lane: unlaned
preparation: ready
closed: 2026-12-13
---

# The new-since-away divider sits beside the person's own bubble

## Description

Seen in a maintainer recording on v0.1.16 (13.12.2026): the "Uutta, kun olit poissa" divider renders beside a speech bubble instead of as a full-width divider between messages. The divider is a child of the first unread row's list item; when that row is the person's own message the item is `display: flex; justify-content: flex-end`, so the divider shrinks and sits beside the bubble. Expected: the divider is always a full-width separator above the first unread row, whatever that row is.
