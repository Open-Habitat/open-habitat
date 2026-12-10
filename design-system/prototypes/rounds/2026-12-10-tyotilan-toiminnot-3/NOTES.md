# Työtilan toiminnot 3 · 10.12.2026

Issue `proto-workspace-header-actions`. Suunnat, suositus, myöhemmin
tarkistettavat päätökset ja kysymykset ovat sen `result.md`:ssä.

Akseli: **miten mallin kuvakkeen kolme kerrosta yhdistyvät**. Kerrokset ovat
ylläpitäjän päätöksen mukaiset: palveluntarjoajan kuva kierroksen 2 suunnasta
Kuva (Anthropic kirja, OpenAI tähti, Google kaksoset, DeepSeek aallot), mallin
taso monikulmiona (kevyin kolmio → kyvykkäin kuusikulmio, tasoton perhe
ympyrä) ja ajattelu viivagrafiikkana (off … max).

- **1 · Kehys**: monikulmio on kehys kuvan ympärillä, ajattelu kehyksen
  viivan paksuus.
- **2 · Tausta**: monikulmio on sävytetty tausta kuvan alla, ajattelu
  ohuet samankeskiset renkaat.
- **3 · Merkki**: kuva yksin, monikulmio pienenä merkkinä alakulmassa,
  ajattelu lyhyiden viivojen määrä.

Sivu on kaikissa suunnissa sama: kerrokset erikseen ja koot, koko matriisi
(jokainen malli × ajattelutaso, 40 px ja 16 px), Malli-ruutu kymmenellä
mallilla, keskustelun mallisiru ja valitsimen rivit, ja Sarake-otsake neljässä
ikkunassa (1600, 1280, kapea 1000, puhelin 390). Malli-ruutu avaa valitsimen;
valinta päivittää ruudun, Uusi keskustelu -painikkeen kuvakkeen ja "oma
oletus" -merkinnän kaikissa ikkunoissa.

Kuvakkeet (`glyphs.tsx`) ovat alkuperäisiä eivätkä palveluntarjoajien logoja.
Värit tulevat tokeneista (`--ah-source-*` kuten reittien kirjainlaatat,
ajattelu `--ah-ink-2`).

Tuotannosta: `WorkspaceStrip`, `WorkspacePathCopy`, `WorkspaceGitLayer`,
`WorkspaceIcon`, `ControlButton`, `Segmented`, `LetterMark`, `Icon`,
mallivalitsimen ja mallisirun CSS sekä `WorkspaceHeader.css`. Kierroksen
omat: kuvakkeet, Malli-ruudun pinta, valitsimen merkintä, Sarake ja
sivupalkin tynkä. Nimet ovat keksittyjä (`text.ts`). Vain suomeksi.

URL: `?v=1|2|3&theme=light|dark`.

## Rakentaminen ja tarkistus

Repojuuresta, kun `web/node_modules` on asennettu lukkotiedostosta.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-10-tyotilan-toiminnot-3
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1200 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-10-tyotilan-toiminnot-3 --out <kuvahakemisto>
```
