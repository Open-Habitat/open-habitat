# Yläpalkin toimintojen paikat · kierros 2 · 13.12.2026

Issue `proto-wide-header`. Taulukot, mittaukset, suositus, kysymys ja
myöhemmin tarkistettavat päätökset ovat sen `result.md`:n kohdassa
"Kierros 2".

Kierros 1 valitsi suunnan **2 · Toiminnot esiin**: Lukeman kaksi riviä
kaikilla leveyksillä, ja lukemarivin tyhjä oikea pää saa toimintoja. Tämä
kierros kysyy jokaisesta yläpalkin toiminnosta, onko se **kuvake otsikon
vieressä**, **sana lukemarivillä** vai **⋯:n takana**. Akseli on sääntö,
joka paikan päättää:

- **1 · Tiheys**: monta kertaa keskustelussa painettava on kuvake, kerran
  keskustelussa tehtävä sana, harvinainen ⋯:ssa. Kuvakkeet: Opas,
  Rinnakkain, Paneeli, Tiedot. Sanat: Tilannekatsaus, Arkistoi. ⋯: Selitä,
  Nimeä, Uusi otsikko.
- **2 · Katso/tee**: katsottavan avaava (paneeli, kortti, tila) on kuvake,
  keskustelulle jotain tekevä sana, ⋯:ssa vain se, millä on jo toinen paikka.
  Kuvakkeet: Opas, Rinnakkain, Paneeli, Tiedot, Selitä. Sanat:
  Tilannekatsaus, Uusi otsikko, Arkistoi. ⋯: Nimeä.
- **3 · Vähin**: otsikkorivi kuten Lukemassa, lukemarivillä vain Tiedot ja
  Arkistoi, muu ⋯:ssa.

Leveydet ovat kierroksen 1: lukemarivin toiminnot sanoina sarakkeen ollessa
vähintään 760 px, 520–759 px kuvakkeina, alle 520 px ja puhelimessa kehys
piirtää tuotannon `AgentHeader`in (Lukema) itse. Haaran nimi Git-sirussa
vähintään 760 px:ssä myös puhtaana (kierroksen 1 pala) on kaikissa sama.
Vuoron aikana Arkistoi näkyy pois käytöstä, syy vihjeenä.

Kehykset ovat saman dokumentin `srcdoc`-kehyksiä oikealla ikkunan
leveydellä: 1280 sivupalkki auki (sarake ~920 px), 1600 sivupalkki auki
(~1250), 1000 auki (~700, kuvakkeet), 860 auki (~560, keskileveän kapein),
1280 paneeli auki (360, kapea Lukema) ja 390 puhelin. Tilat ylhäältä:
Näytä Ehdotus/Nykyinen, Opas, Git puhdas/muutoksia, vuoro
odottaa/käynnissä, lyhyt/pitkä otsikko, ⋯-valikot auki, teema. Sivun
yläosan taulukko näyttää kaikki kolme jakoa ja Nykyisen rinnakkain, näkyvä
korostettuna. Sisältö on keksittyä; painikkeet muuttavat vain omaa tilaansa.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-13-levea-otsake-2
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1500 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-13-levea-otsake-2 --out <kuvahakemisto>
```
