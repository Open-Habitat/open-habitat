# Arkistointi ja Kumoa heti · kierros 1 · 9.12.2026

Issue `proto-archive-immediate`. Suunnat, host-faktat, myöhemmin
tarkistettavat päätökset ja kysymykset ovat sen `result.md`:ssä.

Akseli: **mitä palkin rivi tekee arkistointiklikkauksen ja avustajakyselyn
vastauksen välissä**.

- **0 Nyt**: tuotanto (`App.performArchive`,
  `useHelperArchiveConfirmation`): rivi ei muutu, muotoilematon
  "Luetaan avustajien tilaa…" sovelluskehyksen yläpuolella, toinen
  arkistointi kyselyn aikana ohitetaan.
- **1 Heti**: rivi lähtee aina heti; avustajat ja herätys
  ilmoituksessa jälkikäteen, ja silloin ilmoitus odottaa ×:ää.
- **2 Kuittaa**: rivi himmenee (tuotannon `pendingLabel`) ja sanoo
  "tarkistetaan…"; lähtee vastauksesta tai kysymyksen Arkistoi-vastauksesta.
- **3 Todistettu**: tuore "ei avustajia" -havainto
  tilannekuvassa → rivi lähtee heti; herätys kysytään heti; muuten kuin 2.

Tilanteet soitetaan sivun omalla kellolla (`Sim`), työpöydällä ja 390 px
`srcdoc`-puhelinkehyksessä yhtä aikaa. Loki näyttää ajat klikkauksesta.
Hidastus ¼× näyttää välivaiheet.

Tuotannosta: `WorkspaceRail`, `NowSections`, `QuietSection`,
`AgentNavItem` (näiden kautta), `WorkspaceNavRow`, `AccountShelf`,
`ArchiveNotice`, `HelperArchiveConfirm`, `HelperBranchDialog`,
`helpersArchiveDetail`, `wakesArchiveDetail`. Kierroksen omia: host-simulaatio,
"tarkistetaan…"-sana rivillä (CSS), ilmoituksen pidätys ×:ään asti
suunnassa 1, kehys ja loki. Kaikki nimet keksittyjä (`text.ts`).

URL: `?v=1..4&theme=light|dark&speed=4`.

## Rakentaminen ja tarkistus

Repojuuresta, kun `web/node_modules` on asennettu lukkotiedostosta.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-09-arkistointi-heti-1
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 900 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-09-arkistointi-heti-1 --out <kuvahakemisto>
```
