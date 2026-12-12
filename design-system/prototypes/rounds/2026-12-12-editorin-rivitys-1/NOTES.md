# Editorin rivitys, kierros 1 · 12.12.2026

Issue `proto-editor-wrap`. Suunnat, suositus, kysymykset ja myöhemmin
tarkistettavat päätökset ovat sen `result.md`:ssä.

Työtilan editorissa (code-server, puhelimella CodeMirror 6) pitkä rivi
vierittää sivuun, mikä häiritsee kirjoittajaa. Akseli: **mikä päättää, mihin
rivi katkeaa, ja siksi mitä Habitat asettaa**.

- **1 · Kaikki rivittyy**: yksi asetus, kaikki tiedostot rivittyvät reunaan.
- **2 · Teksti rivittyy**: Markdown ja pelkkä teksti rivittyvät, koodi ei.
- **3 · Näkyvä kytkin**: kuten 2, ja Habitatin editoripalkissa Rivitys-painike
  vaihtaa avoimen tiedoston tilan.
- **4 · Lukuleveys**: Markdown rivittyy 80 merkkiin ja keskitetään.

Sivu: Habitatin editoripalkki (tuotannon `EditorHeaderActions`, `ControlButton`,
`ah-editor-*`-asettelu) ja keskustelusarake, niiden sisällä code-serveriä
muistuttava kehys (tiedostolista, välilehdet, minimap, tilarivi; oma VS Code
-paletti) tai kapealla CodeMirror-mallinnus. Kolme keksittyä tiedostoa
(viikko-50.md, kauppalista.txt, laskut.py): välilehdistä vaihdetaan tekstin ja
koodin välillä. Sivun alla jokaisen suunnan asetukset, mitä ihminen näkee ja
hinta. Ei iframeja, verkkoa eikä navigointia. URL: `?v=1|2|3|4&theme=light|dark`.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-12-editorin-rivitys-1
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 900 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-12-editorin-rivitys-1 --out <kuvahakemisto>
```
