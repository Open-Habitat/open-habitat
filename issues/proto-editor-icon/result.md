# Editorin kuvake · kierros 3 (12.12.2026)

## Lyhyesti Jarille

Jarin vastaus kierrokseen 2: kärki tunnistetaan vain, kun sitä pitää käsi, ja Kursori-muunnelmia halutaan lisää. Kierros 3 piirtää kolme kättä ja kuusi uutta Kursoria. Valitsimessa ovat perheet **1 Käsi**, **2 Kursori** ja **3 Kaikki** (yhdeksän piirrosta). Jokaisessa kuvake on oikeissa paikoissaan (keskustelun otsake pääteen vieressä kiinni ja auki, Avaa editorissa -painike, asetusten rivi) päivänä ja yönä, koossa 16/20/24 px naapureiden (pääte, tiedosto, kansio, mallin merkki) vieressä sekä suurennettuna. Vertailussa ovat aina nykyinen, kierroksen 1 Kursori ja kierroksen 2 N3.

| # | Piirros | Mitä näkyy |
| --- | --- | --- |
| H1 Nyrkki ja kärki | täytetty nyrkki, neljä rystystä, kynä lähtee viistoon vasemmalle alas, kärjessä rako | selkein käsi: lukee kädeksi, joka kirjoittaa, 20 ja 24 px:ssä; 16 px:ssä rystyset häviävät |
| H2 Nyrkki ja viiva | pienempi nyrkki, kärjen alla musteviiva | viiva sanoo kirjoittamisen mutta sulaa 16 px:ssä |
| H3 Ääriviivakäsi | sama käsi ääriviivana, kärki täytetty | kevyempi, perheen viivalla; sormiraot sulavat 16 px:ssä |
| K4 I-palkki | pelkkä I-palkki | yksinkertaisin, mutta sanoo tekstin kohdan, ei editoria |
| K5 Lisäysmerkki | kolme riviä ja ^ viimeisen alla | lukee pienenä, mutta merkki on ohut |
| K6 Tekstikenttä | kehys, lyhyt teksti ja kursori | muistuttaa päätettä (kehys) |
| K7 Pitkä kursori | neljä eripituista riviä, iso paksu kursori | kierroksen 1 Kursori painavampana |
| K8 Keskirivi | kolme pitkää riviä, I-palkki keskimmäisellä | tiheä 16 px:ssä |
| K9 Lohkokursori | kolme ohutta riviä, täytetty lohko | lähellä päätteen kursoria |

**Suositus: H1 Nyrkki ja kärki.** Kynä lukee kynäksi, kun sitä pitää nyrkki, ja täytetty siluetti erottuu päätteestä ja tiedostosta (arvioitu silmällä koko- ja naapurivertailusta, ei mitattu). Rehellinen raja: 16 px:ssä kuvake on tumma nyrkin muotoinen läikkä ja kärki; rystyset eivät erotu. Hinta: perheen ääriviivakuvakkeiden joukossa täytetty ja painava, ja yksi uusi piirros `Icon.tsx`:n `editor`-merkinnässä (maski sormiraoille ja kärjen raolle), ei uutta kuvakenimeä. Varasuunta: K7 Pitkä kursori. K4–K6 eivät paranna kierroksen 1 Kursoria.

Sivu: `design-system/prototypes/rounds/2026-12-12-editorin-ikoni-3/`, rakennettu
`design-system/prototypes/dist/2026-12-12-editorin-ikoni-3/offline.html`
(`node design-system/prototypes/build-round.mjs rounds/2026-12-12-editorin-ikoni-3`; ei versionhallinnassa).
Yksi tiedosto, ei kehyksiä, ei navigointia, ei verkkopyyntöjä. Päivä ja Yö ovat aina rinnakkain. Tarkistettu `check-round.mjs`:llä (28 kuvaa, ei konsolivirheitä) ja omilla kuvilla leveyksillä 1600, 1280, 1000 ja 390 (ei vaakavieritystä). Kuvat: `/var/tmp/agent-keep/proto-editor-icon/r3/`.

## Mitä näkymä olettaa hostilta

Ei mitään.

## Kysymykset Jarille

1. H1 (suositus), H2, H3, jokin Kursori (K7 varasuunta) vai kierroksen 1 Kursori sellaisenaan?
2. Käykö painava täytetty nyrkki otsakkeen kuvakkeeksi, vai onko perheen kevyt ääriviiva tärkeämpi (silloin Kursori)?
3. Kierroksen 1 kysymys 3 on yhä auki: haluatko editorille paikan railiin tai kuvakkeen paneelin välilehteen?

## Päätökset myöhempää tarkistusta varten (kierros 3)

- **Kolme kättä, ei neljää.** Neljäs yritys (peukalo kynän päällä) oli sekava 16 px:ssä ja jätettiin pois.
- **Käsi on etunäkymän nyrkki, ei sivulta piirretty kynäote.** Vaihtoehto: peukalo ja etusormi kynän ympärillä; ne eivät erotu pienessä koossa, nyrkki erottuu.
- **Kursorit numeroitu K4–K9** jatkamaan kierroksen 2 K1–K3:a; K1–K3 eivät ole mukana, koska ne eivät parantaneet Kursoria.
- **Valitsimessa perheet 1 Käsi, 2 Kursori ja 3 Kaikki**, kuten kierroksella 2. Vertailurivit: nykyinen, kierroksen 1 Kursori ja N3.
- **Rakennuksessa käytettiin päätyöpuun `web/node_modules`-hakemistoa symlinkkinä** (ei versionhallinnassa; poistettu ennen commitia).

# Editorin kuvake · kierros 2 (12.12.2026)

## Lyhyesti Jarille

Jarin vastaus kierrokseen 1: Kynänkärki on hyvä idea mutta piirros epäonnistui, Kursori on hyvä ja varasuunta. Kierros 2 piirtää molemmat uudestaan: neljä kärkeä, kolme Kursori-muunnelmaa ja kaksi yhdistelmää. Valitsimessa ovat perheet **1 Kärki**, **2 Kursori**, **3 Yhdistelmä** ja **4 Kaikki** (yhdeksän piirrosta samassa vertailussa). Jokaisessa perheessä kuvake on oikeissa paikoissaan (keskustelun otsake pääteen vieressä kiinni ja auki, Avaa editorissa -painike, asetusten rivi) päivänä ja yönä, koossa 16/20/24 px naapureiden (pääte, tiedosto, kansio, mallin merkki) vieressä sekä suurennettuna. Vertailussa ovat aina nykyinen ja kierroksen 1 Kursori.

| # | Piirros | Mitä näkyy |
| --- | --- | --- |
| N1 Täyte | täytetty pystykärki, rako ja reikä leikattu | vahva siluetti, mutta 16 px:ssä lähellä karttamerkkiä |
| N2 Ääriviiva | sama kärki ääriviivana | rako ja reikä sulavat 16 px:ssä |
| N3 Vinossa | kallellaan oleva täytetty kärki, alla musteviiva | lukee kirjoittavaksi kärjeksi |
| N4 Käsiala | pystykärki ja käsialaviiva | viiva auttaa, kärki lukee yhä osin karttamerkkinä |
| K1 Keskellä | kursori rivin keskellä | lähellä kierroksen 1 Kursoria |
| K2 Rivin lopussa | täydet rivit, kursori lyhyen viimeisen rivin lopussa | muistuttaa otsikkoa |
| K3 Valinta | valittu teksti päättyy kursoriin | täyttö lukee pienenä painikkeena |
| C1 Rivit ja kärki | rivit, pystykärki kursorin paikalla | kärki jää pieneksi |
| C2 Kärki kirjoittaa | rivit ja kallellaan oleva kärki kirjoittamassa | sanoo tekstin ja kirjoittajan, tiheä 16 px:ssä |

Kärjen piirros korjattiin kolmella tavalla: täytetty siluetti (ääriviiva sulaa pienessä koossa), suora kapeneminen leveistä hartioista (kierroksen 1 kuusikulmio ei ollut kärjen muotoinen) ja ei kynän vartta eikä piiriympyrää, jotta kuvake ei ole piirtotyökalun kuvake. Täytetty pystykärki kuitenkin luki 16 px:ssä karttamerkkinä; kallistus ja musteviiva ratkaisevat sen.

**Suositus: N3 Vinossa.** Se on ainoa kärki, joka lukee kirjoittavaksi kärjeksi eikä karttamerkiksi, ja täytetty vino siluetti erottuu päätteestä ja tiedostosta selvemmin kuin kehystetyt naapurit (arvioitu silmällä koko- ja naapurivertailusta, ei mitattu). Hinta: kuvake on perheen ainoa täytetty, ja rako ja reikä pitää leikata siluetista (maski tai polku): yksi uusi piirros `Icon.tsx`:n `editor`-merkinnässä, ei uutta kuvakenimeä. Jos kärki ei tunnu omalta, C2 on seuraava (sanoo tekstin ja kirjoittajan, tiheämpi). Kursori-muunnelmat eivät paranna kierroksen 1 Kursoria niin, että kannattaisi vaihtaa, joten varasuunta pysyy sellaisenaan.

Sivu: `design-system/prototypes/rounds/2026-12-12-editorin-ikoni-2/`, rakennettu
`design-system/prototypes/dist/2026-12-12-editorin-ikoni-2/offline.html`
(`node design-system/prototypes/build-round.mjs rounds/2026-12-12-editorin-ikoni-2`; ei versionhallinnassa).
Yksi tiedosto, ei kehyksiä, ei navigointia, ei verkkopyyntöjä. Päivä ja Yö ovat aina rinnakkain, ja sivu seuraa lisäksi Habitatin teemaa. Tarkistettu `check-round.mjs`:llä ja omilla kuvilla leveyksillä 1600, 1280, 1000 ja 390. Kuvat: `/var/tmp/agent-keep/proto-editor-icon/`.

## Mitä näkymä olettaa hostilta

Ei mitään.

## Kysymykset Jarille

1. N3 Vinossa (suositus), C2 Kärki kirjoittaa, jokin muu piirros vai kierroksen 1 Kursori sellaisenaan?
2. Käykö täytetty kuvake perheen ääriviivakuvakkeiden viereen, vai pitääkö kuvakkeen olla ääriviiva (silloin kärki ei toimi 16 px:ssä ja Kursori on järkevämpi)?
3. Kierroksen 1 kysymys 3 on yhä auki: haluatko editorille paikan railiin tai kuvakkeen paneelin välilehteen? Tällä kierroksella niitä ei piirretty.

## Päätökset myöhempää tarkistusta varten (kierros 2)

- **Valitsimessa perheet, ei yksittäisiä piirroksia.** Vaihtoehto: yhdeksän valitsimen kohtaa; perhe näyttää saman akselin piirrokset rinnakkain, jolloin ne vertaillaan keskenään, ja "Kaikki" vertaa perheitä.
- **Täytetty kärki, rako ja reikä maskina.** Vaihtoehto: ääriviiva (N2 mukana vertailussa); jätetty yhdeksi vaihtoehdoksi, koska ääriviivakärki sulaa pienessä koossa.
- **Rail- ja välilehtiehdokkaat pois.** Vaihtoehto: kuten kierroksella 1; toimeksianto nimesi vain otsakkeen, Avaa editorissa -painikkeen ja asetukset.
- **K2 "Rivin lopussa" näytetään, vaikka muistuttaa otsikkoa**, jotta Jari näkee sen itse.
- **Rakennuksessa käytettiin päätyöpuun `web/node_modules`-hakemistoa symlinkkinä** (ei versionhallinnassa), koska työpuussa ei ollut omaa asennusta.

# Editorin kuvake · kierros 1 (12.12.2026)

## Lyhyesti Jarille

**Akseli:** mitä kuvake kertoo editorista. Neljä omaa piirrosta (ei minkään editorin logo) valitsimen takana; sivun yläreunan yksi rivi sanoo, mitä kierros ratkaisee, ja jokaisella suunnalla on oma lauseensa.

Missä kuvake on tänään (koodista): keskustelun otsakkeen editoripainike (`EditorHeaderControls`, kiinni ja auki), Avaa editorissa -painike muutosten korteissa (`TurnChanges`) ja Editori-osio asetushaussa ja asetusten rivillä (`settingsIndex`). **Railissa ja editorin paneelin välilehdissä kuvaketta ei ole.** Railin paikat ovat Koti, Tuotokset, Ajastukset, Oma selain, Resurssit ja Haku, ja editorin paneelin otsakkeessa on vain Kokoikkuna ja Sulje. Sivu näyttää ne molemmat ehdokkaina (merkitty "ei vielä tuotannossa"), jotta näkee, miltä kuvake näyttäisi niissä, jos paikat joskus tulevat.

Nykyisen kuvakkeen ongelma näkyy polusta: `editor` on `rect 3,4,18×16 rx2` ja sisällä pystyviiva ja nuolet, `terminal` on täsmälleen sama `rect` ja sisällä kehote. Ne ovat otsakkeen rivillä vierekkäin, ja 16 pikselin koossa ne lukevat lähes samana.

| # | Suunta | Mitä kertoo | Hinta |
| --- | --- | --- | --- |
| 1 | Kursori: tekstirivit ja kirjoituskursori, ei kehystä | Tekstin kirjoittaminen | Ohut siluetti, kevyempi kuin ruudulliset naapurit |
| 2 | Rivit: nykyinen ruutu, sisällä rivinumeromarginaali ja rivit | Tiedosto, jossa on rivejä | Ruutu pysyy, joten pääte ja editori ovat yhä sukulaisia |
| 3 | Rinnakkain: jaettu ikkuna, auki-tilassa oikea puoli täyttyy | Näkymä, joka aukeaa keskustelun viereen, ja sen tila | Sanoo "paneeli", ei "editori"; pääte on samoin paneelin avaaja |
| 4 | Kynänkärki: mustekynän kärki | Kirjoittaja | Lähellä piirtotyökalun kuvaketta; ei yhteyttä tekstiin eikä koodiin |

Vertailussa ovat lisäksi nykyinen ja Sulut `{ }` (ei valitsimessa: koodin merkki, joka ei sano mitään kotitalouden tekstitiedostoista).

**Suositus: suunta 1 Kursori.** Se on ainoa, jonka siluetti ei ole ruutu, joten se erottuu päätteestä ja tiedoston lehdestä otsakkeen rivillä 16 pikselin koossa (arvioitu sivun 16/20/24 px -vertailusta silmällä, ei mittaamalla), ja kirjoituskursori on tuttu merkki tekstin muokkaamisesta eikä sano "koodi". Hinta toteutuksessa: yksi polku `Icon.tsx`:n `editor`-merkinnässä, ei uutta kuvakenimeä, joten otsake, Avaa editorissa -painike ja asetushaku vaihtuvat itsestään; auki-tilan täyttötausta (`ah-editor-toggle-on`) kantaa tilan, koska ohut siluetti ei sitä kanna. Halvin korjaus, joka säilyttää perheen ruutuilmeen, on 2 Rivit, mutta se ei poista sekoitusta päätteeseen.

Sivu: `design-system/prototypes/rounds/2026-12-12-editorin-ikoni-1/`, rakennettu
`design-system/prototypes/dist/2026-12-12-editorin-ikoni-1/offline.html`
(`node design-system/prototypes/build-round.mjs rounds/2026-12-12-editorin-ikoni-1`; ei versionhallinnassa).
Yksi tiedosto, ei kehyksiä, ei navigointia, ei verkkopyyntöjä. Tuotannon
`ControlButton`, `RailPlaces`, `Icon` ja `ModelGlyph` (Kehys) ovat mukana,
vain editorin kuvake on kierroksen oma. Päivä ja Yö ovat aina rinnakkain, ja
sivu seuraa lisäksi Habitatin teemaa. Tarkistettu `check-round.mjs`:llä
(36 kuvaa, ei konsolivirheitä) ja omilla kuvilla leveyksillä 1600, 1280, 1000
ja 390 (ei vaakavieritystä). Kuvat: `/var/tmp/agent-keep/proto-editor-icon/`.

## Mitä näkymä olettaa hostilta

Ei mitään.

## Kysymykset Jarille

1. Suunta 1 Kursori (suositus), 2 Rivit, 3 Rinnakkain vai 4 Kynänkärki?
2. Pitääkö kuvakkeen kertoa myös tila (suunta 3 täyttää puolen auki-tilassa), vai riittääkö nykyinen painikkeen korostus?
3. Haluatko editorille paikan railiin tai kuvakkeen paneelin välilehteen? Nyt niitä ei ole, ja ne ovat sivulla vain ehdokkaina.

## Ehdotus seuraavaksi

Valittu suunta hiotaan kierroksella 2 (viivan paksuus 16 px:ssä, kursorin ja rivien suhde, mahdollinen auki-tilan muoto) tai, jos valinta on selvä, suoraan toteutukseen yhtenä muutoksena `Icon.tsx`:ään.

## Päätökset myöhempää tarkistusta varten

- **Neljä suuntaa valitsimessa, Sulut vain vertailussa.** Vaihtoehto: viisi valitsimessa; Sulut jätettiin pois, koska ne ovat koodin merkki ja kotitalouden käyttäjän editori on usein tekstiä.
- **Piirrokset 24 yksikön ruudukolla ja viivan paksuus 1,8**, kuten `Icon.tsx`:n perhe, jotta ne istuvat naapureihin sellaisinaan. Vaihtoehto: 16 px:lle oma ohuempi piirros; jätetty seuraavalle kierrokselle.
- **Ehdokaspaikat (rail, välilehti) mukana merkittyinä.** Vaihtoehto: vain tuotannon kolme paikkaa; mukaan otettu, koska toimeksianto nimesi railin ja paneelin välilehdet.
- **Sivu on suomeksi**, tuotannon sanat tuotannon sanoina; englanti ei kuulu prototyyppiin.
- **Auki-tilan täyttö suunnassa 3** on 28 % läpikuultava `currentColor`, ei uusi token.
