---
created: 2026-12-13
updated: 2026-12-13
type: bug
reporter: conductor
status: fixed
priority: normal
provenance: chat
source_ref: chat:2026-12-13/bb-D2AEFF-flicker
lane: unlaned
preparation: ready
closed: 2026-12-13
---

# Opening or sending in a conversation flickers through several layout jumps

## Description

Seen in a maintainer recording on v0.1.16 (13.12.2026) as "flicker" after sending a message:

1. Opening a conversation that has a new-since-away divider, the view jumps back and forth for about 2.5 seconds before it settles (competing scroll owners: the divider placement, the reading-position restore and the follow-the-tail logic).
2. After sending, the reply area shifts in four steps as the optimistic row, the "Sillä aikaa" dock, the confirmed row and the work row mount one after another.

Expected: opening a conversation settles in one move, and sending a message changes the layout once (or without a visible jump). Related: `tall-reply-scroll-snaps-back` and `since-away-recounts-read-rows` (being fixed in the same files); this issue covers what remains after them.
