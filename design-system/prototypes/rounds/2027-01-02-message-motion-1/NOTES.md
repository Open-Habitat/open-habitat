# Viesti liikkeessä, kirjoittamisesta vastaukseen

Viisi hetkeä yhtenä sarjana: **3** lähetys, **4** Pysäytä, **5** liite, **6** kortti ja **7** valmis. Numerot ovat kartoituksen (`2027-01-02-motion-1`). Suunta vastaa kysymykseen, mistä uusi asia tulee, ja pitää vastauksen kaikissa viidessä.

- **1 Kentästä** (rohkea): kenttä on kaiken lähde. Kentän oma reunus irtoaa viestiksi, Pysäytä irtoaa Lähetä-painikkeesta, liite ja kortti nousevat kentän takaa, ja valmis valuu vuoron viivaa pitkin takaisin kenttään.
- **2 Laskeutuu**: asiat lasketaan pöydälle. Lyhyt pudotus, varjo katoaa kosketuksessa, ei matkaa.
- **3 Kirjoittuu**: kohdistin kirjoittaa tilan, ja rivit siirtyvät kuin paperi koneessa.
- **4 Paikallaan**: vain hyppy tasoittuu, uusi häivähtää paikalleen.
- **Nykyinen** on vertailutila, ei suunta.

## Suositus: 1-1-2-2-3

**Oma lähtee kentästä, saapuva laskeutuu, sana kirjoittuu.** Lähetys ja Pysäytä suunnasta 1, liite ja kortti suunnasta 2, valmis suunnasta 3.

Jokainen liike kertoo silloin totta siitä, mistä asia tuli. Viesti oli jo kentässä, joten se saa lähteä siitä. Pysäytä on saman painikkeen toinen puoli. Kuvan ja kortin tuo joku muu, joten ne lasketaan eteen. "Vastaus valmis" on sana eikä esine.

Yhtenäinen suunta 1 on komein kerran katsottuna. Sen valo ja kentän kehä syttyisivät kuitenkin joka vastauksesta, kymmeniä kertoja päivässä, ja vetäisivät katseen kenttään silloin, kun pitäisi lukea vastausta. Jos yksi suunta pitää valita sellaisenaan, ottaisin 2:n. Suunta 4 on halvin, ja se on hyvä ensimmäinen askel myös muille, koska tilan tekeminen on kaikissa sama osa.

## Ajat

Millisekunteja; "a + b" on viive ja kesto. Lähde on `pace.ts`.

| Hetki | 1 Kentästä | 2 Laskeutuu | 3 Kirjoittuu | 4 Paikallaan |
| --- | --- | --- | --- | --- |
| Keskustelu tekee tilaa | 440 | 220 | 130, neljä askelta | 200 |
| 3 Viesti | 440; nimi 300 + 160 | 130 + 340 | 150 + 90–360 pituuden mukaan | 110 + 140 |
| 3 Uusi tyhjä kenttä | 260 | heti | heti | heti |
| 3 Työn rivi | 180 + 300 | 270 + 280 | 260 + 180 | 150 + 140 |
| 4 Pysäytä tulee / lähtee | 380 / 260 | 280 / 160 | 330 / 200 | 120 / 100 |
| 4 Ohjausvalinta | 170 + 220 | 160 + 240 | 330 | 110 + 120 |
| 5 Liite tulee / lähtee | 440 / 300 | 40 + 300 / 150 | 50 + 240 / 140 | 140 / 100 |
| 6 Kortti | 440 | 60 + 400 | 60 + 260; tiedot 360 + 160 | 180 |
| 6 Kortin kuvake | 240 + 260 | 300 + 240 | 540 | kortin mukana |
| 7 Sana | 60 + 240 | 70 + 120 | 300 + 260 | 160 |
| 7 Väkänen | 200 + 300 | 120 + 320 | 580 + 180 | 160 |
| 7 Muu | valo 520, kehä 430 + 620 | – | vanha pyyhitään 150 | – |

Käyrät: saapuu ja tekee tilaa `cubic-bezier(.22,.7,.25,1)`, pudotus `cubic-bezier(.45,0,.35,1)`, painike `cubic-bezier(.5,0,.2,1)`.

## Mikä pitää kaikissa

- Mikään ei odota liikettä. Kenttä on tyhjä ja painikkeet lopullisilla paikoillaan heti. Toinen viesti, Pysäytä heti lähetyksen jälkeen ja vastaus viestin ollessa matkalla toimivat, ja seuraava liike alkaa siitä, mikä näkyy.
- Ylempää luettava rivi ei liiku. Liike tehdään vain, kun lukija seuraa keskustelun loppua.
- Liikkuva viesti on oikea teksti omilla rivinvaihdoillaan. Pitkästä luonnoksesta näkyy kentässä loppu ja viestissä alku, joten ne vaihtuvat toisikseen matkalla.
- Liikkuvat kopiot on piilotettu ruudunlukijalta ja painalluksilta. Kohdistus pysyy kentässä.
- Liike pois: kaikki on heti paikallaan, ei edes häivytystä.
- Vain `transform`, `translate`, `opacity` ja `clip-path` liikkuvat. Poikkeus on suunnan 1 lähtevä reunus, jonka pinnan väri vaihtuu matkalla. Asettelu luetaan kerran muutosta kohti.

## Rakentaminen

Työmäärä kuten kartoituksessa: **S** muutama tunti, **M** noin päivä, **L** useita päiviä testeineen.

Kaikkien pohja on tilan tekeminen: keskustelun rivit mitataan ennen ja jälkeen ja siirretään muunnoksena, kuten `RailStateMotion.tsx` tekee sivupalkissa. Se kuuluu `Conversation.tsx`:n ja keskustelun lopun seurannan viereen. **M**, ja se tehdään kerran.

| Hetki | 1 | 2 | 3 | 4 | Missä |
| --- | --- | --- | --- | --- | --- |
| 3 Lähetys | L | S | M | S | `composer/Composer.tsx`, `BrowserConversation.tsx`, `Conversation.tsx` |
| 4 Pysäytä | M | S | S | S | `composer/Composer.tsx` |
| 5 Liite | S | S | S | S | `AttachmentChips.tsx` |
| 6 Kortti | S | S | M | S | `OfferCard.tsx`, vain elävässä vuorossa |
| 7 Valmis | M | M | M | S | `AgentTurn.tsx` |

Suositus on noin viikko agentin työtä: pohja M, lähetys L, Pysäytä M, liite S, kortti S ja valmis M. Pohja ja suunta 2 ensin, lähetys viimeisenä.

Prototyyppi löysi viisi kohtaa, jotka rikkoutuvat myös tuotteessa, jos niitä ei hoideta:

- `useRowFit` mittaa kentän alariviä `scrollWidth`illä. Vielä liukuva nappi näyttää liian leveältä, rivi vaihtuu kuvakkeiksi eikä palaa. Mitataan ilman muunnoksia.
- `OfferCard` mittaa kuvakkeidensa tilan `getBoundingClientRect`illä. Laskeutuva kortti on silloin 5 % suurempi, ja siitä jää 2 px liian korkea.
- `scrollHeight` kasvaa, kun jokin liukuu alhaalta. Lopun seuranta käyttää asettelun loppua, muuten keskustelu vierii yli ja takaisin.
- Lähetetyn kuvan koko pitää tietää heti. Muuten tilaa tehdään liian vähän, ja viesti peittää hetken edellisen vastauksen.
- Uuden paikan saanut teksti kopioidaan murto-osan tarkalla leveydellä. Pyöristetty leveys rivittää sen matkalla toisin.

## Ideoita muihin kolmeentoista

- **1 Uusi rivi sivupalkkiin**: laskeutuu kuten kortti, samat ajat.
- **2 Arkistointi**: rivi nostetaan pöydältä, eli laskeutuminen takaperin 150 ms; palautus laskee sen takaisin.
- **8 Työrivit auki**: paperin syöttö, 130 ms neljässä askeleessa, on nopea ja sopii työkalurivien luonteeseen.
- **9 Kysymys**: kysymys laskeutuu, mutta oma vastaus lähtee vastauskentästä kuten viesti.
- **10 Taustatyö**: merkki irtoaa siitä rivistä, joka työn aloitti, samalla kaulalla kuin Pysäytä.
- **11 Sivupaneeli**: avoin kortti nousee hieman pöydältä, kun sen paneeli on auki. Kortti ja paneeli kuuluvat silloin yhteen ilman 11b:n lentoa.
- **12 Valikko ja ikkuna**: valikko irtoaa painikkeestaan, ikkuna laskeutuu.
- **13 Yhteys katkeaa**: tila kirjoitetaan ja pyyhitään, koska se on sana. Näkymän ei tarvitse väistyä.
- **14 Ensimmäinen viesti**: sama lähtö kentästä; nimi kirjoittuu listaan. Lähetyksen kopio kannattaa rakentaa niin, että se kestää reitin vaihdon.
- **15 Palvelu yhdistyy**: kuittaukset leimataan kuten suunnan 2 väkänen.
- **16 Kaksiosainen valinta**: kaula puoliskojen välillä matkan ajan.
- **17 ja 18 Puhelimen pinnat**: ennallaan. Reunasta tuleva pinta kertoo jo paikkansa.
- Suunnan 1 valo viivaa pitkin sopisi harvinaiseen hetkeen, esimerkiksi pitkän työn valmistumiseen, kun ikkuna on ollut taustalla.

## Kokeileminen

```
node design-system/prototypes/build-round.mjs rounds/2027-01-02-message-motion-1
node design-system/prototypes/check-round.mjs rounds/2027-01-02-message-motion-1 --out <hakemisto>
node design-system/prototypes/rounds/2027-01-02-message-motion-1/check-view.mjs design-system/prototypes/dist/2027-01-02-message-motion-1/offline.html [--slow 6]
```

Kenttä on oikea: kirjoita, liitä tai pudota kuva, lähetä ja pysäytä. Yläreunan numerot toistavat hetken, valikko niiden vieressä ottaa hetken toisesta suunnasta ja **¼×** hidastaa viimeksi toistetun. Rivi "Yhdistelmä 1-1-2-2-3" on koko valinta hetkien 3–7 järjestyksessä. Säädöissä ovat leveys, teema, puhelimen näppäimistö, pitkä vastaus, 20 riviä ja liike pois.

Osoite `?mix=11223&at=typed&w=390&theme=dark&keyboard=1&reduce=1&long=1` avaa saman tilan. Kutsuina: `messageMotion.mix("11223")`, `.play(3 | 4 | 5 | 6 | 7 | "all", nopeus)`, `.show({mix, at, w, theme, …})`, `.send()`, `.stop()`, `.attach()`, `.remove()`, `.card()`, `.ready()`, `.state()`; `.hold()` ja `.step(ms)` ajavat liikettä käsin. Paikat `at`: `start`, `typed`, `twenty`, `working`, `queue`, `card`, `reply`, `done`.

Agentti on sijainen ja sisältö keksittyä. Oletin, että Pysäytä-painikkeen jälkeen jonossa oleva viesti lähtee seuraavaksi; kierros ei ehdota siihen muutosta.
