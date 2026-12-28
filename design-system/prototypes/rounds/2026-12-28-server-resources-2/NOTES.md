# Mihin palvelimen voimat menevät?

Avaa **Palvelin** vasemmasta reunasta. Puhelimessa sama kohta on valikossa ja kuvake myös keskustelun yläpalkissa. Aluksi kortti on jo auki. Katso sitä 20 sekuntia: kuvia ja näyttelyluetteloa tehdään samaan aikaan, muistia jää 5,6 Gt ja palvelimen kohdalle syttyy punainen piste. Valitsimen ↻ aloittaa tilanteen alusta. Numerot 1–3 vaihtavat suuntaa.

**Suosittelen Korttia.** Näen, että muistia vie kaksi omaa työtä eikä muiden käyttö. Voin avata *Kuvien käsittelyn*, tarkistaa mitä `magick` tekee ja pysäyttää sen poistumatta keskustelusta. Ylläpitäjänä näen samalla silmäyksellä kaikkien tilien summat. Jos teen tätä joka päivä kymmenillä tileillä, valitsisin Seurannan.

1. **Kortti** säästää tilaa pitämällä prosessit aluksi piilossa. Valot kertovat kahden minuutin kuorman, yksi sarake kahta sekuntia kohti. Ruutu vastaa yhtä säiettä. Renkaassa on käytetty osuus prosentteina, vieressä jäljellä oleva tila tai käytön määrä. Hinta on lisäpainallus, kun etsit yksittäistä ohjelmaa.
2. **Työpuu** näyttää heti keskustelun, sen ohjelman ja sen käynnistämät osatyöt. Työn voi tunnistaa nimestä ja komennosta. Puussa emo pysyy lastensa yllä, sisarukset voi lajitella. Pitkä lista työntää seuraavat tilit alas ja koneesta näkyy vain tärkein.
3. **Seuranta** avaa ensin pienen yhteenvedon ja siitä koko sivun. Vertaa lukuja, hae ohjelmaa tai prosessin numeroa ja tutki historiaa. Työpöydällä koko tila sivupalkin vieressä on käytössä. Tilien prosessit näkyvät heti, ja luettelon otsikot pysyvät paikoillaan. Nuoli keskustelun edessä tarkoittaa sen osatyötä. Puhelimessa tilin alta aukeavat suoraan prosessit. Kaksi painallusta ja keskustelu jää taakse. Suunnan valitsin vie suoraan sivulle, jotta sitä on helppo verrata muihin.

Kokeile **Kuorma muualla → Ylläpitäjä → havu**. Tilit, myös järjestelmän *Palvelut*, voi järjestää painamalla otsikkoa: **Tili**, **Gt**, **Ytimiä** tai **Mt/s**. Uusi painallus vaihtaa suunnan. **Tilin sisällä** valitsee toisen järjestyksen. **Keskustelut ⇄ Prosessit** vaihtaa tasoa. Palkki vertaa tilin osuutta koko koneen käytöstä, pieni käyrä saman rivin suoritinkäyttöä omaan viimeaikaiseen huippuunsa. Luvut elävät, järjestys vaihtuu vasta pyydettäessä. Haku rajaa myös summat osumiin, koneen luvut eivät muutu.

## Mikä sytyttää pisteen?

Yksi varoitustaso. Pisteen mukana kohteen luettava nimi kertoo syyn ja kirjoituskentän luona on ohje. Ylläpitäjälle ilmoitus kerran tilanteen alkaessa, ei jokaisesta näytteestä. Nämä ovat ehdotetut rajat, eivät tuotannon mittauksia:

- Muistia käytettävissä alle 15 % kahdessa peräkkäisessä näytteessä. Vartti on tämän esimerkin arvio laskuvauhdista, ei lupaus. Ilman luotettavaa suuntaa sanotaan vain, että muisti on vähissä. Purku minuutin yli 20 % jälkeen. Pysäytä `magick` ja seuraa minuutti.
- Työtilojen levystä vapaana alle 5 %, purku yli 8 % kahdessa mittauksessa. Oma kiintiö kerrotaan vain erillisestä lukemasta.
- Oma työ vie jo puolet muistista ja kasvoi vähintään viidenneksen koneen muistista viidessä minuutissa. Poistuu kun työ loppuu tai kasvu on pysähtynyt minuutiksi. Pelkkä pitkä kesto tai puuttuva keskustelu ei riitä.
- Työt odottavat suoritinta yli viidenneksen ajasta yhtäjaksoisesti viisi minuuttia. Purku minuutin alle 10 % jälkeen. **Käännös** pitää kaikki ytimet työssä ilman jonoa ja piste pysyy poissa.
- Ei vastausta 15 sekuntiin tai palvelu vastaa 503: viimeinen aika ja lukemat jäävät paikoilleen. Yhteyden palatessa tarkistetaan tila ja lähetykset ennen toimintojen avaamista. Ei päätellä syytä eikä lähetetä uudestaan. Yksittäinen puuttuva lukema ei ole nolla eikä poista aiempaa varoitusta. Oman työn muistiraja ei tarkoita, että palvelimen muisti loppui.

## Mitä toteutus edellyttää?

Yhdyskäytävä voisi lukea yhteiset lukemat kerran kahdessa sekunnissa, ei kerran välilehteä kohti. Muisti on `MemAvailable` suhteessa `MemTotal`-arvoon. Suorittimen käyttö tulee laskurien erotuksista, odotus erikseen paineen mittauksista. Levytila minuutin välein, grafiikka vain kevyestä saatavilla olevasta lähteestä. Lukemilla on oma aika ja saatavuus. Tunti tarkkoja näytteitä muistissa, vuorokaudeksi minuutin viimeinen lukema, ääriarvot ja aukot. Katko selaimen havaintona erillään palvelimen mittausaukosta. Ei tili- tai prosessihistoriaa levylle. Pienet käyrät tarvitsevat vain avoimen näkymän lyhyen puskurin.

Oman tilin taustapalvelu tunnistaa omat työt käynnistystiedon perusteella, myös osatyöt. Yhteyttä keskusteluun ei arvata nimestä. Erota tunnistamaton prosessi työstä, jonka tiedetään jääneen käyntiin. Muistia ei lasketa kahdesti jaetuista sivuista eikä lapsiprosessia uudestaan emon summasta. Koneen käytön ja kohdistettujen lukujen erotus on eriteltävä, ei nimetä sitä toisen tilin käytöksi. Esimerkissä summat on pyöristetty ja tasattu. Levyn liikenne on luku ja kirjoitus yhteensä, ei varattu levytila.

Tavalliselle käyttäjälle koneen luvut, oma erittely ja yksi **Muu käyttö**. Muita tietoja ei lähetetä edes piilotettuina. Oman komennon esitys muodostetaan jo lähteessä: vain tunnettu ohjelmanimi ja turvallisiksi tiedetyt argumentit, tuntematon arvo pois. Ei ympäristöä, komentotulkin sisältöä, tunnuksia tai osoitteiden kyselyosia. Lyhennys ei suojaa salaisuutta. Rivillä teksti katkeaa; yksityiskohdissa näkyy koko sallittu esitys.

Ylläpitäjän tarkistetulla oikeudella kaikki tilit ja palvelut, ohjelma, ikä, käyttö ja yhteys keskusteluun tai osatyöhön ilman muiden otsikoita, polkuja tai argumentteja. Tilien yli lukeminen tarvitsee erikseen hyväksytyn, rajatun lukulähteen ja käyttöoikeuspäätöksen. Ei pääsyä toisten taustapalveluihin eikä oikeutta ohjata heidän töitään. Vain oman tunnistetun työn pysäytys: tarkista omistaja, käynnistysaika ja työn tunniste uudelleen, odota päättymisen kuittaus ja välitä tulos myös oikealle agentille. Pelkkä prosessinumero ei riitä. `btop` käynnistyisi omassa päätteessä tavallisin Unix-oikeuksin, jotka voivat näyttää eri tietoja kuin Habitat. Jos ohjelmaa ei ole, kerrotaan se. Tässä kaikki, myös pääte, kuittaus ja roolit, on keksittyä paikallista aineistoa.

## Päätettäväksi

- Mikä kolmesta aukeaa reunasta? Riittääkö vuorokausi koneen historiaa ja tarvitaanko sitä uudelleenkäynnistyksen yli?
- Ylläpitäjän **Muiden komennot** näyttää vertailuksi myös otsikot, polut ja komennot. Samannimiset ohjelmat erottaa paremmin, mutta aineiston aihe ja tiedostonimet paljastuvat ja komentorivillä voi olla salaisuuksia. Jättäisin tämän pois.
- Käyttäjän **Kaikkien tilit** näyttää vertailuksi tilien summat myös muille, ei toisten prosesseja. Pienessä ryhmässä näkee, keneltä pyytää apua. Samalla näkee milloin kukin tekee työtä. Pitäisin tavallisen näkymän rajana *Muun käytön*. Nämä kaksi kytkintä ovat vain katselmointia varten, eivät käyttäjän itselleen myöntämiä oikeuksia.

## Videon ohjaus

Odota `window.resources` ja ensimmäinen piirto. `await window.resources.show({v:1, at:'own', live:false})` aloittaa oletuksista ja palauttaa tilan. `window.resources.state()` antaa nykytilan levitettäväksi seuraavaan kutsuun. `window.resources.moments` luettelee tilanteet. Ensimmäisellä avauksella myös `?v=3&at=other&role=admin#ah-theme=dark` tai `#ah-theme=light`.

```js
const show = state => window.resources.show({live:false, ...state});
await show({v:1, at:'demo', tick:10}); // 0 normaali, 9 ensimmäinen matala, 10 piste
await show({v:2, at:'other', admin:true, expanded:['havu','video']});
await show({v:3, at:'other', admin:true, direct:true, expanded:['havu'], sort:'io', inner:'memory'});
await show({v:1, at:'own', selected:3412, confirm:3412});
await show({v:1, at:'own', stopped:[3412], since:0, tick:30});
await show({v:3, at:'history', history:true, cursor:826});
```

- `v`: 1 Kortti, 2 Työpuu, 3 Seuranta. `open:false` keskustelu, `glance:true` vilkaisu. `live:true` (oletus) jatkaa kahden sekunnin askelin. `rank` lajittelun näyte. `admin:true` ylläpito, `privateInfo:true` muiden komennot ylläpidossa, `people:true` käyttäjän tilivertailu.
- `at`: `demo`, `normal`, `build`, `low`, `own`, `other`, `orphan`, `runaway`, `overload`, `silent`, `busy`, `back`, `history`, `disk`, `missing`, `limit`, `small`, `large`, `absent`. Tilanteet ovat vaihtoehtoisia esimerkkejä. `history:true` kuvaajat, `day:true` vuorokausi, `cursor` minuutti keskiyöstä. `terminal:true` pääte, `at:'absent'` ohjelma puuttuu.
- `group`: `accounts`, `jobs`, `processes`. `direct:true` tililtä prosesseihin. `sort` ja `inner`: `name`, `memory`, `cpu`, `io`; `asc:true` kääntää järjestyksen. `filter` sivun haku. `expanded` sisältää avatut tilit `kajo`, `havu`, `kuura`, `system` ja työt `images`, `album`, `loose`, `video`, `archive`, `index`. `selected` prosessin numero (3412 kuvat, 4120 luettelo, 4230 käännös, 5310 irrallinen video, 6207 toisen video). `confirm` sama numero, `stopped` numeroiden lista, `since` elpymisen alkuaskel. `draft`, `sent` ja `copy` ovat luonnos, lähetettyjen lista ja kopioitava teksti.

Rakennus ja tarkistus hakemistossa `design-system/prototypes`, `OUT` oma tyhjä kuvahakemisto:

```sh
R=2026-12-28-server-resources-2
node build-round.mjs rounds/$R
node check-round.mjs rounds/$R --out "$OUT/round"
node rounds/$R/check-view.mjs dist/$R/offline.html "$OUT/view"
```
