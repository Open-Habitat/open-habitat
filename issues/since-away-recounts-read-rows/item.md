---
created: 2026-12-13
updated: 2026-12-13
type: bug
reporter: conductor
status: fixed
priority: normal
provenance: chat
source_ref: chat:2026-12-13/bb-ADD32B-unread
lane: unlaned
preparation: ready
closed: 2026-12-13
---

# New-since-away recounts rows the person read at the tail

## Description

Seen in a maintainer recording on v0.1.16 (13.12.2026): returning to a conversation they had left at its end, the person got "Uutta, kun olit poissa · 27/27 lukematta" pointing hours back, with the count including rows they had read at the tail. The new-since-away checkpoint (`useNewSinceAway.ts`) saves only the contiguous read prefix, so a reader who follows the live tail never advances it and every row after the old checkpoint is counted again; on open, a conversation left at its end is scrolled to that old divider. Since 12.12.2026 every rendered row (cards, schedule lines) is counted, which inflates the number with automation chatter.

Expected: rows the person has seen count as read even when they skipped earlier ones (save what was seen, not only a prefix), and a conversation left at its end does not reopen at an hours-old divider when nothing new arrived after the person left. The result's earlier decision that skipped rows reappear as new is revisited here because in practice it produces this.
