# Mallin valinta, kierros 4: kuinka paljon sivu sanoo itse

Pohjana on kierroksen 3 valittu suunta Työpöytä: sivu, sen kaksi listaa rinnakkain ja valitsin. Tässä muuttuvat vain tekstit ja yksityiskohdat.

**Akseli: kuinka paljon sivu sanoo itsestään.**

**Suositus: Karsittu (1).** Sivulla on alle puolet lähtökohdan sanoista, mutta mallien vertailu säilyy kokonaan: mihin malli sopii, kuinka nopea se on ja mitä se kuluttaa näkyvät yhdellä silmäyksellä. Vertailun takia sivu valittiin. Versioissa 2 ja 3 sanoja on enää vähän vähemmän, ja kumpikin luopuu vertailusta. Karsitussa myös kaksi listaa mahtuu rinnakkain 900 pikselin ikkunaan, jossa lähtökohta vaihtui välilehdiksi.

| Versio | Mitä se tekee | Mitä se maksaa |
| --- | --- | --- |
| 1 Karsittu | Sama sivu vähemmin sanoin. Kaikki mallit on taulukko: nimi, mihin, nopeus, kulutus ja plus. | Eniten sanoja kolmesta. Palkit on luettava otsikoiden kautta. |
| 2 Valitusta | Listoilla on vain nimiä ja merkkejä. Kaikki muu kerrotaan valitusta mallista, ja se myös lisätään ja poistetaan siellä. | Malleja verrataan painelemalla ne läpi yksi kerrallaan. Lisääminen ja poistaminen vievät yhden painalluksen enemmän. Oletustasoja ei näe yhdellä silmäyksellä edes valitsimessa. |
| 3 Poikkeava | Teksti vain siitä, mikä poikkeaa: estetty, uusi versio, käytöstä maksettava, muu kuin Medium, palvelun ääripäät. | Opusta ja Sonnetia ei erota toisistaan, jos ei tunne niitä. Hiljaisuus on opittava: puuttuva sana tarkoittaa ”tavallinen”. Siirto- ja poistomerkit näkyvät vasta rivin kohdalla. |
| 4 Lähtökohta | Kierroksen 3 Työpöytä sen omista tiedostoista. | |

## Voiko yhä valita oikein?

| | Käyttänyt yhtä mallia | Tuntee kaikki |
| --- | --- | --- |
| 1 | Kyllä. ”Vaikeimmat työt” ja neljän palkin kulutus samalla rivillä riittävät Fablen arvioimiseen. | Kyllä, ja kulutuksen näkee ilman painallusta. |
| 2 | Kyllä, mutta vain malli kerrallaan. Edellinen on muistettava. | Kyllä, ja lista on nopein lukea. |
| 3 | Osittain. ”Kuluttaa eniten” varoittaa Fablesta, mutta keskimmäisistä ei kerrota mitään. | Kyllä. |

## Sanoja näkyvissä

Koko sivun tai valitsimen sanat, myös vierityksen takana olevat; vain ruudunlukijalle tarkoitetut eivät ole mukana. Mitattu rakennetusta sivusta (`measure.mjs words`). Mallien nimet ovat mukana, ja niitä on yli puolet versioiden 2 ja 3 sanoista. Tietokoneen Puhelin-hetki laskee kaksi puhelinta yhteen.

| Hetki | Tietokone: 1 · 2 · 3 · 4 | Puhelin: 1 · 2 · 3 · 4 |
| --- | --- | --- |
| Sivu | 100 · 71 · 74 · 239 | 18 · 14 · 16 · 39 |
| Malli ja taso | 100 · 72 · 77 · 240 | 27 · 28 · 24 · 67 |
| Lisää tuntematon | 100 · 63 · 74 · 239 | 78 · 54 · 64 · 152 |
| Uusi versio | 110 · 80 · 85 · 257 | 24 · 34 · 22 · 58 |
| Estetyt | 87 · 67 · 68 · 239 | 25 · 18 · 22 · 49 |
| Pitkä lista | 131 · 90 · 100 · 288 | 47 · 31 · 40 · 82 |
| Valitsin | 23 · 19 · 17 · 33 | 23 · 19 · 17 · 33 |
| Ensimmäinen päivä | 82 · 64 · 60 · 212 | 24 · 18 · 18 · 62 |
| 900 px | 100 · 71 · 74 · 39 | 18 · 14 · 16 · 39 |
| Puhelin | 41 · 33 · 33 · 72 | 18 · 14 · 16 · 39 |

Lähtökohta näyttää 900 pikselissä vain toisen listan kerrallaan, joten sen luvut ovat siinä pieniä.

## Jokainen teksti

Kohtalo koskee versiota 1. Poikkeamat versioissa 2 ja 3 on kerrottu perustelussa.

### Sivu

| Teksti kierroksessa 3 | Kohtalo | Miksi |
| --- | --- | --- |
| Asetukset › Tekoäly | pois | Takaisin-nuoli vie sinne, mistä tultiin. Asetuksissa sijainnin kertoo asetusten oma valikko. |
| Mallit | pysyy | Sivun nimi. |
| Listasi näkyy kaikkialla, missä malli valitaan… | tarvittaessa | Kukaan ei tee sivulla mitään toisin sen vuoksi. Kuuluu Selitä-tilan korttiin. |
| Valmis | nuoleksi | Jokainen muutos tallentuu heti, ja Valmis antaa ymmärtää muuta. Paluu tarvitaan yhä. |
| Oma lista, Kaikki mallit | pysyy | Erottavat kaksi listaa. Versiossa 3 vain ruudunlukijalle ja välilehdissä. |
| Näin se on valitsimessa | pois | Sen näkee valitsimesta. |
| Aloitat näillä. Ota pois ne, joita et tarvitse… | pois | Rasti rivillä sanoo saman. |
| Taso rivillä (Medium) | pysyy | Se kertoo, minkä tason painallus valitsimessa antaa. Versiossa 2 vain valitusta, versiossa 3 vain muu kuin tavallinen. |
| Claude-tilaus, ChatGPT-tilaus rivillä | tarvittaessa | Merkki kertoo palvelun, ja tilaus on tavallinen. Käytöstä maksettavassa lukee ”maksat käytöstä”; ilman sitä kaksi Haiku 5.5 -riviä olisivat samannäköisiä. |
| Palvelun otsikko: Claude-tilaus | lyhyempi: Claude | Avaimella käytettävä on Anthropic API, joten ne erottuvat. |
| maksu käytön mukaan | lyhyempi: maksat käytöstä | |
| vain keskusteluihin | pysyy | Mallia ei voi antaa ajastukselle. |
| Mallin kuvaus (Kyvykkäin vaikeimpiin töihin; hitain ja kallein.) | lyhyempi: Vaikeimmat työt | Nopeus ja kulutus ovat jo palkeissa. ”Kallein” oli tilauksesta väärä sana. |
| Nopeus ja Kulutus jokaisen palvelun kohdalla | kerran | Otsikko toistuu vain, kun se vaihtuu Hinnaksi. |
| Hidas, Suurin… palkkien alla | pois | Palkki näyttää saman ja sitä on helpompi verrata. Ruudunlukija kuulee sanan. |
| Ei tietoa | viivaksi | Ruudunlukija kuulee ”Ei tietoa”. |
| Vanhempi versio | pois | Mallit tulevat näkyviin vasta kohdasta Vanhemmat, ja numero kertoo loput. |
| Vanhemmat mallit (4) | lyhyempi: Vanhemmat (4) | Listan viimeinen rivi, ei erillinen painike. |
| Valitun kuvaus, maksaja, nopeus ja kulutus | pois | Samat tiedot ovat vieressä taulukossa. Versiossa 2 ne ovat vain täällä. |
| Ajattelutaso, jolla malli alkaa | lyhyempi: Ajattelutaso | Mallin sivulla taso on oletus. Versiossa 3 merkki. |
| Miettii kohtuullisesti. Riittää useimpiin töihin. | lyhyempi: Riittää useimpiin töihin. | Tason nimi ei kerro, milloin se kannattaa valita. Versiossa 3 vain muusta kuin tavallisesta. |
| Tällä mallilla on vain yksi ajattelutaso. | pois | Ei ole mitä valita. |
| Käytössä: ajastus Kuukausikooste. | tarvittaessa | Merkitsee vasta poistettaessa, ja silloin se sanotaan. |
| Ota pois ja rasti | rasti | Yksi tapa poistaa. Kaikkien mallien ✓ on vain merkki eikä poista. Versiossa 2 tapa on Poista valitun kohdalla. |
| Lisää listalle ja plus | plus | Yksi tapa lisätä. Versiossa 2 Lisää valitun kohdalla. |
| Nuolet ylös ja alas | tarvittaessa | Katso kohta Painikkeet. |
| Palveluntarjoaja torjui mallin | lyhyempi: Ei toimi tililläsi | Tuotteessa jo käytetty sanonta. Kertoo, että on valittava toinen. |
| Ylläpitäjä on keskeyttänyt | lyhyempi: ylläpitäjä keskeytti | Kerran palvelun kohdalla. Sen malleja ei luetella, koska niitä ei voi lisätä. Omalla listalla malli jää paikalleen. |
| Malli palaa käyttöön, kun ylläpitäjä sallii sen. | pois | Rivi pysyy listalla harmaana. |

### Uusi versio ja ilmoitukset

| Teksti kierroksessa 3 | Kohtalo | Miksi |
| --- | --- | --- |
| Opus 5.6 on ilmestynyt. | lyhyempi: Uusi: Opus 5.6 | |
| Vaihto pitää tason ja paikan. | pois | Sen näkee rivistä heti, ja Kumoa on vieressä. |
| Ajastukset ja oletukset eivät vaihdu. | tarvittaessa | Vain jos jokin käyttää vanhaa: silloin ilmoitus nimeää sen, kuten poistettaessa. Esimerkissä mikään ei käytä. |
| Vaihda | pysyy | Tavallinen valinta yhdellä painalluksella. |
| Pidä molemmat | pois | Sama syntyy uuden version plussasta. |
| Pidä vanha | pysyy | Ilman sitä tarjous ei poistuisi. |
| GPT-6.1 Luna poistui listalta. Sitä käyttää yhä ajastus… | lyhyempi | ”GPT-6.1 Luna poistettu. Ajastus Kuukausikooste käyttää sitä yhä.” Muuten luulisi ajastuksenkin vaihtuneen. |
| Kumoa | pysyy | Korvaa varoitukset ennen tekoa. |
| Listalla on oltava ainakin yksi malli | tarvittaessa | Sanotaan, kun viimeistä yritetään poistaa. |

### Valitsin

| Teksti kierroksessa 3 | Kohtalo | Miksi |
| --- | --- | --- |
| Maksaja rivillä | tarvittaessa | Kuten sivulla. |
| Taso rivillä | pysyy | Kuten sivulla. |
| Ajattelutaso ja mallin nimi | lyhyempi: Ajattelutaso | Valittu malli on merkitty juuri yllä. |
| Tason lause | lyhyempi | Versiossa 3 pois. |
| Vain tähän keskusteluun, oletus on Medium. | tarvittaessa, lyhyempi: Vain tässä keskustelussa. | Muuten luulisi muuttaneensa oletusta. |
| Nyt, ei listalla | lyhyempi: Ei listalla | Kertoo, miksi rivi on erillään. |
| Uusi versio: Opus 5.6, Katso | lyhyempi: Uusi: Opus 5.6, Vaihda | Vaihto onnistuu heti eikä vie sivulle. |
| Kaikki mallit | pysyy | |
| Muokkaa listaa | kynäksi | Vihje ja ruudunlukija sanovat ”Muokkaa listaa”. |
| Takaisin | nuoleksi | |

## Tasojen nimet

Low, Medium, High ja Max ovat palvelujen omia nimiä ja pysyvät, jotta ne ovat samat kuin muualla. Tavallinen ihminen tarvitsee kaksi asiaa: mikä on tavallinen ja mitä suuremmasta seuraa. Siksi Mediumista sanotaan ”Riittää useimpiin töihin”, Highista ”Hitaampi” ja Maxista ”Hitain, kuluttaa eniten”.

## Kulutus ja hinta

Tilauksen mallista sanotaan **Kulutus**, koska se kuluttaa kiintiötä. Avaimella käytettävästä sanotaan **Hinta**, koska siitä tulee lasku. Versiossa 3 ne ovat ”Kuluttaa eniten” ja ”Kallein”. Palkit vertaavat yhä vain saman palvelun malleja.

## Painikkeet

- **Järjestys:** vedetään pisteistä, tai nuolinäppäimet niiden kohdalla. Pisteiden painallus tuo riville kaksi nuolta rastin paikalle, joten järjestäminen onnistuu myös ilman vetämistä ja näppäimistöä. Esc tai uusi painallus vie ne pois.
- **Lisääminen** valitsee uuden mallin ja vie näppäimistön suoraan sen tasoon.
- **Uusi versio** vaihtuu valitsimessa kahdella painalluksella avaaminen mukaan lukien. Kierroksessa 3 siihen meni kolme, ja se vei pois viestistä.

Painallukset avatusta sivusta tai valitsimesta (`measure.mjs use`), puhelimen luku sulkeissa, jos se eroaa:

| | 1 | 2 | 3 | 4 |
| --- | --- | --- | --- | --- |
| Toinen malli keskusteluun | 1 | 1 | 1 | 1 |
| Mallin oletustaso | 1 (2) | 1 (2) | 1 (2) | 1 (2) |
| Fable listalle | 1 (2) | 2 (3) | 1 (2) | 1 (2) |
| Luna pois | 1 | 2 | 2 | 1 |

## Ulkoasu

- Korttien yläreunat ja otsikot ovat samalla tasolla. Kaikki mallit on yksi kortti, ja nimet, palkit ja plussat ovat omissa sarakkeissaan.
- Palvelun merkki on kerran otsikossa eikä jokaisella rivillä.
- Vihreä tarkoittaa valittua ja tarjottua toimintoa. Rasti ja palkit ovat harmaita.
- 900 pikselin ikkunassa kaksi listaa on rinnakkain kaikissa kolmessa. Pyynnössä oli kaksi välilehteä, mutta lyhyemmillä riveillä niitä ei enää tarvita. Välilehdet tulevat vasta, kun sivulla itsellään on alle noin 590 pikseliä, ja puhelimessa. Puhelimessa version 1 palkit näkyvät, kierroksessa 3 ne puuttuivat.

## Mitä ruudunlukija kuulee

Merkillä on aina nimi, ja poistettu selitys ei jää piiloon luettavaksi. Rivistä kuuluu esimerkiksi ”Sonnet 5.5, Medium, Claude”, taulukosta ”Fable 5.2, Vaikeimmat työt, Nopeus hidas, Kulutus suurin”. Versioissa 2 ja 3 taso luetaan, vaikka sitä ei näy. Kahvasta kuuluu ”Siirrä Opus 5.5, paikka 2/4” ja siirron jälkeen uusi paikka.

## Englanti ja japani

Kaikki kolmen version tekstit ovat tiedostossa `texts.ts` kolmella kielellä. Kokeile osoitteella `&lang=en` tai `&lang=ja`; sivun kehys ja arviointipalkki eivät käänny kokonaan. Japani odottaa kieltä osaavan lukijaa.

| Suomi | Englanti | Japani |
| --- | --- | --- |
| Mallit · Oma lista · Kaikki mallit | Models · My list · All models | モデル · マイリスト · すべてのモデル |
| Nopeus · Kulutus · Hinta | Speed · Usage · Price | 速度 · 消費量 · 料金 |
| Vaikeimmat työt · Vaativa työ · Arki · Kevyt arki · Pikkuasiat | Hardest work · Demanding work · Everyday work · Light everyday work · Small tasks | 最も難しい作業 · 難しい作業 · 日常の作業 · 軽い日常の作業 · ちょっとした用事 |
| Vanhemmat (4) | Older (4) | 旧モデル (4) |
| maksat käytöstä · vain keskusteluihin · ylläpitäjä keskeytti | pay per use · conversations only · paused by the administrator | 従量課金 · 会話のみ · 管理者が停止中 |
| Ei toimi tililläsi | Not available on your account | お使いのアカウントでは利用できません |
| Uusi: Opus 5.6 · Vaihda · Pidä vanha | New: Opus 5.6 · Replace · Keep old | 新着: Opus 5.6 · 更新 · 旧版のまま |
| Ajattelutaso · Vain tässä keskustelussa. | Thinking level · This conversation only. | 思考レベル · この会話のみ。 |

## Mitä toteutus tarvitsee (kierrokset 1–4)

1. Daemon lukee ja kirjoittaa listan, järjestyksen ja oletustasot Pi:n asetusten kautta (`enabledModels`, `modelThinkingLevels`). Lähtölista kirjoitetaan vasta ensimmäisessä muutoksessa. Tyhjää listaa ei kirjoiteta, koska se tarkoittaa Pi:ssä kaikkia malleja.
2. Perusmallien sääntö ilman Haikua yhteen paikkaan daemoniin.
3. Jokainen keskustelu käynnistetään nimetyllä mallilla. Muuten järjestyksen muuttaminen voisi vaihtaa mallin.
4. Yksi valitsin kaikkiin paikkoihin: viesti, uusi keskustelu, työtilan oletus, ajastus, varamalli. Ajastuksessa vain keskusteluihin käyvä malli on harmaana syineen.
5. Sivu Asetukset › Tekoäly › Mallit, johon valitsimen kynä vie. Takaisin palaa sinne, mistä tultiin, ja luonnos säilyy. Oletusmallin asetus ja lista näyttävät saman tason.
6. Uuden version tunnistus daemonin ”vanhempi”-ryhmittelyn avulla. Vaihto pitää tason ja paikan, ja se on tarjolla sekä sivulla että valitsimessa.
7. Tieto siitä, mikä ajastus tai työtila mallia käyttää, poiston ja vaihdon ilmoitukseen.
8. Lyhyet ”mihin sopii” -sanat, nopeus ja kulutus malliperheittäin nykyisten kuvausten tilalle, ja maksutapa, joka vaihtaa Kulutuksen Hinnaksi.
9. Tekstit luetteloon suomeksi, englanniksi ja japaniksi, ja Selitä-tilan kortit sivulle, listalle, palkeille ja tasoille. Sivulta poistettu selitys siirtyy niihin.
10. Ajastukselle oma taso, jos se hyväksytään.

## Ylläpitäjän päätettävä

1. Mikä versio? Suositus: Karsittu.
2. Saako uuden version vaihtaa suoraan valitsimessa? Suositus: kyllä, Kumoa on vieressä.
3. Missä Pidä vanha muistetaan? Suositus: selaimessa. Toisella laitteella tarjous näkyy silloin kerran uudelleen. (Auki kierrokselta 3.)
4. Saako ajastus oman tason? Suositus: kyllä. (Auki kierrokselta 1.)

## Miten katsoa

Hetket ovat yläreunassa samat joka versiossa, ja palkki laskee näkyvät sanat ja painallukset. Ne ovat myös osoitteessa: `?v=1&at=month`. Versiot ovat 1–4 ja hetket `edit`, `level`, `add`, `month`, `barred`, `long`, `daily`, `day1`, `w900` ja `phone`. Teema tulee osoitteesta `#ah-theme=dark` tai `?theme=dark`.

**Videota varten** sama ilman osoitetta: `window.round.show(2, "month")` näyttää version ja hetken alusta. `round.versions` ja `round.moments` luettelevat ne. Kun hetki on valmis, elementillä `.mo-app` on attribuutti `data-prepared`. Ohjaimet löytyvät valitsimilla `[data-open-row="<malli>"]`, `[data-see="<malli>"]` (versio 2), `[data-testid="add:<malli>"]`, `[data-testid="drop:<malli>"]`, `[data-testid="news-swap"]`, `[data-level] [data-testid="segment-max"]`, `[data-pick="<malli>"]`, `[data-testid="chip"]` ja `[data-testid="done"]` (takaisin). Mallin tunnus on esimerkiksi `claude-bridge/claude-opus-5-5`.

Sisältö on keksittyä eikä mikään tallennu. Kierros käyttää kierroksen 3 tiedostoja (malliluettelo, Lähtökohta), joten kierros 3 poistetaan vasta yhdessä tämän kanssa.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-26-mallin-pikavalinta-4
node design-system/prototypes/check-round.mjs rounds/2026-12-26-mallin-pikavalinta-4 --out <kuvahakemisto>
node design-system/prototypes/rounds/2026-12-26-mallin-pikavalinta-4/measure.mjs [words|use|press|fit] [versio]
```
