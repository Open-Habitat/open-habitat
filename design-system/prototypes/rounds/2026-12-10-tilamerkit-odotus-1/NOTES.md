# Tilamerkit, kierros F: odottaminen rauhallisesti · 10.12.2026

Issue `proto-status-marks`, kierros F. Suunnat, tuotannon odotustilojen
luettelo, kysymykset ja myöhemmin tarkistettavat päätökset ovat issuen
`result.md`:ssä.

Kaikissa suunnissa sama perusta: asukas pysyy kotona, odottaminen on
paikallaan, vain työ liikkuu, keltainen on aina sinun vuorosi, Merkin
keltainen kiekko kertoo kysymisestä, ja workerit ovat Kiertolaisia (1–7
pistettä omissa väreissään) ja Kehiä (8+). Odottava worker on tasainen
keltainen piste, ei vilkkuva.

Akseli: **mikä kantaa odottamisen merkissä.**

- **1 Hiljaa kotona**: väri ja asukas, ei liikettä (vuoron tullessa asukas
  paisahtaa kerran).
- **2 Ovi auki**: oven leveys: kiinni (valmis), raollaan (odottaa muuta),
  tavallinen (luettu), selällään (sinun vuorosi; aukeaa kerran).
- **3 Valo ikkunassa**: keltainen valo täyttää talon sinun vuorollasi ja
  hehkuu hyvin hitaasti; luettu sammuttaa valon; odottaa muuta = himmeä
  yövalo.

Sivulla: tuotannon nykytila samalla tilarivillä vertailukohtana, kunkin
suunnan tilarivi (12 tilaa: työskentelee, odottaa workereitaan 3 ja 12,
odottaa taustatyötä, herätys ajastettu, uusi vastaus, worker odottaa sinua,
kysyy lupaa, luettu, luettu 5 workerin kanssa, valmis) rivikoossa,
kolminkertaisena ja kapean palkin renkaana; valitsimen suunnalla leveä palkki
työtilariveineen, kapea palkki ja puhelin. Tapahtumat: *Haku vastaa*, *Luet
haun vastauksen*, *Ohjeiden worker pysähtyy*, *Toista vuoron saapuminen*,
*Alusta*; Liike-valinta näyttää vähennetyn liikkeen ilman laitteen asetusta.
URL: `?v=1|2|3&theme=light|dark`.

## Rakenne

Tuotannon osat: `HabitatMark`, `agentMark`, `markDrifts`, `subMarks`,
`NowSections` (myös kapeana), `QuietSection`, `WorkspaceNavRow`,
`ControlButton`, `Icon`. Kierros tyylittää tuotannon merkin
`data-fw`-attribuutilla (`work`, `hold`, `turn`, `read`, `done`) riippumatta
tuotannon omasta tilasta; kunkin suunnan arvot ovat muuttujina
(`--fw-color`, `--fw-dash`, `--fw-off`, `--fw-fill`, `--fw-dot-*`).
Workerien kerros ja kiekko viedään tuotannon riveihin (`Decor`,
MutationObserver), ja tuotannon omat alipisteet jätetään pois. Kaikki on
keksittyä. Ei kehyksiä eikä verkkopyyntöjä. Vain suomeksi.

## Rakentaminen ja tarkistus

Repojuuresta, kun `web/node_modules` on asennettu lukkotiedostosta.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-10-tilamerkit-odotus-1
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1200 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-10-tilamerkit-odotus-1 --out <kuvahakemisto>
```
