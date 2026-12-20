---
created: 2026-12-17
updated: 2026-12-20
type: feature
reporter: jari
status: testing
priority: normal
preparation: ready
lane: offer-size-limit
---

# Configurable file offer size limit for video

_Source: chat_

## Description

A file offer is limited to 512 MiB. That is too small for video: one round of a team's wall videos can exceed it. The limit exists because an offer is a frozen copy that counts against the person's quota.

Direction (maintainer 17.12.2026, prototype first): the administrator can raise the limit with a site setting; the default stays 512 MiB. The natural place is the Säännöt page of ADR 0050. Offers stay frozen copies (no change to references into workspace files).

Next action: a prototype round showing how the administrator sets the limit, what the person and the agent see when the limit is reached (now and after raising it), and how the quota shows in the same context. Implementation after the maintainer chooses a direction.

## Acceptance Criteria

- [ ] Prototype round with directions and a recommendation; direction chosen.
- [ ] Implementation issue(s) scoped.

## Comments

### 2026-12-17T15:04:35Z · @agent-prototype

Prototyyppikierros 1: design-system/prototypes/rounds/2026-12-17-tarjousraja-t4r9kq (rakennettuna dist/2026-12-17-tarjousraja-t4r9kq/offline.html). Akseli: missä torjunnan syy ja sen hinta levytilassa kerrotaan. Suunnat: 1 Agentti kertoo (Segmented-portaat 512 Mt–5 Gt Säännöissä, CLI kertoo koon, rajan ja levytilan, ja agentti selittää), 2 Kortti (keskusteluun jää torjuttu kortti mittarineen; Säännöissä vapaa arvo ja vaikutus ennen tallennusta), 3 Levytila (raja osuutena levytilasta Tallennustilan alla, levytilan nauha kentän yllä). Suositus: 1, ja Säännöt-riville suunnan 2 vaikutusrivi. Avoimet kysymykset ovat NOTES.md:ssä: koskeeko raja tarjousta vai tiedostoa (erilliset tarjoukset kiertävät sen), portaat vai vapaa arvo, koskeeko raja myös liitteitä. Havainto: nykyinen file_offer_too_large-virhe ei kerro agentille rajaa eikä kokoa, eikä levytilaa tarkisteta ennen kopiointia.

### 2026-12-20T10:18:01Z · @conductor

20.12.2026: the Säännöt browser row waits for site-rules-admin (locked until site-rules-storage has been tried). This run lands the operator-declared rule, daemon enforcement, CLI messages and the storage check; the row follows with site-rules-admin.

### 2026-12-20T12:12:16Z · @conductor

Live trial on 59b116dfd: blocked, not exercised. The installed pilot had no site rules snapshot but no approved disposable sign-in; the separate ARM64 lab could not select the same build (upgrade-taskfleet-inactive-policy-probe). A small offer with no snapshot and the oversized sparse dry run still need live verification.

### 2026-12-20T13:01:32Z · @conductor

ARM64 Habitat lab (not the test server), 6aa1a3ebd: passed with no site rules snapshot. A real 536870912-byte offer froze all 512 MiB and its card appeared in the browser. A 629145600-byte dry run refused with file_offer_too_large, reported size and limit, and said nothing was copied; the offer store inventory, including staging, was unchanged. Restored the snapshot byte for byte.

## Decisions

### 2026-12-20T10:16:49Z · @conductor

Maintainer 20.12.2026 chose direction 1 Agentti kertoo, as prototyped (the simplest): a Säännöt row in 'Mitä voi jakaa' with 512 MB (default) · 1 GB · 2 GB · 5 GB and one line on how much of the storage quota a full offer takes; no new person-facing UI; the CLI error tells size, limit, that nothing was copied, who decides the limit and where, and whether each file fits alone, with numbers in details; a separate file_offer_storage_full code checked before copying. Next action: implement.

### 2026-12-20T10:52:26Z · @conductor

Conductor 20.12.2026: an upgrade must not make new offers unavailable until a separate apply. A catalog without file_offers.max_bytes means the 512 MiB default; no required host apply after upgrade. Fix before this reaches a release.
