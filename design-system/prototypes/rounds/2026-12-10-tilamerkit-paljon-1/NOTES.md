# Tilamerkit, kierros D: paljon workereita ja prosesseja merkissä · 10.12.2026

Issue `proto-status-marks`, kierrokset B ja D yhdessä. Suunnat, kysymykset
ja myöhemmin tarkistettavat päätökset ovat issuen `result.md`:ssä.

Tuotannon merkki (HabitatMark) pysyy sellaisenaan: väri, asukas ja ovi
kertovat agentin tilan. Kierros piirtää sen päälle oman kerroksensa, jossa
workerit ja prosessit ovat, yksi kanava kutakin työn lajia kohti.

Akseli: **mikä ominaisuus kantaa määrän, kun yksittäisiä pisteitä on liikaa,
ja missä prosessit ovat.**

- **1 Aalto**: 1–7 pistettä, sitten yksi aalto, jonka korkeus, harjojen
  määrä ja nopeus kasvavat portaittain (8, 12, 16, 24, 32). Prosessit
  avaavat renkaaseen oman oven kukin (yksi = tuotannon ajelehtiva ovi).
- **2 Kehät**: 1–7 pistettä, sitten aalto, ja jokainen tuplaus lisää kehän
  (8–15 yksi, 16–31 kaksi, 32+ kolme); korkea aalto on portaan yläpää.
  Prosessit ovat viivoja merkin alareunassa.
- **3 Parvi**: jokainen worker ja prosessi on hiukkanen (pallo, neliö)
  enintään kolmella radalla; yli seitsemän liikkuu aaltona.

Sivulla: kaikkien kolmen asteikko 0, 1, 2, 3, 5, 7, 8, 12, 16, 24, 32
workeria ilman prosesseja ja kahden prosessin kanssa, rivikoossa 20 px ja
kolminkertaisena; Kokeile-paneeli, jossa workerien, sinua odottavien
workerien ja prosessien määrää voi muuttaa yksi kerrallaan; pääagentin tila
(työskentelee, valmis, sinun vuorosi, luettu). Valitsin vaihtaa suunnan,
jolla piirretään leveä palkki työtilariveineen, kapea palkki ja puhelin.
URL: `?v=1|2|3&theme=light|dark`.

## Rakenne

Tuotannon osat: `HabitatMark`, `agentMark`, `markDrifts`, `subMarks`,
`NowSections` (myös kapeana, `NowDot`), `QuietSection`, `WorkspaceNavRow`,
`ControlButton`, `Icon`. Kierroksen kerros viedään tuotannon riveihin
(`Decor`, MutationObserver), ja tuotannon omat alipisteet jätetään pois
(`spinoffCounts` tyhjä). Suunnan 1 ovet ovat tuotannon renkaan
`stroke-dasharray`, jonka jakso jakaa polun, joten ajelehtiminen ja
työskentelyn kierto jatkuvat saumatta. Kaikki on keksittyä. Ei kehyksiä
eikä verkkopyyntöjä. Vain suomeksi.

## Rakentaminen ja tarkistus

Repojuuresta, kun `web/node_modules` on asennettu lukkotiedostosta.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-10-tilamerkit-paljon-1
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1200 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-10-tilamerkit-paljon-1 --out <kuvahakemisto>
```
