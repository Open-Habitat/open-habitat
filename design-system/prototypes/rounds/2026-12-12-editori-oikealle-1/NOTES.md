# Editori oikealle · kierros 1 · 12.12.2026

Issue `proto-editor-right-panel`. Suunnat, suositus, hinta, myöhemmin
tarkistettavat päätökset ja kysymykset ovat sen `result.md`:ssä.

Tänään editori avautuu keskustelun vasemmalle (`EditorSplit`), kun näkymät,
tiedostot, palvelinselain ja opas avautuvat oikealle (`ViewHost`/`ViewSplit`,
yksi paikka kerrallaan, ei välilehtiriviä). Kierros tekee editorista oikean
puolen asian neljällä tavalla. Akseli: **kuinka moni asia jakaa oikean
puolen, miten niiden välillä liikutaan ja kummalla puolella editori on**.

- **1 · Välilehdet**: oikean puolen paneeli saa välilehtirivin; kaikki auki
  olevat pysyvät hengissä, yksi näkyy kerrallaan.
- **2 · Yksi paikka**: editori on yksi paikan asukkaista kuten näkymä tänään;
  uusi syrjäyttää edellisen, ”Takaisin: …” -rivi palauttaa. Editori avautuu
  leveämpänä (62 %, näkymä 45 %).
- **3 · Puolen valinta**: editori avautuu oikealle, ⇄ vaihtaa sen vasemmalle
  (tämän päivän paikka). Vasemmalla näkymä pysyy oikealla: kolme saraketta,
  kun tilaa on (alkaen noin 1160 px), muuten näkymä peittää.
- **4 · Rinnakkain**: kun oikea puoli on vähintään 880 px, editori ja näkymä
  ovat vierekkäin (aktiivinen leveä, toinen 340 px) ja keskustelu kapenee 380
  pikseliin; muuten välilehdet kuten 1.

Sama kaikissa: keskustelussa on aitoja tiedostolinkkejä (`src/jasenet.ts:5`),
jotka avaavat tiedoston editoriin, ja näkymäkortti. Oikean puolen alaraja
320 px, keskustelun 360 px, editorin 480 px (ViewHostin rajat); alle 680 px
paneeli peittää keskustelun. Kun editori on auki, sivupalkki on kapea kuten
tänään. Puhelimella editori on selaimen oma (CodeMirror, tänään alle 800 px),
ja piilotettu oikea puoli odottaa ”Avoinna: …” -pillerissä, koska otsikon
editoripainiketta ei puhelimella näytetä.

Sivu: yläpalkissa valittu suunta yhdellä rivillä, Teema ja leveysvalinta
(Tämä ikkuna / 1600 / 1280 / 1000 / Puhelin 390; kiinteät leveydet
pienennetään ikkunaan CSS:n `zoom`illa, puhelin on ilman sivupalkkia), alla
tuotannon kuori kehyksessä. Suunnat, suositus ja muistiinpanot sivun
lopussa. Ei iframeja eikä verkkoa: VS Codea ja näkymän sisältöä esittävät
vastineet (`EditorBody`, `ViewBody`). Alusta-painike palauttaa alkutilan.

Tuotannosta: `AppShell`, `WorkspaceRail`, `NowSections`, `AccountShelf`,
`AgentHeader` (editorControl-paikka), `ConversationFrame`/`Stream`,
`ConversationTimeline`, `UserMessage`, `AssistantMessage`, `Markdown` ja
`FileLinkContext`, `Composer`, `ViewOfferCard`, `ViewHeader`, `OfferMark`,
`ControlButton`, `Icon` sekä paneelin omat luokat (`ah-view-*`,
`ah-offer-pane-*`, `ah-editor-strip`). Kierroksen omaa: asettelusäännöt,
välilehtirivi, Takaisin-rivi, rinnakkaisjako, vaihto ja vastineet.
Sisältö on `text.ts`:ssä, kaikki keksittyä. URL: `?v=1|2|3|4&theme=light|dark`.

## Rakentaminen ja tarkistus

Repojuuresta, kun `web/node_modules` on asennettu lukkotiedostosta:

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-12-editori-oikealle-1
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1500 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-12-editori-oikealle-1 --out <kuvahakemisto>
```
