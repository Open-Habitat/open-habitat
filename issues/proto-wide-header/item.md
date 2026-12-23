---
created: 2026-12-13
updated: 2026-12-23
type: task
reporter: conductor
status: done
priority: normal
provenance: chat
source_ref: chat:2026-12-13/bb-header-wide
closed: 2026-12-23
preparation: pending
---

# Prototype: a wide conversation header that uses its room

## Description

The maintainer, on v0.1.16 in a wide desktop window (conversation column about 920 px), found the conversation header's arrangement unconvincing: there is empty space in the header, yet the actions (Selitä, Tiedot, rename, new title, recap, archive) are all behind ⋯, and the reading row's right half is empty. This is the agreed "Lukema" design (`proto-header-crowding`, `header-narrow-crowding`: always two rows; only Opas, editor and terminal beside the title from 520 px; everything else in ⋯ at every width), so it is a design question for a prototype round, not a bug.

Prototype how a wide column uses its room: which actions earn a place in the header when there is space, whether a wide window keeps one row or Lukema's two, and what the reading row shows when Git is clean, while keeping the agreed narrow and phone behaviour and the rule that the same width always gives the same header.

## Decisions

### 2026-12-13T06:18:22Z · @jari

(via conductor) 13.12.2026: round 1: direction 2 Toiminnot esiin chosen. Next round: prototype the placement of each action: which are icon buttons beside the title, which are words on the reading row, and which stay behind ⋯.

### 2026-12-13T06:44:37Z · @jari

(via conductor) 13.12.2026, round 2 feedback: the most important header actions are Arkistoi and Selitä. Tiedot and the terminal (bash) are used now and then; bash is an advanced action. Tilannekatsaus comes automatically, so it needs no header button; its card moves into the message stream (own prototype issue proto-recap-in-stream). Luo uusi otsikko goes away (ADR 0047). "Kyselyn yhteenveto" in the round is only the sample conversation title, not a feature. Next: round 3 places the actions by these priorities.

### 2026-12-13T07:13:24Z · @jari

(via conductor) 13.12.2026: round 3: direction 1 Sanat chosen, without the ⋯ menu in a column of 520 px or more (rename stays on the title press, with a pencil beside the title on hover, hint "Nimeä uudelleen"); below 520 px and on the phone Lukema with ⋯ unchanged. Rule: ⋯ appears only when it holds something with no other place. Implement directly, no further round.

## Comments

### 2026-12-21T21:21:38Z · @audit

Shipped; recommend closing. `levea-otsake-3` Sanat landed in `64a87560d` (v0.1.17). `Navigation.tsx` gives Explain and Archive direct controls (words or icons as space permits), rename on the title and the overflow menu only in compact mode. `HeaderLayout.tsx` keeps phones and columns below 520 px compact. The automatic recap moved into the stream separately (`f08378ea8`).

### 2026-12-23T19:14:31Z · @conductor

Closed 23.12.2026: shipped or superseded, see the audit comment above.
