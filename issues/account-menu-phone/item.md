---
created: 2026-11-22
updated: 2026-12-09
type: improvement
reporter: jari
status: done
priority: normal
provenance: chat
source_ref: habitat:pi-current/2026-11-22-account-menu-phone
lane: account-menu-phone
lane_seq: 1
preparation: ready
closed: 2026-12-09
---

# Phone account menu as a bottom sheet

## Description

Jari 22.11.2026: prototype the account menu on the phone: a bottom sheet (round 1's proposal) versus today's popover in the drawer, with direction A's content.

## Decisions

### 2026-11-23T05:43:12Z · @jari

Jari 23.11.2026: could not evaluate round 1 — every phone frame shows 'This content is blocked' when opened as a Habitat view (the round loads phones in iframes, which the view sandbox blocks). Next action: rebuild the round without iframes so it works as a view; then Jari chooses.

### 2026-11-23T07:08:12Z · @jari

Jari 23.11.2026: A (sheet) chosen. The feedback panel opens over the menu and Back returns to the menu; dismissing the menu returns to the open drawer. Next action: implement.

## Resolution

### 2026-12-09T20:07:13Z · @issuectl

Verified on a test installation 2026-12-04.
