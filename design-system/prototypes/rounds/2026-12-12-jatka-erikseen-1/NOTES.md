# Jatka toisin · kierros 1 · 12.12.2026

Issue `proto-conversation-branch`. Suunnat, oletukset hostista, suositus,
kysymys ja myöhemmin tarkistettavat päätökset ovat sen `result.md`:ssä.

Ominaisuus: ihminen haluaa kokeilla toista tapaa menettämättä nykyistä
keskustelua (Pi:n `/fork` ja `/clone`). Akseli: **mistä uusi tapa alkaa ja
missä kahden keskustelun suhde asuu**.

- **1 · Viestistä**: oman viestin ⋯ → "Jatka erikseen…" Palaa tähän -rivin
  alla; luonnos uutena keskusteluna, viesti kentässä. Yläpalkin ⋯ → "Kopioi
  keskustelu". Suhde lukemarivillä, railin toisella rivillä ja alkuperäisen
  viestin alla.
- **2 · Palaa tähän -valinta**: Palaa tähän -arkin ensimmäinen valinta on
  "Tässä keskustelussa / Uutena keskusteluna"; uutena viesti on arkissa
  muokattavana ja tiedostojen palautus on valinnainen. Suhde historiariveinä.
- **3 · Haarapuu otsikossa**: kuplan oma "Kokeile toisin", muokkaus
  paikallaan, otsikon haaramerkki ⑂ ja pieni puu.
- **4 · Versiot railissa**: yksi "Uusi versio…", kohta valitaan listasta
  (viimeisin vastaus = kopio); versiot sisennettyinä railissa
  (tuotannon `depth`) ja versiovalitsin otsikossa.

Vaiheet 1–8 (Valitse kohta, Muokkaa viestiä, Uusi keskustelu, Molemmat
railissa, Alkuperäinen, Yhteiset tiedostot, Kopioi, Kopio) ovat
arviointipalkin valitsin; toiminto kehyksessä (valikon rivi, Lähetä,
suhteen linkki) siirtää vaiheeseen, johon se johtaa. Kukin vaihe näkyy
1280 px:n työpöytänä ja 390 px:n puhelimena saman dokumentin
`srcdoc`-kehyksissä, joten tuotannon mediakyselyt vastaavat leveyteen.
Kuoret ovat tuotannon (`AppShell`, `WorkspaceRail`, `ConversationTimeline`,
`UserMessage`, `Composer`, `Menu`, `Checkbox`, Rewind.css); yläpalkki on
koottu tuotannon Lukema-luokista, koska `AgentHeader` ei ota lisäpaloja.
Sisältö on keksittyä. `?step=<id>` avaa vaiheen suoraan.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-12-jatka-erikseen-1
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1500 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-12-jatka-erikseen-1 --out <kuvahakemisto>
```
