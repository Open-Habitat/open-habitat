---
created: 2026-12-13
updated: 2026-12-13
type: improvement
reporter: conductor
status: done
priority: normal
related: ['@proto-wide-header']
lane: unlaned
preparation: ready
closed: 2026-12-13
---

# Wide conversation header: Arkistoi and Selitä as words, no ⋯ menu

## Description

Implementation of `proto-wide-header` round 3, direction **1 · Sanat** (`design-system/prototypes/rounds/2026-12-13-levea-otsake-3`; `issues/proto-wide-header/result.md` "Kierros 3" is the specification), with the maintainer's change: no ⋯ menu in a conversation column of 520 px or more.

- ≥ 760 px column: Selitä and Arkistoi (Sulje / Palauta näkyviin by state) as words at the right end of the reading row, Arkistoi outermost; disabled during a turn with the reason "Odota agentin vuoron päättymistä." as hint.
- 520–759 px: the same two as icons with their names as hints.
- Beside the title from 520 px: Opas (when present), Tiedot, Rinnakkain, Paneeli as icons.
- No ⋯ menu from 520 px: rename stays on the title press, with a pencil beside the title on hover/focus (hint "Nimeä uudelleen"). Rule: ⋯ appears only when it holds something with no other place.
- No Tilannekatsaus button (the recap card comes on its own; `proto-recap-in-stream`) and no Luo uusi otsikko (ADR 0047).
- Below 520 px and on the phone: Lukema with ⋯ unchanged.
- Branch name in the Git chip also when clean, from 760 px (max 18 em).

## Acceptance Criteria

- [x] Wide and medium desktop columns use direct actions, and the narrow column and phone retain ⋯. The clean branch is shown at the wider threshold.
- [x] The title's rename pencil and header actions are keyboard reachable. Archive stays disabled with a reason during an active turn.
- [x] The recap and generated-title entries are gone from the header; the recap card's refresh and automatic naming still work.
- [x] Light and dark browser evidence, focused checks, and review are recorded in [result.md](result.md).

