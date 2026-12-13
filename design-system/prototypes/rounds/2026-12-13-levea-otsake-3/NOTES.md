# Yläpalkin toiminnot tärkeyden mukaan · kierros 3 · 13.12.2026

Issue `proto-wide-header`. Taulukot, mittaukset, suositus, kysymys ja
myöhemmin tarkistettavat päätökset ovat sen `result.md`:n kohdassa
"Kierros 3".

Kierros 1 valitsi **Toiminnot esiin** (Lukeman kaksi riviä, lukemarivin
oikea pää toiminnoille), kierros 2 kysyi kunkin toiminnon paikkaa. Jarin
palaute kierrokseen 2 on tämän kierroksen lähtökohta: **Arkistoi** ja
**Selitä** ovat tärkeimmät ja helpoimmin saatavilla; **Tiedot** ja
**Paneeli** (pääte, bash) ovat satunnaisia, bash edistynyt;
Tilannekatsaus-painiketta ei ole (katsaus tulee itsestään viestivirtaan) eikä
Luo uusi otsikko -painiketta (ADR 0047).

Akseli: **missä muodossa tärkeimmät ovat yhden painalluksen päässä.**

- **1 · Sanat**: Arkistoi ja Selitä sanoina lukemarivin oikeassa päässä
  (520–759 px kuvakkeina); Tiedot ja Paneeli kuvakkeina otsikon vieressä
  Oppaan ja Rinnakkaisen rinnalla; ⋯:ssa vain Nimeä uudelleen.
- **2 · Otsikolla**: Arkistoi ja Selitä kuvakkeina otsikon vieressä; Tiedot
  sanana lukemarivillä; Paneeli ⋯:ssa edistyneenä.
- **3 · Tiivis**: vain Arkistoi ja Selitä näkyvissä, kuvakkeina otsikon
  vieressä, sama yläpalkki kaikissa työpöytäsarakkeissa (myös alle 520 px);
  Rinnakkain, Paneeli, Tiedot ja Nimeä ⋯:ssa, lukemarivillä ei toimintoja.

Leveydet ovat kierroksen 1: sanat vähintään 760 px:n sarakkeessa, 520–759
px kuvakkeina; alle 520 px suunnat 1 ja 2 sekä puhelin kaikissa suunnissa
ovat tuotannon `AgentHeader` (Lukema). Haaran nimi Git-sirussa vähintään
760 px:ssä myös puhtaana. Vuoron aikana Arkistoi on paikallaan, pois
käytöstä, ja syy näkyy vihjeenä kuten sivupalkin arkistointipainikkeessa.

Ikkunat ja tilat ovat kierroksen 2: 1280 auki (sarake ~920), 1600 auki
(~1250), 1000 auki (~700), 860 auki (~560), 1280 paneeli auki (360) ja 390
puhelin; Näytä Ehdotus/Nykyinen, Opas, Git, vuoro, otsikko, ⋯-valikot,
teema. Sivun yläosassa on jokaisen suunnan ero yhdellä rivillä (näkyvä
korostettuna), näkyvän suunnan sääntö, kaikkien jakojen taulukko ja
leveydet. Esimerkkikeskustelu on kotiremontin tarjousvertailu, jotta
otsikkoa ei lue Habitatin ominaisuudeksi. Sisältö on keksittyä.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-13-levea-otsake-3
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1500 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-13-levea-otsake-3 --out <kuvahakemisto>
```
