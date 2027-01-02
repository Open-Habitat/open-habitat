# Käyttöliittymän design

Open Habitatissa käyttäjä lukee agenttikeskustelua ja seuraa sen työtä.
Keskustelu on pääsisältö; rauhallinen navigaatio, tilamerkit ja toiminnot
auttavat löytämään olennaisen keskeyttämättä lukemista. Käyttöliittymä toimii
työpöydällä ja puhelimessa, vaaleana, tummana ja korkealla kontrastilla.

Tämä sivu kertoo, miltä käyttöliittymä näyttää ja miten se käyttäytyy, ja
miksi. Ratkaisut on sovittu Jarin kanssa katselmoinneissa ja
prototyyppikierroksilla, joten niiden muuttaminen on hänen päätöksensä eikä
toteutuksen tai uuden prototyypin sivutuote. Kunkin ratkaisun päivä ja kierros
löytyvät rivin Git-historiasta. Kun sivu ei sano jotain, ratkaisu tehdään sen
hengessä: hiljainen oletus, yksi tapa sanoa sama asia, ja tila sellaisena kuin
host sen tietää.

[Tuotekuvaus](../docs/product.md) kertoo käyttökulut ja toiminnan rajat.
Yhteiset värit, mitat, fontit ja liike ovat [tokeneissa](tokens/).
[Vedokset](drafts/) näyttävät sommittelun ja esitystilat:
[Navigaatio ja asetukset](drafts/Navigaatio%20ja%20asetukset.dc.html) on
navigaation, paluunäkymän, työtilasivun ja asetusten viite,
[Kontrollitilat ja agentin tila](drafts/Kontrollitilat%20ja%20agentin%20tila.dc.html)
kuvaa yhteisen tilojen esityskielen,
[Pi-keskustelun lohkot](drafts/Pi-keskustelun%20lohkot.dc.html) sisältöjen
esityskielen ja [Agentin vuoro](drafts/Agentin%20vuoro.proto.html) agentin
vuoron rakenteen. Vedoksen ehdollinen tila on esimerkki, ei toteutettu
host-fakta: sen näyttäminen edellyttää, että host antaa sitä tukevan tiedon.

Tuotantokomponentit ovat `web/src/components/`-hakemistossa, ja
`web/AGENTS.md` kertoo sovelluksen ja visuaalisten komponenttien vastuut.
[Design-kierros](process.md) kertoo designerin ja toteuttajan työnjaon sekä
vedosten sovittamisen toteutukseen, ja [testausohje](../TESTING.md) visuaalisen
vertailun aineiston ja tarkistukset.

## Ilme ja luettavuus

Oletustila on hiljainen. Näkymässä on yksi ensisijainen toiminto kerrallaan;
toissijaiset toiminnot ovat hillittyjä. Reunat erottavat pinnat, ja varjot
kuuluvat kelluviin valikoihin, laatikoihin ja viimeisimpään vievään
painikkeeseen. Kopiointi näkyy hiljaisena toimintona viestin tai koodilohkon
yhteydessä.

Näkymä aukeaa vähällä luettavalla, ja ihminen avaa itse lisää sen mukaan, mitä
haluaa nähdä. Monta tekstiriviä yhdellä kertaa tuntuu tulvalta, vaikka jokainen
rivi olisi perusteltu, ja tärkein hukkuu muiden joukkoon. Avattu pysyy auki ja
suljettu kiinni, jotta hallinta on ihmisellä. Ihmistä odottava tai rikki oleva
asia näkyy silti aina avaamatta. Hallinta tarkoittaa avaamista ja sulkemista
siinä, missä asia on, eikä uusia asetuksia, koska niistä tulisi lisää luettavaa.

Vältä koristeellista sivuraitaa, kuten levennettyä `border-left`iä tai
`inset`-varjoa pinnan sivussa: se on helposti toistuva maneeri, jos kuvake,
teksti tai pinta kertoo jo saman asian. Tila näkyy merkistä ja tekstistä,
ja jos pinta tarvitsee lisäksi korostusta, suosi pehmeää taustaa ja koko
reunan ympäri 1 px:n tilan viivaa (`--ah-*-line`). Tietoa kantava raita,
kuten yhteisen keskustelun kirjoittajan väri, on kuitenkin sallittu;
olennainen tieto ei silloinkaan saa jäädä pelkän värin varaan.
Epäonnistunut työkalurivi on reunoiltaan samanlainen kuin onnistunut.
Neutraalit 1 px:n jakoviivat paneelien välissä, lainauksen harmaa viiva ja
vuoron aikajana eivät ole koristeellisia korostusraitoja.

Käyttöliittymä on suomeksi ja englanniksi. Instrument Sans on ihmisen
tekstille ja JetBrains Mono poluille, komennoille, repoille ja muille
koneellisille tunnisteille. Tunnisteet säilyvät siinä muodossa, jossa käyttäjä
kohtaa ne terminaalissa. Fontit tulevat tuotteen mukana, ja yhteiset ikonit
pitävät ulkonäön samana käyttöjärjestelmästä riippumatta.

Tekstiasteikon pienin koko on `--ah-size-meta`. Juokseva teksti,
monospace-tunnisteet, isoilla kirjaimilla kirjoitetut labelit ja kentän
sisäiset kontrollit eivät alita sitä, jotta myös pienet tiedot ovat
luettavia. Koko otetaan tokenista, myös `font`-lyhenteessä; suhteellinen
pienennys saa alarajakseen saman tokenin. Nimikirjaimet, laskurit ja
kirjainkuvakkeet piirretyn muodon sisällä ovat merkkejä, eivät tekstiaskel:
niiden koko määräytyy muodosta. Tekstin nosto ei suurenna näitä muotoja.

Täällä suositaan symboleita. Toiminnot ja tilat näytetään ikoneilla ja
pienillä graafisilla merkeillä aina, kun merkitys on tunnistettava: uusi
keskustelu "+", päivitys kahtena kiertävänä nuolena, sulkeminen, arkistointi,
tiedot ja tila. Kun valitaan sanan ja kuvakkeen välillä, kuvake voittaa, ja
tekstipainike on poikkeus. Sanan työn tekee vihjeteksti: pelkällä ikonilla on
aina saavutettava nimi ja vihje, joka kertoo tarkemmin, mitä painike tekee,
esimerkiksi henkilörivin palautuskuvakkeella *Palauta oletukseen (20 GiB)*.

Järjestelmäteema on oletus; käyttäjä voi valita myös vaalean, tumman tai
korkean kontrastin teeman. Fokus näkyy kaikissa kolmessa teemassa. Vähennetyn
liikkeen asetus poistaa pulssit ja siirtymät, joten liike vain täydentää
tekstillä tai merkillä kerrottua tietoa. Pitkä teksti ja zoomaus saavat
kasvattaa sisältöä peittämättä toimintoja.

## Painikkeet

Kaikki painikkeet, segmentit ja pillerit ovat yksi primitiivi
(`ControlButton` ja `Segmented` tiedostossa
`web/src/components/ControlElements.tsx`). Koon ratkaisee painikkeen rooli
eikä näkymä: näkymä valitsee roolin eikä aseta painikkeelle korkeutta,
sivutäytettä tai fonttikokoa, jolloin sama toiminto on samankokoinen kaikkialla.
Mitat ovat tokeneina tiedostossa `tokens/spacing.css`
(`--ah-control-page|row|inline` sekä fontti, sivutäyte, ikoni ja väli).

| Rooli | Mihin | Työpöytä | Puhelin | Teksti | Ikoni |
| --- | --- | --- | --- | --- | --- |
| `page` | näkymän päätoiminto: käyttöönotto, vahvistus, lähetys | 44 | 44 | 14,5 | 18 |
| `row` | kortin tai listarivin toiminto, yläpalkin ikonit | 32 | 40 | 13 (14) | 16 |
| `inline` | pillerit, segmentit, kentän tai palkin sisäiset kontrollit | 26 | 32 | 12 | 14 |

Ikonipainike on neliö, jonka sivu on roolin korkeus. Hierarkia on yhteinen:
ensisijainen täytetty, toissijainen ja hiljainen tekstipainike sävytetyllä
pinnalla, vaarallinen punainen ja pehmeä vaarallinen. Ikoni on tekstin
vasemmalla tekstin keskilinjalla roolin kiinteällä välillä. Kulma on 8 px;
pillerit ovat täysin pyöreitä. Segmentit ovat kosketuksissa toisiinsa
upotetulla uralla, ja valittu segmentti nousee pinnaksi. Natiivit avattavat
(`<details>`, kuten Valmiit ja Arkisto) saavat sivupalkin nuolen selaimen
kolmion sijaan.

Siirtyminen toiselle sivulle saa olla kevyt tekstilinkki eikä painike, kun
toiminto vain vie sivulle eikä tee mitään muuta: sille annetaan sivun aksentin
tekstiväri, ikoni ja fokusrengas, mutta ei painikkeen pintaa tai reunaa.
Esimerkiksi avoimen kysymyksen *Lisätietoa* ja näkymän linkki ovat tällaisia
linkkejä kysymyksen alla ennen vastauksia.

Fokusrengas on 2 px ja 1 px kontrollin ulkopuolella (`--ah-focus-width`,
`--ah-focus-offset`), jolloin se vie `--ah-focus-room` (3 px) tilaa. Kolme
asiaa pitää sen ehjänä. Vierekkäiset erilliset kontrollit ovat vähintään
`--ah-control-gap` (6 px) päässä toisistaan, jolloin renkaat eivät peitä
toisiaan. Toisiinsa kiinni olevat segmentit piirtävät renkaan sisäpuolelleen
(`--ah-focus-inset`). Vierivä säiliö jättää reunaansa vähintään
`--ah-focus-room`-verran tilaa, ja näppäimistöfokuksen vierittämä kontrolli
pysähtyy saman verran reunan sisäpuolelle (`scroll-margin`).

### Pienet painikkeet

Pienelle painikkeelle ei tehdä omaa kieltä: se on sama primitiivi rivin
roolissa, ja hover, painettu, fokus ja korkea kontrasti ovat tuotannon
yhteiset tilat.

- Koko tulee riviroolista, myös ikonipainikkeelle. Puhelimessa näkyvän pinnan
  ulkopuolelle ulottuva osuma-alue on vähintään `--ah-touch`. Väli on
  vähintään `--ah-control-gap`, eivätkä osuma-alueet tai fokusrenkaat peitä
  toisiaan.
- Sanoin nimettyjen painikkeiden vieressä pienellä ikonipainikkeella on
  toissijaisen painikkeen pinta ja reuna. Pelkkä ikoni ilman pintaa kuuluu
  vain rivin tai kentän sisälle, kuten polun kopiointi.
- Saavutettava nimi kertoo teon ja kohteen. Hoverin ja näppäimistöfokuksen
  vihje sanoo saman tai yhden rivin enemmän. Kosketus ei näytä vihjettä,
  joten ikonin on oltava tuttu, ja Explain-kortti säilyy sen kohdalla.
- Estetty toiminto pysyy paikallaan ja sen selitys saa näppäimistöfokuksen;
  vihje kertoo eston syyn.
- Toiminnot ovat yksi nimetty `role=group`: päätoiminto ensin, sitten luo,
  avaa muualla ja piilota. Poista on viimeinen, vähintään `--ah-s4` erillään
  edellisestä painikkeesta, punaisena ikonina toissijaisella pinnalla.
- Arkistoi/Palauta vaihtaa nimeä ja ikonia, ei käytä `aria-pressed`-tilaa.

Välit ja poiston etäisyyden mittaa selaintesteissä
`web/tests/control-spacing.ts`.

## Pinnat ja huomautukset

Laatikoita on kahdenlaisia, ja kumpikin on yksi komponentti: kortti on
`Surface` (`web/src/components/Surface.tsx`) ja huomautus sisällön seassa
`Callout` (`web/src/components/Callout.tsx`). Näkymä valitsee tason, täytteen,
tilan tai sävyn eikä piirrä pohjaa, reunaa, kulmaa, täytettä tai varjoa itse.
Silloin sama asia näyttää samalta kaikkialla, eikä jokainen näkymä keksi omaa
korttiaan, joka eroaa muista pikselin tai sävyn verran. Näkymän oma luokka
saa asetella sisällön, ei piirtää toista laatikkoa.

`Surface`:

| Valinta | Arvot | Mihin |
| --- | --- | --- |
| `level` | `card` (oletus) · `sunken` · `floating` | kortti sivulla · pinta toisen pinnan sisällä (lainaus, linkin viesti, tiivistyksen rivi) · muun sisällön päällä (selitys, päätteen ja editorin ilmoitus) |
| `pad` | `card` (oletus) · `row` · `none` | tavallinen kortti · tiivis upotettu rivi · sisältö tuo täytteensä (asetusrivit, otsakerivi) |
| `state` | `selected` · `attention` · `pending` | valittu kortti (aksentin reuna ja pehmeä pohja) · uusi vastaus tai kysymys (pelkkä aksentin reuna) · odottaa päätöstä tai on epävarma (katkoviiva) |
| `divided` | | rivien väliin `line-soft`-viiva, kun rivit tuovat täytteensä |
| `size` | `small` | pieni ruutu tai kelluva ilmoitus |

Kortin reuna on aina `line`; vahvempi reuna kuuluu tilaa kantaville
laatikoille (`Callout`, valittu, huomio, kelluva). Huomio on reuna eikä
korostettu kortti: merkki ja sana kertovat syyn, ja jos jokainen odottava
kortti saisi aksentin, lähes kaikki etusivun kortit olisivat korostettuja.
Siksi käyttäjää odottava etusivukortti on tavallinen kortti. Kulma seuraa
kokoa: kortti 10 px (`--ah-r-lg`), pieni pinta ja upotettu pinta 8 px
(`--ah-r-md`) kuten painike.

`Callout` kertoo tilan sisällön seassa: pehmeä sävypohja, 1 px:n sävyreuna ja
pyöreä merkki, teksti aina `ink-2`, ei sivuraitaa. Sävyjä on viisi:

- **neutral:** hyvä tietää tai ei toimi, mutta ei kiireellinen.
- **info:** mitä tapahtuu tai mitä kannattaa tietää, aksentin sävyssä.
- **ok:** jokin onnistui tai palautui.
- **warning:** jokin on menossa pieleen tai vaatii pian toimia, mutta toimii
  vielä. Pohja on `--ah-warn-soft`, reuna `--ah-warn-line` ja merkki
  `--ah-warn` (meripihka); otsikko on `ink`, koska väri jää pohjalla merkiksi.
  Sinun vuorosi on indigo (`--ah-turn`), ei meripihka: vuoro ei ole hälytys,
  ja varoitusväri kuuluu vain varoitukselle.
  Varoitus ei käytä virheen sävyä, kun mikään ei ole rikki.
- **danger:** jokin, jonka varassa käyttäjä on, ei toimi ennen kuin joku
  tekee jotain.

Huomautuksessa on enintään yksi toiminto oikeassa reunassa, ja puhelimessa se
vie koko rivin tekstin alla. Ilman otsikkoa huomautus on yksi rivi. Kortti,
jossa on otsake, sulkupainike tai useampi toiminto, on `Surface`, vaikka sen
sisältö olisi ilmoitus. Kortin sisäinen kaista (esimerkiksi palvelun Vain luku
-rivi) on kortin tilarivi eikä `Callout`, koska laatikko laatikossa näyttää
kahdelta asialta. `InlineNotice` ja `WarningBanner` piirtävät laatikkonsa
`Callout`illa.

`web/src/test/boundaryContrast.test.ts` pitää sävyreunat ja varoituksen tekstin
ja merkin `--ah-warn-soft`- ja `--ah-turn-soft`-pohjalla kontrastirajojen yläpuolella kaikissa
teemoissa.

## Tilat ja toimintojen palaute

Agentin aktiivisuus, uuden vastauksen tai virheen vaatima huomio,
kirjoitusoikeus ja operaation tulos esitetään erikseen, koska ne voivat olla
voimassa samanaikaisesti. Merkki, sana ja väri tekevät tilasta tunnistettavan
myös ilman liikettä tai värien erottamista.

### Agentin tila ja merkki

`HabitatMark`in rengas on koti, piste sen asukas eli agentti ja renkaan aukko
ovi; merkin tilat ovat `web/src/components/HabitatMark.css`:ssä.

- **Työskentelee:** ovi kiertää.
- **Odottaa** tarkoittaa avointa agenttia, joka odottaa käyttäjän vastausta.
  Pelkkää odotustilaa esittävän merkin ovi on suljettu. Huomio näytetään
  erikseen: uusi vastaus tai kysymys tuo asukkaan ovelle vuorovärissä.
  Keskustelussa käynti poistaa huomiomerkinnän mutta jättää agentin
  odottamaan.
- **Odottaa taustatyötä** tarkoittaa, että agentti odottaa omaa
  taustaprosessiaan tai workeriaan eikä käyttäjältä tarvita mitään. Ovi
  kiertää hitaasti ja asukas on himmeä. Yläpalkki kertoo vain tilan;
  odotettavat nimet ovat vihjeessä ja taustatyön paneelissa.
- **Valmis** tarkoittaa suljettua agenttia. Jos sulkemista ei tiedetä,
  esitetään tuntematon tila.
- **Vain luku** näkyy omana katkoviivataginaan tai kentän katkoviivareunana.
- **Palveluvirhe** näytetään vain raportoidun virheen perusteella.

Kokeiluna sivupalkin rivin merkin ovi kiertää hitaasti kuten Odottaa
taustatyötä -tilassa aina, kun keskustelun prosessi on käynnissä, myös silloin
kun se ei herätä agenttia. Merkki pitää tilansa värin ja asukkaan; valmiin
keskustelun ovi on raollaan. Tilat, joiden rengas jo liikkuu tai joiden rengas
on itse tila (työskentelee, odottaa taustatyötä, tuntematon), eivät muutu.
Liike vähennettynä ovi on paikallaan neljänneskierroksen päässä, oikeassa
alakulmassa. Rivin lopun piste nimeää prosessin edelleen, eikä rivi siirry
osiosta toiseen.

### Liitteen tallennus

Liitteen tallennuksessa merkki on edistymisen kuva: haalean koko merkin päälle
piirtyy rengas ovelta myötäpäivään sitä mukaa kuin tavuja lähtee, ja se
seisoo, jos siirto seisoo. Kotona ei ole ketään ennen kuin palvelin on
tallentanut tiedoston, jotta tallennus ei näytä agentin työltä; tallennuksen
aikana asukas astuu ovesta sisään. Valmis tiedosto näyttää suljetun oven ja
sanan Tallessa noin 1,2 sekuntia ennen kuin siru muuttuu tiedoston kuvakkeeksi
tai pikkukuvaksi. Vuoroaan odottava tiedosto on himmeä katkoviivamerkki ja
sana Odottaa tallennusta; katkennut on virheväriä ja kertoo, kuinka pitkälle
ehti. Prosentti on aina näkyvissä numerona ja seisoo nimestä kokonaisen välin
(`--ah-s3`) päässä.

### Ajastettu herätys

Kokeiluna herätystä odottavan keskustelun rivin lopussa on kello ja herätysaika
iän paikalla: kellonaika tänään, viikonpäivä ja aika viikon sisällä,
päivämäärä ja aika sen jälkeen. Herätyksen lukematon vastaus näyttää samalla
paikalla vuoron värillä, milloin se herätettiin. Keskustelussa odottava herätys
on palkki kirjoituskentän yläpuolella (aika, agentin muistiinpano, Muuta
aikaa… ja Peru herätys), ja herätyksestä ja sen perumisesta kertoo Open
Habitatin rivi, ei agentin teksti. Arkistointi, joka perisi herätyksiä, kysyy
ensin samassa ikkunassa kuin avustajat; ikkunan kohdistus on
Arkistoi-painikkeessa.

### Valinta, esto ja odotus

Nykyinen navigaatiokohde erottuu neutraalilla pinnalla. Hover ja painallus
syventävät toiminnon sävyä, jotta niitä ei sekoiteta valintaan.

Estetty kontrolli säilyy luettavana. Epäselvän eston, kuten yhteyskatkon tai
kirjoitusoikeuden puutteen, syy kerrotaan kontrollin yhteydessä myös
puhelimessa ja avustavalle teknologialle, koska käyttäjän pitää tietää,
odottaako hän vai korjaako jotain. Ilmeinen tyhjän kentän lähetysesto ei
tarvitse toistuvaa ohjetta. Estetyn kontrollin fokusoitavuus määräytyy sen
toiminnan mukaan. Pikanäppäinten ohje kuuluu omaan vihjeriviinsä.

Odottavan toiminnon teksti kertoo, mitä odotetaan, ja säilyttää kontrastinsa.
Vahvistettu onnistunut lähetys tai tyhjä jono ei jätä pysyvää ilmoitusta.
Epävarma lähetys näkyy hillittynä katkoviivalaatikkona ja lyhyenä
lähetysvirheenä: viestin toimitusta ei vielä tiedetä. Vahvistettu virhe
erottuu epävarmasta tuloksesta. Sovelluksen yhteyskatkos näkyy yhdessä
yläreunan ilmoituksessa, ja aiempi sisältö jää luettavaksi.

### Varoitus

Yhteinen varoitus (`WarningBanner`) kertoo, mitä palvelin tekee viasta tai
mitä käyttäjä voi tehdä. Sen laatikko on `Callout`. Sävyjä on viisi:
palvelimen oma yritys (yksi hiljainen rivi pyörivällä merkillä, ei
toimintoa), neutraali, varoitus (toimii vielä, mutta vaatii pian toimia),
vakava ja hetken näkyvä paluu. Varoituksessa on enintään yksi
korjaustoiminto, ja puhelimessa teksti voi olla lyhyempi.
Keskustelussa varoitus on kirjoituskentän yllä kentän levyisenä, muissa
näkymissä yläreunan nauhana. Varoitusta ei voi sulkea, koska se kuvaa tilaa
eikä tapahtumaa: se poistuu itsestään, kun tila korjaantuu.

Yksi ongelma, yksi ilmoitus. Kun yhteys palvelimeen on poikki, sen kertoo vain
yläreunan yhteysilmoitus, samoin sanoin ja samalla sävyllä, yritettiinpä
yhteyttä parhaillaan uudelleen tai ei. Lyhyt katko ei näytä mitään: ilmoitus
odottaa muutaman sekunnin ja pysyy hetken yhteyden palattua, jotta pätkivä
verkko näyttää yhden pysyvän ilmoituksen eikä vilkkuvaa sarjaa. Siitä
seuraavat ilmoitukset (tila epävarma, historiaa ei saada, lähetyksen tulos,
tapahtumia jäi väliin) odottavat, kunnes yhteys on palannut ja näkymä on
lukenut tilan uudelleen; ne näkyvät vain, jos ongelma jää silloin voimaan
erillisenä. Kirjoittamisen esto ei odota, ja luonnos pysyy kentässä.

## Sovelluskehys

### Etusivu

Tilivalikon Etusivu avaa Habitatin siitä, mihin käyttäjä jäi. Palvelimen nimi
näkyy valikossa Etusivun yhteydessä ja selaimen välilehdellä. Työtila on
osion otsikko: nimi, Git-haara ja muuttuneiden tiedostojen määrä, valmiiden
lukumäärä, uusi keskustelu ja `…`-valikko työtilan hallintaan. Sen alla avoimet
keskustelut ovat kahden palstan kortteina huomiojärjestyksessä, ja kussakin on
keskustelun tilannekatsaus kokonaan ja sanatarkasti Seuraavaksi-riveineen.
Juuri valmistunut keskustelu, jolla ei vielä ole katsausta, näkyy pelkällä
nimellä. Työtilat, joissa ei ole avointa työtä, ovat tiiviinä rivilistana
alimpana. Uusi työtila luodaan kloonaamalla GitHubista tai uutena
hakemistona. Nähty virhe säilyy keskustelurivillä ilman että se jää etusivun
kärkeen.

### Sivupalkki

Uusi keskustelu ja sivupalkin kavennus ovat samalla rivillä, myös kapeassa
kaistassa. Toimiva yhteys ei tarvitse omaa riviä. Katkosta kertoo yksi
sivun yhteinen ilmoitus; puuttuvat listatiedot ja niiden päivitys löytyvät
Tila-valikosta.

Työtilat ryhmittelevät keskustelut. Työtilan sisällä ensin ovat uudet, uuden
vastauksen saaneet, työskentelevät ja odottavat keskustelut; valmiit taittuvat
yhden "Valmiit"-rivin taakse. Keskustelu on yksi rivi: otsikko ja tilamerkki
oikealla. Työtilan nimi avaa sen oman sivun; erillinen nuoli avaa ja sulkee
sivupalkin ryhmän. Työtilasivulla näkyvät nimi, polku, uuden keskustelun
aloitus ja keskustelut. Sivupalkin voi kaventaa kaistaksi, jossa keskeiset
toiminnot säilyvät saatavilla. Puhelimessa sama navigaatiosisältö avautuu
valikkolaatikkoon keskustelun päälle.

Leveän näkymän sivupalkki mukautuu ikkunan korkeuteen: keskustelut ja työtilat
saavat ensin tilansa, sitten yläosan paikat kasvavat kuvakerivistä ruuduiksi ja
omiksi riveikseen. Keskustelut ja työtilat vierivät omissa alueissaan;
reunapainikkeet kertovat, mitä jää näkymän ulkopuolelle. Hiljaiset taittuu vain
käyttäjän valinnasta. Sivupalkki levenee, kun ikkuna antaa myöten, mutta
kapenee ennen kuin keskustelun tila pienenee. Puhelimen valikkolaatikko ja
kavennettu kaista säilyvät erillisinä asetteluina.

Työtilat-otsikon vieressä on Uusi työtila. Työtilarivin `…`-valikossa ovat Uusi
keskustelu, Avaa työtilasivu, Kopioi polku, Avaa GitHubissa ja Poista työtila,
joka avaa poistotarkistuksen ja vahvistuksen; roskakoriin siirretyn työtilan
voi palauttaa.

### Tilivalikko ja asetukset

Tilipainike on kiinteästi sivupalkin alareunassa, ja siinä näkyvät etunimi ja
profiilikuva tai sen varaesitys. Se avaa ylöspäin valikon: koko nimi ja
sähköposti, Asetukset, Palvelimen ylläpito vain ylläpitäjälle, teeman valinta
(Järjestelmä, Päivä, Yö, Korkea kontrasti) ja Kirjaudu ulos. Palvelimen
ylläpidolla ei ole muuta linkkiä sivupalkissa. Valikko pysyy auki, vaikka
keskustelu vierii. Prototyyppikirjastossa valikko on `lib/account.*`.
Asetusten osiot ovat Tili, Yhteydet tällä palvelimella, Ulkoasu ja Istunto.

Tekoälyasetusten Kytke tilaus -listassa vain keskusteluihin käyvä tilaus
merkitään varoituskolmiolla samassa kehyksessä kuin tilauksen nimi. Näin merkki
pysyy tilauksensa mukana rivin vaihtuessa. Selitys aukeaa osoittimella,
tilauksen nimen näppäimistöfokuksella tai kolmiota koskettamalla. Nimi avaa
kytkentäikkunan, jossa rajoitukset luetellaan ennen avaimen tallentamista.

### Palvelimen ylläpito

Palvelimen ylläpidon osiot noudattavat yhtä normia, ja uusi osio kootaan
`ServerSection`-osista: johdanto kortin yllä, kortti nimi–selite–arvo-riveistä,
mittari luvut otsikon vieressä, paksu palkki ja selite, luvut stepperillä sekä
väliotsikon alla oma kortti henkilö- tai palvelulistalle, jossa on
sarakeotsikot ja jokaisen rivin lukema omassa sarakkeessaan. Käyttöönoton
reittieditori on oma työkalunsa.

## Keskustelun arkisto

Työtilasivulla arkistoidut keskustelut löytyvät erillisestä Arkisto-osiosta,
eivät tavallisesta keskustelulistasta. Arkistointi vahvistetaan keskustelussa;
palautus muuttaa näkyvyyttä mutta ei aloita Pi:tä. Erillinen Jatka-toiminto
käyttää samaa natiivia historiaa. Aktiivinen kirjoittaja estää arkistoinnin.
Tuntematon arkiston tila näytetään varoituksena, eikä sitä tulkita tyhjäksi
arkistoksi. `ArchiveControls` on yhteinen tuotanto- ja katalogikomponentti;
konflikti- ja tuntematon-tilan esimerkit ovat
`ConversationStates.stories.tsx`:ssä.

## Keskustelu

Viestit, työkalurivit ja kirjoituskenttä noudattavat yhteistä palstaa.
Keskustelun sisältö esitetään samalla tavalla historiassa ja reaaliajassa.
Taustapäivitys säilyttää lukukohdan ja fokuksen sekä jättää luettavan sisällön
näkyviin. Tiheys on Tiivis (`prototypes/lib/density.css`).

### Yläpalkki

Yläpalkissa on kaksi riviä (Lukema): tilapiste ja otsikko ylhäällä,
työtila, Git, konteksti ja malli lukemarivillä. Vähintään 520 px:n
keskustelusarakkeessa Opas (jos sellainen on), Tiedot, Rinnakkain ja Paneeli
ovat kuvakkeina otsikon vieressä. Selitä ja Arkistoi ovat lukemarivin oikeassa
reunassa, Arkistoi uloimpana. Vähintään 760 px:n sarakkeessa ne näkyvät sanoina
ja Git näyttää haaran nimen myös puhtaana. Sitä kapeammassa ne ovat kuvakkeita.
Otsikon painallus nimeää keskustelun; kynä näkyy osoitettaessa tai
näppäimistökohdistuksessa. ⋯-valikko on vain puhelimella ja alle 520 px:n
sarakkeessa, jossa näille toiminnoille ei ole omaa paikkaa.

Tyhjän keskustelun voi Sulkea arkistoimisen sijaan ja arkistoidun voi
palauttaa näkyviin. Kesken agentin vuoron Arkistoi pysyy paikallaan, mutta
on estetty ja vihje kertoo syyn. Rajat ovat sarakkeen leveyksiä, eivät
sisällön mittoja: avoin paneeli voi kaventaa sarakkeen yhtä lailla kuin
ikkunan pienentäminen.

Malli ja ajattelutaso ovat yläpalkissa yhtenä merkkinä (esim.
"gpt-5.5 · high"), joka avaa tiedot; tiedoissa on mallin koko tunniste
kopioitavana ja ajattelutaso. Mallit näytetään nimillä, ei
provider/model-tunnisteilla.

Mallisirun vasemmalla puolella lukemarivillä on kontekstin rengas ja prosentti: huomioväri
70 %:sta ja virheväri 90 %:sta kuten Pi:n alarivillä, merkki renkaassa Pi:n
tiivistysrajan kohdalla, tiivistyksen aikana pyörivä kaari ja sen jälkeen "?"
Pi:n seuraavaan vastaukseen asti. Ennen ensimmäistä vastausta rengasta ei ole,
ja tuntemattoman ikkunan malli näyttää tokenit ilman osuutta. Puhelimessa
prosentti näkyy vasta 70 %:sta. Rengas avaa tiedot.

Koska otsikko, malli ja ajattelutaso ovat jo yläpalkissa, keskustelu ei toista
niitä: Pi:n alkutilan asetusmerkintöjä ja keskustelun nimimerkintöjä
("Keskustelun tieto") ei näytetä, ja nykyisen arvon toistava asetusmerkintä on
hiljainen. Vain todellinen mallin tai ajattelutason muutos näkyy hillittynä
rivinä vanhasta uuteen. Tiivistys kuuluu samaan hillittyyn riviperheeseen.

### Puhelimen yläpalkki

Puhelimen yläpalkki on otsikon ja lukeman kokonaisuus, jonka työpöytä toistaa
omalla lukemarivillään; puhelimessa lukema on yksi painike ja kaikki kohteet ovat
vähintään 32 px. Otsikko saa kaksi riviä. Tila näkyy pelkkänä merkkinä, tilapisteenä otsikon edessä. Otsikon
alla on yksi hiljainen painike: työtila · Gitin lähtevät ja muuttuneet ·
kontekstirengas · malli. Ennen ensimmäistä viestiä malli on vain
kirjoituskentässä. Alarivin napautus avaa sen alle valikon, jonka otsakkeena on
tila ja jonka riveillä ovat työtilan, Gitin, kontekstin ja mallin täydet arvot.
Rivi avaa kyseisen tiedon nykyisen näkymän; erillisiä ”Näytä tiedot” -ohjeita
ei ole. Napautus alariviin uudestaan, valikon ulkopuolelle tai Esc sulkee
valikon. Paneelit ja kertatoiminnot ovat ⋯-valikossa.

### Agentin vuoro

Vuoro on pystylanka, jonka pää on "PI · malli" kerran per vastaus; käyttäjän
ja agentin viestit ovat kuplia, joilla on samanmuotoinen ylärivi. Pi:n
järjestetty teksti, luettava ajattelu ja työkalut muodostavat yhden
vastaukseen päättyvän langan myös peräkkäisissä agentin vuoroissa, eikä
PI-otsake toistu jokaisen osan edessä. Langan pää on samalla työn avausnappi,
jossa on sama väkänen kuin työkaluriveillä. Tämä rakenne korvaa Pi-keskustelun
lohkot -vedoksen kuplattoman vastauksen ja supistetun ajattelun.

Agentin työ on oletuksena piilossa, ja tilivalikon "Agentin työ: Piilossa /
Näkyvissä" vaihtaa oletuksen. Pi:n vuoron säie pysyy kiinni: työn ajan näkyy
yksi inforivi "Agentti työskentelee", nykyinen vaihe ja kello, ja vastaus
tulee sen alle. Elävyys on tässä yhdessä tilanauhassa langan lopussa (mitä
agentti tekee ja kauanko on kestänyt). Inforivin alussa on painike "Näytä
työ". Se pysyy osoittimen alla: työ ilmestyy sen yläpuolelle ja vaiheet tulevat
näkyviin porrastetusti. Inforiviä ei piirretä uudelleen kellon tikittäessä,
koska uudelleenpiirto hukkaa painalluksia ja välkyttää korostusta; vain kello
ja vaihe päivittyvät.

Valmis säie näkyy yhteenvetorivinä ja aukeaa painamalla; itse suljettu pysyy
kiinni. Yhteenveto ("1 ajatusta · 2 työkalua") ja kesto ovat säikeen alussa
PI-rivillä, josta työn saa kiinni; säikeen loppuun ei tule yhteenvetoriviä.
Avatussa tai käynnissä olevassa säikeessä striimautuva blokki on auki ja
sulkeutuu valmistuttuaan. Yksirivinen ajattelu näkyy rivillään ilman avausta,
monirivinen avautuu lainauslohkona.

Näkymä seuraa uusinta sisältöä, kunnes lukija itse vierittää ylös; blokkien
sulkeutuminen ei katkaise seurantaa. Viimeisimpään-painike pysyy näkyvänä myös
kirjoituskentän kasvaessa. Näkymää lyhyempi keskustelu täyttyy alhaalta: säie
on kirjoituskentän päällä ja kasvaa ylöspäin, ja tyhjän keskustelun teksti on
alhaalla kentän vieressä. Säikeen yläreuna saa vapaan tilan automaattisella
marginaalilla eikä `justify-content: flex-end` -säännöllä, jotta näkymää
pidemmän säikeen voi yhä vierittää ensimmäiselle riville.

Työn asettuminen näkyy vasta vahvistetun Pi-havainnon perusteella; `agent_end`
ei yksin riitä, sillä sitä voi seurata automaattinen yritys. Malli, käyttö ja
pysähtymissyy liittyvät niitä tuottaneeseen assistenttiviestiin, eivät koko
työn keksittyyn yhteissummaan. Virhettä tai exit-koodia ei päätellä
raakatekstistä.

### Työkalut ja tulostelaatikko

Työkalun kutsu, eteneminen ja tallennettu tulos ovat yksi avattava käyttö
samassa kohdassa; `toolCallId` yhdistää ne. Työkalurivin otsakkeessa työkalun
nimi näkyy aina kokonaan, ja komento tai kohde pysyy yhdellä rivillä ja päättyy
tarvittaessa "…"-merkkiin; koko komento näkyy avatussa kortissa. Käyttäjän
paikallinen komento erottuu Pi:n pyytämästä bash-työkalusta. Peräkkäisten
työkalujen ryhmittely on myöhempää työtä.

Bash-kortissa näkyvät komento ja tuloste ilman otsakkeita. Pitkä komento
näyttää ensimmäisen rivinsä, ja komennon oikealla puolella on oma
kopiointipainike tulosteen sivupalkin linjassa. Tuloste seuraa loppua työn
aikana. Valmistuttuaan yli kymmenen rivin tuloste näyttää kolme ensimmäistä
ja seitsemän viimeistä riviä, ja niiden välinen rivi on katkoviivallinen
saumarivi laatikon sisällä, ei oma painikemöykky; muiden työkalujen esikatselu
alkaa alusta. Käyttäjän Alku/Loppu-valinta muistetaan **työkalukohtaisesti**,
mutta se ei muuta itse tulosta. Kun keskustelu avataan ja ladataan, sen
bash-kortit ovat kiinni; auki ovat vain katselun aikana saapuvat, ja juuri
katsotun keskustelun avaukset säilyvät.

Sama laatikko näyttää tulosteen ja vastauksen koodin. Sen sivupalkki on
ryhmitelty: kopiointi ylimpänä, myös lyhyellä tulosteella · näkymä (alku ja
loppu, vieritettävä ikkuna, kaikki rivit) yhtenä valitsimena · Alkuun ja
Loppuun vain vieritettävässä ikkunassa · rivitys ja oma ikkuna. Oma ikkuna
tarjotaan aina, kun tuloste on yli kymmenen riviä. Näkymä on ainoa painettuna
näkyvä tila; Alkuun ja Loppuun ovat tekoja, jotka estyvät, kun laatikko on jo
siinä päässä, joten mikään ei jää korostetuksi vierityksen jälkeen. Kieli ja
rivimäärä ovat himmeänä laatikon sisällä oikeassa yläkulmassa ja väistyvät,
kun osoitin tai fokus on laatikossa; omaa riviä laatikon alla ei ole. Pitkiä
rivejä ei rivitetä oletuksena: reunan varjo kertoo rivin jatkuvan, ja rivitys
sisentää jatkorivin. Koodissa ja tulosteissa ei ole fontin ligatuureja, jotta
näkyvä teksti on sama kuin kopioitu.

Tiedostotyökalujen suljettu rivi kertoo määrän (read "34 riviä", write
"uusi · 34 riviä", edit "+5 −2"). Read ja write avautuvat tulostelaatikkoon
tiedoston kielellä, ja edit näyttää rividiffin: poistetut rivit punaisella ja
lisätyt vihreällä pohjalla, ja muuttuneen rivin sisällä erilaiset sanat
voimakkaammalla sävyllä kuten VS Codessa.

### Sisällön rajat

Esikatselun raja, Pi:n vahvistettu katkaisu, pituusraja ja keskeytys
näytetään toisistaan erillisinä. Rajattua sisältöä voi lukea paikallaan
rajatulla natiivilohkoluvulla. Pitkä käyttäjän viesti supistuu kahdeksaan
riviin, mutta sen saa auki kokonaan. Salattua thinking-dataa, piilotettua
laajennussisältöä tai teknisiä payloadeja ei esitetä viesteinä. Tuntematon
sisältö saa hillityn esityksen ilman raaka-JSONia.

### Agentin taustatyö

Agentin taustatyö on kentän yllä kahtena pienenä merkkinä, spinoffit ja
prosessit (kirjastossa `prototypes/lib/strip.*`). Säikeessä ei ole erillistä
spinoff-ryhmää; spinoffit näkyvät vain merkissä. Levossa merkki kertoo vain
kuvakkeella ja luvulla, onko lajia käynnissä. Kello merkin kulmassa kertoo,
että agentin päättynyt vuoro odottaa sitä, ja punainen piste, että spinoff
päättyi mergeämättä ja sen haara on yhä olemassa. Piste pysyy, kunnes haara on
poistettu tai mergetty; katsominen ei sitä poista. Kello on palkin ainoa
odotusmerkki, koska yläpalkki sanoo jo *Odottaa taustatyötä*, ja odotusmerkki
sykkii vain sivupalkissa: haaramerkistä sykkii vain haara ja sen pää, runko
pysyy.

Merkki avaa kelluvan paneelin, jossa lajit ovat välilehtinä ja päättyneet on
taitettu; taite aukeaa itsestään, kun siellä on punainen piste. Prosessirivillä
on nimi ja sen perässä lyhyt, katkaistu pala komentoa; rivi avaa prosessin
omaan ikkunaansa (tuloste, seuraa tai pysäytä seuraaminen, pysäytä, pakota
lopetus, poista päättyneet). Spinoffirivi avaa spinoffin vain luku -näkymän.
`taskfleet run wait` näkyy spinoffinsa kellona eikä koskaan prosessina, ja
*Poista päättyneet* poistaa vain prosesseja. Selaimen sulkemisesta ei luvata
mitään.

### Tilannekatsaus

Tilannekatsaus on yksi viestien levyinen kortti viimeisimmän viestin jälkeen.
Se vierii viestien mukana myös puhelimessa: lopussa kortti näkyy kentän yllä,
mutta ylempänä lukevaa se ei vedä loppuun. Otsakkeessa näkyy aika keskustelun
viimeisestä viestistä, ei katsauksen luomisesta, ja oikealla ovat päivitys,
asetukset ja sulkeminen. Suljettu katsaus pysyy kiinni, kunnes syntyy uudempi.
Kortti ei kerro, miten katsaus syntyi, eikä näytä vanhentunutta katsausta: kun
katsauksen jälkeen tulee uusia viestejä, automaattinen katsaus poistuu
näkyvistä, kunnes uusi syntyy keskustelun oltua taas toimettomana. Itse
pyydetystä katsauksesta jää tilalle pelkkä pyyntö luoda uusi.

### Kirjoituskenttä

Levossa kirjoituskenttä on yksirivinen ja Lähetä-ikoni on sen vieressä; kenttä
kasvaa tekstin mukana noin kahteentoista riviin ja vierittyy sitten. Pi:n työn
ajan kentän alle tulee rivi, jossa vasemmalla on Stop ja oikealla valinta
Ohjaa / Työn jälkeen; Lähetä tekee valitun. Stop pysäyttää heti ilman
vahvistusta, koska agentin saa jatkamaan pyytämällä. Valinnan vihjeteksti
kertoo ohjaamisen ja työn jälkeen lähtevän viestin eron; pikanäppäinten
ohjeriviä kentän alla ei ole. Jonot ovat tiiviitä rivejä, joilla on yhteinen
otsake ja koko jonon tyhjennys. Hylätty lähetys jättää tekstin korjattavaksi;
epävarman lähetyksen yhteydessä tekstin voi ottaa talteen.

Kenttä on käytössä myös silloin, kun Pi ei ole käynnissä: uutta keskustelua
luotaessa ja pysähtyneessä keskustelussa. Ennen kuin Pi ottaa viestin, se
näkyy keskustelussa heti katkoviivaisena, hillittynä kuplana, jonka otsakkeessa
lukee "Odottaa Pi:tä". Ennen Pi:n käynnistymistä lähetetyt viestit Pi saa
yhtenä viestinä. Yläpalkissa ei ole tilaa eikä missään kerrota Pi:n
käynnistymisestä; kupla riittää. Kentän alla on Stop, joka palauttaa odottavat
viestit kenttään järjestyksessä ennen luonnosta. Epäonnistunut käynnistys
näyttää viestin punaisena kuplana "Ei lähtenyt" ja rivin "Pi ei käynnistynyt.
Viesti on tallessa." toimintoineen Yritä uudelleen ja Muokkaa. Pysähtynyt
selainkeskustelu avautuu luettavana historiana ilman Vain luku -tilaa ja Jatka
keskustelua -painiketta; Pi käynnistyy vasta, kun viesti lähetetään. Uusi
työtila saa yhden keskustelun, ja fokus siirtyy sen kenttään.

### Pi:n kysymykset

Saapuva kysymys näkyy elävänä ja avautuu vastausdialogiin; Pi-kysymyksiin
vastataan ja ne perutaan dialogissa keskustelun sisällä. Ratkenneelle
kysymykselle ei luvata pysyvää historiakirjausta, ellei natiivi tallenne
vahvista sitä; pelkkä selaimen tapahtumaloki ei ole toinen keskusteluhistoria.

## Käyttöönotto

Yhteinen kehys näyttää tuotteen, palvelimen ja käyttäjän reitin: GitHub, Repot
ja tekoälypalvelu sekä palvelimen valitsemat yhteydet. Palvelimen asetukset
voivat ohittaa repovalinnan tai tekoälypalvelun valinnan. Repolistan koko rivi
toimii valintana. Aikarajaus on käyttäjän valittavissa, ja valitut repot
säilyvät löydettävissä. Kloonauksen eteneminen ja varmistettu tulos erottuvat
epäselvästä tuloksesta.

OpenAI-kirjautuminen näyttää Pi:n kirjautumiskoodin, kopioinnin ja linkin
palveluntarjoajan sivulle. Koodin valmistuminen näkyy odotustilana.
Käyttöönoton keskeyttäminen on rauhallinen toissijainen toiminto, jonka
vahvistus kertoo uloskirjautumisen vaikutuksen.

Ensikäyttöönoton reitin viimeinen vaihe on Ohjeet agentille: lyhyt
käsikirjoitettu keskustelu, jossa agentti kysyy ensin vastauskielen (oletus
arvataan selaimen kielistä ja aikavyöhykkeestä), sitten vastaustyylin ja sen,
mitä ei tehdä kysymättä, ja viimeisenä ihmisen omat sanat. Korjattua versiota
omista sanoista tarjotaan erikseen, eikä sitä käytetä huomaamatta. Muistilappu
näytetään kokonaisena jaetussa ohje-editorissa ennen tallennusta, eikä Tee
myöhemmin kirjoita mitään. Keskustelu ei näy sivupalkissa.

## Ohjeet agentille

Asetukset › Tili › Ohjeet agentille ja käyttöönoton muistilappu käyttävät
samaa editoria (`InstructionsEditor`): tavallinen Markdown-lohko, joka avautuu
Esikatseluun, Muokkaa-välilehdellä raaka teksti ja Tallenna / Peru. Tallenna ei
näy ennen muutosta. Jos tiedosto muuttui sillä välin, tallennus hylätään,
editori yhdistää toisen muutoksen luonnokseen työtilaeditorin tavoin ja pyytää
tallentamaan uudelleen; saman rivin ristiriidassa kortti näyttää molemmat
rivit, koska tekstikenttä ei merkitse omaa riviä. Lähderivi kertoo tiedoston,
muokkauspäivän ja sen, lukeeko Claude sen. Toissijainen Muokkaa agentin kanssa
avaa saman muistilappukeskustelun kuin käyttöönotto; olemassa olevaan tekstiin
se vain lisää.
