# Keskustelun yläpalkki leveässä sarakkeessa, kierros 1 · 13.12.2026

Kierros: `design-system/prototypes/rounds/2026-12-13-levea-otsake-1/`.
Rakennus repojuuresta:

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-13-levea-otsake-1
```

Tulos on `design-system/prototypes/dist/2026-12-13-levea-otsake-1/offline.html`
(yksi itsenäinen tiedosto, ei verkkoa). Ikkunat ovat saman dokumentin
`srcdoc`-kehyksiä oikealla leveydellään, koska tuotannon mediakyselyt ja
`useHeaderLayout` vastaavat kehyksen omaan leveyteen.

Valitsimessa ovat **1 Rivi**, **2 Toiminnot** ja **3 Sanat**. Sivun
yläreunassa on rivi siitä, mitä suunta päättää, rivi siitä, mikä on yhden
napautuksen päässä, ja suositus. Ylhäällä vaihtuvat samat tilat kaikissa
seitsemässä ikkunassa kerralla:

- **Näytä: Ehdotus / Nykyinen (Lukema)**: Nykyinen on tuotannon
  `AgentHeader` sellaisenaan.
- **Opas: Ei opasta / Opas**, **Git: Puhdas / Muutoksia**,
  **Vuoro: Odottaa / Käynnissä** (myös kentän Pysäytä), **Otsikko: Lyhyt /
  Pitkä**, **Avaa ⋯-valikot** ja **Teema** (Päivä / Yö).

Ikkunat: **1280 sivupalkki auki** (sarake noin 930 px, tallenteen tilanne),
**1600 sivupalkki kiinni** (~1540), **1600 sivupalkki auki** (~1250),
**1280 sivupalkki kiinni** (~1220), **1000 sivupalkki auki** (~700,
välimuoto: 2 kuvakkeina, 1 ja 3 Lukemana), **1280 paneeli auki** (sarake 360 px,
kapea muoto) ja **390 puhelin**. Kuori, rail, jakaja, paneeli, kirjoituskenttä
ja yläpalkin osat (aktiivisuuspiste, Git-siru, kontekstirengas, mallisiru,
paneelipainikkeet, ⋯-valikko) ovat tuotannon komponentteja.

## Akseli ja suunnat

Akseli: **mihin leveän sarakkeen tila käytetään.** Kapea (< 520 px) ja
puhelin pysyvät täsmälleen Lukemana: kehys piirtää niissä tuotannon
`AgentHeader`in itse, samoin kunkin suunnan oman rajan alapuolella. Kaikki
rajat ovat sarakkeen leveyden kiinteitä lukuja; sisältöä ei mitata, joten
sama leveys antaa aina saman yläpalkin.

- **1 · Yksi rivi (korkeus).** Sarake ≥ 880 px: yksi rivi, jossa
  aktiivisuuspiste, otsikko (vähintään kolmannes rivistä), lukemat
  (työtila, Git, rengas, malli) hiljaisena ryhmänä, ohut erotin, Opas,
  Rinnakkain, Paneeli ja ⋯. Työtilan nimi lyhenee ensin, malli ei.
  520–879 px: Lukema. < 520 px: Lukema kapeana. Valikko kuten Lukemassa.
- **2 · Toiminnot esiin (toiminnot).** Lukeman kaksi riviä kaikilla
  leveyksillä. Lukemarivin oikeassa päässä **Selitä**, **Tiedot** ja
  **Arkistoi**: sarake ≥ 760 px kuvake ja sana, 520–759 px pelkkä kuvake
  (nimi ja vihje kertovat sanan), < 520 px ⋯-valikossa kuten nyt.
  Valikkoon jäävät nimeä, uusi otsikko ja tilannekatsaus.
- **3 · Lukema sanoin (tieto).** Lukeman kaksi riviä. Sarake ≥ 760 px:
  Git-siru kertoo haaran nimen ja tilan sanoin myös puhtaana ("main · ajan
  tasalla", "kyselyn-yhteenveto · 3 muutosta · 2 julkaisematta"), mallisiru
  ajattelutason ("Opus 5.5 Medium") ja rivin oikea pää agentin tilan
  ("Odottaa sinua", "Työskentelee · Ajattelee · 1 min 12 s"); otsikon piste
  jää silloin pois, koska tila on sanottu. < 760 px: Lukema. Valikko kuten
  Lukemassa.

## Mittaukset

Mitattu valmiista sivusta Chromiumissa (`measure-final.txt` evidenssissä).
Pitkä otsikko, Git muutoksia, Opas, vuoro käynnissä (raskain tila).
Otsikko = otsikkopainikkeen leveys pikseleinä (749 = koko otsikko mahtuu,
… = lyhenee), yläpalkki = korkeus. Sarake on keskustelun leveys.

| | 1280 auki (924) | 1280 kiinni (1228) | 1600 auki (1244) | 1600 kiinni (1548) | 1000 auki (704) | 1280 paneeli (359) | 390 |
|---|---|---|---|---|---|---|---|
| Nykyinen (Lukema) | 636… · 85 | 749 · 85 | 749 · 85 | 749 · 85 | 416… · 85 | 241… · 85 | 206 · 88 |
| 1 Yksi rivi | 289… · **59** | 562… · **59** | 578… · **59** | 749 · **59** | 416… · 85 (Lukema) | 241… · 85 | 206 · 88 |
| 2 Toiminnot | 636… · 85 | 749 · 85 | 749 · 85 | 749 · 85 | 416… · 85 (kuvakkeet) | 241… · 85 | 206 · 88 |
| 3 Sanat | 665… · 85 | 749 · 85 | 749 · 85 | 749 · 85 | 416… · 85 (Lukema) | 241… · 85 | 206 · 88 |

- Yhdessäkään suunnassa, tilassa tai ikkunassa (6 tilaa × 4 näkymää ensimmäisessä
  ajossa, lyhyt ja raskain tila 7 ikkunassa toisessa, Yö raskaimmassa) yläpalkin kohteet eivät mene
  päällekkäin, mikään ei leikkaudu yläpalkin reunaan eikä sivu vieritä
  sivuttain.
- Kapea (359 px) ja puhelin ovat kaikissa suunnissa tuotannon Lukema,
  samat luvut kuin Nykyisessä.
- Lyhyellä otsikolla ("Kyselyn yhteenveto") otsikko mahtuu kokonaan
  jokaisessa suunnassa ja ikkunassa.
- Suunta 2 ei muuta yläpalkin korkeutta eikä otsikon tilaa: toiminnot ovat
  lukemarivillä, joka on yhtä korkea kuin Lukemassa.
- Suunta 1 maksaa otsikon tilalla: 924 px:n sarakkeessa pitkä otsikko saa
  289 px (Lukemassa 636 px), koska lukemat ja painikkeet ovat samalla
  rivillä.
- Suunta 3 maksaa lukemarivin tilalla: 924 px:n sarakkeessa pitkä haaran nimi
  ja sanat lyhentävät työtilan ("asiakask…") ja mallin ("O… Medium").

## Suositus

**2 · Toiminnot esiin**, ja siihen 3:sta yksi pala: haaran nimi lukemarivillä
myös puhtaana, kun sarake on vähintään 760 px.

- Se vastaa suoraan siihen, mikä 920 px:n sarakkeessa tuntui väärältä: tilaa
  on, mutta Tiedot ja Selitä ovat ⋯:n takana ja lukemarivin oikea puolisko on
  tyhjä. Lokakuun päätös (`desktop-header-title-squeezed`) hylkäsi
  toimintojen piilottamisen työpöydällä juuri siksi, että tilaa on; 2 palauttaa
  sen periaatteen rikkomatta Lukemaa.
- Rakenne on joka leveydellä sama kaksi riviä, joten puhelin, kapea sarake,
  leveä sarake, testit (`header-lukema`, `header-geometry`) ja Selitä-kortit
  pysyvät yksinä. Rajat 520 ja 760 muuttavat vain sitä, onko toiminto
  valikossa, kuvake vai sana; mikään ei hyppää riviltä toiselle.
- Otsikon tila ei muutu Lukemasta (toiminnot ovat toisella rivillä).

Hinta: yläpalkki on edelleen kaksi riviä myös 1600 px:ssä. Jos korkeus on se,
mikä häiritsee, **1 · Yksi rivi** säästää sen, mutta tuo takaisin kaksi
erinäköistä yläpalkkia, ja ikkunan levittäminen tai sivupalkin sulkeminen
880 px:n kohdalla vaihtaa muotoa kesken työn (esimerkiksi 1000 px:n
ikkunassa sivupalkin avaus ja sulku: sarake 704 / noin 950 px). Pitkä otsikko
saa 924 px:n sarakkeessa yhdellä rivillä 289 px, Lukemassa 636 px. **3 · Lukema sanoin** kertoo eniten,
mutta tila sanoin toistaa sen, mitä kenttä ja rail jo näyttävät, ja pitkä
haaran nimi kilpailee työtilan kanssa; sen paras osa on haaran nimi
puhtaana, ja se sopii 2:een.

## Mitä näkymä olettaa hostilta

Ei mitään uutta. Kaikki on keksittyä (keskustelu, työtila, Git, konteksti
22 %, malli, paneeli). Suunnat käyttävät vain tietoja, jotka yläpalkilla jo
on: Git-yhteenveto (haara, muutokset, julkaisemattomat), mallin
ajattelutaso, agentin tila ja vuoron kesto sekä arkistointitoiminnon
saatavuus. Painikkeet muuttavat vain omaa tilaansa (Tiedot avaa tietokortin).

## Päätökset myöhempää tarkistusta varten

1. **Mitkä toiminnot ansaitsevat paikan (2).** Mikä: Selitä, Tiedot ja
   Arkistoi. Vaihtoehdot: myös Nimeä (otsikon painallus nimeää jo),
   tilannekatsaus tai uusi otsikko; tai vain Tiedot ja Selitä. Miksi:
   Tiedot ja Selitä ovat ne, joita tallenteen tilanne kaipasi, ja
   arkistointi on keskustelun tavallinen loppu. Harvinaiset (uusi otsikko,
   tilannekatsaus) jäävät valikkoon. Arkistoi on palautettavissa, joten se
   saa olla näkyvissä; tyhjässä keskustelussa sen paikalla olisi Sulje.
2. **Toiminnot lukemarivillä, ei otsikkorivillä (2).** Vaihtoehto:
   paneelipainikkeiden viereen ylärivillä. Miksi: yläriville lisätyt
   kuvakkeet syövät otsikon tilaa juuri pitkällä otsikolla, kun taas
   lukemarivin oikea pää on tyhjä kaikilla leveillä sarakkeilla.
3. **Rajat 880 (1) ja 760 (2, 3).** Mikä: kiinteät sarakkeen leveydet.
   Vaihtoehto: sisällön mittaus. Miksi: sama leveys antaa aina saman
   yläpalkin. 880 jättää pitkälle otsikolle yhdellä rivillä vielä noin
   kolmanneksen (289 px 924 px:n sarakkeessa) kaikkien lukemien ja Oppaan
   rinnalla; 760 on arvio leveydestä, jolla kolme sanaa (2) tai lukemat
   sanoin (3) mahtuvat toiselle riville; alle sen 2 näyttää kuvakkeet ja 3
   palaa Lukemaan. Rajat ovat arvioita; 1000 px:n ikkuna sivupalkki auki
   näyttää välimuodon (sarake 704 px).
4. **Suunta 1:ssä malli ei lyhene, työtila lyhenee.** Vaihtoehto: kumpikin
   lyhenee. Miksi: "Opu…" ei kerro mitään, työtilan alku kertoo.
5. **Suunta 3:ssa otsikon piste pois.** Vaihtoehto: piste ja sanat
   molemmat. Miksi: sama tila kahdesti samassa yläpalkissa on toistoa.
6. **Sivupalkki kiinni -ikkunassa rail on tuotannon kapea rail ilman
   keskustelulistaa.** Kierroksen yksinkertaistus; yläpalkkiin se ei
   vaikuta.

## Kysymys Jarille

Ehdotan seuraavaksi toteutusta suoraan ilman uutta kierrosta: **2 ·
Toiminnot esiin** (Selitä, Tiedot ja Arkistoi lukemarivin oikeaan päähän,
sanoin ≥ 760 px:n sarakkeessa, kuvakkeina 520–759 px, ⋯-valikossa kapeassa
ja puhelimessa) sekä haaran nimi Git-sirussa myös puhtaana ≥ 760 px:ssä.
Käykö näin, vai haluatko leveään ikkunaan yhden rivin (1), jolloin teen
toisen kierroksen, joka yhdistää 1:n ja 2:n?

## Tarkistukset

- `check-round.mjs` meni läpi: kaikki kolme suuntaa vaaleana ja tummana,
  1440 ja 390 px, jokaisen suunnan klikkauslista (Git, Opas, vuoro, pitkä
  otsikko, ⋯-valikot, Nykyinen), 84 kuvaa, ei konsolivirheitä eikä
  vaakavieritystä. Sen jälkeen suosituksen yksi lause muuttui; lopullinen
  rakennus ajettiin vielä suunnan 2 mittauksella (ei virheitä, ei
  päällekkäisyyksiä).
- Mittausajo (yllä) kävi kaikki suunnat ja Nykyisen läpi.
- `scripts/validate-project-view.py`, `issuectl doctor` ja prototyyppien
  `round-config`- ja `build-round`-testit menivät läpi.
- Tuotantokoodia ei muutettu, joten web- ja selaintestejä ei ajettu.

## Evidenssi

Gitin ulkopuolella `/var/tmp/agent-keep/proto-wide-header/`: `shots/`
(ensimmäinen ajo, koko sivu suunnittain ja kuudessa tilassa) ja
`shots-final/` (lopullinen sivu, lyhyt ja raskain tila, Päivä ja Yö);
`measure-all.txt` (ensimmäinen ajo, jossa suunnan 2 toimintopainikkeet
olivat vielä rivikokoisia ja yläpalkki 91 px) ja `measure-final.txt` /
`measure-final.json` (lopullinen: sarakkeen leveys, muoto, yläpalkin
korkeus, otsikon leveys, päällekkäisyydet ja leikkautumat jokaisessa
ikkunassa); `check/` ja `check.txt` (`check-round.mjs`).
