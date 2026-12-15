# Signal: monta keskustelua kerralla · 15.12.2026

Issue `signal-chat-picker-numbers-no-names`. Valittu **Rivillä**
(`rounds/2026-12-15-signal-nimihaku-snt8gg`, suunta 1) pysyy ennallaan:
kymmenen viimeisintä, haku, A–Ö pyynnöstä, sirut, yksi yksityisyysrivi,
lisärivi vain samannimisillä ja nimettömillä, ja myöhässä tuleva
synkronointi, joka nimeää rivit paikallaan. Tämä kierros lisää vain sen,
miten monta keskustelua valitaan kerralla.

Akseli: **kuinka paljon yksi painallus saa valita**.

- **1 · Kaikki listatut**: painike *Valitse kaikki listatut…* avaa
  yhteenvedon (montako, montako pelkkää numeroa, samannimiset, montako ilman
  havaittua aikaa, ryhmät jäävät pois, listan 128 rivin raja) ja vasta
  *Valitse 121* rastii ne.
- **2 · Aikarajaus**: lista rajataan havaitun viestiajan mukaan: *Kaikki*,
  *7 päivää*, *30 päivää*, *Ei havaittua aikaa*, jokaisessa määrä. Yhtään
  erävalintaa ei ole; jokainen keskustelu rastitaan itse.
- **3 · Kaikki osumat**: sama rajaus ja haku määräävät joukon. Rivi kertoo
  joukon sanoin ja lukuina (*7 päivää: 9 valittavaa keskustelua, 2 pelkällä
  numerolla · samannimisiä: Aino Esimerkki ×2*), ja *Valitse nämä 9* rastii
  juuri ne. Ilman rajausta painiketta ei ole.

Sama kaikissa:

- Erävalinta on kopio sen hetken keskusteluista, ei sääntö. Kun lista
  muuttuu (uusi keskustelu, uusi nimi, uusi viesti), mitään ei valita
  lisää. Erän rivi sanoo *Tämän jälkeen rajaukseen sopii 1 uusi: … Ei
  valittu* ja tarjoaa painikkeen *Valitse myös se*.
- Erä pysyy näkyvissä: *Kumoa* poistaa vain erän tuomat valinnat (aiemmat
  omat pysyvät), ja pois jätetyt näkyvät yliviivattuina siruina, joista ne
  saa takaisin. Rivillä on merkki *jätetty pois*.
- Rajaus tai haku ei poista valintoja: *2 valittua ei näy tässä
  rajauksessa. Ne pysyvät valittuina.* Sirut näyttävät aina kaikki valitut;
  yli kuusi taittuu muotoon *ja 114 muuta*.
- Mitään ei anneta ennen Tallennaa, jonka teksti kertoo määrän. Tallennettu
  kortti sanoo *Uusia ei lisätä itsestään.*

Suositus: **2 · Aikarajaus**. Valinta antaa agentille luvan lukea ja
lähettää viestejä henkilön nimissä, joten yksi painallus 121 keskusteluun,
joista 13 on tunnistamattomia numeroita, on väärän kokoinen teko (1). Aika
taas on tiedossa vain osasta: fixtuurissa 96 keskustelulla 121:stä ei ole
havaittua aikaa, ja juuri linkitettynä 119:llä. *Valitse kaikki 30 päivän
osumat* (3) näyttää siksi kattavammalta kuin on. Rajauksena sama tieto
auttaa löytämään eikä väitä mitään. Jos erävalinta halutaan, 3 on parempi
kuin 1, koska joukko on pieni, nimetty ja luettavissa ennen painallusta.

## Mitä näkymä olettaa hostilta

Fixtuuri noudattaa sitä, mitä `internal/secrets/signal_adapter_linux.go`
antaa: enintään 128 riviä, suorat keskustelut ennen ryhmiä, ja
`last_activity` vain niistä viesteistä, jotka käynnissä oleva adapteri on
itse nähnyt. Ryhmillä aikaa ei ole. Puuttuva aika on *ei havaittua
viestiaikaa*, ei koskaan «hiljainen» tai «vanha».

- Aikarajaus lasketaan selaimessa `last_activity`sta: 7 päivää on 7 × 24 h
  taaksepäin. Päivämäärissä näkyy kellonaika, jotta rajan näkee (*8.12. klo
  11.00* on mukana, *8.12. klo 8.00* ei).
- Teksti *9.11. alkaen* olettaa, että host kertoo, mistä asti havaintoja
  on. Nykyinen adapteri pitää ajat muistissa, joten uudelleenkäynnistys
  nollaa ne; silloin oikea teksti on käynnistyshetki eikä linkityspäivä.
  Tilanne *juuri linkitetty* näyttää tämän: 2 havaittua, 119 ilman aikaa.
- Numero, nimen lähde ja Signal-profiilin nimi ovat Rivillä-kierroksen
  oletuksia; ne eivät muutu.
- Avoin lista ei järjesty uudelleen. Synkronoinnin tuoma uusi keskustelu
  tulee A–Ö-listaan, hakuun ja rajauksiin merkillä *uusi*.
- Erävalinnan «tämän jälkeen sopii» lasketaan selaimessa avoimen dialogin
  aikana. Tallennettu valinta on pelkkä tunnisteiden lista, eikä host
  tarvitse sääntöä tai ajastusta.

## Sivu ja rakentaminen

Yläpalkissa suuntien rivit ja suositus; alla työpöydän Asetukset
dialogeineen ja puhelinkehys samasta suunnasta (puhelinleveydellä dialogi
täyttää sivun). Katkoviivaiset painikkeet simuloivat kirjoittamista,
puhelimen synkronointia (1,4 s viive: kaksi nimeä, yksi uusi keskustelu ja
yksi uusi viesti) ja tilannetta (*linkitetty 9.11.* / *juuri linkitetty*).
Kaikki on keksittyä: 127 keskustelua, joista 6 ryhmää, kaksi Aino
Esimerkkiä ja kaksi Matti Esimerkkiä (toisella ei aikaa), ajat molemmin
puolin 7 ja 30 päivän rajaa. Numerot ovat peitettyjä ja alkavat
olemattomalla `+358 00`. Ei verkkoa, puhelinta, linkitystä eikä lähetystä.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-15-signal-valinnat-m8kh66
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1500 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-15-signal-valinnat-m8kh66 --out <kuvahakemisto>
```
