Kierros F5 (proto-status-marks): Yön indigo kirkkaammaksi ja työn vihreä
(korostusväri) rauhallisemmaksi. Päivä (Syvä taivas #2d5fe0) näkyy kerran
vertailukohtana. Ruudukossa 4 indigoa (I0 nykyinen, I1-I3 kirkkaampia) × 3
vihreää (G0 nykyinen, G1-G2 rauhallisempia), jokaisessa tuotannon HabitatMark
kuudessa tilassa; ruutu korvaa vain --ah-turn* ja --ah-accent-perheen tokenit.
Suunnat ovat kolme paria, jotka näkyvät Yön palkilla: 1 I1+G1, 2 I2+G1,
3 I2+G2. Liike on oletuksena pysäytetty (vain yksi näyte kerrallaan liikkuu,
kun painetaan "kuten tuotannossa").

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-11-tilamerkit-odotus-5
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1200 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-11-tilamerkit-odotus-5 --out <kuvahakemisto>
```
