# Tulokset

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
