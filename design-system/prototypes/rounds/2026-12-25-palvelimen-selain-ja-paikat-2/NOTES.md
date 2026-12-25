# Paikat sivupalkissa ja selaimen pyytäminen · kierros 2

Issue `server-browser-hard-to-find`. Akseli: **miten kaikki paikat pitävät
nimensä, kun sivupalkki on täynnä**, keskenään tasavertaisina. Kierros 1 nosti
selaimen muiden yli, ja ylläpitäjän mukaan paikat ovat yhtä tärkeitä.

Paikat ovat Etusivu, Tuotokset, Ajastukset, Palvelimen selain, Agentin
käytössä ja Haku. Selaimella on kierroksen 1 nimi ja ikkunan kuva.

## Miksi nimet katoavat nyt

`railAllocation.ts` jakaa korkeuden: ensin keskustelut ja työtilat, sitten
paikat. Kymmenellä keskustelulla paikoille jää 34 pikselin kuvakerivi. Kun
tilaa on, samat paikat ovat ruutuja tai rivejä, joten myös niiden muoto
vaihtuu. Luettelot saavat tilansa ensin myös tässä kierroksessa.

## Suunnat

Luvut on laskettu ruudulta 1280 pikselin levyisessä ikkunassa. Sivupalkissa on
10 keskustelua ja 4 työtilaa. Rivi lasketaan, kun se näkyy kokonaan.

| | 1 Kaksi riviä | 2 Oma reuna | 3 Omat valinnat | Nyt |
| --- | --- | --- | --- | --- |
| Nimet näkyvissä | kaikki 6 | kaikki 6 | 2 ja *Muut paikat 4* | ei yhtään |
| Paikkojen korkeus luettelojen yllä | 64 px | 0 px | 34 px | 34 px |
| Keskusteluja, ikkuna 800 px | 8 | 10 | 10 | 10 |
| Keskusteluja, ikkuna 680 px | 5 | 7 | 6 | 6 |
| Sama ison plussan kanssa, 800 / 680 px | 7 / 3 | 9 / 5 | 8 / 4 | 8 / 4 |
| Sivupalkin leveys | 356 px | 364 px, josta luetteloille 284 | 356 px | 356 px |
| Ikkuna 1100 × 680: keskusteluja | 4, paikat kolmella rivillä | 7, sivupalkki 68 px leveämpi | 5, paikat kahdella rivillä | 6 |
| Kapea palkki | kuvakkeet, 52 px | samat nimet, 80 px | kuvakkeet, 52 px | kuvakkeet ilman selainta, 52 px |

**1 Kaksi riviä.** Sama järjestys ja muoto joka korkeudella; vain rivit
kasvavat 30 pikselistä 46:een. Oikea, jos sivupalkin leveyteen ei saa koskea.
Maksaa 30 px. Tavallisena aamuna se vie kaksi keskustelua, koska yhden rivin
lisäksi luettelon reunaan tulee *Hiljaiset*-merkki. Nimet mahtuvat kahdelle
riville juuri ja juuri. Kapeammassa ikkunassa ja kielissä, joissa nimet ovat
pidempiä, rivejä on kolme. Kapeassa palkissa nimet katoavat.

**2 Oma reuna.** Paikat eivät kilpaile luetteloiden kanssa korkeudesta, joten
luettelot saavat 43 px lisää. Paikat ovat samassa kohdassa joka korkeudella ja
myös silloin, kun palkki on kapea. Maksaa leveyttä: luetteloille jää 284 px
nykyisen 356:n sijaan, ja pitkät otsikot katkeavat aiemmin. Alle noin
1170 pikselin ikkunassa keskustelu kapenee enintään 68 px. Kapea palkki on
28 px leveämpi.

**3 Omat valinnat.** Ihminen valitsee, mitkä paikat ovat esillä (*Pidä
esillä*). Kaksi valintaa ei maksa riviäkään, kolmas vie toisen rivin. Tämä ei
täytä toivetta tasavertaisuudesta: neljä paikkaa on yhden painalluksen
takana, ja ensimmäiset kaksi valitaan ihmisen puolesta. Valinta on myös uusi
tallennettava asetus. En antaisi paikkojen vaihtua itsestään käytön mukaan,
koska silloin ne katoaisivat taas huomaamatta.

Puhelimen valikossa jokaisella paikalla on jo rivi ja nimi. Suunnat 1–3 ovat
siellä samat, ja keskustelut alkavat samasta kohdasta kuin nyt (338 px,
mitattu).

## Suositus

**Suunta 2.** Se on ainoa, jossa kaikki kuusi nimeä näkyvät aina, eikä se vie
luetteloilta yhtään riviä. Maksu on otsikoiden leveydessä. Se kannattaa katsoa
omilla, pitkillä otsikoilla ennen toteutusta.

## Iso plus

*Iso plus* näyttää suunnat yhdessä kierroksen `2026-12-25-ensisilmays-1`
plussan kanssa. Valinnat eivät sulje toisiaan pois. Plus vie luetteloiden
yltä 53 px kaikissa suunnissa. Siinä kierroksessa selain on plussan vieressä;
jos molemmat valitaan, plus saa oman rivinsä ja selain on muiden paikkojen
joukossa. Puhelimessa plus on oikeassa yläkulmassa.

## Agentilta pyytäminen

Ihminen kirjoittaa *avaa selain näkyviin*. Agentti vastaa yhdellä rivillä, ja
vastauksessa on aina sama kortti: *Palvelimen selain* ja *Näytä*. Jos ihminen
katsoo yhä samaa keskustelua, Habitat painaa napin hänen puolestaan.

| Tilanne | Mitä tapahtuu |
| --- | --- |
| Katsot keskustelua | Selain aukeaa viereen. Kortissa lukee *näkyvissä vieressä*. |
| Siirryit muualle | Mikään ei aukea, ei myöskään palatessa. Keskustelu nousee kohtaan Sinun vuorosi, ja vastauksessa on *Näytä*. |
| Luet myöhemmin puhelimella | Vastauksessa on *Näytä*. |
| Selain oli kiinni | Agentti käynnistää sen ja sanoo niin. Sitten kuten yllä. |
| Ylläpitäjä on estänyt | Agentti kertoo syyn. Korttia ei ole, eikä selainta ole paikkojen joukossa. |

Puhelimessa selain peittää keskustelun. Siksi se ei aukea itsestään, jos
ihminen on jo alkanut kirjoittaa seuraavaa viestiä.

Agentti ei voi tietää, katsooko ihminen yhä. Sen sanat valitaan niin, että ne
pätevät molemmissa tapauksissa: *Tässä on selain*, ei *Avasin selaimen
viereen*.

### Pienin lisäys

Agentti osaa nyt käynnistää selaimen (`agent browser start`) ja pyytää ihmistä
hoitamaan ikkunan (`agent browser request`). Näyttämistä varten puuttuu:

1. Yksi agentin komento, esimerkiksi `agent browser show`. Se käynnistää
   selaimen tarvittaessa ja liittää kortin meneillään olevaan vastaukseen. Se
   ei anna ohjausta kenellekään eikä kerro agentille, mitä ihminen katsoo.
2. Tieto kortista keskustelun mukana selaimelle, jotta se näkyy myös myöhemmin
   ja toisella laitteella.
3. Sääntö ihmisen selaimessa: avaa itsestään vain, kun viesti lähti tästä
   välilehdestä, vuoro on yhä sama ja keskustelu on näkyvissä. Kerran vuorossa.

Palvelin voi varmistaa, että vuoro alkoi ihmisen viestistä eikä ajastuksesta,
herätyksestä tai toisesta agentista. Se ei voi varmistaa, että ihminen pyysi
juuri selainta. Sen kertoo agentin ohje, ja jos agentti erehtyy, ihmisen eteen
aukeaa hänen oma selaimensa, jonka voi sulkea.

### Muut paikat

Suosittelen itsestään avautumista vain selaimelle, koska se tulee keskustelun
viereen. Muut paikat ovat sivuja, jotka veisivät ihmisen pois keskustelusta.
Niille riittää sama kortti ja *Avaa*: kokeile *avaa Ajastukset*. Muut paikat
voi lisätä myöhemmin samaan komentoon.

## Mitä ylläpitäjän pitää päättää

1. Suunta: 1, 2 vai 3?
2. Jos 2: saako luetteloiden leveys pudota 284 pikseliin?
3. Vaihtuuko *Oma selain* nimeksi *Palvelimen selain* kaikkialla, ja osoittimen
   kuva ikkunaksi? Osoitin on aiempi päätös (`rail-icons-tuotokset-oma-selain`).
4. Saako agentti tuoda selaimen näkyviin yllä olevilla ehdoilla? Se on agentille
   uusi kyky, joten se tarvitsee päätöksen ennen toteutusta.
5. Riittääkö muille paikoille kortti, joka ei aukea itsestään?

## Mikä on tuotannosta

Kuori, sivupalkin luettelot ja niiden korkeuden sääntö, yläpalkki, keskustelu,
kenttä ja selaimen kehys ovat tuotannon osia. *Nyt* on nykyinen sivupalkki
sellaisenaan. Omia ovat suuntien 1–3 paikat, plus, vastauksen kortti,
tilinappi, piirretty verkkosivu ja agentin vastaukset, jotka valitaan
muutamasta sanasta. Haku ja plus vain kertovat, mitä ne tekisivät.
Ikkunan korkeus on hetken mukainen (800, 680 tai 1100 px), joten matalalla
näytöllä näyttämö vierii. Sisältö on keksittyä.

## Rakentaminen ja tarkistus

```sh
round=rounds/2026-12-25-palvelimen-selain-ja-paikat-2
cd design-system/prototypes
node build-round.mjs "$round"
export PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright
node check-round.mjs "$round" --out <kuvahakemisto>
node "$round/check-view.mjs" dist/${round#rounds/}/offline.html <toinen hakemisto>
```

`check-view.mjs` avaa sivun eristetyssä kehyksessä Habitatin
sisältökäytännöllä, vaaleana ja tummana, 1280 ja 390 pikselin levyisenä. Se
käy hetket ja pyynnön tilanteet joka suunnassa ja painaa jokaista ohjainta.
