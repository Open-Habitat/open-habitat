Kierros F4 (proto-status-marks): Hiljaa kotona kuten F3, mutta Päivällä ja
Yöllä oma sävy odotusperheelle. Suunta on pari (Päivä, Yö): 1 Indigo/Indigo
(päätetty lähtökohta), 2 Indigo/Taivas, 3 Taivas/Indigo, 4 Syvä taivas/Taivas,
5 Magenta/Taivas. Molemmat teemat näkyvät aina vierekkäin, kumpikin omassa
`data-theme`-kehyksessään (`Pane`), jonka `--tc` on asetettu rivillä; Teema-
valitsin muuttaa vain sivun omaa taustaa. URL: `?v=1…5&theme=light|dark`.

Väri korvaa tuotannon `--ah-turn`-tokenit kehyksessä. Ei kehyksiä (iframe),
ei verkkopyyntöjä, kaikki keksittyä.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-11-tilamerkit-odotus-4
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1200 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-11-tilamerkit-odotus-4 --out <kuvahakemisto>
```
