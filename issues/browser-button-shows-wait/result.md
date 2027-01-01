# Miten odotus tavoittaa toista keskustelua lukevan?

## Toteutettu: pysyvä lippu

Selain odottaa -lippu näkyy reunassa, pyytäneen keskustelun rivillä ja luettavan keskustelun otsikossa. Puhelimessa reunan valikkoa ei tarvitse avata. Reuna ja otsikko avaavat odottavan sivun vaihtamatta keskustelua; rivi avaa myös pyytäneen keskustelun. Katsominen ei ota ohjausta, eikä pyynnön saapuminen avaa paneelia tai vie kohdistusta. Lippu ei näytä pyynnön tekstiä tai sivun otsikkoa. Ohjaus ja odotus ovat eri merkkejä.

Selainpalvelu kertoo pyytäneen keskustelun tunnisteen myös uuteen välilehteen ja sivun latauksen jälkeen. Tämä korjaa @amazingly-charming-amountin saman syyn: aiemmin pyytäneen keskustelun pystyi päättelemään vain tässä välilehdessä luetuista työkaluviesteistä. Keskustelun ulkopuolelta tehty pyyntö ei saa keskusteluriviä.

Ennen toinen pyyntö korvasi ensimmäisen ääneti. Nyt toinen pyyntö torjutaan ja alkuperäinen jää paikalleen. Jonoa ei ole. Odotus näkyy tuoreesta selaintilasta: ohjauksen ottaminen vie lipun, ja Valmis, pyynnön poisto tai kohteen sulkeminen päättää odotuksen. Pyytäneen agentin onnistunut selaintoiminto päättää odotuksen, kun se jatkaa työtä sivulla; pelkkä tarkastelu ei sitä päätä. Jos agentti jatkaa vain keskustelussa, sen on peruttava pyyntö. Vahvistamattomassa yhteystilassa lippua ei näytetä.

**Näyttö:** Kohdennetut Go-, sopimus-, tyyppi- ja kielikatalogitarkistukset sekä 286 Vitest-testiä läpäisty. Playwright kokeili näppäimistöavausta, luonnoksen ja kohdistuksen säilymistä, uudelleenlatausta, toista välilehteä, jaetun keskustelun vierasta, ohjausta ja pyynnön poistumista. Saman pyynnön paluu yhteyskatkosta ei tee uutta tilailmoitusta. Aidon Chromen ja Xvnc:n testi varmisti, että katsominen tuo oikean välilehden eteen muuttamatta ohjausta. Tarkistin kuvat leveyksillä 390, 760, 900 ja 1280 px vaaleassa ja tummassa teemassa sekä erikseen lupapyynnön ja osoitetun paikan rinnalla. Synteettiset kuvat ovat hakemistossa `/var/tmp/agent-keep/browser-flag/`.

Astra-katselmuksessa löytyneet näppäinpainalluksen välitysvirhe ja tarkastelun ennenaikainen kuittaus korjattiin. Oikealla ruudunlukijalla tai asennetussa palvelussa ei tehty koetta. Koputus jätettiin tarkoituksella seuraavaan muutokseen.

## Päivityksen yli auki jäänyt selain ja vanheneva pyyntö

Selainta ei tarvitse sulkea päivityksen takia. Kun vanha selainprosessi ei tunne uutta muotoa, pyyntö ja sen tavallinen peruutus toimivat kuten ennenkin, mutta pyyntöä ei yhdistetä keskusteluriviin. Katselu avautuu ottamatta ohjausta; vanha prosessi ei osaa nostaa pyydettyä välilehteä eteen. Tiettyyn pyyntötunnisteeseen rajattu peruutus ei tee vanhassa selaimessa mitään: vanha prosessi ei anna tunnisteita, eikä peruutus saa poistaa jotakin muuta pyyntöä. Virheellinen pyyntö hylätään edelleen.

Uudessa selainprosessissa pyyntö vanhenee 30 minuutissa, vaikka keskustelu olisi sillä välin arkistoitu, poistettu tai pysäytetty tai agentti olisi päättänyt vuoronsa. Päättynyt vuoro ei yksin peru pyyntöä: agentti voi päättää vuoronsa pyydettyään kirjautumista. Samaa pyyntöä toistamalla ei saa lisäaikaa. Ennen vanhenemista toinen agentti saa `browser_request_pending`-vastauksen: selaimessa on jo avoin pyyntö. Jos sitä ei enää tarvita, käyttäjä voi ottaa ohjauksen ja painaa **Valmis**; pyyntöä ei tarvitse lähteä etsimään arkistoidusta keskustelusta. Vanhenemisen jälkeen lippu katoaa tilan päivittyessä ja toinen agentti voi pyytää uudelleen. Jonoa ei ole. Vanha selainprosessi toimii elinkaarensa loppuun entiseen tapaan: uusi pyyntö voi korvata edellisen.

**Näyttö:** Edeltävän version tiukka JSON-lukija toisti ennen korjausta sekä kirjautumispyynnön 400-virheen että puuttuvan katselukuittauksen. Kohdennetut Go-testit varmistivat vanhan ja uuden prosessin erot sekä sen, että virheellinen pyyntö pysyy 400-virheenä. Kellolla ohjattu testi varmisti lipun katoamisen, seuraavan pyynnön onnistumisen myös ilman välissä tehtyä tilakyselyä ja sen, ettei myöhäinen peruutus poista uutta pyyntöä. Aidolla Chromella ja Xvnc:llä varmistettiin pyydetyn välilehden avaaminen ottamatta ohjausta uudessa prosessissa; asennettua palvelua ei päivitetty kokeessa.

## Kierros 2: miten valittu lippu koputtaa?

[Kokeilu, tarkat liikkeet ja video-ohjaus](../../design-system/prototypes/rounds/2027-01-01-browser-wait-2/NOTES.md). Kirjoita viestiä ja paina **Toista**. Katso sama uudelleen **Hitaasti ¼×**. Paina **Toinen pyyntö** ja vertaa samaa tilannetta puhelimessa. **Pelkkä lippu** näyttää kierroksen 1 valinnan, **Liike pois** ohittaa myös sen saapumisliikkeen.

**Ikkuna** heilauttaa kuvakkeita yhdessä, **Reuna** kopauttaa koko lippua, **Viesti** kulkee reunasta rivin kautta otsikkoon ja **Lähellä** liikuttaa vain lähintä sinistä viivaa. Valitaanko **Ikkuna**? Siinä sanat eivät liiku ja myös puhelimen ainoa kuvake koputtaa kahdesti. Mikään suunta ei muistuta ajan perusteella. Kahden samanaikaisen pyynnön tiedot ovat edelleen esimerkkejä. Kierros ei muuta tuotetta.

`build-round.mjs` ja `check-round.mjs` läpäisty (108 kuvaa). `check-view.mjs` kokeili neljää suuntaa Habitatin hiekkalaatikossa vaaleana ja tummana leveyksillä 390, 760, 900, 1280 ja 1920 px. Tarkistin myös liikkeen kuvasarjoista. Testi vertaa lukutilan ja kirjoituskentän sijaintia ennen pyyntöä ja sen jälkeen sekä kokeilee kohdistusta, luonnoksen säilymistä, toistoa, ohjausta, vähennettyä liikettä ja kahden pyynnön kulkua. Kuvat ja HTML: `/var/tmp/agent-keep/browser-button-shows-wait/round-2/`. Viisi kohdennettua Vitest-tiedostoa (296 testiä) ja `scripts/test-web-fast.sh` (3274 testiä sekä UI-viite, tyylit ja tyypit) läpäisty.

## Kierros 1: valittu Lippu

[Kierros 1: kokeilu, toteutuksen ehdot ja videon ohjaus](../../design-system/prototypes/rounds/2027-01-01-browser-wait-1/NOTES.md). Valitse **Ennen pyyntöä**, aloita viesti ja paina **Pyyntö saapuu**. Avaa sininen painike, ota ohjaus, kirjaudu ja paina **Valmis**. Kokeile seuraavaksi kahta odottajaa 390 ja 900 pikselin leveydellä. **Nykyinen** on vertailutila. Näppäimet 1–3 vaihtavat suuntaa, R aloittaa tilanteen alusta.

1. **Koputus** liikuttaa vain painiketta. Sen voi ohittaa katseellaan leveällä näytöllä.
2. **Pyyntö** avaa tehtävän sanoiksi painikkeeseen. Se vie lisätilaa ja edellyttää turvallista lyhyttä tekstiä.
3. **Lippu** toistaa saman merkin reunassa, keskustelurivillä ja otsikossa. Se vie otsikkotilaa, mutta löytyy myös silloin, kun käyttäjä ei nähnyt liikettä tai reuna on piilossa.

**Valitaanko Lippu?** Suosittelen sitä, koska se näyttää sekä mistä pyyntö tuli että mistä siihen pääsee nykyistä keskustelua sulkematta. Liike lakkaa kaikissa suunnissa alle sekunnissa. Katsominen ei kuittaa odotusta.

Kierros ei muuta tuotetta. Nykyinen palvelin kertoo yhden pyynnön ja sen ikkunan. Kahden samanaikaisen pyynnön kohdistus ja poistuminen on mallinnettu, ei toteutettu. Valinta ja tuotantotyö ovat avoinna.

## Tarkistus

`node design-system/prototypes/build-round.mjs rounds/2027-01-01-browser-wait-1` rakentaa yhden tiedoston. `check-round.mjs` tarkistaa valitsimen ja ohjauksen palautuksen. Kierroksen `check-view.mjs` kokeilee myös Habitatin eristettyä kehystä sisältöpolitiikkoineen, molempia teemoja, leveyksiä 390, 760, 900, 1280 ja 1920 px, keskeneräistä viestiä, näppäimistöä, vähennettyä liikettä ja kahden pyynnön kulkua. Esimerkkikuvat ja vastaava HTML: `/var/tmp/agent-keep/browser-button-shows-wait/round-1/`.

UI-viite sekä seitsemän kohdennettua Vitest-tiedostoa (314 testiä, mukana kielikatalogit) läpäisivät tarkistukset. `scripts/test-web-fast.sh`: tyylit ja tyypit kunnossa, 3254/3257 testiä läpi. Kolme vuodenvaihteen päivämääräoletusta on kirjattu erikseen: @web-tests-calendar-year.
