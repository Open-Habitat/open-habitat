# Työtilojen sivu · kierros 5

Issue `server-browser-hard-to-find`. Ylläpitäjä valitsi kierroksen 4 suunnan
*Sivu* 26.12.2026: Työtilat avaa sivun, joka kattaa sen, mitä etusivu oli
näkymänä. Reuna ja painallus on päätetty. Akseli on **mitä varten sivulle
tullaan**. Tuotteen etusivusta on oma kierroksensa.

## Versiot

**1 Odottavat (suositus): mikä tarvitsee minua.** Odottavat asiat joka
työtilasta, kysymykset ensin ja sitten uusin vastaus. Työtila on ryhmä asian
vieressä. Kysymykseen vastaa painamalla vaihtoehtoa, muut aukeavat paikallaan
luettavaksi ja vastattavaksi. Muut työtilat ovat alla nimen mukaan.
Maksaa: kun moni odottaa, muut työtilat jäävät alas. 900 pikselin ikkunassa
näkyy aamulla 7 työtilaa ja kymmenen odottaessa 4. Työtilan paikka vaihtuu sen
mukaan, odottaako siellä jokin. Samat otsikot ovat palstassa vieressä.

**2 Kartta: missä mikäkin on.** Jokaisella työtilalla on samankokoinen ruutu,
joka ei liiku. Ruudussa on tärkein asia ja miksi se odottaa. Painallus avaa
työtilan ruudun päälle, ja kartta pysyy takana.
Maksaa: yksi painallus enemmän jokaiseen vastaukseen. Avoin ruutu peittää
naapureitaan, joten kolmen läpikäynti vie viisi painallusta. Lyhyt teksti
katkeaa 900 pikselin ikkunassa. Hiljaiset vievät yhtä paljon tilaa kuin muut.

**3 Yksi kerrallaan: mitä tässä työtilassa on.** Työtilat vasemmalla, valittu
oikealla: keskustelut katsauksineen, tuotokset, ajastukset ja tiedostojen tila.
Tämä on samalla työtilan oma sivu, ja sillä on sama osoite.
Maksaa: muualta näkyy vain, montako odottaa. Aamun kolmesta asiasta näkyy yksi.
Reunan ja palstan viereen tulee kolmas luettelo, ja 900 pikselin ikkunassa
sisällölle jää noin 300 px. Puhelimessa luettelo ja työtila ovat eri ruutuja.

**4 Alkupiste.** Kierroksen 4 sivu samalla koodilla. Vain kuvakekytkin puuttuu.

## Etusivun kortit ja tämä sivu

| Kortissa nyt | 1 | 2 | 3 | 4 |
| --- | --- | --- | --- | --- |
| Tila | merkki, ja ryhmittely kertoo sen | ruudun väri, merkki ja luku | merkki ja luku | sana |
| Tilannekatsaus | vastaus aukeaa sen sijaan | sama | kokonaan | ei ole |
| *Seuraavaksi* | odottavilla, enintään 2 riviä | tärkeimmällä | kaikilla | ei ole |
| Arkistoi | joka rivillä | avatussa ruudussa | joka rivillä | työtilan sivulla |
| Avaa | avaa tähän, *Avaa keskustelu* vie | sama | sama | vie keskusteluun |
| Valmiiden määrä | ei ole | ei ole | *Arkistoidut* | ei ole |
| Git-haara ja muutokset | ei ole | poikkeus ruudussa | *Tiedostot* | ei ole |

Valmiiden määrä jäi pois 1:stä ja 2:sta, koska sillä ei tehdä sivulla mitään.
Se on työtilan sivulla. Arkistoinnin voi kumota.

**Palsta vieressä** kertoo otsikon ja ajan. 1 toistaa otsikot, mutta tuo niihin
kysymyksen, seuraavan askeleen tai vastauksen alun ja paikan vastata. Käynnissä
olevista se näyttää vain määrän, koska palsta kertoo loput. 2 tuo työtilojen
paikat ja hiljaiset. 3 tuo tuotokset, ajastukset ja katsaukset. Alkupiste
toistaa palstan otsikot tuomatta niihin mitään.

## Mitä rivi sanoo

Kysymys, muuten ajantasaisen katsauksen *Seuraavaksi*, muuten viimeisen
vastauksen ensimmäinen rivi. Vanha, puuttuva tai kesken oleva katsaus ei siis
jätä aukkoa eikä siitä kerrota: vastauksen alku riittää. Vanhaa ei näytetä,
kuten ei nytkään. Aamussa sähkölaskun katsaus on kesken ja retkien vanha.

Luettu vastaus lakkaa odottamasta kuten nyt, mutta pysyy sivulla paikallaan
poistumiseen asti. Kysymys odottaa, kunnes siihen vastataan.

## Mikä liikkuu katsoessa

- 1: ei mikään. Uusi odottava tulee ilmoituksena listan ylle, puhelimessa alas,
  ja paikalleen vasta painamalla *Näytä*. Vastattu jää näkyviin merkinnällä
  *Vastasit*.
- 2: ruudun sisältö ja väri vaihtuvat, paikka ei koskaan. Uusi työtila tulee
  viimeiseksi. *Järjestä* siirtää ruutuja, ja etsiminen himmentää muut.
- 3: luettelon merkit vaihtuvat. Valitun työtilan rivit pysyvät osioissaan.
- 4: kaikki järjestyy uudelleen, ja kortit vaihtavat paikkaa.

## Mitä näkyy

Ikkunan korkeus 800 px. Työtila tai asia lasketaan, kun se näkyy kokonaan.
Kartan ruutu lasketaan yhdeksi asiaksi, vaikka siinä odottaisi useampi.

| | 1 | 2 | 3 | 4 |
| --- | --- | --- | --- | --- |
| Työtiloja 15:stä, aamu, 1280 / 900 | 15 / 7 | 15 / 15 | 15 / 15 | 14 / 5 |
| Odottavia 3:sta, aamu, 1280 / 900 | 3 / 3 | 3 / 3 | 1 / 1 | 3 / 3 |
| Työtiloja, kun 10 odottaa | 6 / 4 | 15 / 15 | 15 / 15 | 8 / 5 |
| Odottavia 10:stä | 6 / 5 | 8 / 8 | 1 / 1 | 10 / 5 |
| Työtiloja, kun on hiljaista | 13 / 6 | 15 / 15 | 15 / 15 | 15 / 15 |
| Odottavia 6:sta, kiireinen työtila | 6 / 6 | 3 / 3 | 4 / 4 | 5 / 5 |

1 näyttää kymmenestä vähemmän kuin 4 leveässä ikkunassa, koska rivillä on myös
asia eikä pelkkä otsikko.

## Painallukset avoimelta sivulta

`check-view.mjs` painaa jokaisen reitin. Muualta tullessa lisää yksi.
Kirjoittamista ei lasketa.

| | 1 | 2 | 3 | 4 |
| --- | --- | --- | --- | --- |
| Vastaa kysymykseen valitsemalla | 1 | 2 | 1, jos työtila on valittuna, muuten 2 | 2 |
| Lue vastaus ja vastaa omin sanoin | 2 | 2 | 3 | 2 |
| Lue kaikki kolme odottavaa | 3 | 5 | 5 | 5 |
| Arkistoi luettu | 1 | 2 | 2 | 2 |
| Uusi keskustelu hiljaisessa työtilassa | 1 | 1 | 2 | 1 |
| Avaa työtilan tuotos | 2 | 2 | 2 | 2 |
| Työtilan kaikki asiat | 1 | 2 | 1 | 1 |
| Piilota työtila | 2 | 3 | 2 | 2 |
| Lisää työtila | 1 | 1 | 1 | 1 |

## Muut ratkaisut

- **Työtilan oma sivu** tarvitaan yhä 1:ssä ja 2:ssa: piilottaminen, poisto,
  asetukset ja vanhat keskustelut ovat siellä. 3 korvaa sen.
- **Nimellä etsiminen** tulee yli 12 työtilalla. Enter avaa ensimmäisen,
  Vaihto+Enter aloittaa siinä keskustelun. 1:ssä kenttä ei ole valmiina, koska
  sinne tullaan vastaamaan.
- **Hiljaista**: 1 tarjoaa *Jatka tästä*, kolme viimeisintä, joissa on seuraava
  askel. 2 ja 3 näyttävät saman kuin aina.
- **Yksi työtila**: 1 ja 2 toimivat sellaisinaan. 3:n luettelossa on yksi rivi.
  **Ei yhtään**: kaikissa sama selitys ja *Lisää ensimmäinen työtila*.
- **Puhelin**: 1 on yksi palsta. 2:ssa on kaksi ruutua rinnan, ja työtila nousee
  alhaalta. 3:ssa valitaan ensin luettelosta, ja *Seuraava odottava* vie eteenpäin.
- **Vain poikkeus näkyy.** Ajastus, joka ei käynnistynyt, näkyy kaikissa
  kolmessa. Se ei näy nyt palstassa eikä etusivulla. Tuotokset ja lähettämättömät
  muutokset eivät ole odottavia asioita, joten 1 ei näytä niitä.

## Suositus

**1 Odottavat.** Se on ainoa, jossa asia hoituu yhdellä painalluksella siitä,
missä sen näkee, ja se säilyttää etusivun *Seuraavaksi*-rivin siellä, missä sillä
on käyttöä. Sen heikkous on kapea ikkuna, kun moni odottaa. Silloin työtilaan
pääsee etsimällä tai palstan kautta. Jos työtiloja haetaan sivulta useammin kuin
vastauksia, 2 on parempi: se on ainoa, jossa kaikki 15 ja kaikki odottavat
työtilat näkyvät aina. 3 on paras työtilan sivuksi, vaikka sitä ei valittaisi
tähän.

## Mitä toteutus tarvitsee

Tuote tietää jo kysymyksen vaihtoehtoineen, tilan, muuttuneiden tiedostojen ja
lähettämättömien muutosten määrän. Ne tulevat jo sovelluksen tilan mukana.

| Lisäksi | Missä | Hinta |
| --- | --- | --- |
| Vastauksen ensimmäinen rivi suljetulla rivillä | 1, 2, 3 | Uusi tieto hostilta. Nyt tulevat vain vastauksen tunnus ja aika. Ilman sitä rivi on katsaukseen asti pelkkä otsikko |
| Katsaus | 1, 2, 3 | Yksi luku keskustelua kohti kuten nyt. Vain näkyville, koska etusivu lukee nyt kaikki kerralla (@front-page-reads-every-recap) |
| Koko vastaus avattaessa | 1, 2, 3 | Keskustelun historian luku, joka on jo olemassa |
| Vastaaminen | 1, 2, 3 | Samat komennot kuin keskustelussa. Kesken jäänyt teksti pitää säilyttää samassa luonnoksessa |
| Ajastuksen epäonnistuminen | 1, 2, 3 | Yksi ajastusten luku sivua avattaessa |
| Tuotokset työtiloittain | 2, 3 | Näkymien ja tiedostojen luettelot, jotka tuntevat keskustelun mutta eivät työtilaa |
| Ruutujen järjestys | 2 | Uusi tieto tilin asetuksiin |
| Työtilan sivun nimi, kuvake, ääni ja malli | 3 | Siirretään tähän, täällä ne puuttuvat |

## Mitä ylläpitäjän pitää päättää

1. Versio: 1, 2, 3 vai 4?
2. Saako kysymykseen vastata suoraan sivulta avaamatta keskustelua?
3. Saako host lähettää vastauksen ensimmäisen rivin luettelon mukana?

## Mikä on tuotannosta

Kuori, palsta, keskustelu, kenttä, työtilan toiminnot, kortit, merkit, pinnat ja
painikkeet. Omia ovat reuna, neljä sivua ja lyhennetyt muut sivut. Etusivu on
kuten kierroksella 4. Haku, tilivalikko ja tuotokset vain kertovat, mitä ne
tekisivät. Ikkuna on 900–1280 px paneelin mukaan, ja kapeampi paneeli näyttää sen
pienempänä. Sisältö on keksittyä.

## Hetken avaaminen, myös videota varten

Osoitteella `?v=2&at=ten&step=1` tai sivulla kutsulla, joka valmistuu, kun hetki
on ruudulla:

```js
await round.show({v: 1, at: "answer", step: 0, theme: "dark"});
round.next();                          // hetken seuraava askel
await round.show({v: 2, at: "live"});  // ei etene itsestään
round.next();                          // yksi valmistuu
round.next();                          // tulee uusi kysymys
```

- `v`: 1–4. `step` on otettujen askelten määrä, oletus 0. Askeleet ovat
  `data.ts`:n `WALKS`-taulussa (puhelimen 3: `PHONE3`) ja taulukon reitit
  `TASKS`-taulussa. `round.walk(at, v)` palauttaa hetken askeleet.
- `at`: `day`, `answer`, `start`, `busy`, `ten`, `quiet`, `live`, `three`, `one`,
  `none`, `w900`, `phone`.
- Käsin avattuna *Valmistuu* etenee itsestään 2,5 ja 6 sekunnin kohdalla.

## Rakentaminen ja tarkistus

```sh
round=rounds/2026-12-26-tyotilojen-sivu-5
cd design-system/prototypes
node build-round.mjs "$round"
export PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright
node check-round.mjs "$round" --out <kuvahakemisto>
node "$round/check-view.mjs" dist/${round#rounds/}/offline.html <toinen hakemisto> light 1280 1 walk
```

`check-view.mjs` tarkistaa yhden version yhdessä teemassa ja leveydessä (1280, 900,
760, 390) Habitatin sisältökäytännöllä. Viimeinen sana on osa: `walk` käy hetket,
`keys` laskee painallukset ja kokeilee näppäimistön, `press:0/3` painaa joka kolmannen
ohjaimen. Osat voi ajaa rinnakkain.
