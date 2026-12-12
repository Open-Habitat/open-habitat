---
created: 2026-12-12
updated: 2026-12-12
type: bug
status: fixed
priority: normal
provenance: chat
source_ref: chat:2026-12-12/new-since-away-cards
lane: unlaned
related: ['@new-since-away']
preparation: ready
closed: 2026-12-12
---

# Uutta, kun olit poissa -raja ohittaa kortit: raja alkaa vasta uuden kortin jälkeen

## Description

Observed by the maintainer on the test server (12.12.2026): the "Uutta, kun olit poissa" divider does not recognise cards (view and file offer cards, and probably other agent-posted cards). When the first new item after the person's last visit is a card, the divider is placed after the card, so the card looks already read although it is new too.

Expected: a card that arrived after the person was last present counts as new; the divider goes above it.

Area: `web/src/app/useNewSinceAway.ts`, `web/src/components/Conversation.tsx`, `HistoryView.tsx` (how the divider position is computed from timeline entries and which entry kinds count).
