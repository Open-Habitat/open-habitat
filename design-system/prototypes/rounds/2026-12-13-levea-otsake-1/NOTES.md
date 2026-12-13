# Keskustelun yläpalkki leveässä sarakkeessa · kierros 1 · 13.12.2026

Issue `proto-wide-header`. Suunnat, mittaukset, suositus, kysymys ja
myöhemmin tarkistettavat päätökset ovat sen `result.md`:ssä.

Lähtökohta on hyväksytty Lukema (kierros `2026-12-12-otsakkeen-ahtaus-1`,
suunta 4): aina kaksi riviä, otsikon vieressä vain Opas, Rinnakkain ja
Paneeli 520 px:n sarakkeesta alkaen, kaikki muu ⋯-valikossa. Leveässä
sarakkeessa (noin 920 px, sivupalkki auki 1280 px:n ikkunassa) lukemarivin
oikea puolisko jää tyhjäksi ja Tiedot ja Selitä ovat silti valikon takana.
Akseli: **mihin leveän sarakkeen tila käytetään**.

- **1 · Yksi rivi** (korkeus): sarakkeen ollessa vähintään 880 px
  yläpalkki on yksi rivi: otsikko, lukemat ja paneelipainikkeet. Alle
  880 px Lukema sellaisenaan.
- **2 · Toiminnot esiin** (toiminnot): Lukeman kaksi riviä aina; lukemarivin
  oikeassa päässä Selitä, Tiedot ja Arkistoi, vähintään 760 px:ssä sanoin,
  520–759 px:ssä kuvakkeina. Valikkoon jäävät nimeä, uusi otsikko ja
  tilannekatsaus.
- **3 · Lukema sanoin** (tieto): Lukeman kaksi riviä; vähintään 760 px:ssä
  lukemarivi kertoo haaran nimen ja tilan (myös puhtaana), mallin
  ajattelutason ja oikeassa päässä agentin tilan sanoin.

Kaikki rajat ovat sarakkeen leveyden kiinteitä lukuja, eivät sisällön
mittausta. Alle kunkin suunnan rajan, alle 520 px:n ja puhelimessa kehys
piirtää tuotannon `AgentHeader`in itse, joten kapea yläpalkki on täsmälleen
tuotannon Lukema. **Näytä › Nykyinen (Lukema)** piirtää sen kaikilla
leveyksillä.

Kehykset ovat saman dokumentin `srcdoc`-kehyksiä oikealla ikkunan
leveydellä: 1280 sivupalkki auki (sarake ~930 px, tallenteen tilanne),
1600 ja 1280 sivupalkki kiinni ja auki, 1000 sivupalkki auki (sarake
~700 px, välimuoto), 1280 paneeli auki (sarake 360 px,
kapea muoto) ja 390 puhelin. Tilat ylhäältä: Opas, Git puhdas/muutoksia,
vuoro odottaa/käynnissä, lyhyt/pitkä otsikko, ⋯-valikot auki, teema.
Sisältö on keksittyä; painikkeet muuttavat vain omaa tilaansa.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-13-levea-otsake-1
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1500 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-13-levea-otsake-1 --out <kuvahakemisto>
```
