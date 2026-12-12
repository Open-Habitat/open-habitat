# Editorin kuvake, kierros 2 · 12.12.2026

Issue `proto-editor-icon`. Kierros 1:n vastaus: Kynänkärki hyvä idea mutta
piirros epäonnistui, Kursori hyvä ja varasuunta. Kierros 2 piirtää kärjen
uudestaan (neljä piirrosta), muunnelmoi Kursoria (kolme) ja yhdistää (kaksi).
Valitsimessa suunnat ovat perheet (1 Kärki, 2 Kursori, 3 Yhdistelmä) ja
4 Kaikki, jossa yhdeksän piirrosta ovat samassa koko- ja naapurivertailussa.
Vertailussa ovat aina nykyinen ja kierroksen 1 Kursori.

Kärki on täytetty siluetti, jonka rako ja reikä leikataan maskilla
(`SolidNib` `icons.tsx`:ssä), koska ääriviivakärki sulaa 16 pikselissä.
Vain editorin kuvake on kierroksen oma; loput on tuotannon `Icon`,
`ControlButton` ja `ModelGlyph`. Rail- ja välilehtiehdokkaat jätettiin pois
(kierros 1:n kysymys 3 on yhä auki).

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-12-editorin-ikoni-2
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1200 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-12-editorin-ikoni-2 --out <kuvahakemisto>
```
