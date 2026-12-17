---
created: 2026-12-17
updated: 2026-12-17
type: feature
reporter: jari
status: open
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
