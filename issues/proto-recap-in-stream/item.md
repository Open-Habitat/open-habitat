---
created: 2026-12-13
updated: 2026-12-21
type: task
reporter: conductor
status: done
priority: normal
related: ['@proto-wide-header', '@recap-card-in-stream']
lane: unlaned
preparation: pending
closed: 2026-12-13
---

# Prototype: the Tilannekatsaus card in the message stream

## Description

The maintainer, reviewing the wide-header prototype (proto-wide-header round 2), said the Tilannekatsaus (recap) comes automatically, so the header needs no button for it. Its card should sit at the same level as the messages, scrolling with the message stream rather than staying fixed, keep a settings button (to the Tilannekatsaus settings) and stay closable. Today the card (`web/src/components/RecapCard.tsx`, placed in `web/src/app/BrowserConversation.tsx`) already has refresh, settings and dismiss; what changes is where it lives.

Prototype where in the stream the card appears (for example after the latest message, or at the point where the person left off), how it looks in the stream next to messages and work cards, what remains after it is closed, and how a newer recap replaces an older one, with the agreed narrow and phone behaviour kept.

## Decisions

### 2026-12-13T07:18:42Z · @jari

(via conductor) 13.12.2026: round 1: direction 1 Perässä chosen. Implement directly.

## Resolution

### 2026-12-13T08:07:15Z · @issuectl

Round 1, direction 1 (Perässä), was implemented and verified in @recap-card-in-stream.

## Comments

### 2026-12-21T21:21:38Z · @audit

Already closed; keep closed. `f08378ea8` (v0.1.17) implements Perässä from `tilannekatsaus-virrassa-1`: both `BrowserConversation.tsx` and `HistoryView.tsx` render the recap as a scrolling stream item, not a fixed composer banner. Settings and dismissal stay on `RecapCard`, not in the wide header.
