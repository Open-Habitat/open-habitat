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

---

# Kierros 2: kunkin toiminnon paikka · 13.12.2026

Kierros: `design-system/prototypes/rounds/2026-12-13-levea-otsake-2/`.
Rakennus repojuuresta:

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-13-levea-otsake-2
```

Tulos on `design-system/prototypes/dist/2026-12-13-levea-otsake-2/offline.html`.
Valitsimessa ovat **1 Tiheys**, **2 Katso/tee** ja **3 Vähin**; sivun
yläosassa on kaikkien kolmen jaon ja Nykyisen taulukko rinnakkain (näkyvä
korostettuna), jaon sääntö yhtenä lauseena ja suositus. Samat tilat kuin
kierroksessa 1 (Ehdotus/Nykyinen, Opas, Git puhdas/muutoksia, vuoro
odottaa/käynnissä, lyhyt/pitkä otsikko, ⋯-valikot auki, Päivä/Yö) vaihtuvat
kuudessa ikkunassa kerralla: 1280 sivupalkki auki (sarake 924 px), 1600
sivupalkki auki (1244), 1000 auki (704), 860 auki (564), 1280 paneeli auki
(359, kapea Lukema) ja 390 puhelin (Lukema).

## Kaikille yhteistä

Kierroksen 1 rajat: lukemarivin toiminnot ovat sanoja, kun sarake on
vähintään 760 px, 520–759 px pelkkiä kuvakkeita (nimi vihjeenä), alle 520 px
ja puhelimessa kaikki ⋯:ssa kuten Lukemassa nyt. Otsikon vieressä olevat
kuvakkeet ovat näkyvissä 520 px:stä. Haaran nimi on Git-sirussa vähintään
760 px:ssä myös puhtaana ("main"; muutoksin "kyselyn-yhteenveto ↑2 ●3").
Vuoron aikana Arkistoi on paikallaan, mutta pois käytöstä, ja syy
("Odota agentin vuoron päättymistä.") näkyy vihjeenä.

## Jaot

Kuvake = kuvake otsikon vieressä, Sana = sana lukemarivin oikeassa päässä
(520–759 px kuvakkeena), ⋯ = valikossa.

| Toiminto | Nykyinen | 1 · Tiheys | 2 · Katso/tee | 3 · Vähin |
|---|---|---|---|---|
| Opas (kun keskustelulla on opas) | Kuvake | Kuvake | Kuvake | Kuvake |
| Rinnakkain (editori) | Kuvake | Kuvake | Kuvake | Kuvake |
| Paneeli (pääte) | Kuvake | Kuvake | Kuvake | Kuvake |
| Selitä | ⋯ | ⋯ | Kuvake | ⋯ |
| Tiedot | ⋯ | Kuvake | Kuvake | Sana |
| Nimeä uudelleen (myös otsikon painallus) | ⋯ | ⋯ | ⋯ | ⋯ |
| Luo uusi otsikko | ⋯ | ⋯ | Sana | ⋯ |
| Tilannekatsaus | ⋯ | Sana | Sana | ⋯ |
| Arkistoi / Sulje / Palauta | ⋯ | Sana | Sana | Sana |

Säännöt, joilla tuleva toiminto saa paikkansa:

- **1 · Tiheys:** mitä painetaan monta kertaa saman keskustelun aikana, on
  kuvake otsikon vieressä; mitä tehdään kerran keskustelussa, on sana
  lukemarivillä; harvinainen on ⋯:ssa.
- **2 · Katso/tee:** mikä avaa jotain katsottavaa (paneelin, kortin tai
  tilan), on kuvake otsikon vieressä; mikä tekee keskustelulle jotain, on
  sana lukemarivillä; ⋯:ssa vain se, millä on jo toinen paikka.
- **3 · Vähin:** otsikon vieressä vain paneelit kuten Lukemassa;
  lukemarivillä vain keskustelun tiedot ja sen päättäminen; kaikki muu on
  ⋯:ssa.

## Mittaukset

Chromium, valmis sivu, pitkä otsikko ja Opas (otsikon tilan kannalta
raskain; Git ja vuoro eivät muuta otsikkoriviä). Luku on otsikon leveys
pikseleinä, 749 = koko otsikko mahtuu. Yläpalkki on joka jaossa ja
ikkunassa 85 px (puhelin 88 px), kuten Lukemassa.

| | 1280 auki (924) | 1600 auki (1244) | 1000 auki (704) | 860 auki (564) | paneeli (359) | 390 |
|---|---|---|---|---|---|---|
| 1 · Tiheys | 595 | 749 | 375 | 235 | 241 | 206 |
| 2 · Katso/tee | 554 | 749 | 334 | 194 | 241 | 206 |
| 3 · Vähin (= Nykyisen otsikkorivi) | 636 | 749 | 416 | 276 | 241 | 206 |

- Missään jaossa, tilassa (lyhyt; pitkä + Opas + muutoksia + vuoro; pitkä +
  Opas puhtaana) tai teemassa yläpalkin kohteet eivät mene päällekkäin,
  mikään ei leikkaudu yläpalkin reunaan eikä mikään kehys tai sivu vieritä
  sivuttain.
- Lukemarivin sanat mahtuvat 924 px:n sarakkeeseen kaikissa jaoissa
  työtilaa, haaran nimeä, rengasta tai mallia lyhentämättä.
- Jokainen toiminto maksaa otsikolle noin 41 px kuvakkeena otsikon
  vieressä; lukemarivin sanat eivät maksa otsikolle mitään.

## Suositus

**2 · Katso/tee.**

- Sen sääntö antaa tulevalle toiminnolle paikan ilman arviota
  käyttötiheydestä: uusi paneeli, kortti tai tila on kuvake otsikon
  vieressä, uusi teko keskustelulle on sana lukemarivillä. 1:n sääntö
  vaatii jokaisesta toiminnosta arvion, jota kukaan ei voi tarkistaa.
- Kaikki kierroksen toiminnot ovat yhden painalluksen päässä 520 px:n
  sarakkeesta alkaen, ja leveässä sarakkeessa ⋯:ssa on vain Nimeä
  uudelleen, jolla on jo otsikon painallus. Lukemarivin oikea pää, joka
  kierroksen 1 tilanteessa oli tyhjä, kantaa kolme tekoa.
- Tilannekatsaus on näkyvissä, kuten lokakuun päätös (aina yläpalkissa)
  edellyttää; 3 jättää sen ⋯:iin.

Hinta: otsikkorivillä on viisi kuvaketta Lukeman kolmen sijaan, joten pitkä
otsikko saa 924 px:n sarakkeessa 554 px (Lukemassa 636) ja 564 px:n
sarakkeessa 194 px (276). Lyhyt otsikko mahtuu kaikkialla. Jos tämä
painaa, 1 · Tiheys siirtää Selitän ⋯:iin ja Uuden otsikon ⋯:iin ja antaa
otsikolle 41 px takaisin; 3 · Vähin on pienin muutos Lukemaan.

## Päätökset myöhempää tarkistusta varten

1. **Nimeä uudelleen jää ⋯:iin kaikissa jaoissa.** Vaihtoehto: kynä
   otsikon vieressä. Miksi: otsikon painallus nimeää jo; toinen näkyvä
   paikka samalle teolle vie otsikon tilaa.
2. **Opas, Rinnakkain ja Paneeli pysyvät kuvakkeina otsikon vieressä
   kaikissa jaoissa.** Vaihtoehto: Opas sanaksi lukemariville. Miksi:
   Lukeman päätös; ne kaikki avaavat paneelin, ja tämä kierros koskee
   ⋯:ssa olleita.
3. **Arkistoi on vuoron aikana näkyvissä, pois käytöstä.** Vaihtoehto:
   piilossa vuoron ajan. Miksi: piilotus siirtäisi muita sanoja ja hyppisi
   jokaisen vuoron alussa ja lopussa; pois käytöstä näyttää syyn.
   Tyhjässä keskustelussa samalla paikalla on Sulje, arkistoidussa Palauta
   näkyviin.
4. **Sanojen järjestys:** Arkistoi aina oikeassa reunassa viimeisenä,
   muut taulukon järjestyksessä. Miksi: keskustelun päättävä teko on
   samassa paikassa joka jaossa ja erossa muista.
5. **Rajat 760 ja 520 kierrokselta 1 ilman muutosta.** Vaihtoehto:
   lukemarivin sanojen raja jaon mukaan (2:n kolme sanaa vaatisivat
   enemmän). Miksi: 924 px:ssä kaikki mahtuvat, ja sama raja kaikissa
   jaoissa pitää säännön yhtenä.
6. **Haaran nimen enimmäisleveys 18 em**, pidempi lyhenee. Miksi: pitkä
   haaran nimi ei saa syödä työtilan ja mallin tilaa.
7. **Selitä on 2:ssa painike, joka näkyy painettuna, kun tila on päällä.**
   Lukeman toteutuksessa toisto lopetti tilan; nykyinen tila päättyy
   Stopilla tai Escillä. Toteutuksessa kuvakkeen toinen painallus voi
   lopettaa tilan kuten Stop.

## Kysymys Jarille

Ehdotan seuraavaksi toteutusta ilman uutta kierrosta: **2 · Katso/tee**
(Tiedot ja Selitä kuvakkeina otsikon viereen paneelien rinnalle;
Tilannekatsaus, Uusi otsikko ja Arkistoi sanoina lukemarivin oikeaan päähän
≥ 760 px:ssä ja kuvakkeina 520–759 px:ssä; ⋯:iin leveässä sarakkeessa vain
Nimeä uudelleen; alle 520 px ja puhelimessa Lukema ennallaan) sekä haaran
nimi Git-sirussa myös puhtaana ≥ 760 px:ssä. Sopiiko tämä, vai otetaanko
1 · Tiheys (Selitä ja Uusi otsikko ⋯:iin, otsikolle enemmän tilaa)?

## Tarkistukset (kierros 2)

- `check-round.mjs` meni läpi: kaikki kolme jakoa vaaleana ja tummana,
  1440 ja 390 px, jokaisen jaon klikkauslista (Git, Opas, vuoro, pitkä
  otsikko, ⋯-valikot, Nykyinen), 84 kuvaa, ei konsolivirheitä.
- Mittausajo (yllä): kolme tilaa vaaleana kaikissa jaoissa ja raskain tila
  tummana, kuusi ikkunaa kussakin; ei virheitä, päällekkäisyyksiä,
  leikkautumia tai vaakavieritystä.
- Vuorovaikutuskoe 1280-kehyksessä: Tiedot avaa tietokortin jokaisessa
  jaossa, ja ⋯-valikossa on taulukon mukaiset rivit (1: Selitä, Nimeä, Uusi
  otsikko; 2: Nimeä; 3: Selitä, Nimeä, Uusi otsikko, Tilannekatsaus).
- Tuotantokoodia ei muutettu, joten web- ja selaintestejä ei ajettu.

## Evidenssi (kierros 2)

Gitin ulkopuolella `/var/tmp/agent-keep/proto-wide-header/round-2/`:
`shots/` (koko sivu jaoittain ja tiloittain, Päivä ja Yö), `measure.json`
(sarake, muoto, korkeus, otsikon leveys, päällekkäisyydet, leikkautumat
jokaisessa ikkunassa), `check/` ja `check.txt` (`check-round.mjs`).

---

# Kierros 3: toiminnot tärkeyden mukaan · 13.12.2026

Kierros: `design-system/prototypes/rounds/2026-12-13-levea-otsake-3/`.
Rakennus repojuuresta:

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-13-levea-otsake-3
```

Tulos on `design-system/prototypes/dist/2026-12-13-levea-otsake-3/offline.html`.
Valitsimessa ovat **1 Sanat**, **2 Otsikolla** ja **3 Tiivis**. Sivun
yläosassa on jokaisen suunnan ero yhdellä rivillä (näkyvä korostettuna),
näkyvän suunnan sääntö, kaikkien jakojen ja Nykyisen taulukko, leveydet ja
suositus. Ikkunat ja tilat ovat kierroksen 2 (1280 auki ~920 px, 1600 auki
~1250, 1000 auki ~700, 860 auki ~560, 1280 paneeli auki 360 ja 390
puhelin; Ehdotus/Nykyinen, Opas, Git puhdas/muutoksia, vuoro
odottaa/käynnissä, lyhyt/pitkä otsikko, ⋯-valikot auki, Päivä/Yö).

Lähtökohta on Jarin palaute kierrokseen 2: Arkistoi ja Selitä ovat
tärkeimmät ja helpoimmin saatavilla; Tiedot ja Paneeli (pääte, bash) ovat
satunnaisia, bash edistynyt. Tilannekatsaus-painiketta ei ole missään
suunnassa (katsaus tulee itsestään viestivirtaan, `proto-recap-in-stream`),
eikä Luo uusi otsikko -painiketta (ADR 0047). Ne on poistettu myös
Nykyisestä, jotta vertailu koskee vain jakoa. Esimerkkikeskustelu on nyt
kotiremontin tarjousvertailu ("Remonttitarjousten vertailu", haara
`tarjousvertailu`), jotta otsikkoa ei lue Habitatin ominaisuudeksi.

## Kaikille yhteistä

Kierrosten 1 ja 2 rajat: lukemarivin toiminnot sanoina vähintään 760 px:n
sarakkeessa ja pelkkinä kuvakkeina 520–759 px:ssä (nimi vihjeenä).
Puhelin on kaikissa suunnissa tuotannon Lukema. Haaran nimi Git-sirussa
vähintään 760 px:ssä myös puhtaana. Vuoron aikana Arkistoi on paikallaan
mutta pois käytöstä, ja syy ("Odota agentin vuoron päättymistä.") näkyy
vihjeenä samalla tavalla kuin sivupalkin arkistointipainikkeessa. Arkistoi
on aina uloimpana, Selitä sen vieressä.

## Suunnat

Akseli: **missä muodossa tärkeimmät ovat yhden painalluksen päässä.**

| Toiminto | Nykyinen | 1 · Sanat | 2 · Otsikolla | 3 · Tiivis |
|---|---|---|---|---|
| Arkistoi / Sulje | ⋯ | Sana | Kuvake | Kuvake |
| Selitä | ⋯ | Sana | Kuvake | Kuvake |
| Tiedot | ⋯ | Kuvake | Sana | ⋯ |
| Paneeli (pääte, bash) | Kuvake | Kuvake | ⋯ | ⋯ |
| Opas (kun keskustelulla on opas) | Kuvake | Kuvake | Kuvake | Kuvake |
| Rinnakkain (editori) | Kuvake | Kuvake | Kuvake | ⋯ |
| Nimeä uudelleen (myös otsikon painallus) | ⋯ | ⋯ | ⋯ | ⋯ |

Kuvake = kuvake otsikon vieressä, Sana = sana lukemarivin oikeassa päässä
(520–759 px kuvakkeena), ⋯ = valikossa.

- **1 · Sanat.** Sääntö: tärkein toiminto on sana (sen tunnistaa lukematta
  kuvaketta), satunnainen on kuvake otsikon vieressä, ja ⋯:ssa on vain se,
  millä on jo toinen paikka. Alle 520 px Lukema, kaikki ⋯:ssa kuten nyt.
- **2 · Otsikolla.** Sääntö: tärkein toiminto on kuvake otsikon vieressä,
  satunnainen tieto on sana lukemarivillä, ja edistynyt on ⋯:ssa. Paneeli
  siirtyy ⋯:iin, koska bash on edistynyt. Alle 520 px Lukema.
- **3 · Tiivis.** Sääntö: näkyvissä on vain tärkein, kuvakkeena otsikon
  vieressä joka työpöytäleveydellä; kaikki muu on ⋯:ssa. Rinnakkain
  siirtyy ⋯:iin, koska se on paneelin avaaja kuten Paneeli ja tiivein
  muoto pitää näkyvissä vain tärkeimmät. Tämä suunta ei käytä 520 px:n
  rajaa: sama yläpalkki on myös paneelin kaventamassa 360 px:n
  sarakkeessa (Opas siellä ⋯:ssa kuten nyt). Lukemarivillä ei ole
  toimintoja.

Opas pysyy kaikissa suunnissa ennallaan: se näkyy vain, kun keskustelulla
on opas, eikä vie tilaa muulloin.

## Mittaukset

Chromium, valmis sivu. Luku on otsikon leveys pikseleinä pitkällä
otsikolla ja Oppaalla (otsikkorivin raskain tila; Git ja vuoro eivät muuta
otsikkoriviä), 773 = koko otsikko mahtuu. Yläpalkki on joka suunnassa ja
ikkunassa 85 px (puhelin 88 px), kuten Lukemassa.

| | 1280 auki (924) | 1600 auki (1244) | 1000 auki (704) | 860 auki (564) | paneeli (359) | 390 |
|---|---|---|---|---|---|---|
| Nykyinen (Lukema) | 636 | 773 | 416 | 276 | 241 | 206 |
| 1 · Sanat | 595 | 773 | 375 | 235 | 241 (Lukema) | 206 |
| 2 · Otsikolla | 595 | 773 | 375 | 235 | 241 (Lukema) | 206 |
| 3 · Tiivis | 636 | 773 | 416 | 276 | **159** | 206 |

- Missään suunnassa, tilassa (lyhyt; pitkä + Opas + muutoksia + vuoro;
  pitkä + Opas puhtaana) tai teemassa yläpalkin kohteet eivät mene
  päällekkäin, mikään ei leikkaudu yläpalkin reunaan eikä mikään kehys tai
  sivu vieritä sivuttain. Lyhyt otsikko (201 px) mahtuu kaikkialla.
- 1 ja 2 maksavat otsikolle saman, 41 px Lukemaa vähemmän: kummassakin on
  otsikon vieressä yksi kuvake enemmän (1: Rinnakkain, Paneeli, Tiedot;
  2: Rinnakkain, Selitä, Arkistoi).
- 3 antaa leveissä sarakkeissa otsikolle saman tilan kuin Lukema (kaksi
  kuvaketta otsikon vieressä, kuten Lukeman Rinnakkain ja Paneeli), mutta
  360 px:n sarakkeessa 82 px vähemmän (159 / 241), koska Selitä ja Arkistoi
  ovat siellä näkyvissä.
- 1:n sanat "Selitä" ja "Arkistoi" mahtuvat 924 px:n sarakkeen
  lukemariville työtilaa, haaraa, rengasta tai mallia lyhentämättä.

## Suositus

**1 · Sanat.**

- Arkistoi ja Selitä ovat ainoat sanat koko yläpalkissa. Sanan löytää
  lukemalla, ja sana on isompi kohde kuin kuvake, joten tärkeimmät ovat
  aidosti helpoimmin saatavilla eivätkä yksi kuvake viiden joukossa.
- Arkistoi on erillään otsikkorivin paneelikuvakkeista. 2:ssa ja 3:ssa
  arkistointikuvake on Oppaan, Rinnakkaisen ja ⋯:n vieressä, missä sen voi
  painaa paneelin avaajan sijaan; arkistointi on palautettavissa, mutta
  vie keskustelun pois näkyvistä.
- Tiedot ja Paneeli ovat yhden painalluksen päässä kuvakkeina; mikään
  kierroksen toiminto ei ole leveässä sarakkeessa ⋯:ssa nimeämistä
  lukuun ottamatta, jolla on otsikon painallus.
- Rakenne on kierroksen 1 valinta sellaisenaan: toiminnot lukemarivin
  oikeassa päässä, rajat 760 ja 520 muuttavat vain muotoa.

Hinta: 520–759 px:ssä sanat ovat kuvakkeita, ja alle 520 px (paneeli auki)
Arkistoi ja Selitä ovat ⋯:ssa kuten nyt. Otsikko saa 41 px Lukemaa
vähemmän. **2 · Otsikolla** sopii, jos tärkeimpien halutaan olevan joka
leveydellä samassa kohdassa otsikon vieressä ja bash halutaan pois
näkyvistä; **3 · Tiivis** on rauhallisin ja ainoa, jossa tärkeimmät ovat
yhden painalluksen päässä myös paneelin rinnalla, mutta Rinnakkain,
Paneeli ja Tiedot ovat aina ⋯:ssa ja kapea otsikko saa vain 159 px.

## Päätökset myöhempää tarkistusta varten

1. **Puhelin pysyy Lukemana kaikissa suunnissa.** Vaihtoehto: 3:n
   Selitä ja Arkistoi myös puhelimen otsikkoriville. Miksi: puhelimen
   yläpalkki on oma tuotantokomponenttinsa (otsikko ja lukemapainike), ja
   kierroksen 1 sopimus piti kapean ja puhelimen ennallaan; 3 näyttää jo
   kapean työpöytäsarakkeen hinnan (159 px), puhelimessa otsikkoa olisi
   vielä vähemmän.
2. **3 ei käytä 520 px:n rajaa.** Vaihtoehto: 3 kapeassa Lukemana kuten
   1 ja 2. Miksi: tiiviin muodon kaksi kuvaketta mahtuvat kapeaankin
   sarakkeeseen, ja se on tämän suunnan ero: tärkeimmät yhden painalluksen
   päässä myös paneelin rinnalla.
3. **Rinnakkain ⋯:iin vain 3:ssa.** Vaihtoehto: Rinnakkain näkyvissä
   myös 3:ssa. Miksi: tiivein muoto näyttää vain tärkeimmät; 1 ja 2
   pitävät sen ennallaan, koska niillä ei ole syytä siirtää sitä.
4. **Arkistoi uloimpana, Selitä sen vieressä.** Miksi: keskustelun
   päättävä teko on samassa kohdassa joka suunnassa (rivin tai
   kuvakeryhmän oikea pää), kuten kierroksessa 2.
5. **Vuoron aikana Arkistoi pois käytöstä, syy vihjeenä** sivupalkin
   arkistointipainikkeen tapaan (`isDisabled`, syy työkaluvihjeenä).
   Vaihtoehto: piilossa vuoron ajan. Miksi: piilotus siirtäisi viereisiä
   painikkeita jokaisen vuoron alussa ja lopussa.
6. **Selitä on painike, joka näkyy painettuna tilan ollessa päällä**,
   kuten kierroksessa 2. Toteutuksessa toinen painallus voi lopettaa tilan
   kuten Stop.
7. **Nykyisestä on poistettu Uusi otsikko ja Tilannekatsaus**, jotta se
   vastaa tilannetta ADR 0047:n ja kierroksen 2 palautteen jälkeen.

## Kysymys Jarille

Ehdotan seuraavaksi toteutusta ilman uutta kierrosta: **1 · Sanat**
(Selitä ja Arkistoi sanoina lukemarivin oikeaan päähän ≥ 760 px:n
sarakkeessa ja kuvakkeina 520–759 px:ssä; Tiedot kuvakkeena otsikon
viereen Oppaan, Rinnakkaisen ja Paneelin rinnalle; ⋯:iin leveässä
sarakkeessa vain Nimeä uudelleen; Tilannekatsaus- ja Uusi otsikko
-painikkeet pois; alle 520 px ja puhelimessa Lukema ennallaan) sekä haaran
nimi Git-sirussa myös puhtaana ≥ 760 px:ssä. Sopiiko tämä, vai otetaanko
2 (tärkeimmät kuvakkeina otsikon vieressä, Paneeli ⋯:iin) tai 3 (vain
tärkeimmät näkyvissä, myös paneelin rinnalla)?

## Tarkistukset (kierros 3)

- `check-round.mjs` meni läpi: kaikki kolme suuntaa vaaleana ja tummana,
  1440 ja 390 px, jokaisen suunnan klikkauslista (Git, Opas, vuoro, pitkä
  otsikko, ⋯-valikot, Nykyinen), 84 kuvaa, ei konsolivirheitä.
- Mittausajo (yllä): kolme tilaa vaaleana kaikissa suunnissa, raskain tila
  tummana ja Nykyinen raskaimmassa tilassa, kuusi ikkunaa kussakin; ei
  virheitä, päällekkäisyyksiä, leikkautumia tai vaakavieritystä. Sen
  jälkeen muuttui vain paneelin hintasarakkeen leveys (ei yläpalkkia).
- Vuorovaikutuskoe 1280-, 1000- ja 360-sarakkeessa: näkyvät painikkeet ja
  ⋯-valikon rivit ovat taulukon mukaiset joka suunnassa (1: ⋯:ssa vain
  Nimeä; 2: Pääte ja Nimeä; 3: Rinnakkain, Pääte, Tiedot ja Nimeä myös
  360 px:ssä), ja Tiedot avaa tietokortin sekä kuvakkeena että sanana.
- Vuoron aikana Arkistoi on pois käytöstä ja sen vihje on "Odota agentin
  vuoron päättymistä." jokaisessa suunnassa 1280- ja 1000-sarakkeessa ja
  3:ssa myös 360 px:ssä.
- `scripts/validate-project-view.py`, `issuectl doctor` ja prototyyppien
  `round-config`- ja `build-round`-testit menivät läpi.
- Tuotantokoodia ei muutettu, joten web- ja selaintestejä ei ajettu.

## Evidenssi (kierros 3)

Gitin ulkopuolella `/var/tmp/agent-keep/proto-wide-header/round-3/`:
`shots/` (koko sivu suunnittain ja tiloittain, Päivä ja Yö, sekä Nykyinen),
`measure.json` ja `measure-now.json` (sarake, muoto, korkeus, otsikon
leveys, päällekkäisyydet, leikkautumat jokaisessa ikkunassa), `check/` ja
`check.txt` (`check-round.mjs`) sekä mittaus- ja koeskriptit
(`measure.mjs`, `measure-now.mjs`, `probe.mjs`, `tip.mjs`).
