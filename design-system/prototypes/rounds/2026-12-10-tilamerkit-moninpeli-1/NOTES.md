# Tilamerkit, kierros C: moninpeli samassa merkissä · 10.12.2026

Issue `proto-status-marks`, kierros C. Suunnat, kysymykset ja myöhemmin
tarkistettavat päätökset ovat issuen `result.md`:ssä.

Pohja: valittu Merkki (keltainen kiekko merkin oikeassa alakulmassa, avain
= lupa tai osallistujan pyyntö, kysymysmerkki = kysymys; lihava otsikko =
jotain lukematonta) ja tuotannon HabitatMark workerien pisteineen. Kierros
poistaa ihmiskuvakkeen otsikon edestä ja tuo ihmiset merkkiin.

Akseli: **kuinka tiiviisti ihmiset piirretään merkkiin**.

- **1 Toinen kiekko**: ihmisten oma kiekko vasemmassa yläkulmassa.
- **2 Toinen ovi**: toinen ovi renkaan vasempaan alakulmaan, ihmiset sen
  luona (merkin oma ovi- ja asukaskieli).
- **3 Kehä**: kehä renkaan ulkopuolella, kaari kutakin paikalla olevaa kohti.

Sivulla: kaikki yhdistelmät (rivin nimi on tila) leveänä ja kapeana,
Ainon ilta leveänä työtiloineen ja kapeana, selite tuotannon merkillä,
puhelin valikko auki. Tapahtumat: *Eero alkaa kirjoittaa*, *Galleria kysyy
lupaa*, *Ville kirjoittaa retkelle*, *Kaisa liittyy nuotteihin*, *Alusta*.
URL: `?v=1|2|3&theme=light|dark`.

## Rakenne

Tuotannon osat: `NowSections`, `AgentNavItem` (merkki `HabitatMark`),
`NowDot`, `QuietSection`, `WorkspaceNavRow`, `ControlButton`, `Icon`.
Kierroksen merkit viedään tuotannon riveihin portaaleina (`Decor`).
Suunnan 2 ovi leikataan tuotannon merkin renkaaseen CSS-maskilla, joten
merkin omat tilat ja liike säilyvät. Ihmisten väri on `--ah-glyph-1`
(ei omaa tokenia vielä). Kaikki on keksittyä. Ei kehyksiä eikä
verkkopyyntöjä.

## Rakentaminen ja tarkistus

Repojuuresta, kun `web/node_modules` on asennettu lukkotiedostosta.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-10-tilamerkit-moninpeli-1
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1200 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-10-tilamerkit-moninpeli-1 --out <kuvahakemisto>
```
