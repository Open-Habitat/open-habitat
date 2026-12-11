Kierros F3 (proto-status-marks): Hiljaa kotona ilman keltaista, okraa, ruskeaa
ja meripihkaa. Neljä sävyä: 1 Indigo, 2 Korali, 3 Taivas, 4 Magenta. Päivä ja
Yö: Teema-valitsin. Liike: vähennetty. URL: `?v=1|2|3|4&theme=light|dark`.

Rakenne on kierroksen F2 kopio; tuotannon vertailurivi ja keltainen
vertailukohta on poistettu, ja suunnan väri korvaa tuotannon `--ah-turn`-
tokenit (merkki, viiva, pehmeä täyttö) `[data-v]`-alueella. Kaikki on
keksittyä, ei kehyksiä eikä verkkopyyntöjä.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-11-tilamerkit-odotus-3
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1200 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-11-tilamerkit-odotus-3 --out <kuvahakemisto>
```
