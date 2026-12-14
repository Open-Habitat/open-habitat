---
created: 2026-12-13
updated: 2026-12-14
type: bug
status: open
priority: normal
provenance: chat
source_ref: chat:late-turn-actions-shift-open-chat
lane: conversation-geometry
preparation: ready
---

# Opening a conversation moves the reply twice as changes and branch controls arrive

## Description

On 0.1.17 two openings of the same chat show a settled header and composer, then the changes row and a branch icon/count arrive separately within half a second. The visible reply moves up twice (about 82 then 62 capture pixels on one opening). Other chats did not show the same movement. TurnChangesSource can start with an empty marker before rendering TurnChanges. Trace branch rendering separately; verify geometry across delayed reads while preserving bottom follow and the reading anchor. Distinct from initial history pagination.
