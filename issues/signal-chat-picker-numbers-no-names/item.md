---
created: 2026-12-11
updated: 2026-12-15
type: bug
reporter: jari
status: testing
priority: high
provenance: chat
source_ref: chat:pi-conductor/2026-12-11/signal-picker
lane: unlaned
preparation: ready
commits:
- hash: b21f8f0fd
  summary: Sync and sort the Signal chat picker
---

# Signal chat selection lists bare phone numbers without names under walls of text

## Description

Maintainer 11.12.2026, live Signal smoke on the test installation: linking worked, but the chat selection is unusable. It lists every contact as a bare phone number with no name in a long checkbox list under three paragraphs of warning text; a person cannot find the chat they want. Expected: chats shown by name (the contact name synced from the phone, else the Signal profile name, the number only as a last resort), the person's recent conversations first, searchable, and far less text.

## Decisions

### 2026-12-11T06:56:17Z · @jari

(via conductor) Jari 11.12.2026, chat picker round 1: direction 1 Viimeisimmät (ten most recent conversations with a search above, 'show all' A–Ö, selected as chips, one-line privacy note with details on demand). This is the implementation spec.

### 2026-12-15T08:20:04Z · @maintainer

Select Rivillä from 2026-12-15-signal-nimihaku-snt8gg. Prototype only: compare selecting all, filtering by most recent message and selecting all matching conversations. Keep the scope and count explicit, including when a timestamp is unavailable. This is not a request for automatic access to future conversations or a change to the live account. The separate real-device sync check remains open.

### 2026-12-15T09:04:01Z · @maintainer

Selected direction 3, Kaikki osumat, from 2026-12-15-signal-valinnat-m8kh66 on top of Rivillä. Show a count and bulk action only for a search or time filter. Select exactly the current matches, never future matches. Retain hidden and prior selections, allow exceptions and undo, and grant only on explicit save. Unknown activity is not inactivity. This is the design choice, not a live-device verification.
