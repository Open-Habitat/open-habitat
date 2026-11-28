# Tulokset

## Toteutus kierroksen 4 mukaan (28.11.2026)

Testattavana. Selain avautuu oikeaan paneeliin (`ViewSplit`) minkä tahansa
sivun viereen ja levenee keskustelun yli, kun ohjaat. Kuvassa on koko
etä-Chromen ikkuna omine välilehtineen, osoiteriveineen, historioineen ja
kirjanmerkkeineen. Habitatin palkissa ovat *Oma selain*, vuorosiru,
puhelimen näppäimistöpainike ohjatessa, ⋯ sekä **Valmis** (sinä ohjaat) tai
× (agentti ohjaa). Kierrosten 2–3 välilehtipalkkia, kioskitilaa,
osoitearkkia, historialukijaa ja kirjanmerkkejä ei rakennettu.

### Näin kokeilet testikoneella

1. Asenna tämä versio ja kytke Asetukset › Kokeelliset › *Oma selain*
   päälle. Avaa sivupalkin **Oma selain**.
2. Katso, että paneeli on oikealla ja kuvassa näkyy Chromen oma
   välilehtirivi ja osoiterivi. Palkissa ei ole välilehtiä eikä *Ota
   ohjaus* -painiketta.
3. Klikkaa kuvaa: ohjaus siirtyy sinulle, kehys muuttuu yhtenäiseksi ja
   paneeli levenee. *Keskustelu*-reuna kaventaa sen takaisin.
4. Kokeile Chromen omia ohjaimia kuvassa: välilehden +, ×, osoiterivi,
   ←, ↻. Pikanäppäimet: Ctrl+H historia, Ctrl+Shift+O kirjanmerkit,
   Ctrl+Shift+B kirjanmerkkipalkki (Macilla ⌃H, ⇧⌘O ja ⇧⌘B). ⌘T, ⌘W ja ⌘N
   jäävät omalle selaimellesi.
5. Paina ⌘W tai Ctrl+W ohjatessasi: selain kysyy ensin, eikä Habitat
   sulkeudu.
6. Avaa ⋯: *Anna agentille ja jatka katsomista*, *Leikkaa* / *Kopioi* /
   *Liitä* pikanäppäimineen, *Sulje selain*, lause agentin oikeuksista ja
   pikanäppäinlause. Avaa sivulla kirjautumisen ponnahdusikkuna: ⋯:ssa
   näkyy *Sulje ponnahdusikkuna* vain silloin, kun se on edessä.
7. Liitä teksti ⌘V:llä: se kirjoitetaan sivulle näppäilyinä. Monirivinen
   tai yli 1 000 merkin teksti ei mene, ja kuittauksessa on painike *Liitä
   leikepöydän kautta*.
8. Paina **Valmis**: selain palautuu agentille, etäkoneen leikepöytä
   tyhjenee ja näkymä sulkeutuu. Sovellus sanoo *Agentti jatkaa.*
9. Sulje kuvassa jokainen välilehti: Chrome sulkeutuu, ja Habitat sulkee
   näkymän ja kertoo syyn.
10. Puhelimella (390 px): palkki mahtuu yhdelle riville, ja
    näppäimistöpainike avaa puhelimen näppäimistön, jonka merkit menevät
    sivulle.

Synteettinen todiste: `web/tests/server-browser.spec.ts` (paneeli, palkki,
Valmis, ⋯, ponnahdusikkunan sulkeminen, viimeisen välilehden sulkeminen,
puhelin, vierekkäisyys, a11y, selitystila) ja natiivina oikealla Xvnc:llä ja
Chromella `server-browser-frame-native`, `-popup-native` ja
`-keyboard-native` sekä Go:n `TestNativePopupIsMarkedAndFitted`.
Fyysisellä Macilla tai Windowsilla ei ole tarkistettu, mitkä näppäimet
oma selain päästää sivulle: laboratorio on Linux, ja Mac-kuvaus on
ajettu katselimen alustavalinnalla.

### Päätökset myöhempää katselmointia varten

- Paneeli on ViewHostin, joten selain avautuu minkä tahansa sivun viereen,
  ei vain keskustelun. Muu sivu vierii omana palstanaan selaimen vieressä.
  Toisen kohteen (näkymän, tiedoston tai oppaan) avaaminen sulkee selaimen
  näkymän ja antaa selaimen agentille, jos ohjaat.
- Ponnahdusikkuna on sivu, jonka toinen sivu avasi omaan Chrome-ikkunaansa
  (`openerId` ja eri ikkuna). Linkin uusi välilehti ja oma uusi ikkuna eivät
  ole ponnahdusikkunoita. Sopimukseen tuli valinnainen `popup: true`.
- Uusi ponnahdusikkuna sovitetaan näyttöön, kun status luetaan seuraavan
  kerran (enintään noin 1,5 s, kun näkymä tai sivupalkki on auki).
  Erillistä taustakyselyä ei tehty.
- *Sulje selain* toimii ilman varmistusta kuten tuotannossa. Prototyypin
  `window.confirm` jäi pois.
- Viimeisen välilehden viesti näytetään, kun selain pysähtyi itsestään
  ohjatessasi tai yhden välilehden jäädessä. Muuten viesti on *Selain
  sulkeutui* ilman syytä.
- Puhelimen näppäimistön kenttä ottaa vastaan vain merkit, Backspacen ja
  Enterin. Muut merkit kuin Latin-1/Latin Extended ja € hylätään, kuten
  ⌘V:ssä.
- Kun teksti ei mene näppäilyinä, *Liitä leikepöydän kautta* tarjotaan
  vain painalluksena 15 sekunnin ajan. Teksti pysyy sen ajan selaimen
  muistissa.
- Kopio, jota oma selain ei antanut kirjoittaa, tarjotaan painikkeella
  *Kopioi koneellesi* kuittauksessa.
- Korjattu matkalla: kuvan klikkauksen toisto jätti noVNC:n
  osoitinkaappauksen koko sivun päälle, jolloin seuraava klikkaus kuvan
  ulkopuolella hukkui. Pikahaku (/ ja Ctrl+K) ja sivupalkin Alt+nuolet
  eivät enää vie kuvaan kirjoitettuja näppäimiä. Macin ⇧⌘-kirjain lähtee
  isona kirjaimena, joten Xvnc ei pudota Shiftiä.

### Jarin vastaukset kierrokseen 4 (28.11.2026)

- Ponnahdusikkunan merkintä statusiin: **kyllä**.
- **Toteutetaan kierroksen 4 mukaan.**
- Kysyi, miten historia ja kirjanmerkit saa näkyviin, kun Habitatin palkissa
  niitä ei ole: oikeassa Chromessa ne ovat Chromen omassa ⋮-valikossa ja
  pikanäppäimillä (etäkone on Linux: Ctrl+H historia, Ctrl+Shift+O
  kirjanmerkit, Ctrl+Shift+B kirjanmerkkipalkki). ⋯-valikon pikanäppäinlause
  nimeää ne.
- Havainto: etä-Chrome näytti oman päivitys-/uudelleenkäynnistyskehotteensa →
  `server-browser-chrome-update-prompt`.

## Kierros 4

Prototyyppi: `design-system/prototypes/rounds/2026-11-28-palvelinselain-kehys-4/`
(`NOTES.md`), tulos
`design-system/prototypes/dist/2026-11-28-palvelinselain-kehys-4/offline.html`.
Valitsimessa **1 Koko ikkuna** ja **Nykyinen**. Tarkistettu 1440 × 900,
1440 × 780 ja 390 px, Päivä ja Yö, palkin ohjainten vierekkäisyys mukaan
lukien. Avautuu Habitatin teemassa.

### Päätös (Jari 28.11.)

Näytetään **koko Chrome-ikkuna** omine välilehtineen, osoiteriveineen,
historioineen ja kirjanmerkkeineen. Habitatin omassa näkymässä ei ole
välilehtiä eikä osoitekenttää, historiaa tai kirjanmerkkejä; kioskitilaa ei
käytetä. Kierrosten 2–3 välilehtipalkki, komentoarkki ja historialukija
jäävät pois.

### Mitä muuttui

- **Kuvassa on Chrome-ikkuna sellaisena kuin host sen ajaa.** Mittasin
  google-chromen Xvfb:ssä ilman ikkunanhallintaa: välilehtirivi on 40 px ja
  työkalurivi 47 px, joten sivulle jää 1280 × 713. Kirjanmerkkipalkki vie
  34 px lisää, kun Chrome näyttää sen (oletuksena vain uudella
  välilehdellä). Ikkunapainikkeita ei ole, joten ikkunaa ei voi kuvasta
  pienentää eikä sulkea.
- **Habitatin palkissa** ovat *Oma selain*, vuoro, puhelimen
  näppäimistöpainike, ⋯ sekä Valmis tai ×. Välilehtiä, originia ja
  *Sulje välilehti* -toimintoa ei ole.
- **Chromen omat ohjaimet ovat osa kuvaa.** Klikkaus välilehteen, ×, +,
  ←, ↻, osoiteriviin, ☆ tai kirjanmerkkiin ottaa ohjauksen kuten klikkaus
  sivulle. Jos agentti on kesken, tulee tuttu kysymys, ja klikkaus tehdään
  vasta *Ota ohjaus nyt* -valinnan jälkeen.
- **⋯-valikko** on kierroksen 2 valikko ilman *Sulje välilehti*
  -toimintoa. Siihen tuli kaksi lisäystä. *Sulje ponnahdusikkuna* näkyy
  vain, kun ponnahdusikkuna on edessä, koska ponnahdusikkunassa ei ole omaa
  sulkemispainiketta ja pääikkuna jää sen alle. Työpöydällä valikon lopussa
  on lisäksi lause pikanäppäimistä.
- **Ponnahdusikkuna:** 420 × 520 kokoiseksi pyydetty ikkuna avautui
  mittauksessa koko näytön kokoisena. Siinä oli vain luku -osoiterivi
  (34 px) eikä sulkemispainiketta. Henkilö näkee siis ponnahdussivun koko
  kuvassa osoitteineen. Se sulkeutuu, kun sivu sulkee itsensä (tavallinen
  kirjautumisen kulku), tai ⋯ › *Sulje ponnahdusikkuna* -valinnasta.
  **Hostin pitää** sovittaa uusi ponnahdusikkuna näyttöön heti sen
  auetessa samalla `activateWindow`-kutsulla, jota valinta jo käyttää,
  ja merkitä se statusiin, jotta ⋯ osaa tarjota sulkemisen. Sulkeminen
  käyttää hostin nykyistä ikkunan sulkupyyntöä.
- **Pikanäppäimet:** oma selain pitää ⌘T, ⌘W ja ⌘N itsellään, eikä sivu voi
  ottaa niitä. ⌘L, ⌘R ja Alt+← sivu voi ottaa, joten ne menevät
  etä-Chromelle kuten muutkin näppäimet. Tämä pitää vielä tarkistaa
  labissa. Valitsin vihjeeksi yhden lauseen ⋯-valikkoon enkä mitään
  kuvaan, koska kuvan + ja × ovat näkyvissä ja pysyvä rivi veisi kuvasta
  tilaa. ⌘W on ainoa näppäin, josta on haittaa, koska se sulkisi Habitatin
  kesken työn. Siksi Habitat pyytää selainta varmistamaan sivulta
  poistumisen silloin, kun ohjaat, ja ⌘W kysyy ensin eikä sulje.
- **Viimeisen välilehden × kuvassa sulkee Chromen**, kuten Chrome tekee.
  Habitat sulkee silloin näkymän ja kertoo syyn, ja agentti avaa selaimen
  uudelleen, kun tarvitsee sitä.
- **Kuvan koko (kuva · sivulle jäävä korkeus, kirjanmerkkipalkki pois):**

  | Ikkuna | 1 Koko ikkuna | Nykyinen |
  | --- | --- | --- |
  | 1440 × 900 | 1097 × 686 · 611 px | 1139 × 712 · 635 px |
  | 1440 × 780 (läppäri) | 1097 × 686 · 611 px | 966 × 604 · 538 px |
  | 390 × 844 | 386 × 241 · 215 px | 372 × 233 · 207 px |

  Kuvan sisältö on nyt sama kuin tuotannossa, joten ero tulee vain
  kehyksestä. Läppärillä sivu on 73 px korkeampi kuin nyt. 1440 × 900
  -ikkunassa se on 24 px matalampi, koska paneelin leveys rajaa kuvaa.
  Kierroksen 2 kioskitilassa sivu oli 686 px. Kirjanmerkkipalkki vie
  29 px (puhelimessa 10 px).

### Mitä host ei enää tarvitse kierroksista 2–3

- `--kiosk`-tilaa eikä koko näytön ponnahdusikkunoita.
- `active`-kenttää statusiin eikä Habitatin välilehtilistaa.
- Osoitteen avaamispyyntöä (`Page.navigate` / `Target.createTarget`),
  http(s)-rajausta eikä oletushakukoneen lukemista `Preferences`-tiedostosta.
- Historian SQLite-lukijaa (uusi Go-riippuvuus) eikä historiapyyntöä.
- Kirjanmerkkilaajennusta tai Habitatin omaa kirjanmerkkilistaa.
- Takaisin- ja päivitysnäppäinten lähettämistä ⋯-valikosta.

Edelleen tarvitaan kierroksen 2 etäleikepöydän luku kopioinnin jälkeen ja
uutena ponnahdusikkunan sovitus ja merkintä (yllä).

### Päätökset myöhempää katselmointia varten

- Klikkaus Chromen omiin ohjaimiin ottaa ohjauksen kuten klikkaus sivulle,
  ja kesken se kysyy ensin. Habitat ei erottele niitä, koska kuva on yksi
  etänäyttö.
- Historia ja kirjanmerkit ovat Chromen omia. Agentti voi siis avata
  `chrome://history`-sivun kuten minkä tahansa sivun. Kierroksen 3 ajatus,
  ettei historiaa näytetä agentille, ei enää päde. Raja on sama Unix-raja
  kuin ennenkin, koska agentti voi jo nyt lukea profiilin tiedostot.
- Viimeisen välilehden sulkeminen sulkee selaimen, eikä sitä estetä.
- Kun ohjaat, ⌘W kysyy varmistuksen (`beforeunload`).
- Kirjanmerkkipalkki noudattaa Chromen asetusta, eikä sitä pakoteta päälle.
  Sen saa näkyviin Chromen omasta valikosta kuvassa.
- Leikepöydän turvaominaisuudet ja Valmis säilyvät kierroksen 2 mukaisina.

### Kysymys Jarille

1. Saako host merkitä statusiin, mikä ikkuna on ponnahdusikkuna (pieni
   sopimusmuutos), jotta ⋯ voi tarjota *Sulje ponnahdusikkuna*? Ilman sitä
   ponnahdusikkunaa, joka ei sulje itseään, ei saa kuvasta kiinni, koska
   oma selain ottaa ⌘W:n.

## Kierros 3

Prototyyppi: `design-system/prototypes/rounds/2026-11-28-palvelinselain-kehys-3/`
(`NOTES.md`), tulos
`design-system/prototypes/dist/2026-11-28-palvelinselain-kehys-3/offline.html`.
Valitsimessa **1 Osoite palkissa** ja **2 Komentoarkki**. Tarkistettu
1440 × 900, 1440 × 780 ja 390 px, Päivä ja Yö, palkin ohjainten
vierekkäisyys mukaan lukien. Avautuu Habitatin teemassa.

### Päätökset (Jari 28.11.)

Kierroksen 2 kehys ja kioskitila hyväksytty. *Avaa osoite…* tarvitaan, ja
lisäksi historia ja mahdollisesti kirjanmerkit.

### Mitä muuttui (sama molemmissa suunnissa)

- **Osoite.** Aktiivisen välilehden origin palkissa on painike. Sen voi
  avata myös ⋯ › *Avaa osoite…* tai ⌘L/Ctrl+L. Kentässä on valmiina sivun
  osoite valittuna, joten kirjoittaminen korvaa sen. ↵ avaa sivun nykyisessä
  välilehdessä. ⌥↵/Alt+Enter ja palkin **+** (puhelimessa välilehtivalikon
  *Uusi välilehti*) avaavat uudessa. ⌘T:tä ei voi käyttää, koska oma selain
  ottaa sen.
- **Ehdotukset** kirjoittaessa: ensin osuma, jonka origin alkaa
  kirjoitetulla, sitten kirjoitettu itse (osoite tai *Hae Googlella: …*).
  Sen jälkeen tulevat avoimet välilehdet (*Vaihda välilehteen*),
  kirjanmerkit ja historia. Tyhjä kenttä näyttää kirjanmerkit ja viimeisimmät
  sivut.
- **Haku:** teksti, joka ei ole osoite, haetaan palvelinselaimen
  oletushakukoneella, ja rivi nimeää sen. Vain http- ja https-osoitteet
  avautuvat. Esimerkiksi `javascript:` ja `file:` näyttävät syyn eivätkä
  avaudu.
- **Kun agentti ohjaa:** kentän avaaminen ei ota ohjausta, koska kenttä on
  Habitatin eikä sivun. Sivun avaaminen ottaa ohjauksen kuten välilehden
  valinta. Jos agentti on kesken, tulee tuttu kysymys, ja sivu avautuu
  vasta *Ota ohjaus nyt* -valinnan jälkeen tai kun agentin toiminto päättyy.
  Kentän alareunassa sanotaan tämä etukäteen.
- **Takaisin ja Lataa uudelleen** ovat ⋯-valikossa pikanäppäimineen
  (Alt+← / ⌘[, Ctrl/⌘R). Ne tarvitaan, koska kioskitila vei Chromen omat
  painikkeet, eikä puhelimessa tai kosketuksella ole näppäimiä. Molemmat
  muuttavat sivua, joten ne ottavat ohjauksen samalla tavalla.
- **Historia** (⋯ › *Historia*, ⌘Y/Ctrl+H): kirjanmerkit, *Tänään* ja
  *Aiemmin*, otsikko, origin ja aika, sekä haku. Rivi avaa sivun nykyisessä
  välilehdessä. Alalaidassa lukee, mistä tieto tulee. *Tyhjennä historia…*
  avaa Chromen oman *Poista selaustiedot* -sivun uuteen välilehteen. Siinä
  on oletuksena valittuna vain *Selaushistoria*, eikä evästeitä eli
  kirjautumisia poisteta, ellei niitä valitse.
- **Kirjanmerkit (minimi):** ☆ kentässä tai ⋯ › *Lisää kirjanmerkki*
  (⌘D/Ctrl+D), lista ehdotusten ja historian alussa ja × poistaa.
  Katselmointipalkin *Kirjanmerkit* poistaa ne näkyvistä vertailua varten.

### Suunnat

1. **Osoite palkissa:** origin muuttuu kentäksi palkissa, ja ehdotukset
   avautuvat sen alle. Historia on paneeli kuvan oikeassa reunassa.
2. **Komentoarkki (suositus):** yksi arkki kuvan päällä osoitteelle,
   ehdotuksille, kirjanmerkeille ja historialle. ⋯ › *Historia* avaa saman
   arkin tyhjällä kentällä.

Suosittelen kakkosta. Sama yksi pinta palvelee osoitetta, historiaa ja
kirjanmerkkejä, ja se on sama työpöydällä ja puhelimessa. Lisäksi kierroksella
2 hyväksytty palkki pysyy ennallaan eikä vaihdu kesken kentäksi. Ykkönen on
tutumpi selaimen näköisenä, mutta siinä on kaksi pintaa (pudotuslista ja
paneeli).

### Mistä historia ja kirjanmerkit tulevat, ja mitä host tarvitsee

- **Historia on palvelinselaimen oma** eli Chromen `History`-tietokanta
  profiilissa. Siinä ovat myös agentin avaamat sivut, koska Chrome ei
  kirjaa, kuka sivun avasi. Chrome lukitsee tiedoston käytön ajaksi, joten
  hostin pitää lukea siitä kopio. CDP:ssä ei ole historiarajapintaa.
  Tarvitaan **SQLite-lukija Go:hon (uusi riippuvuus)** ja henkilön näkymälle
  oma pyyntö (haku ja raja). Tieto näytetään Habitatin listana eikä
  `chrome://history`-sivuna kuvassa, jotta agentin kuvakaappaukset eivät
  näe sitä.
- **Agentti ei saa uutta komentoa.** Historia, kirjanmerkit ja avaaminen
  kulkevat henkilön ohjausreittiä samaan tapaan kuin välilehden sulkeminen
  nyt. Agentin kiinteä komentojoukko (`agentpolicy_linux.go`) pysyy
  ennallaan. Agentti ajaa samana Unix-käyttäjänä ja voi yhä lukea profiilin
  tiedostoja suoraan. Tämä on sama raja kuin nyt, eikä kierros muuta sitä.
- **Avaaminen:** uusi henkilön ohjauspyyntö (osoite, välilehti tai uusi).
  Host tekee `Page.navigate` tai `Target.createTarget` ja ottaa ohjauksen.
  Host hyväksyy vain http(s)-osoitteet sekä yhden
  `chrome://settings/clearBrowserData`-osoitteen. Hakuosoitteen host muodostaa
  Chromen oman oletushakukoneen asetuksesta (`Preferences`, Google, ellei
  sitä ole vaihdettu).
- **Tyhjennys** on Chromen oma sivu, joten hostissa ei ole omaa
  poistokoodia, ja Chrome itse sanoo, mitä poistuu.
- **Takaisin ja Lataa uudelleen** lähetetään näppäiminä kuvan läpi
  (Alt+←, F5), joten ne eivät vaadi hostilta mitään. Labissa pitää vielä
  tarkistaa, että kioskitilan Chrome tottelee niitä.
- **Kirjanmerkit:** Chromen oman `Bookmarks`-tiedoston lukeminen on
  helppoa, mutta lisääminen ja poistaminen eivät onnistu. CDP:ssä ei ole
  kirjanmerkkirajapintaa, ja Chrome kirjoittaa tiedoston muistista päälle.
  Kirjoittaminen vaatisi joko hostin lataaman laajennuksen kirjautuneeseen
  selaimeen (uusi komponentti) tai Habitatin oman listan (toinen paikka
  totuudelle). **Suosittelen jättämään kirjanmerkit pois.** Historian
  ehdotukset vievät takaisin käytyihin sivuihin jo kahdella merkillä.

### Päätökset myöhempää katselmointia varten

- Kentän avaaminen ei ota ohjausta, mutta sivun avaaminen, Takaisin ja
  Lataa uudelleen ottavat. Kun agentti on kesken, ne kysyvät ensin.
- Vain http(s). Haku käyttää palvelinselaimen oletushakukonetta, ei
  Habitatin valitsemaa.
- Historiaa ei näytetä agentille, eikä sitä ole kuvassa.
- Pikanäppäimet toimivat vain, kun fokus on näkymässä. Muuten ne menevät
  omalle selaimelle.

### Kysymykset Jarille

1. Komentoarkki (suositus) vai Osoite palkissa?
2. Saako host lukea Chromen historian SQLite-kopiosta? Se on uusi
   Go-riippuvuus.
3. Jätetäänkö kirjanmerkit pois (suositus)? Jos ne halutaan: laajennus
   palvelinselaimeen vai Habitatin oma lista?

### Jarin vastaukset kierrokseen 2 (28.11.2026)

- Kierros 2 on hyvä.
- Kioskitila: **sopii** (ponnahdusikkunat koko näytön kokoisiksi).
- **Avaa osoite… tarvitaan.** Lisäksi selaimen historian selaaminen ja
  mahdollisesti kirjanmerkit. Prototyypataan (kierros 3) ennen toteutusta.
- Toteutus vasta, kun osoitteen kirjoittaminen, historia ja kirjanmerkit on
  prototyypattu.

## Kierros 2

Prototyyppi: `design-system/prototypes/rounds/2026-11-27-palvelinselain-kehys-2/`
(`NOTES.md`), tulos
`design-system/prototypes/dist/2026-11-27-palvelinselain-kehys-2/offline.html`.
Valitsimessa **1 Paneeli** ja **Nykyinen** (tuotannon arkki saman sivun
ympärillä). Tarkistettu 1440 × 900, 1440 × 780 ja 390 px, Päivä ja Yö.

### Päätökset (Jari 27.11.)

Paneeli; etänäyttö pysyy kiinteänä 1280 × 800; Chromen välilehtirivi pois
kuvasta; `<` / `>` pois; ⋯-valikosta pois *Liitä pitkä teksti…*,
*Kirjoita sivulle…* ja *Kopioi valinta koneellesi*; *Sulje välilehti*;
Valmis ennallaan.

### Mitä muuttui

- **Kuvassa on vain sivu.** Chromen välilehti- ja osoiterivi eivät näy,
  joten sivu saa koko 800 px korkeuden (ks. löydös alla). Aktiivinen
  välilehti näyttää palkissa originin (`tunnistus.example`), koska Chromen
  osoiteriviä ei enää ole. Kirjautumissivulla näkyy näin yhä, kenelle
  tunnukset annetaan.
- **Ei `<` / `>`.** Klikkaus kuvaan ottaa ohjauksen ja levittää paneelin.
  Tuotannon *Keskustelu*-reuna kaventaa sen keskustelun viereen.
- **⋯-valikko:** *Ota ohjaus* (tai *Anna agentille ja jatka katsomista*),
  *Leikkaa*, *Kopioi* ja *Liitä*, joiden pikanäppäimet näkyvät (⌘X/⌘C/⌘V,
  muilla Ctrl), sekä *Sulje välilehti*, *Sulje selain* ja lause siitä,
  mitä agentti saa käyttää. Leikkaa, Kopioi ja Liitä toimivat kuten
  näppäimet kuvassa. Kun agentti odottaa, ne ottavat ensin ohjauksen, ja
  kun agentti on kesken, ne kysyvät ensin.
- **Puhelin:** palkissa on näppäimistöpainike silloin, kun ohjaat. Se
  kohdistaa näkymättömän kentän, joten puhelimen oma näppäimistö aukeaa, ja
  jokainen merkki menee sivulle näppäilynä kuten työpöydällä. Kuvassa lukee
  *Kirjoitus menee sivulle*. Näin siksi, että etäkuva ei ole tekstikenttä
  eikä voi itse avata näppäimistöä. Erillinen tekstidialogi olisi ylimääräinen
  askel, ja tällä tavalla salasanakin näkyy vain sivun omana peitettynä
  kenttänä. noVNC:n oma käyttöliittymä tekee saman. Näppäimistön liittäminen
  menee samaa reittiä kuin ⌘V.
- **Nykyinen** on valitsimen toinen kohta, ja sen kuvaan on piirretty
  Chromen välilehti- ja osoiterivi. Sivulle jäävä korkeus näytöllä:

  | Ikkuna | Paneeli | Nykyinen |
  | --- | --- | --- |
  | 1440 × 900 | 686 px | 634 px |
  | 1440 × 780 (läppäri) | 686 px | 538 px |
  | 1280 × 720 | 586 px | 484 px |
  | 390 × 844 | 241 px | 207 px |

### Löydös: miksi Chromen välilehdet näkyvät ja mikä ne piilottaa

- Host käynnistää Chromen tavallisena ikkunana
  (`internal/browserhost/host_linux.go`, `chromeArgs`:
  `--window-position=0,0`, `--window-size`). Koko 1280 × 800 tulee
  `internal/cli/browser_linux.go`:sta. Tavallisessa ikkunassa välilehti- ja
  osoiterivi vievät 88 px, ja sivulle jää 1280 × 712. Mittasin tämän Chromella
  Xvfb:ssä.
- **`--kiosk` piilottaa molemmat.** Sivu on silloin 1280 × 799 (+12 %
  korkeutta samassa kuvassa). Uusi välilehti (`target=_blank`, CDP
  `Target.createTarget`) avautuu samaan ikkunaan, joten Habitatin palkki on
  ainoa välilehtinäkymä. Tämäkin on mitattu.
- **Ponnahdusikkuna on yhä oma ikkunansa**, ja sillä on kioskitilassakin
  oma vain luku -osoiterivi (36 px). Host sovittaa ponnahdusikkunan jo nyt
  näyttöön (`activateWindow`: `windowState: "normal"` ja näytön rajat). Kun
  tilalle laitetaan `windowState: "fullscreen"`, osoiterivi katoaa ja
  ponnahdusikkuna täyttää kuvan kuten välilehti. Kokeilin tämän. Hostin
  pitää tehdä sama myös uudelle ponnahdusikkunalle sen auetessa.
- **Seuraukset:** osoitetta ei näe eikä voi kirjoittaa kuvassa, joten
  origin näkyy Habitatin palkissa. Chromen takaisin- ja päivityspainikkeet
  katoavat. Chromen omat kuplat (salasanan tallennus, lupakysymykset,
  latauskupla) on ankkuroitu työkaluriviin, ja niiden käytös kioskitilassa
  pitää katsoa labissa ennen toteutusta, samoin Alt+← ja F5 näppäiminä.
  Muutos on hostin käynnistysvalitsin ja yksi CDP-kutsu. Valtuuksia ei siirry.

### Päätökset myöhempää katselmointia varten

- **Leikepöydän turvaominaisuudet:** etäleikepöytä tyhjennetään yhä
  palautuksessa, ja sitä käytetään vain painalluksesta (kieltäytymisen
  painike), ei varareittinä. Poistettu pitkän liitteen dialogi kantoi
  lauseen, ettei teksti ole agentilta piilossa. Se siirtyi leikepöydän
  kautta liittämisen kuittaukseen (*Agentti näkee leikepöydän, kunnes annat
  selaimen takaisin*). *Kopioi valinta koneellesi* korvautui Kopioi- ja
  Leikkaa-toiminnoilla sekä ⌘C:llä ja ⌘X:llä. Etäkopio tulee koneellesi yhä
  vain omasta painalluksestasi silloin, kun ohjaat, eikä agentin kopio
  koskaan. Tätä varten hostin pitää lukea etäleikepöytä kopiointinäppäimen
  jälkeen. ⋯ *Liitä* lukee oman leikepöytäsi, ja selain kysyy siihen luvan
  ensimmäisellä kerralla. ⌘V ei tarvitse lupaa.
- Viimeistä välilehteä ei suljeta, kuten kierroksessa 1. Tuotannon host
  korvaa sen tyhjällä välilehdellä ja sulkee sitten. Toteutus seuraa
  hostia, ellei toisin päätetä.
- Muut kierroksen 1 päätökset pysyvät: näkymän sulkeminen silloin, kun
  ohjaat, antaa selaimen takaisin, eikä Ota ohjaus -painiketta ole.

### Kysymykset Jarille

1. Saako host ajaa Chromea kioskitilassa ja tehdä ponnahdusikkunoista koko
   näytön kokoisia? Silloin osoiterivi ja Chromen takaisin-painike katoavat
   kuvasta, ja palkki näyttää originin.
2. Riittääkö, että sivut avaa agentti, vai tarvitaanko ⋯-valikkoon
   *Avaa osoite…*, koska osoiteriviä ei enää voi kirjoittaa?

### Jarin vastaukset kierrokseen 1 (27.11.2026)

- **Paneeli** on paras.
- Etänäytön koko pysyy kuten nyt; Jari: "En usko, että sitä tarvitaan" (ei koon seurantaa). Alkuperäinen lause: "tila,
  jossa tämä aina on, on se ikkuna joka on jo nyt": ei koon seurantaa).
- Kun välilehdet ovat Habitatin palkissa, ne eivät saa näkyä myös etäkuvassa
  (Chromen oma välilehtirivi pois kuvasta).
- `<` / `>` -painikkeet pois.
- ⋯ on hyvä, mutta *Liitä pitkä teksti…*, *Kirjoita sivulle…* ja *Kopioi
  valinta* pois. Valikossa voi olla *Leikkaa* ja *Liitä* pikanäppäimineen.
  Pitkän tekstin liittäminen hoituu ⌘V:llä.
- *Sulje tämä välilehti* → *Sulje välilehti*.
- **Valmis**-painike on erityisen hyvä: juuri tällaista suoraviivaisuutta.
- Näkymän sulkeminen silloin, kun ohjaat, antaa selaimen agentille: **kyllä**.

## Kierros 1

Prototyyppi: `design-system/prototypes/rounds/2026-11-27-palvelinselain-kehys-1/`
(tilat, rakennus ja tarkistus sen `NOTES.md`:ssä), tulos
`design-system/prototypes/dist/2026-11-27-palvelinselain-kehys-1/offline.html`.
1440 ja 390 px, Päivä ja Yö.

### Jarin palaute (27.11.)

1. Liian monta askelta: *Ota ohjaus*, *Valmis*, *Sulje selain*. Välilehteä ei
   voi sulkea.
2. *Leikepöytä*-valikko on turha, koska ⌘/Ctrl+V liittää jo ilman sitä.
3. Kuva on pieni.

### Kevyempi kehys (sama kaikissa suunnissa)

- **Ota ohjaus -painike pois.** Klikkaus tai näppäin kuvassa ottaa
  ohjauksen, kuten tuotannossa jo nyt. Näppäimistön käyttäjälle sama on
  ⋯-valikossa.
- **Yksi lopetus.** Kun ohjaat, **Valmis** antaa selaimen agentille,
  tyhjentää etäkoneen leikepöydän ja sulkee näkymän. Kun agentti ohjaa, ×
  vain sulkee näkymän. *Anna agentille ja jatka katsomista* on ⋯-valikossa.
  *Sulje selain* siirtyi ⋯-valikkoon.
- **Välilehdet näkyvät välilehtinä.** Edessä oleva on korostettu, ja sen ×
  näkyy aina. Ponnahdusikkuna on oma välilehtensä, jossa on merkki
  *ponnahdus*. Puhelimessa ja pillerissä välilehdet ovat valikossa, jossa on
  myös *Sulje tämä välilehti*. ⌘W ei voi toimia, koska oma selain sulkisi
  Habitatin välilehden ennen kuin sivu saa painalluksen.
- **Leikepöytä-painike pois.** ⌘/Ctrl+V kirjoittaa tekstin näppäilyinä
  kuten nyt. Jos tekstissä on rivinvaihto tai yli 1 000 merkkiä, kuittauksessa
  on painike *Liitä leikepöydän kautta*. ⋯-valikossa ovat *Liitä pitkä
  teksti…*, *Kirjoita sivulle…* (puhelimessa myös palkin avainpainike, koska
  kuva ei avaa näppäimistöä), *Kopioi valinta koneellesi* ja lause *Agentti
  saa käyttää kaikkea, mihin tämä selain on kirjautunut*.
- **Vuoro näkyy kahdesta paikasta:** reunasta (tuotannon katkoviiva =
  agentti, yhtenäinen = sinä) ja palkin sirusta. Agentin pyyntö näkyy palkin
  alla, kunnes otat ohjauksen. Tuotannon kesken-kysymys ja *Ota, kun se on
  valmis* ovat ennallaan.

### Suunnat: missä selain asuu ja miten ohjaimet ovat sen päällä

1. **Paneeli:** selain on tuotannon oikeassa paneelissa (`ViewSplit`), ja
   sen yläreunassa on ohut palkki. Kun ohjaat, paneeli on leveä, ja
   keskustelu on yhden painalluksen päässä. Sivupalkki vie kuitenkin tilaa,
   joten kuva on suunnilleen nykyisen kokoinen.
2. **Ikkuna (suositus):** selain täyttää ikkunan, ja palkki on sama.
3. **Pilleri:** kuva täyttää ikkunan, ja ohjaimet kelluvat sen päällä
   pillerissä. Pilleri peittää sivun yläreunaa, vaikka sen voi siirtää
   alas.

Suositus on 2 Ikkuna. Se antaa suurimman kuvan niin, ettei mikään peitä
sivua. Palkki ja käytös ovat samat kuin Paneelissa, joten paikan voi vaihtaa
myöhemmin ilman uutta kehystä.

### Miksi kuva on pieni

- **Etänäyttö on kiinteä 1280 × 800.** `internal/cli/browser_linux.go`
  antaa koon. Host käynnistää Xvnc:n tällä `-geometry`-koolla ja Chromen
  samalla `--window-size`-koolla. Katselin (`BrowserViewer.tsx`) käyttää
  noVNC:n asetuksia `scaleViewport = true`, joka skaalaa kuvan isommaksi tai
  pienemmäksi laatikkoonsa sopivaksi, ja `resizeSession = false`.
- **Kuva on siis niin iso kuin sille jäävä laatikko.** Nykyinen arkki on
  enintään 1180 × 860 px. Siitä vievät tilaa otsikkorivi, ikkunarivi,
  totuusrivi, välit ja kehys. Mitattu kuvan leveys ja osuus 1280 × 800:sta:

  | Ikkuna | Nykyinen | 1 Paneeli | 2 Ikkuna | 3 Pilleri |
  | --- | --- | --- | --- | --- |
  | 1440 × 900 | 1139 px · 89 % | 1097 · 86 % | 1360 · 106 % | 1430 · 112 % |
  | 1440 × 780 (läppäri) | 966 · 75 % | 1097 · 86 % | 1168 · 91 % | 1238 · 97 % |
  | 1280 × 720 | 870 · 68 % | 937 · 73 % | 1072 · 84 % | 1142 · 89 % |
  | 390 × 844 (puhelin) | 372 · 29 % | 386 · 30 % | 386 · 30 % | 384 · 30 % |

- **Voisiko näyttö seurata näkymän kokoa?** Teknisesti kyllä. TigerVNC:n
  Xvnc hyväksyy koon muutoksen asiakkaalta (`AcceptSetDesktopSize`, oletus
  päällä; tarkistettu `Xvnc -help`), ja noVNC pyytää sitä, kun
  `resizeSession = true`. Chrome-ikkuna ei kuitenkaan seuraa itsestään,
  koska ikkunanhallintaa ei ole. Hostin pitäisi asettaa ikkunan rajat CDP:llä,
  samaan tapaan kuin välilehden valinta jo nyt sovittaa ikkunan näytön
  rajoihin. Hinta: näyttö on yksi ja yhteinen, joten sivun asettelu muuttuu
  agentin alla (taitekohdat, osoittimen paikka, kuvakaappaukset).
  Prototyypin valinta *Näyttö seuraa kokoa* näyttää ehdotuksen: kun sinä
  ohjaat, sivu piirtyy näkymän kokoiseksi 1:1, ja kun annat sen takaisin,
  koko palaa 1280 × 800:aan. Hyöty on suurin puhelimessa, jossa kuva on nyt
  29 % alkuperäisestä eikä tekstiä voi lukea.

### Päätökset myöhempää katselmointia varten

- **Näkymän sulkeminen silloin, kun ohjaat, antaa selaimen takaisin.**
  Tuotannossa arkin sulkeminen tyhjentää etäleikepöydän mutta jättää
  ohjauksen sinulle. Tauon jälkeinen palautus toimii vain, kun katselin on
  auki, joten agentti jää odottamaan, kunnes joku antaa selaimen takaisin.
- **Leikepöydän turvaominaisuudet säilyvät:** etäkoneen leikepöytä
  tyhjennetään palautuksessa, sitä käytetään vain painalluksesta (kuittauksen
  painike tai ⋯) eikä koskaan varareittinä, pitkän liitteen dialogi sanoo,
  ettei teksti ole agentilta piilossa, ja etäkopio tulee koneellesi vain
  pyydetystä kopioinnista.
- **Ehdotan pudotettavaksi** erillisen *Salasana näppäilyinä* -kentän.
  ⌘V kirjoittaa salasanankin jo näppäilyinä ilman leikepöytää, ja puhelimen
  *Kirjoita sivulle* -kenttä on oletuksena piilotettu. Pysyvä totuusrivi
  siirtyy ⋯-valikkoon. Agentti saa yhä käyttää kirjautumisia, ja keskustelun
  Selain-kortti kertoo agentin käynnin.
- Välilehden valinta tai sulkeminen ottaa ohjauksen kuten nyt, koska se
  muuttaa agentin maailmaa. Viimeistä välilehteä ei suljeta. Escape ei sulje
  näkymää silloin, kun ohjaat, vaan menee sivulle.
- **Host-tieto:** status ei kerro, mikä välilehti on edessä (`windows`:
  `id`, `title`, `origin`, `agent`). Korostus ja *Sulje tämä välilehti*
  tarvitsevat `active`-kentän sopimukseen, tai näkymän pitää muistaa
  viimeksi valitsemansa välilehti.

### Kysymykset Jarille

1. Ikkuna vai Paneeli? Paneelissa keskustelu on vieressä, mutta läppärillä
   kuva on noin 6 % pienempi kuin Ikkunassa.
2. Saako näyttö seurata näkymän kokoa silloin, kun ohjaat? Tämä on
   host-muutos, ja agentin sivun asettelu vaihtuu siksi aikaa.
3. Saako näkymän sulkeminen silloin, kun ohjaat, antaa selaimen agentille,
   vai pitäisikö ohjauksen jäädä sinulle?
