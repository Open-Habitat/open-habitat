---
created: 2026-12-10
updated: 2026-12-11
type: feature
reporter: jari
status: testing
priority: normal
provenance: chat
source_ref: chat:pi-conductor/2026-12-10/new-since-away-impl
lane: unlaned
preparation: ready
related: ['@proto-new-since-away']
---

# Uutta, kun olit poissa: divider and opening position in every conversation

## Description

Implement the agreed "Uutta, kun olit poissa" behaviour in every conversation (spec: `proto-new-since-away` round 1 direction 3 *Lukukohta* and round 2 direction 1 *Paikallaan*, `design-system/prototypes/rounds/2026-12-10-uutta-kun-olit-poissa-1` and `-2`). Needs a stored per-person, per-conversation read position.

## Decisions

### 2026-12-11T09:47:29Z · @jari

(via conductor) Jari 11.12.2026 trying it on an installation: the new-since-away state resets when he writes a message, and the view seemed to jump down. Not good. Change the round 1 rule 'writing acknowledges': writing in the composer or sending must not acknowledge unseen messages; they stay marked (divider, edge line, count) until their end has actually been on screen. Typing must not scroll the view.

### 2026-12-11T09:49:12Z · @jari

(via conductor) Jari 11.12.2026: after the writing fix, make it an ordinary feature, out of the experimental features.
