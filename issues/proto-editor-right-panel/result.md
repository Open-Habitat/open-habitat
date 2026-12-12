# Tulokset

## Kierros 2 · 12.12.2026 · tiedostopuu Yhden paikan sisällä

Prototyyppi: `design-system/prototypes/rounds/2026-12-12-editori-oikealle-2/`
(rakennus ja tarkistus kierroksen `NOTES.md`:ssä; rakennettu sivu
`dist/2026-12-12-editori-oikealle-2/offline.html`, yksi itsenäinen tiedosto,
ei verkkoa, ei navigointia). Suunnat `?v=1…4`: Sivupuu, Pikahaku, Polku, Arkki.
Pohja on Jarin valinta Yksi paikka (editori on oikean puolen yksi asukas, uusi
syrjäyttää edellisen, Takaisin palauttaa; 62 %, alle 680 px peittää
keskustelun). Tarkistukset: `check-round.mjs` 92 kuvaa (1440 ja 390, vaalea ja
tumma, kaikki suunnat, siisti konsoli, ei verkkopyyntöjä, ei vaakavieritystä)
sekä oma toiminnallinen ajo 232 kuvaa ikkunaleveyksillä 1600, 1280, 1000 ja
390, vaalea ja tumma, kaikissa suunnissa: tiedostolinkki keskustelusta
(myös lähtötilasta ”vain keskustelu ja näkymä”), toinen tiedosto, toinen
kansio, uusi tiedosto (myös virheellinen nimi), Takaisin ja takaisin
editoriin, Esc. Kuvat ja ajuri ovat repon ulkopuolella:
`/var/tmp/agent-keep/proto-editor-right-panel/` (`r2-check/`, `r2-func/`,
`r2-func.mjs`).

### Akseli ja suunnat

**Akseli: miten pääsee tiedostosta toiseen, kun puu ei ole koko ajan
näkyvillä.** Sama kaikissa: tiedostolinkki keskustelussa avaa tiedoston
suoraan rivin kohdalle ilman mitään valitsinta (yleisin tapa), avatut tiedostot
ovat välilehtinä koodin yllä, ja tiedostonvalitsin on Habitatin oma rivi
editorikehyksen yläpuolella.

| # | Suunta | Mitä näkyy koko ajan | Hinta |
| --- | --- | --- | --- |
| 1 | **Sivupuu**: puu piilossa, palkin Tiedostot-painike avaa sen editorin viereen ja se pysyy auki | Vain painike ja polku | Leveys: puu vie 13 rem koodilta. Alle 560 px editorissa (puhelin, 1000 px:n ikkuna) se on arkki kuten 4, joten ”pysyvä” toimii vain isolla näytöllä |
| 2 | **Pikahaku**: ei puuta; palkin hakukenttä avaa listan (viimeisimmät, kirjoittaessa suodatus, ”Selaa kansioita”, ”Luo tiedosto …”) | Kenttä, jossa nykyisen tiedoston polku | Kansioita ei näe ilman Selaa-riviä; puhelimella kirjoitus on hitain tie |
| 3 | **Polku**: polku palkissa osina; osan napautus avaa kansion tiedostot (kansiot avautuvat listassa, ylös-rivi), listan lopussa ”Uusi tiedosto tähän kansioon” | Missä tiedosto on, koko polku | Kaukainen tiedosto vaatii kansiosta toiseen kulkemisen; satojen tiedostojen työtilassa lista on pitkä |
| 4 | **Arkki**: puu avautuu editorin päälle väliaikaisena arkkina, sulkeutuu valintaan, Esciin ja ulkopuolen napautukseen | Vain painike ja polku; koodi saa koko leveyden | Jokainen selaus alkaa arkin avaamisesta; useamman tiedoston läpikäynti vaatii avaamisen joka kerta |

Mikä pysyy yhden napautuksen päässä (tarkemmin sivulla ”Yhden napautuksen
päässä”):

| | Avattu tiedosto | Toinen tiedosto | Uusi tiedosto |
| --- | --- | --- | --- |
| 1 Sivupuu | välilehti (1) | Tiedostot + tiedosto (2), seuraava 1 | Tiedostot, + Uusi, nimi |
| 2 Pikahaku | välilehti (1) | haku + nimen alku + Enter | haku, nimi, Luo-rivi |
| 3 Polku | välilehti (1) | sama kansio 2, toinen kansio 3 | kansio, Uusi tähän, nimi |
| 4 Arkki | välilehti (1) | Tiedostot + tiedosto (2) | Tiedostot, + Uusi, nimi |

### Leveydet

- **1600 ja 1280**: editori noin 62 % oikeasta puolesta, kaikki neljä toimivat
  kuten kuvattu; 1:n tiedostopuu on editorin viereen mahtuva.
- **1000**: editori on noin 480–520 px, joten 1:n puu on arkki (sama kuin 4).
  Erot 1:n ja 4:n välillä ovat siis vain suurilla näytöillä.
- **390**: paneeli peittää keskustelun, editori on selaimen oma. Napit ovat 40
  px, rivit 44 px; haku, polun valikko ja arkki ovat koko leveyden listoja.

### Suositus

**3 · Polku.** Yleisin tilanne (tiedosto keskustelun linkistä) ei tarvitse
mitään valitsinta, ja polku kertoo silloinkin missä ollaan. Läheiset
tiedostot ja uusi tiedosto ovat yhden–kahden napautuksen päässä ilman, että
koodilta viedään leveyttä tai se peitetään. Pikahaku (2) on hyvä lisä
myöhemmin, jos työtilassa on satoja tiedostoja: se ei ole ristiriidassa
polun kanssa. Sivupuu (1) maksaa leveyttä juuri siinä, missä editori on jo
ahdas, ja arkki (4) on puhelimella sama kuin 1.

Hinta (arvio koodin lukemisesta): selainpuolen rivi `WorkspaceEditor`in ja
VS Code -kehyksen yläpuolelle; lähteenä tiedostolista, jonka daemon jo
tarjoaa tiedostoselaimelle (ei uutta rajapintaa, tarkistamatta), uusi
tiedosto syntyy kehyksen omalla toiminnolla. Ei daemonin, sopimuksen tai
oikeuksien muutosta.

### Host-tiedot, joita näkymä olettaa

- Kehyksen oman tiedostopuun piilottaminen (VS Codessa sivupalkin
  näkyvyys). Prototyyppi olettaa sen onnistuvan; sitä ei ole kokeiltu.
- Tiedostolista ja uuden tiedoston luonti editorin kehykseltä tai hostilta.
  Kierros ei tallenna mitään.

### Kysymykset Jarille

1. Mikä suunnista: 1 Sivupuu, 2 Pikahaku, 3 Polku (suositus) vai 4 Arkki?
   Voiko pikahaku tulla polun rinnalle myöhemmin?
2. Pitääkö isolla näytöllä saada puu pysyvästi auki (1), vai riittääkö, että
   puu on aina väliaikainen?
3. Avatut tiedostot ovat tässä välilehtinä ilman sulkua. Kelpaako, vai
   pitääkö välilehdet sulkea tai korvata ”viimeksi avatut” -listalla?
4. Uusi tiedosto kirjoitetaan polkuna (`src/uusi.ts`). Kelpaako, vai
   halutaanko kansion valinta ensin (nyt se tulee polun alusta tai
   kansiolistasta)?

### Päätökset myöhempää tarkistusta varten

- **Pohja on kierroksen 1 suunta 2, ei sen koodi sellaisenaan.** Poistin
  välilehti-, rinnakkais- ja puolenvalintalogiikan; jäljelle jäi yksi
  paikka, Takaisin-rivi, 62 %:n editori ja peittävä puhelinasettelu.
  Vaihtoehto oli säilyttää suuntavalitsin; kierroksen akseli on nyt vain
  tiedostonvalinta.
- **Lähtötila on editori auki tiedostossa `src/jasenet.ts`, ja
  ”Alusta: vain keskustelu ja näkymä” näyttää yleisimmän tilanteen**, jossa
  tiedostolinkki avaa editorin ensi kertaa ja näkymä jää Takaisin-rivin
  taakse. Vaihtoehto oli aloittaa aina ilman editoria; se piilottaisi
  tiedoston vaihdon.
- **Tiedostonvalitsin on Habitatin oma rivi, ei VS Coden Explorer.** Muuten
  ”puu ei näy koko ajan” ei olisi Habitatin päätettävissä. Puhelimella
  editori on joka tapauksessa selaimen oma. Oletus ”kehyksen oma puu voidaan
  piilottaa” on tarkistamatta.
- **Sivupuu putoaa arkiksi alle 560 px:n editorissa.** Vaihtoehto oli
  vaihtaa koodi puulla; arkki säilyttää koodin näkyvissä.
- **Pikahaku**: tyhjä haku listaa viimeksi avatut (ei koko työtilaa),
  suodatus on osamerkkijono polusta, nimi ilman kansiota luodaan nykyisen
  tiedoston kansioon. Vaihtoehto oli sumea haku; hylättiin, koska prototyypin
  ei tarvitse ratkaista haun laatua.
- **Polussa jokainen osa avaa valikon, myös tiedoston oma nimi** (sisarukset).
  Vaihtoehto oli vain kansio-osat; tiedoston nimi sisarusvalikkona on
  nopein tie viereiseen tiedostoon.
- **Tiedostoja ei suljeta eikä nimetä uudelleen, ei poisteta eikä
  tallenneta.** Ne ovat editorin muita toimintoja, eivät tiedostonvalinnan
  kysymys. Kopioin ”ei sulkua” myös kysymykseksi 3.
- **Uusi tiedosto luodaan heti ja avautuu tyhjänä.** Virheellinen polku
  (alkaa `/`, sisältää `..` tai tyhjän osan) sanoo syyn eikä luo; jo
  olemassa oleva nimi avataan.
- **Leveysvalitsin kuten kierroksessa 1**: 1600, 1280 ja 1000 simuloidaan
  CSS:n `zoom`illa, 390 on puhelinkehys ilman sivupalkkia; aito
  puhelinasettelu avautuu vain enintään 800 px:n ikkunalla.
- **VS Code ja näkymän sisältö ovat vastineita** (ei iframeja eikä verkkoa).

### Tarkistamatta

Ei elävässä hostissa, oikealla VS Code -kehyksellä eikä fyysisellä
puhelimella; kehyksen oman puun piilottaminen ja hostin tiedostolista ovat
oletuksia. Hakukäyttäytyminen (Ctrl/⌘ P) on vain kierroksen vastine.
Selaintestejä ei ajettu: muutos on `design-system/prototypes/`-kierros eikä
tuotantokoodia.

## Kierros 1 · 12.12.2026

Prototyyppi: `design-system/prototypes/rounds/2026-12-12-editori-oikealle-1/`
(rakennus ja tarkistus kierroksen `NOTES.md`:ssä). Suunnat `?v=1…4`:
Välilehdet, Yksi paikka, Puolen valinta, Rinnakkain. Tarkistukset:
`check-round.mjs` 64 kuvaa (1440 ja 390, vaalea ja tumma, kaikki suunnat,
siisti konsoli, ei verkkopyyntöjä, ei vaakavieritystä) sekä oma
toiminnallinen ajo 25 tilannetta ikkunaleveyksillä 1600, 1280, 1000 ja 390
(tiedostolinkki, näkymäkortti, vaihto editorin ja näkymän välillä,
editoripainike, vedin ja nuolinäppäimet, vaihto vasemmalle, laajennus,
leveysvalitsin ja Alusta). Kuvat ja ajurit ovat repon ulkopuolella:
`/var/tmp/agent-keep/proto-editor-right-panel/` (`check/` on virallisen
tarkistuksen kuvat, `func.mjs` toiminnallinen ajo).

### Nykytila koodista

- Editori on `WorkspaceEditor` + `EditorSplit`: editori vasemmalla,
  keskustelu oikealla kiinteänä sarakkeena (oletus 30 % ikkunasta, 440–640
  px, vähintään 320; editorin alaraja 560). Keskustelun voi piilottaa 40 px
  kaistaksi. Sivupalkki kapenee, kun editori on auki. Alle 800 px editori
  ja keskustelu ovat päällekkäin (40/60) ja VS Code vaihtuu selaimen omaan
  CodeMirroriin.
- Oikea puoli on `ViewHost` + `ViewSplit`: **yksi paikka**, jossa on kerrallaan
  näkymä, tiedosto-tarjous, palvelinselain tai opas (`Opened`). Välilehtiriviä
  ei ole; ”oma välilehti” tarkoittaa selaimen välilehteä. Leveys oletuksena 50 %,
  vähintään 320, keskustelu vähintään 360, ja alle 680 px (paneelin oma
  säiliö) paneeli peittää keskustelun.
- `ViewHost` on ulompi ja `WorkspaceEditor` sen sisällä (`App.tsx`), joten
  editori ja näkymä yhtä aikaa tarkoittaa koodin mukaan kolmea saraketta
  (editori | keskustelu | näkymä), joista kahdelle ensimmäiselle jää vain
  näkymän jättämä puolikas. Tätä en ole kokeillut elävässä hostissa; se
  on koodin lukua.

### Akseli ja suunnat

**Akseli: kuinka moni asia jakaa oikean puolen, miten niiden välillä
liikutaan ja kummalla puolella editori on.** Sama kaikissa: tiedostolinkki
keskustelussa avaa tiedoston editoriin (aito `FileLinkContext`), näkymäkortti
avaa näkymän, puhelimella oikean puolen asia peittää keskustelun.

| # | Suunta | Päättää | Toimii kun | Hinta |
| --- | --- | --- | --- | --- |
| 1 | **Välilehdet** | Oikea puoli on välilehtirivi; editori, näkymä (ja tiedosto) ovat välilehtiä, kaikki auki olevat pysyvät hengissä, yksi näkyy. Yksi jaettu leveys. | Editoria ja näkymää käytetään vuorotellen ja kumpaakaan ei haluta sulkea | Oikean puolen malli muuttuu yhdestä paikasta luetteloksi; uusi välilehtirivi ja sen saavutettavuus |
| 2 | **Yksi paikka** | Editori on paikan yksi asukas kuten näkymä tänään; uusi syrjäyttää edellisen, ”Takaisin: …” palauttaa. Editori avautuu leveämpänä (62 %, näkymä 45 %). | Pienin muutos: paikka ja Opened säilyvät | Syrjäytetty editori jää taustalle näkymättömiin; helppo unohtaa auki |
| 3 | **Puolen valinta** | Editori oikealle kuten muut, ⇄ vaihtaa sen vasemmalle (tämän päivän paikka); näkymä pysyy oikealla. Vasemmalla editori ja näkymä ovat yhtä aikaa (kolme saraketta alkaen noin 1160 px, muuten näkymä peittää). | Joillekin vasen on tuttu (IDE-tapa) | Kaksi asettelua ylläpidettävänä ja testattavana; yksi lisäasetus |
| 4 | **Rinnakkain** | Kun oikea puoli on vähintään 880 px, editori ja näkymä ovat vierekkäin (aktiivinen leveä, toinen 340 px) ja keskustelu kapenee 380 pikseliin; muuten välilehdet kuten 1. | Iso näyttö, koodi ja tulos yhtä aikaa | Kallein: kaksi asettelua, kynnys ja keskustelu kapea; kohtalaisella 1280 px:llä ei toteudu lainkaan (tilanne putoaa suuntaan 1) |

### Mitä sivulla näkee

Oletusnäkymässä editori on auki tiedostossa `src/jasenet.ts` ja yksi näkymä
(Jäsenmaksut 2026) on avattuna sen rinnalle: suunnassa 1 kahtena välilehtenä,
suunnassa 2 ja 3 toinen taustalla ”Takaisin”-rivin takana, suunnassa 4
vierekkäin. Yläpalkin yksi rivi sanoo, mitä suunta ratkaisee. Leveysvalitsin
näyttää 1600, 1280, 1000 ja puhelin 390 ilman ikkunan vetämistä; oikea
puhelinasettelu on ikkuna, joka on enintään 800 px leveä.

Mitä leveydet osoittavat:

- **1600**: suunnissa 1–3 keskustelu jää noin 560–700 px:ään; suunta 4
  näyttää editorin ja näkymän yhtä aikaa ja keskustelun 380 px:ssä.
- **1280**: suunta 4 putoaa välilehtiin; suunnan 3 vasen asettelu mahtuu
  juuri (editori noin 500 px).
- **1000**: keskustelu 360–470 px ja editori 480–590 px suunnasta riippuen.
  Kun editorin sulkee, sivupalkki leventyy ja jäljelle jäävä alue on
  alle 680 px, jolloin näkymä peittää keskustelun (tuotannon säiliösääntö);
  tämä on tämän päivän sääntö, ei kierroksen oma.
- **390**: paneeli peittää keskustelun. Suunta 1 saa välilehtirivin
  ”Keskustelu”-paluun kanssa, 2 ja 3 Takaisin-rivin, 4 välilehdet. Paneelin
  piilottaminen jättää keskustelun yläreunaan ”Avoinna: …” -pillerin, koska
  otsikon editoripainike on puhelimella piilossa.

### Suositus

**1 · Välilehdet.** Editori liittyy oikean puolen asukkaisiin ilman uutta
paikkaa, mitään ei tarvitse sulkea kesken muokkauksen, toimivuus ei riipu
leveydestä, ja puhelimella sama rivi toimii paluulla keskusteluun. Suunta 4
on tämän päälle rakennettava lisä myöhemmin, jos isoilla näytöillä on
kysyntää; suunta 3 on ainoa, jossa tämän päivän vasen paikka säilyy.

Hinta (arvio koodin lukemisesta, ei toteutuksesta): `Opened` muuttuu
yhdestä alkiosta luetteloksi; editorin kehys (`WorkspaceEditor`: käynnistys,
kättely, tallennus poistuessa, puhelimen moottorin vaihto) siirtyy paneelin
sisään ja pysyy hengissä taustalla; `EditorSplit` ja sen 40/60-puhelinasettelu
poistuvat ja kaistan ja laajennuksen logiikka yhdistyy `ViewSplit`iin;
sivupalkin kaventumissääntö ja editorin leveysmuisti uusitaan (esijulkaisu,
ei yhteensopivuuskoodia). Vain selainpuolta: ei daemonin, sopimuksen tai
oikeuksien muutosta. Testit: `EditorSplit`, `WorkspaceEditor`, `ViewHost`
ja editorin selaintestit sekä uudet Explain-kortit välilehdille.
Toteutuksen koko: useita issueita (paneelimalli, editorin siirto, puhelin,
testit ja Explain), ei yksi.

### Host-tiedot, joita näkymä olettaa

Ei uusia. Editorin saatavuus (`EditorContext`) ja puhelimen moottorin
vaihto säilyvät kuten nyt; näkymä- ja tiedostotarjoukset tulevat samoista
lähteistä kuin tänään. Kierros ei tallenna mitään.

### Kysymykset Jarille

1. Mikä suunnista: 1 Välilehdet (suositus), 2 Yksi paikka, 3 Puolen valinta
   vai 4 Rinnakkain?
2. Pitääkö tämän päivän vasen paikka säilyä valintana (3), vai siirtyykö
   editori kokonaan oikealle ja vasen paikka poistuu?
3. Saako jokainen avattu näkymä oman välilehtensä, vai korvaako uusi näkymä
   edellisen yhdellä näkymäpaikalla? Kierroksessa on yksi näkymä, joten tämä
   ei näy.
4. Puhelimella: kelpaako, että oikean puolen asiat peittävät keskustelun ja
   piilotettu paneeli odottaa ”Avoinna: …” -pillerissä, vai pitääkö editori
   pysyä keskustelun yläpuolella (tämän päivän 40/60)?
5. Sivupalkki on kapea, kun editori on auki (tämän päivän sääntö). Jatketaanko
   niin myös silloin, kun editori on vain taustalla välilehtenä?

### Päätökset myöhempää tarkistusta varten

- **Koodin ”oikean puolen välilehdet” ovat yksi paikka.** Toimeksiannon
  sanamuoto viittasi paneeliin ja sen välilehtiin; koodissa välilehtiriviä
  ei ole. Tulkitsin ”tilat” paikan asukkaiksi ja suunnan 1 välilehdet uutena
  ehdotuksena.
- **Asukkaina vain editori ja yksi näkymä.** Tiedosto-tarjous, palvelinselain
  ja opas käyttäytyvät kuten näkymä; ne eivät lisää suunnan valintaan
  tietoa. Vaihtoehto oli piirtää kaikki; kierros kasvaisi ilman uutta tietoa.
- **Editori ja näkymä ovat oletuksena molemmat auki.** Näin jokainen suunta
  näkyy oletusnäkymässä, ja tarkistuksen klikkauslista on sama kaikissa
  suunnissa.
- **Sivupalkki kapenee, kun editori on auki missä tahansa paikassa**,
  myös taustalla. Vaihtoehto oli leveä sivupalkki, kun näkymä on edessä;
  se heiluttaisi asettelua välilehtiä vaihtaessa.
- **VS Code ja näkymän sisältö ovat vastineita** (ei iframeja eikä verkkoa).
  Puhelimella vastine kertoo ”Selaimen editori” tuotannon moottorin
  vaihdon mukaisesti.
- **Rajat**: editori vähintään 480 px (tuotannossa 560 keskustelun
  vieressä), rinnakkaisuus alkaen 880 px oikealle puolelle, vasen
  kolmen sarakkeen asettelu alkaen noin 1160 px. Ne on valittu sen mukaan,
  mikä mahtuu lukemattomaksi muuttumatta, ja ne ovat tarkistettavia.
- **Leveysvalitsin pienentää kiinteät leveydet CSS:n `zoom`illa** eikä
  käytä kehyksiä; 390 px -esikatselu on ilman sivupalkkia ja otsikko
  näytetään työpöytäasettelulla. Aito puhelinasettelu avautuu vain
  ikkunalla, joka on enintään 800 px.
- **Valitsin lyhenee alle 480 px**, jotta se mahtuu puhelimeen
  (`1 Välilehdet · 2 Yksi · 3 Puoli · 4 Rinnakkain`).
- **Vetimen nuolinäppäimet eivät välity valitsimelle**, joka muuten käyttäisi
  samoja nuolia suunnan vaihtoon.

### Tarkistamatta

Ei elävässä hostissa, oikealla VS Code -kehyksellä eikä fyysisellä
puhelimella; kehyksen pitäminen hengissä taustalla (iframen tila) on
oletus, jota prototyyppi ei todista. Selaintestejä ei ajettu: muutos on
vain prototyyppikierros ja issuen teksti, ei tuotantokoodia.
