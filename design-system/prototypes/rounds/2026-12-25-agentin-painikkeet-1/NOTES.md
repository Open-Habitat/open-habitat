# Agentin tarjoamat painikkeet · kierros 1

Issue `agent-offered-buttons`. Akseli: **mitä painallus tekee**. Muu näyttö on
nykyinen.

## Missä painike on parempi kuin sana

Kävin läpi yksitoista hetkeä tavallisesta työstä agentin kanssa. Painike
voittaa viestin, kun kaikki kolme pätevät: sama teko toistuu, ihminen itse
tietää milloin, ja tuloksen ymmärtää ilman agenttia. Kertateossa painike ei
säästä mitään, koska agentti olisi voinut tehdä sen saman tien.

| Hetki | Ratkaisu | Miksi |
| --- | --- | --- |
| Sama tarkistus jokaisen oman muutoksen jälkeen | **Jää** | Toistuu kymmeniä kertoja illassa. Viesti maksaa joka kerta agentin vuoron ja odotuksen. |
| Esikatselupalvelin päälle ja pois | **Jää** | Sillä on tila, jonka haluaa nähdä ja sammuttaa. Keskustelussa tila katoaa viestien sekaan. |
| Vie tämä versio testisivulle tai julki | **Jää** | Toistuu samanlaisena. Tarvitsee kuitenkin kysymyksen ennen ajoa. |
| Tämän hetken luvut (vapaat paikat) | **Jää**, jos lukuja tarvitsee satunnaisesti | Säännölliseen tarpeeseen sopii ajastus. |
| Sama teko eri arvolla (toinen sivu, toinen ryhmän koko) | **Jää** | Yksi painike ei riitä, tarvitaan kenttä. Tästä syntyy suunta 3. |
| Avaa sivu, josta puhutaan | Pois | Linkki tekee sen jo. |
| Kirjaudu sivustolle | Pois | Palvelimen selaimella on oma pyyntönsä. |
| Valitse tiedostoista tai vaihtoehdoista | Pois | Agentin kysymys vastausvaihtoehtoineen tekee sen. |
| Kumoa äskeinen | Pois | Keskustelun palautus ja viesti riittävät. Kumoava painike on väärässä heti, kun tiedostot muuttuvat uudelleen. |
| "Jatka" tai "tee seuraava" | Pois | Kertateko. Vastaus on yhtä lyhyt. |
| Sama tarkistus joka aamu | Pois | Ajastus tekee sen ilman painajaa. |

Jäljelle jäävät hetket ovat lähes kaikki sellaisia, joissa **ihminen tekee itse
työtä agentin vieressä**. Jos ihminen antaa kaiken työn agentille, painikkeita
ei juuri tarvita. Tämä on oma arvioni; käyttäjiltä sitä ei ole kysytty.

## Suunnat

| Suunta | Mitä painallus tekee | Milloin oikea | Mitä maksaa |
| --- | --- | --- | --- |
| **1 Viesti** | Lähettää viestin. Painikkeessa lukee koko viesti, joten nimi ei voi luvata muuta kuin tapahtuu. Vain uusimman vastauksen painikkeet näkyvät. | Teko tarvitsee harkintaa, tai tilanne on voinut muuttua. Agentti korjaa itse, jos jokin on siirtynyt. | Joka painallus on agentin vuoro: odotus ja kiintiö. Säästää vain kirjoittamisen. Painike katoaa seuraavaan vastaukseen, joten viikon päästä sitä ei ole. |
| **2 Skripti** | Ajaa työtilassa olevan skriptin heti. Habitat sanoo, mitä skripti saa tehdä, ja estää muun. Tulos tulee painikkeen alle. | Sama tarkistus toistuu. Toimii myös, kun agentti on suljettu. | Uusi ajotapa ja rajaus palvelimeen. Skripti vanhenee, kun tiedostot muuttuvat. Agentti ei näe tulosta, ennen kuin sen lähettää. |
| **3 Työkalu** | Kortti, jossa on kenttä, valinta ja painikkeet. Ajaa samoja rajattuja skriptejä kuin suunta 2. Pysyy kentän yllä. | Sama teko toistuu eri arvoilla, tai työssä on monta tekoa. | Kaikki suunnan 2 hinta sekä lomakkeen kuvauskieli, jota agentin pitää osata ja meidän ylläpitää. Vie kentän yltä tilaa. |

## Miksi nimeen ei tarvitse luottaa

Agentti kirjoittaa nimen, mutta silmäkuvakkeen tai maapallon rivi on
Habitatin. Rajoja on kaksi:

- **Saa vain lukea tätä työtilaa.** Yksi painallus ajaa. Jos nimi valehtelee,
  pahin seuraus on väärä tulos.
- **Saa muuttaa tiedostoja ja käyttää verkkoa.** Jokainen painallus näyttää
  ensin komennot. Siihen kuuluvat julkaisu, maksavat kutsut ja poistot, koska
  Habitat ei pysty erottamaan niitä muista muutoksista.

Raja on lupaus vain, jos palvelin todella estää muun. **Pelkkä agentin
ilmoitus rajasta olisi huonompi kuin ei mitään**, koska se näyttäisi
Habitatin takaamalta. Suuntia 2 ja 3 ei siksi pidä tehdä ilman estoa.

Peruuta tulee samaan kohtaan, jossa painike oli. Kaksi nopeaa painallusta ei
siis koskaan julkaise mitään.

## Samat hetket

- **Työssä, valmis, kaatui, pysäytetty.** Ajettu tarkoittaa vain, että skripti
  pääsi loppuun. Se ei sano, että kaikki on kunnossa; sen kertoo tuloste.
  Kaatuminen on eri asia kuin löytynyt vika.
- **Kahdesti.** Käynnissä olevaa ei voi käynnistää toiseen kertaan. Pysäytys on
  eri painike. Suunnassa 1 painike häviää, kun viesti on lähtenyt.
- **Huomenna.** Viestin voi lähettää, ja agentti lukee tiedostot sellaisina kuin
  ne ovat. Skripti toimii ilman agenttia, tulos kertoo aikansa, ja rivi sanoo,
  jos skriptiä on muutettu. Uusi versio ei saa enempää kuin vanha, koska raja
  on Habitatin eikä skriptin. Esikatselu voi olla sammunut.
- **Julkaisu.** Suunta 1 vie viestin kenttään, ja ihminen lähettää sen. Suunta 2
  näyttää komennot. Suunta 3 näyttää ensin muuttuvat tiedostot, sitten
  komennot. Muutosluettelo on agentin skriptin tulos, ei Habitatin toteama.
- **Viikon päästä.** Suunnassa 1 ei kerry mitään. Suunnissa 2 ja 3 ne ovat
  kentän yllä ja kuuluvat työtilaan, koska skriptitkin ovat siellä. Roskakori
  poistaa painikkeen mutta jättää skriptin, ja poiston voi palauttaa. Jos
  skripti on kadonnut, painike sanoo sen.
- **Jaettu.** Suunnassa 1 kutsuttu lähettää viestin omissa nimissään, ja nykyiset
  oikeudet pätevät. Suunnissa 2 ja 3 kutsuttu näkee tuloksen muttei voi
  painaa, koska ajo tapahtuisi omistajan käyttäjänä. Skriptiä hänelle ei
  näytetä.

## Suositus

**Suunta 1 nyt, suunta 2 vasta, jos sille löytyy toistuva käyttö. Suuntaa 3 en
tekisi.**

Suunta 1 ei tarvitse uutta valtaa eikä turvarajaa. Se on pieni, ja sillä näkee,
mitä ihmiset oikeasti painavat uudelleen. Se on kuitenkin vaatimaton: se
säästää kirjoittamista, ei odottamista. Jos siitä ei ole iloa, koko
ominaisuutta ei kannata rakentaa.

Suunta 2 on se, joka tekee jotain uutta. Sen arvo riippuu siitä, painaako
kukaan samaa painiketta kymmeniä kertoja. Suunnan 3 kentät ovat mukavia, mutta
agentti voi tehdä kaksi painiketta yhden valinnan sijaan.

**Pienin hyödyllinen ensiversio:** agentti voi liittää vastaukseensa enintään
kolme valmista viestiä. Painikkeessa lukee koko viesti. Painallus lähettää sen
tai vie sen kenttään, jos agentti pyytää sitä. Vain uusimmassa vastauksessa.

**Jos suunta 2 tehdään, sen ensiversio** on yksi raja, *saa vain lukea tätä
työtilaa*: ei verkkoa, ei kirjoittamista, ei esikatselua eikä julkaisua. Se
kattaa tarkistukset ja luvut ja jättää vaikeimmat kysymykset pois.

## Mikä olisi uutta valtaa tai turvapäätös

- **Suunta 1:** ei uutta valtaa. Agentin kirjoittama teksti lähtee kuitenkin
  ihmisen nimissä, joten koko viestin on näyttävä eikä sitä saa katkaista.
  Agentti päättää, meneekö viesti kenttään vai lähteekö se heti; Habitat ei
  tiedä, mikä on vaarallista. Agentti lukee viestin ja voi vielä kysyä.
- **Suunnat 2 ja 3:** daemon ajaisi komennon selaimen pyynnöstä ilman agentin
  vuoroa. Skripti ajetaan ihmisen omana käyttäjänä, joten uutta pääsyä ei
  synny, mutta uusi tapa käynnistää syntyy.
- **Rajaus** on uusi turvamekanismi. En löytänyt repositoriosta valmista tapaa
  ajaa komentoa ilman verkkoa ja kirjoitusoikeutta. Keino pitää valita ja
  todistaa erikseen (esimerkiksi Linuxin Landlock). Myös lukeminen on
  rajattava työtilaan, jottei tuloste näytä avaimia muualta.
- **Skripti kutsuu muuta.** Näkyvä skripti voi ajaa toisen tiedoston, jota
  ihminen ei näe. Vain luku -rajassa se ei haittaa. Muussa ajossa komentojen
  näyttäminen ei ole täysi tae, ja siksi mukana on Kysy agentilta.
- **Verkosta haettavat luvut** kysyisivät joka kerta, koska hakua ja
  lähettämistä ei voi erottaa. "Älä kysy enää" olisi oma päätöksensä.
- **Tulos jaetussa keskustelussa** on uutta tietoa kutsutuille. Se vaatii oman
  luvan omistajan tapahtumista kutsutulle näytettävien joukkoon.
- **Tallennus.** Painikkeen nimi, tiedosto ja raja pitää säilyttää jossain.
  Raja ei saa olla tiedostossa, jota agentti muokkaa. Se olisi uusi tallenne.

## Mitä ylläpitäjän pitää päättää

1. Jatketaanko lainkaan, ja jos jatketaan, tehdäänkö suunta 1 ensin?
2. Saako selaimen painallus joskus ajaa komennon ilman agenttia? Jos ei,
   suunnat 2 ja 3 jäävät pois.
3. Jos saa: riittääkö alkuun pelkkä luku, vai pitääkö julkaisun olla mukana?
4. Kuuluvatko painikkeet työtilaan, kuten tässä, vai keskusteluun?

## Mikä on tuotannosta

Tuotannon osia ovat kuori, sivupalkki, yläpalkki, viestit, kenttä, painikkeet,
kortit, kentät, valitsimet ja tulostelaatikko. Kierroksen omia ovat
viestipainike, ajon tila, rajarivi, vahvistus ja kentän yllä oleva kokoelma.
Mitään ei oikeasti ajeta. Jaettu-hetki näyttää kutsutun viestit ja kortit, mutta
kuori ja kenttä ovat omistajan näkymästä. Linkit eivät johda mihinkään.
Puhelinkuva leveällä näytöllä ei ole upotettu sivu: tuotannon mediakyselyihin
vastataan 390 × 844 -näytön mukaan. Sisältö on keksittyä.

## Rakentaminen ja tarkistus

```sh
round=rounds/2026-12-25-agentin-painikkeet-1
cd design-system/prototypes
node build-round.mjs "$round"
export PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright
node check-round.mjs "$round" --out <kuvahakemisto>
node "$round/check-view.mjs" dist/${round#rounds/}/offline.html <toinen hakemisto>
```

`check-view.mjs` avaa sivun eristetyssä kehyksessä Habitatin
sisältökäytännöllä, vaaleana ja tummana, 1280 ja 390 pikselin levyisenä. Se
kulkee jokaisen suunnan tarinat ja painaa jokaista ohjainta joka hetkessä.
