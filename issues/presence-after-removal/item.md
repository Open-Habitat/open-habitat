---
created: 2026-12-11
updated: 2026-12-11
type: bug
reporter: conductor
status: open
priority: normal
provenance: other
provenance_detail: review finding
source_ref: taskfleet:01m9jbqw4rga5fc2gwapasb8bt/presence-after-removal
lane: unlaned
preparation: ready
---

# A removed participant can receive one last presence frame of the conversation

## Description

Found in review of `slightly-functional-mitten`. When the owner removes a person from a shared conversation, the removed person can receive one last `presence.changed` frame of that conversation: their stream is cancelled just after, not before, presence is updated. The frame names who is still present there. Swapping the order in `changeMember`/`endMemberships` (drop the person's stream first, then publish presence) should close it.

Done when a removed person receives no event of the conversation after the removal is committed, covered by a daemon test.
