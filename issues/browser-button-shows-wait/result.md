# Miten odotus tavoittaa toista keskustelua lukevan?

## Toteutettu: kohdistin kirjoittaa sanan

0.7.0:n lippu on korvattu selaimen omalla ikkunalla sen huomiotilassa. Se näkyy reunassa, puhelimen valikossa, keskustelun rivillä ja otsikossa, ja tekstikatalogit vaativat, että jokaisen kielen odottava teksti alkaa paikan omalla nimellä. Kohdistin lukee yhtä aikataulua: ikkuna nousee huomiotilaan, pisteistä tulee huutomerkki, pohja ja väri tulevat, nimi ja kuvake tekevät tilaa liikuttamatta naapureita, ja kohdistin kirjoittaa sanan tasaisesti, välähtää kerran ja lähtee. Japani ja kiina tulevat sanoittain; paluu pyyhkii sanan lopusta alkuun ja palauttaa kuvakkeen pisteiksi. Rivi ja otsikko tulevat Siirrolla valmiilla kuvakkeella.

Kesken kääntyvä liike jatkuu siitä, mikä on näkyvissä, eikä toinen pyyntö käynnistä uudelleen jo käynnissä olevaa aikaa. Jo ladattaessa odottava pyyntö ja vähennetty liike näyttävät valmiin tilan ilman liikettä. Ruudunlukija kuulee tilan kerran saavutettavana nimenä ja ilmoituksena, ei yksittäisinä kirjaimina.

**Poikkeama kierroksen 4 otsikkoon:** otsikkomerkki saapuu samalla Siirrolla kuin rivimerkki ja valmiilla kuvakkeella, mutta odotuksen päättyessä se vain katoaa. Otsikko lyhenee heti tavallisessa asettelussa, eikä erillistä poistuvaa merkkiä, otsikon kopiota, aktiviteettimerkin siirtoa tai niiden tilaa ole. Conductor pyysi tämän yksinkertaistuksen katselmuksen jälkeen; katselmuksen kohta otsikkomerkin poistumisesta poistui samalla.

**Näyttö:** Tyypit, Biome, UI-viite ja kielikatalogitarkistukset läpi. `scripts/test-web-fast.sh` ajoi 3314 Vitest-testiä läpi; `AttachmentPreview` ei latautunut työpuun linkitetyn `node_modules`in takia, joten se ajettiin päähakemistossa (6 läpi). Uusi liikespec läpäisi kaksi testiä ja `--repeat-each 3` kuormassa (CPU ×4, 250 ms viivejitter) kuusi testiä. Muokatut neljä selainspec-tiedostoa (`browser-wait-motion`, `agent-show`, `server-browser-rail-phone`, `server-browser`) ajoivat 49 testiä läpi ja ohittivat 12. Hetket 0, 300, 820, 1080, 1400, 1620, 1820, 2060 ja 2220 ms sekä lepo molempiin suuntiin, vaaleana ja tummana, 1280 ja 390 px:n leveydellä ja niiden arkki ovat hakemistossa `~/.local/state/oh-conductor/day-0102/browser-wait/`; lasketut paikat, koot ja tyylit vastaavat prototyyppiä (390 px:n rivillä sana on 1 px korkeampi ympäröivän rivin leveyseron vuoksi).

**Katselmus:** Astra (`/llm-review`, löytäjä `25470080ec8a463f8fbd55d430ad9ded` ja koko diffin jatko `4f5220b76c4641109102d4920027afd5`) löysi viisi todellista kohtaa: paluusanan sijainti, keskiliikkeen kääntyminen, palautetun rivimerkin saapuminen, liikkeen testin valitsin ja keskeytyvän otsikkomerkin välähdys. Kaikki korjattiin ja tarkistettiin paikallisesti; havainnot ja korjaukset ovat `history/review-browser-wait.md`-tiedostossa. Otsikon liike poistettiin myöhemmin conductorin pyynnöstä.

### Changelog

- The browser's waiting button now uses its own window icon in attention form and types the waiting word with a caret; the sidebar row and conversation header arrive with Siirto. The old static flag is gone, including its texts in every interface language.

## Kierros 6: sana kirjoitetaan

[Kokeilu, tarkat ajat ja video-ohjaus](../../design-system/prototypes/rounds/2027-01-02-browser-wait-6/NOTES.md). Paina **Toista**, sitten **Puolet hitaammin ½×** ja **Agentti jatkaa**. Katso lopuksi **Sovellus** viestiä lukiessasi.

Kuvake ja sen tahti ovat kierroksen 5 Seuraus. Neljä riffiä: **Kohdistin** (2,2 s) kirjoittaa sanan tasaisesti merkin noustua pystyyn, ja kohdistin välähtää lopuksi kerran. **Yhdessä** (1,5 s) kirjoittaa sen pisteiden pudotessa. **Näppäily** (2,1 s) kirjoittaa ihmisen rytmillä ilman kohdistinta. **Uudelleen** (1,8 s) pyyhkii nimen ja kirjoittaa koko tekstin uudelleen.

**Valitaanko Kohdistin?** Pienessä tekstissä juuri kohdistin erottaa kirjoittamisen siitä, että sana vain paljastuu, eikä nimi katoa. Hinta: se on pisin, tosin sana on valmis 1,8 sekunnissa. Näppäilyn rytmin saa siihen vaihtamalla yhden arvon.

Sana on alusta asti paikallaan, joten mikään ei liu'u. Paluussa se pyyhitään. Japani ja kiina tulevat sanoittain.

Kierros ei muuta tuotetta.

**Tarkistus:** `build-round.mjs` ja `check-round.mjs` läpi (100 kuvaa). `check-view.mjs` kokeili kaikkea Habitatin eristetyssä kehyksessä sen sisältöpolitiikalla, vaaleana ja tummana, leveyksillä 390, 760, 900, 1280 ja 1920 px: kirjaimet tulevat järjestyksessä eivätkä liiku, kohdistimia on enintään yksi, kääntyminen kesken kirjoituksen ja kesken paluun jatkaa samoista kirjaimista, naapurit pysyvät, painallukset osuvat, viisi kieltä, yksi ruudunlukijailmoitus, vähennetty liike sekä luonnoksen ja kohdistuksen pysyminen. Katsoin liikkeet kuvasarjoina myös korkeassa kontrastissa. Nopeat web-tarkistukset (UI-viite, tyylit, tyypit ja 3296 testiä) läpi; `AttachmentPreview` ei lataudu työpuun linkitetyn `node_modules`in takia, joten se ajettiin päähakemistossa: ensimmäisellä kerralla yksi kuudesta testistä (Markdown-esikatselu) kaatui koneen ollessa kovassa kuormassa, kaksi uusintaa meni läpi. Kierros ei koske sen koodiin. Oikealla ruudunlukijalla, puhelimella, Safarilla tai Windowsin pakotetuilla väreillä ei kokeiltu.

## Kierros 5: Pudotus hitaammin, ja sana sen mukana

[Kokeilu, tarkat ajat ja video-ohjaus](../../design-system/prototypes/rounds/2027-01-02-browser-wait-5/NOTES.md). Paina **Toista**, sitten **Puolet hitaammin ½×** ja **Agentti jatkaa**. Katso lopuksi **Sovellus** silmän reunasta viestiä lukiessasi. **Kierros 4** on vanha tahti vertailuksi.

Neljä riffiä: **Seuraus** (1,9 s) tuo sanan *odottaa* nimen alle, kun merkki on pystyssä. **Putous** (1,0 s) pudottaa sanan pisteen mukana. **Tahti** (1,5 s) tuo kirjaimet kahdessa iskussa. **Hiljaa** (2,5 s) vaihtaa sanan ensin ja antaa katseen kuvakkeelle.

**Valitaanko Seuraus?** Vieriminen saa aikaa, putoaminen pysyy putoamisena, ja sana selittää lopuksi, mitä tapahtui. Hinta: painike on 1,5 sekuntia sininen ilman sanaa. Jos sana pitää nähdä heti, valitse Hiljaa.

Nimi *Selain* ei enää vilku missään riffissä. Riffeissä 1, 3 ja 4 alemmat paikat eivät liiku lainkaan: toinen rivi mahtuu painikkeen omaan tilaan, eikä tavallisessa tilassa ole aukkoa. Saman voi yhdistää myös Putoukseen.

Kierros ei muuta tuotetta.

**Tarkistus:** `build-round.mjs` ja `check-round.mjs` läpi (100 kuvaa). `check-view.mjs` kokeili kaikkea Habitatin eristetyssä kehyksessä sen sisältöpolitiikalla, vaaleana ja tummana, leveyksillä 390, 760, 900, 1280 ja 1920 px: jokaisen riffin ensimmäinen avaus oikealla nopeudella, naapurien paikallaan pysyminen, painallukset 11 kohdassa liikettä, kääntyminen kesken liikkeen molempiin suuntiin, toinen pyyntö, viisi kieltä, yksi ruudunlukijailmoitus, vähennetty liike, näppäimistö sekä luonnoksen ja kohdistuksen pysyminen. Katsoin liikkeet kuvasarjoina. `scripts/test-web-fast.sh` läpi (3300 testiä). Oikealla ruudunlukijalla, puhelimella tai Safarilla ei kokeiltu. Synteettiset kuvat ja HTML: `/var/tmp/agent-keep/browser-button-shows-wait/round-5/`.

## Kierros 4: miten selaimen oma kuvake kutsuu?

[Kokeilu, tarkka muoto, liikkeet ja video-ohjaus](../../design-system/prototypes/rounds/2027-01-01-browser-wait-4/NOTES.md). Paina **Kuvake** ja **Hitaasti ¼×**, sitten **Agentti jatkaa**. Katso lopuksi **Kaikki** ja puhelin 390 px:n levyisenä.

Lippua ei ole missään. Reunassa selaimen ikkuna muuttuu paikallaan, riville ja otsikkoon kutsuva ikkuna saapuu Siirrolla. Neljä muotoa: **Pudotus** tekee yläpalkin pisteistä huutomerkin, **Kaihdin** täyttää ikkunan palkista alas, **Piste** kasvattaa käynnissä olevan selaimen vihreästä pisteestä merkin ja **Käsi** painaa ikkunaa kerran.

**Valitaanko Kaihdin?** Se on ohuiden ääriviivojen joukossa ainoa täysi muoto, joten sen erottaa 16 pikselissä ilman väriäkin, ja palkki pisteineen pitää sen selaimena. Hinta: pitkä odotus näkyy painavana koko ajan. Kevyempi vaihtoehto on Pudotus.

Kierros ei muuta tuotetta. Toteutus suurentaa rivin merkin 14 pikselistä 16:een.

**Tarkistus:** `build-round.mjs` ja `check-round.mjs` läpi (108 kuvaa). `check-view.mjs` kokeili neljää suuntaa Habitatin eristetyssä kehyksessä sen sisältöpolitiikalla, vaaleana ja tummana, leveyksillä 390, 760, 900, 1280 ja 1920 px: liikkeet, paluu, hidastus, toinen pyyntö, ohjaus, näppäimistö, vähennetty liike ja luonnoksen sekä kohdistuksen pysyminen. Katsoin muodot pikseleinä 16 ja 20 px:n koossa kolmessa teemassa ja liikkeet kuvasarjoina. Synteettiset kuvat ja HTML: `/var/tmp/agent-keep/browser-button-shows-wait/round-4/`. UI-viite, tyylit, tyypit ja kaikki 365 Vitest-tiedostoa läpi; niistä `AttachmentPreview` ajettiin erikseen, koska ensimmäisessä ajossa työpuun linkitetty `node_modules` esti sen latauksen.

## Kierros 3: miten kolme merkkiä syntyvät?

[Kokeilu, tarkat liikkeet ja video-ohjaus](../../design-system/prototypes/rounds/2027-01-01-browser-wait-3/NOTES.md). Kirjoita viestiä ja paina **Toista**. Katso **Hitaasti ¼×**, sitten **Agentti jatkaa**. Painike, rivi ja otsikko saa kukin erikseen suurena. **Nykyinen** näyttää tuotteen äkillisen vaihdon.

**Viiva** piirtää sinisen reunan ja avaa siitä merkin. **Siirto** nostaa keskustelun uuteen paikkaan samalla kun painike ja otsikko tekevät tilaa. **Leima** leviää lipusta ulospäin. Valitaanko **Siirto**? Siinä näkee, mikä keskustelu siirtyi omalle vuorolle. Kokeile erityisesti Hiljaisista lähtevää riviä ja puhelinta valikko kiinni.

Kierros ei muuta tuotetta. Se käyttää tuotteen yhtä voimassa olevaa pyyntöä. **Toinen pyyntö** näyttää sallitun vaihdon puolen tunnin jälkeen, ei jonoa. Reunan ja otsikon lippu pysyy silloin paikoillaan.

**Tarkistus:** Rakennus ja yhteinen valitsintesti (80 kuvaa) sekä eristetty Habitat-kehys sen sisältöpolitiikalla (90 kuvaa, vaalea ja tumma, 390, 760, 900, 1280 ja 1920 px). Tarkistin liikkeet myös kuvasarjoina ja normaalinopeuden piirtoaskelista. Testi kokeilee suurennoksia, paluuta, toista pyyntöä, ohjausta, näppäimistöä, vähennettyä liikettä sekä tekstin, luonnoksen ja kohdistuksen pysymistä. Synteettiset kuvat ja HTML: `/var/tmp/agent-keep/browser-button-shows-wait/round-3/`. UI-viite ja viisi kohdennettua Vitest-tiedostoa (312 testiä) läpi myös sivupalkkimuutoksen jälkeen. Ennen sivupalkkimuutosta `scripts/test-web-fast.sh` läpäisi tyylit, tyypit ja 3277 testiä.

## Toteutettu: pysyvä lippu

Selain odottaa -lippu näkyy reunassa, pyytäneen keskustelun rivillä ja luettavan keskustelun otsikossa. Puhelimessa reunan valikkoa ei tarvitse avata. Reuna ja otsikko avaavat odottavan sivun vaihtamatta keskustelua; rivi avaa myös pyytäneen keskustelun. Katsominen ei ota ohjausta, eikä pyynnön saapuminen avaa paneelia tai vie kohdistusta. Lippu ei näytä pyynnön tekstiä tai sivun otsikkoa. Ohjaus ja odotus ovat eri merkkejä.

Selainpalvelu kertoo pyytäneen keskustelun tunnisteen myös uuteen välilehteen ja sivun latauksen jälkeen. Tämä korjaa @amazingly-charming-amountin saman syyn: aiemmin pyytäneen keskustelun pystyi päättelemään vain tässä välilehdessä luetuista työkaluviesteistä. Keskustelun ulkopuolelta tehty pyyntö ei saa keskusteluriviä.

Ennen toinen pyyntö korvasi ensimmäisen ääneti. Nyt toinen keskustelu ei voi korvata avointa pyyntöä ensimmäisen puolen tunnin aikana. Jonoa ei ole. Odotus näkyy tuoreesta selaintilasta: ohjauksen ottaminen vie lipun, ja Valmis, pyynnön poisto tai kohteen sulkeminen päättää odotuksen. Pyytäneen agentin onnistunut selaintoiminto päättää odotuksen, kun se jatkaa työtä sivulla; pelkkä tarkastelu ei sitä päätä. Jos agentti jatkaa vain keskustelussa, sen on peruttava pyyntö. Vahvistamattomassa yhteystilassa lippua ei näytetä.

**Näyttö:** Kohdennetut Go-, sopimus-, tyyppi- ja kielikatalogitarkistukset sekä 286 Vitest-testiä läpäisty. Playwright kokeili näppäimistöavausta, luonnoksen ja kohdistuksen säilymistä, uudelleenlatausta, toista välilehteä, jaetun keskustelun vierasta, ohjausta ja pyynnön poistumista. Saman pyynnön paluu yhteyskatkosta ei tee uutta tilailmoitusta. Aidon Chromen ja Xvnc:n testi varmisti, että katsominen tuo oikean välilehden eteen muuttamatta ohjausta. Tarkistin kuvat leveyksillä 390, 760, 900 ja 1280 px vaaleassa ja tummassa teemassa sekä erikseen lupapyynnön ja osoitetun paikan rinnalla. Synteettiset kuvat ovat hakemistossa `/var/tmp/agent-keep/browser-flag/`.

Astra-katselmuksessa löytyneet näppäinpainalluksen välitysvirhe ja tarkastelun ennenaikainen kuittaus korjattiin. Oikealla ruudunlukijalla tai asennetussa palvelussa ei tehty koetta. Koputus jätettiin tarkoituksella seuraavaan muutokseen.

## Pyyntö odottaa käyttäjää myös päivityksen jälkeen

Pyyntö ei vanhene kellon mukaan eikä katoa, vaikka agentin vuoro päättyisi. Ensimmäisen puolen tunnin aikana toinen keskustelu saa vastauksen `browser_request_pending` eikä sen pyyntö tule jonoon. Puolen tunnin jälkeen toinen keskustelu voi tehdä uuden pyynnön, joka korvaa ensimmäisen. Saman pyynnön toistaminen ei aloita puolta tuntia alusta.

Kun keskustelu arkistoidaan tai sen työtila poistetaan, taustapalvelu peruu juuri sen avoimen pyynnön. Jos selain ei vastaa, peruutusta ei yritetä uudestaan: toinen keskustelu voi silti ottaa lipun käyttöön puolen tunnin jälkeen. Selaimen normaali sulkeminen päättää odotuksen edelleen.

Päivitys ei pakota sulkemaan vanhaa selainprosessia, mutta sen pyyntöjen käytös ei muutu ennen kuin prosessi vaihtuu. Jos vanha prosessi ei tunne keskustelu- ja pyyntötunnisteita, pyyntö ja tavallinen peruutus toimivat kuten ennenkin, mutta lippua ei yhdistetä keskusteluriviin eikä tunnisteeseen rajattu peruutus tee mitään. Katselu avautuu ottamatta ohjausta; vanha prosessi ei osaa nostaa pyydettyä välilehteä eteen.

**Näyttö:** Kellolla ohjattu Go-testi näytti saman lipun kahdeksan tunnin jälkeen, torjui toisen keskustelun pyynnön juuri ennen puolta tuntia ja hyväksyi sen puolen tunnin kohdalla myös ilman tilakyselyä. Myöhäinen peruutus ei poistanut uutta pyyntöä. Taustapalvelun testit varmistivat, että arkistointi jättää toisen keskustelun pyynnön rauhaan, pyytäneen keskustelun arkistointi ja työtilan poisto poistavat pyynnön ja vanhan prosessin tuki toimii edelleen. Aidolla Chromella ja Xvnc:llä pyydetty välilehti avautui ottamatta ohjausta. Asennettua palvelua ei päivitetty eikä odotusta kokeiltu kahdeksaa tuntia oikealla kellolla.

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

Chromiumissa selainpyyntö ei enää palauta ohjausta agentille, vaikka tilan luku epäonnistuu. Kutistetun sivupalkin lippu näkyy, aloitussivun konsoli pysyy puhtaana ja kortin väli mitataan vasta lopullisen vastauksen jälkeen. Selain- ja aloitussivutestit sekä koko CLI-paketti läpäisivät tarkistukset.

`node design-system/prototypes/build-round.mjs rounds/2027-01-01-browser-wait-1` rakentaa yhden tiedoston. `check-round.mjs` tarkistaa valitsimen ja ohjauksen palautuksen. Kierroksen `check-view.mjs` kokeilee myös Habitatin eristettyä kehystä sisältöpolitiikkoineen, molempia teemoja, leveyksiä 390, 760, 900, 1280 ja 1920 px, keskeneräistä viestiä, näppäimistöä, vähennettyä liikettä ja kahden pyynnön kulkua. Esimerkkikuvat ja vastaava HTML: `/var/tmp/agent-keep/browser-button-shows-wait/round-1/`.

UI-viite sekä seitsemän kohdennettua Vitest-tiedostoa (314 testiä, mukana kielikatalogit) läpäisivät tarkistukset. `scripts/test-web-fast.sh`: tyylit ja tyypit kunnossa, 3254/3257 testiä läpi. Kolme vuodenvaihteen päivämääräoletusta on kirjattu erikseen: @web-tests-calendar-year.
