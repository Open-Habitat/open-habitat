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
