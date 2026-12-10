# Tilamerkit, kierros C2: moninpeli rivissä, uudet keinot · 10.12.2026

Issue `proto-status-marks`, kierros C2. Suunnat, luonnokset, kysymykset ja
myöhemmin tarkistettavat päätökset ovat issuen `result.md`:ssä.

Kierros C:n kolme merkkiä (toinen kiekko, toinen ovi, kehä) hylättiin.
Tämä kierros ei lisää merkkiin pistettä eikä rengasta.

Akseli: **missä ihmiset asuvat: rivin lopussa, rivin omalla rivillä vai
merkin muodossa**.

- **1 Kasvot**: nimikirjaimet rivin lopussa ajan edessä.
- **2 Toinen rivi**: jaetulla rivillä toinen rivi, joka kertoo ihmisistä sanoin.
- **3 Puhekupla**: jaetun keskustelun merkki saa puhekuplan hännän.

Paikalla on kaikissa ihmisten sirun vihreä piste (`--ah-ok`).

Sivulla: kaikki yhdistelmät leveänä ja kapeana, Ainon ilta leveänä
työtiloineen ja kapeana, selite rivin koossa ja kolminkertaisena,
puhelin valikko auki. Tapahtumat: *Eero alkaa kirjoittaa*, *Galleria kysyy
lupaa*, *Ville kirjoittaa retkelle*, *Kaisa liittyy nuotteihin*, *Alusta*.
URL: `?v=1|2|3&theme=light|dark`.

## Rakenne

Tuotannon osat: `NowSections`, `AgentNavItem` (merkki `HabitatMark`),
`NowDot`, `QuietSection`, `WorkspaceNavRow`, `ControlButton`, `Icon`.
Kierroksen osat viedään tuotannon riveihin portaaleina (`Decor`). Suunnan 3
häntä on SVG tuotannon merkin päällä samassa koordinaatistossa, ja se ottaa
merkin tilan värin. Kaikki on keksittyä. Ei kehyksiä eikä verkkopyyntöjä.

## Rakentaminen ja tarkistus

Repojuuresta, kun `web/node_modules` on asennettu lukkotiedostosta.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-10-tilamerkit-moninpeli-2
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1200 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-10-tilamerkit-moninpeli-2 --out <kuvahakemisto>
```
