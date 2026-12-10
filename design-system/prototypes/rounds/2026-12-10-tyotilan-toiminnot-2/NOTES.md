# Työtilan toiminnot 2 · 10.12.2026

Issue `proto-workspace-header-actions`. Suunnat, suositus, myöhemmin
tarkistettavat päätökset ja kysymykset ovat sen `result.md`:ssä.

Akseli: **miten mallin kuvake kertoo perheen, tason ja ajattelutason**.
Otsake on kierroksen 1 valittu suunta 1 Sarake rakenteeltaan ennallaan;
kevyt riffi on mallin kuvake yksivärisenä vihreän Uusi keskustelu
-painikkeen lopussa.

- **1 · Muoto**: perhe on muoto, taso täyttö, ajattelu kaari ympärillä.
- **2 · Kuva**: taso on nimeään esittävä kuva, ajattelu ajatuspisteinä.
- **3 · Kirjain**: perhe on laatan muoto ja väri, taso kirjain, ajattelu
  mittari laatan vieressä.

Sivu on kaikissa suunnissa sama: tunnistus (kaikki perheet ja tasot,
ajattelutasot off–max, koot 48/30/22/16 ja yksivärinen), Malli-ruutu
kymmenellä mallilla, sama kuvake keskustelun mallisirussa ja valitsimen
riveillä, ja otsake neljässä ikkunassa (1600, 1280, kapea 1000, puhelin
390). Malli-ruutu avaa valitsimen; valinta päivittää ruudun, Uusi keskustelu
-painikkeen kuvakkeen ja "oma oletus" -merkinnän kaikissa ikkunoissa.

Kuvakkeet (`glyphs.tsx`) ovat alkuperäisiä: yksikään ei käytä
palveluntarjoajan logoa. Värit tulevat tokeneista (`--ah-source-*` kuten
reittien kirjainlaatat, ajattelu `--ah-ink-2`).

Tuotannosta: `WorkspaceStrip`, `WorkspacePathCopy`, `WorkspaceGitLayer`,
`WorkspaceIcon`, `ControlButton`, `Segmented`, `LetterMark`, `Icon`,
mallivalitsimen ja mallisirun CSS sekä `WorkspaceHeader.css`. Kierroksen
omat: kuvakkeet, Malli-ruudun pinta (oikea hakee hostilta), valitsimen
merkintä (`ModelListPicker`in kopio staattisella luettelolla), Sarake ja
sivupalkin tynkä. Nimet ovat keksittyjä (`text.ts`). Vain suomeksi.

URL: `?v=1|2|3&theme=light|dark`.

## Rakentaminen ja tarkistus

Repojuuresta, kun `web/node_modules` on asennettu lukkotiedostosta.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-10-tyotilan-toiminnot-2
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1200 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-10-tyotilan-toiminnot-2 --out <kuvahakemisto>
```
