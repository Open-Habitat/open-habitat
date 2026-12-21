---
created: 2026-11-08
updated: 2026-12-21
type: task
reporter: jari
status: done
priority: normal
lane: view-versions
lane_seq: 1
preparation: pending
closed: 2026-11-08
---

# Prototype: list of a conversation's views and files

## Description

Jari 8.11.2026: the views and files an agent offers in a conversation are hard
to find later; you scroll a long way up to see an old card. Before deciding
whether a new version updates the same card (`view-new-version-same-card`),
prototype a place where a conversation's assets (view offers and file offers)
are listed and easy to reach: what there is, newest first, opening one
without scrolling. Today the file panel already lists offered files; views
have no list.

Prototype round (`AGENTS-WORKFLOW.md`), one view: three directions (for
example a chip or header button with a count opening a list, a section in the
conversation's side panel shared with files, a rail-level row under the
conversation), 1440 and 390, light and dark.

## Decision (Jari 2026-11-08, kierros 1)

**1 Siru**, mutta riffataan sen paikkaa: olisiko siru parempi alhaalla
kirjoituskentän luona, siellä missä Workerit-siru ja muut taustatyön sirut
ovat. Kierros 2: siru alhaalla -riffit. Tarjouskorttien avautumispaikka
(`proto-offer-cards-consistent` kierros 2) sovitetaan tähän.
- [x] round 2: riffs on the chip in the bottom strip beside Workers, view offer and questions for Jari

## Decision (Jari 2026-11-08, kierros 2)

**1 Oma siru.** Riffataan (kierros 3), miten listan kohteeseen ja avattuun
kohteeseen saa toiminnot: Jari avaa usein omaan välilehteen, joten esim.
hiiren alla näkyvät painikkeet listan riveillä (oma välilehti, julkaisu,
lataus), samalla mallilla kuin tarjouskorttien kierros 3.
- [x] round 2: chip in the bottom strip
- [x] round 3: Oma siru, actions on list rows and the opened item (hover buttons, own tab), view offer and questions for Jari

## Decision (Jari 2026-11-08, kierros 3)

Tarjouskortit valitsivat **A Kulman**. Sirun listan riveillä pitää olla
samat hiiren alla näkyvät painikkeet. Kierros 4: riffit listan rivien
hover-painikkeista Kulman mallilla.
- [x] round 3: actions on list rows
- [x] round 4: cancelled, Jari chose round 3 A

## Decision (Jari 2026-11-08, kierros 3)

**A Kuvakkeet**: listan riveillä hiiren alla kuvakkeet rivin oikeassa päässä
(julkinen, oma välilehti, lataus, keskustelussa), kosketuksella aina
näkyvissä, sama rivi paneelin yläpalkissa. Kierros 4 peruttiin tarpeettomana.
Toteutus: `offer-cards-and-assets-list` (UI) ja `public-file-offers`
(julkinen osoite muillekin kuin näkymille).

## Comments

### 2026-12-21T21:21:38Z · @audit

Already closed; keep closed. `keskustelun-aineisto` rounds 1–3 led to Oma siru + A Kuvakkeet. `a6e0012da` and `b51891f64` wired the composer chip (`useAssetsControl` in `ViewHost.tsx`) to the list and row actions (`ConversationAssets.tsx`, `OfferCard.tsx`); `14aec0457` extended public sharing beyond views. All three are in v0.1.0. No fourth round is missing.
