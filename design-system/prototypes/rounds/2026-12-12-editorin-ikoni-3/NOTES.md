# Editorin kuvake, kierros 3 · 12.12.2026

Issue `proto-editor-icon`. Kierroksen 2 vastaus: kärki tunnistetaan vain, kun
sitä pitää käsi, ja Kursori-muunnelmia halutaan lisää. Kierros 3 piirtää
kolme kättä (H1 täytetty nyrkki ja kärki, H2 pienempi nyrkki ja musteviiva,
H3 ääriviivakäsi) ja kuusi Kursoria (K4 I-palkki, K5 lisäysmerkki, K6
tekstikenttä, K7 pitkä kursori, K8 keskirivi, K9 lohkokursori). Vertailussa
ovat aina nykyinen, kierroksen 1 Kursori ja kierroksen 2 N3.

Valitsimessa ovat perheet 1 Käsi, 2 Kursori ja 3 Kaikki. Nyrkki ja kärki ovat
täytettyjä siluetteja, joiden sormiraot ja kärjen rako leikataan maskilla
(`Fist`, `Nib` `icons.tsx`:ssä). Vain editorin kuvake on kierroksen oma; loput
on tuotannon `Icon`, `ControlButton` ja `ModelGlyph`.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-12-editorin-ikoni-3
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1200 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-12-editorin-ikoni-3 --out <kuvahakemisto>
```
