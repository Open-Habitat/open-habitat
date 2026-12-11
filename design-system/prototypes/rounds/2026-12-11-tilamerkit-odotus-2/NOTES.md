# Tilamerkit, kierros F2: Hiljaa kotona rauhallisemmalla värillä · 11.12.2026

Issue `proto-status-marks`, kierros F2. Kierroksen F suunta 1 *Hiljaa kotona*
on valittu, mutta sen keltainen luetaan varoitusväriksi. Muoto pysyy
(ei liikettä, asukas kotona, asukas paisahtaa kerran vuoron tullessa, luettu =
pieni asukas, odottaa muuta = korostusväri ja himmeä asukas); vaihtuu vain
sinun vuorosi -väri (`--tc`):

- **1 Sävy**: syntaksin sininen (`--ah-syntax-title`).
- **2 Muste ja muoto**: ei sävyä, musteen väri; sinun vuorosi = umpinainen
  kiekko, josta asukas on leikattu pois.
- **3 Hillitty korostus**: korostusväri vedettynä kohti himmeää mustetta.

Merkin kulmakiekko (avain, kysymysmerkki) pysyy keltaisena kaikissa.
Sivulla ylimpänä *Vierekkäin*-taulukko: kierroksen F keltainen
vertailukohtana ja kolme sävyä, kullakin Työskentelee, Odottaa muuta, Uusi
vastaus, Worker odottaa sinua, Kysyy lupaa, Luettu ja Valmis rivikoossa,
kolminkertaisena ja kapean palkin renkaana. Sen alla tuotannon nykytila ja
kunkin suunnan 12 tilan rivi, ja valitsimen suunnalla leveä palkki, kapea
palkki ja puhelin. Päivä ja Yö: Teema-valitsin. Liike: vähennetty.
URL: `?v=1|2|3&theme=light|dark`.

Rakenne on kierroksen F (`2026-12-10-tilamerkit-odotus-1`) kopio; vain värit
ja vertailutaulukko ovat uusia. Kaikki on keksittyä, ei kehyksiä eikä
verkkopyyntöjä.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-11-tilamerkit-odotus-2
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1200 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-11-tilamerkit-odotus-2 --out <kuvahakemisto>
```
