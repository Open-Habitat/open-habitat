# WhatsApp ja Signal Habitatissa: tulos

## Kierros 1

**Lyhyesti:** yksi sivu näyttää WhatsAppin ja Signalin samalla kaavalla:
yhdistäminen linkitettynä laitteena, mitä agentti lukee, viestin
saapuminen, agentin pyytäminen lähettämään ja tilat virheineen. Keskeinen
valinta on osassa 3: missä saapuva viesti elää ja kuinka paljon agentti
tekee ilman sinua. Suuntia on kolme, ja ne näkyvät vierekkäin. Suositus on
**1 · Keskustelut**, aina hyväksyntä ennen lähtöä, ja **ensin Signal
erillisellä numerolla**.

Round: `design-system/prototypes/rounds/2026-12-08-viestisovellukset-1/`
(`NOTES.md` lists the production parts it reuses). Build and check from the
repository root:

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-08-viestisovellukset-1
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1500 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-08-viestisovellukset-1 --out <dir>
```

The build is `design-system/prototypes/dist/2026-12-08-viestisovellukset-1/offline.html`
(one self-contained file, no network, no frames); the picker reads
`1 · Keskustelut`, `2 · Saapuneet`, `3 · Avustaja`. The check passed:
three directions, light and dark, 1440 and 390 px, 152 captures, no console
errors or requests. Captures and a copy of the build are outside the
repository in `/var/tmp/agent-keep/proto-messaging-apps/`.

### Mitä sivulla näkyy

1. **Yhdistäminen.** Asetukset › Tiedot agenteille saa otsikon
   Viestisovellukset, ja sovellus on siellä tavallinen ruutu
   Yhdistä-painikkeella. Dialogi on IPRallyn mittainen: yksi lause siitä,
   mitä agentti saa ("linkitettynä laitteena, kuten WhatsApp Web; agentti
   lukee vain keskustelut, jotka valitset seuraavaksi; vastaukset lähtevät
   sinun nimelläsi"), yksi riskirivi (sovellus ei tue tätä virallisesti)
   ja Näytä QR-koodi. QR-vaiheessa on puhelimen polku Linkitetyt laitteet
   -kohtaan, laitteen nimi puhelimessa ja vanhentunut koodi Uusi
   koodi -painikkeineen. Linkityksen jälkeen sama dialogi kysyy heti, mitä
   agentti lukee; ennen sitä agentti ei lue mitään. Puhelimella omaa näyttöä
   ei voi skannata: WhatsApp linkitetään puhelinnumerolla (koodi kirjoitetaan
   WhatsAppin ilmoitukseen), Signal ohjaa avaamaan sivun toisella laitteella.
2. **Mitä agentti lukee.** Kolme tasoa production `ig-levels`-korteilla:
   WhatsAppissa *Vain viestit itsellesi* (suositus), Signalissa *Erillinen
   numero agentille* (suositus); molemmissa *Valitut keskustelut*
   (rastit chat-kohtaisesti, ryhmät harmaana syyn kanssa) ja *Kaikki
   yksityiset keskustelut*. Rivi kertoo, että viestit ovat ulkopuolisten
   kirjoittamia ja agentti käsittelee niitä tietona, ei ohjeina. Kortissa
   näkyy valinta pillerinä ("Valitut: Mikko, Liisa") ja Muuta-painike.
3. **Viesti saapuu.** Mikko kirjoittaa WhatsAppissa, Sami Signalissa. Kolme
   suuntaa vierekkäin työpöytäikkunoina ja puhelinkehyksissä; alla
   valitsimen suunta isona ikkunana, jossa viestit tulevat
   simulointipainikkeesta ja luonnoksen voi lähettää, muokata, hylätä tai
   perua. Lähetetty viesti sanoo "Lähetetty klo 14.12 · WhatsApp otti
   viestin vastaan. Lukukuittausta Habitat ei näytä."
4. **Agenttia pyydetään lähettämään.** Tavallisessa keskustelussa "Laita
   Liisalle WhatsAppissa, että…". Agentti näyttää kortin: vastaanottaja,
   sovellus, numero, jolta viesti lähtee, teksti, Älä lähetä / Lähetä.
   Kytkin *Ei valituissa*: agentti ei lähetä keskusteluun, jota et ole
   valinnut, vaan kysyy lisäämistä ja kertoo, että agentti saa silloin myös
   lukea sen keskustelun. Kortti noudattaa valitsimen suuntaa (suunnassa 3
   sallitulle ihmiselle "lähetän klo 14.14", Peru).
5. **Tila, virheet ja irrottaminen.** Kortin pilleri ja huomautus:
   *Puhelin poissa* (WhatsApp: irrotus noin 14 päivän jälkeen; Signal:
   linkitetty laite toimii ilman puhelinta), *Linkki päättyi* (lukeminen ja
   lähettäminen pysähtyvät, Linkitä uudelleen, valinnat säilyvät), *Toinen
   istunto* (WhatsApp: Habitat pysähtyy kilpailemisen sijaan), *signal-cli
   vanha* (Signal: ylläpitäjän korjattava), *Lähetys epävarma* (ei
   uudelleenlähetystä itsestään; Lähetä uudelleen vain painamalla) ja
   *Irrota* vahvistuksineen. Irrotuksessa Signal muistuttaa poistamaan
   laitteen puhelimen listalta, koska linkitetty laite ei voi poistaa
   itseään. Rivi "Railissa:" kertoo, näkyykö tila railissa.

### Akseli ja suunnat

Akseli on **missä saapuva viesti elää ja kuinka paljon agentti tekee ilman
sinua**. Ihmiset, viestit ja luonnokset ovat kaikissa samat.

| # | Suunta | Mitä se tarkoittaa | Mitä se maksaa |
|---|---|---|---|
| 1 | **Keskustelut** (suositus) | Jokainen valittu chat on oma Habitat-keskustelunsa railin Viestit-osiossa, rivillä "Luonnos odottaa". Keskustelussa on lähderivi (WhatsApp · yksityinen keskustelu · Mikko Laine), viesti, agentin työ ja luonnos: Hylkää / Muokkaa / Lähetä. Kenttä puhuu agentille ("vastaa Mikolle lyhyemmin"), ei Mikolle. | Monta valittua chattia tarkoittaa monta riviä railissa. Uusi osio railiin. |
| 2 | **Saapuneet** | Railissa yksi paikka Viestit lukumäärineen. Sivu listaa molempien sovellusten uudet viestit ja luonnokset uusimmat ensin; jokainen hyväksytään erikseen. | Chatin aiempi keskustelu ei ole samassa paikassa kuin luonnos; uusi sivutyyppi Habitatiin, joka muistuttaa sähköpostilaatikkoa. |
| 3 | **Avustaja** | Uusia keskusteluja ei synny. Yksi keskustelu "Viestiavustaja" Sinun vuorosi -osiossa kertoo, mitä tuli. Sallituille ihmisille agentti vastaa itse klo 14.14 (Peru / Lähetä nyt); muille se ehdottaa vastausta ja kysyy. Ilmoituskello näyttää odottavan lähetyksen. | Viesti voi lähteä nimelläsi ilman, että katsoit sitä. Yksi keskustelu sekoittaa kaikki chatit, ja sen historia kasvaa nopeasti. |

Suositus 1, koska tutkimus päätyi samaan: chat sidotaan yhteen
omistajan valitsemaan natiiviin Pi-keskusteluun, ja vain valmis vastaus
lähtee. Silloin chatin historia on sama selaimessa ja terminaalissa, eikä
Habitat tarvitse omaa viestivarastoa. Hyväksyntä jokaiselle lähtevälle
viestille pitää virheen (väärä vastaanottaja, viestiin upotettu ohje)
näkyvänä ennen kuin se lähtee nimelläsi.

### Host-faktat: mitä on nyt ja mitä tuotanto tarvitsisi

Nyt ei ole mitään: ei WhatsApp- eikä Signal-integraatiota, ei
viestiyhteyttä daemonissa, ei rail-osiota eikä sivua viesteille. Tutkimus on
`issues/whatsapp-integration/research.md` ja
`issues/signal-integration/research.md`.

Tuotanto tarvitsisi:

- **Käyttäjäkohtaisen lapsiprosessin** käyttäjän daemonin alle: Signalille
  operaattorin asentama `signal-cli` JSON-RPC:llä stdion yli
  (`jsonRpc --receive-mode=manual`), WhatsAppille Baileys-pohjainen
  apuprosessi. Avaimet ja tila omistajan kotihakemistossa vain hänen
  luettavissaan. Ei jaettua palvelua, ei gatewayn tallentamaa tilaa. Tämä on
  arkkitehtuurimuutos (uusi daemonin valvoma alaprosessi ja sen tila) ja
  vaatii maintainerin päätöksen ennen koodia.
- **Linkityksen tilan sopimukseen** (`contracts/v1/`): QR-data tai
  pariutuskoodi lyhytikäisenä ja vain omistajalle, linkin tila (yhdistetty,
  puhelin poissa, linkki päättyi, toinen istunto, työkalu liian vanha),
  valittu lukutaso ja chat-lista.
- **Chatin sitomisen Pi-keskusteluun** (suunta 1) tai yhden avustajan
  keskusteluun (suunta 3) daemonin keskustelukontrollerin
  vastaanottopolun kautta, jolloin lähtevä viesti on komento, jolla on
  kuitti. Epävarma lähetys raportoidaan tuntemattomana eikä sitä toisteta.
- **Lähetystyökalun agentille**, joka voi lähettää vain valittuihin
  keskusteluihin ja tuottaa hyväksyntäkortin. Kohdetta ei valita viestin
  sisällön perusteella.
- **Ehtojen ja lisenssien tarkistuksen** ennen oikeaa tiliä: WhatsAppin
  kuluttajaehdot rajoittavat automaatiota; signal-cli on GPLv3 ja vaatii
  noin kolmen kuukauden välein päivityksen.
- Tutkimuksen eristetyt testit kahdella kertakäyttöisellä Unix-käyttäjällä
  ja valeasiakkaalla ennen mitään verkkoyhteyttä.

### Päätökset myöhempään tarkistukseen

- **Paikka Asetuksissa:** Tiedot agenteille › Viestisovellukset.
  Vaihtoehto: oma Viestit-osio tai Integraatiot. Valittu, koska viestit
  ovat henkilökohtaista tietoa agenteille kuten sähköposti.
- **Dialogin pituus:** IPRallyn malli (yksi lause + riskirivi + QR) ja
  lukutason valinta heti linkityksen jälkeen samassa dialogissa.
  Vaihtoehto: valinta ennen QR:ää. Valittu, koska chat-listan voi näyttää
  vasta, kun linkki on olemassa.
- **Oletustaso:** suppein (WhatsApp: viestit itsellesi; Signal: erillinen
  numero), ja agentti ei lue mitään ennen kuin valinta on tehty.
  Vaihtoehto: valitut keskustelut. Valittu, koska kumpikin tutkimus
  suosittelee aloittamaan yhdestä hyväksytystä keskustelusta.
- **Ryhmät pois ensimmäisestä versiosta**, harmaana syyn kanssa.
  Vaihtoehto: piilottaa ne. Valittu, koska ryhmän lähettäjäsäännöt ovat
  oma suunnittelunsa, ja harmaa rivi kertoo, miksi tuttu ryhmä puuttuu.
- **Signalin "viestit itselle" ei ole tarjolla**, koska signal-cli ja
  OpenClaw ohittavat omat synkronoidut viestit; tilalla on erillinen numero.
- **Puhelinlinkitys:** WhatsApp puhelinnumerolla (Baileysin
  pariutuskoodi), Signal ohjaa toiselle laitteelle. Kumpikin vaatii
  todentamisen oikeilla versioilla.
- **Aikarajat:** WhatsApp irrottaa noin 14 päivän jälkeen, kun puhelin on
  poissa verkosta; Signal irrottaa linkitetyn laitteen noin 30 päivän
  käyttämättömyyden jälkeen. Molemmat ovat sovellusten julkisia
  käytäntöjä, jotka voivat muuttua; teksti tarkistetaan toteutuksessa.
- **Irrotus:** WhatsApp kirjautuu ulos, jolloin laite katoaa puhelimen
  listalta; Signalissa Habitat poistaa paikallisen tilan ja pyytää
  poistamaan laitteen puhelimesta. Tarkistetaan signal-clin oikealla
  versiolla.
- **Lähetyksen kuittaus:** "otti viestin vastaan", ei luettu tai perillä,
  koska sovelluksen palauttama tunniste ei ole lukukuittaus.
- **Katkon aikana tulleet viestit eivät tule agentille jälkikäteen.**
  Vaihtoehto: rajattu jälkisynkronointi (OpenClaw: 20 minuuttia). Valittu,
  koska tutkimus ei suosittele historian tuontia ensimmäiseen versioon.
- **Suunnan 3 viive** on muutama minuutti ja sallitut ihmiset nimetään
  erikseen; luvut ovat esimerkkejä.

### Kysymykset Jarille

1. **Mikä suunta?** 1 · Keskustelut (suositus), 2 · Saapuneet vai
   3 · Avustaja.
2. **Kuinka paljon agentti saa lähettää kysymättä?** Suositus:
   ensimmäisessä versiossa ei mitään, jokainen lähtevä viesti hyväksytään.
   Vaihtoehto on suunnan 3 sallittujen ihmisten lista viiveellä.
3. **Kumpi sovellus ensin?** Suositus: Signal erillisellä numerolla.
   signal-cli on avoin ja upotettavissa stdion kautta, ja erillinen numero
   pitää omat keskustelusi agentin ulottumattomissa. WhatsAppissa
   kuluttajaehdot ja tilin rajoittamisen riski ovat suurempia.
4. **Kelpaako Tiedot agenteille › Viestisovellukset** paikaksi, vai
   haluatko viesteille oman Asetukset-osion?

---

## Kierros 2 · sähköpostin mallilla

**Lyhyesti:** WhatsApp ja Signal käsitellään nyt kuten posti: tavallisessa
keskustelussa Viestien läpikäynti on oikealla paneeli, ja paneelissa on
lista ja yhden chatin luonnosnäkymä. Agentti luonnostelee, eikä mitään lähde
ilman hyväksyntääsi. Kierroksen 1 yhdistäminen säilyy. Kierroksen 1 osan 3
suunnat (Keskustelut, Saapuneet, Avustaja) korvautuvat tällä mallilla.
Todellinen chat-kohtainen valinta on **mitä "käsitelty" tarkoittaa
sovelluksessa**. Suositus on **2 · Vastattu**, ja ensin **Signal omalla
numerolla valituin keskusteluin**.

Round: `design-system/prototypes/rounds/2026-12-10-viestisovellukset-2/`
(`NOTES.md` listaa tuotannon osat). Rakennus ja tarkistus repojuuresta:

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-10-viestisovellukset-2
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 1500 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-10-viestisovellukset-2 --out <dir>
```

Rakennettu sivu on `design-system/prototypes/dist/2026-12-10-viestisovellukset-2/offline.html`
(yksi itsenäinen tiedosto: ei verkkoa, ei kehyksiä, ei navigointia).
Valitsimessa ovat `1 · Luettu`, `2 · Vastattu` ja `3 · Arkistoitu`.
Tarkistus meni läpi: kolme suuntaa, vaalea ja tumma, 1440 ja 390 px,
228 kaappausta, ei konsolivirheitä eikä pyyntöjä. Kaappaukset ja kopio
rakennuksesta ovat repositorion ulkopuolella hakemistossa
`/var/tmp/agent-keep/proto-messaging-apps-round-2/`.

### Mitä sivulla näkyy

Yläreunassa on akseli yhdellä rivillä, kunkin suunnan rivi ja suositus.
Kaikki kolme riviä näkyvät myös puhelimella.

1. **Viestit keskustelussa.** Kokeiltava Habitat tuotannon kuorella.
   Railissa on Posti-rivin alla Viestit-rivi lukumäärineen. Ehdotus
   "Käydään aamun viestit läpi" avaa paneelin listaan, jossa rivi on
   *keskustelu* eikä viesti. Agentti käy seitsemän chattia läpi Kohdistuksen
   tapaan: teko näkyy rivillä, ja kohinan teko (suunnan tapa) odottaa
   sekunnin Peru-painikkeen kanssa. Liisan ääniviestin agentti purkaa
   tekstiksi ja Samin kuvan se kuvaa. Agentti luonnostelee kolme vastausta,
   jättää kaksi sinulle syineen ja avaa sitten Mikon luonnoksen. Jos olet
   itse toisessa luonnoksessa, se tarjoaa luonnosta eikä vaihda näkymää.
   Luonnosnäkymässä ovat chatin viimeiset viestit kuplina, rivi *mitä
   lähettäjä näkee ja mitä puhelimesi näyttää*, aina muokattava yksi viesti
   merkkimäärineen, agentin viimeisimmän muutoksen korostus ja kaksivaiheinen
   lähetys, jonka vahvistus nimeää sovelluksen ja numeron (ryhmässä myös
   jäsenmäärän). Listan yläreunassa on Koosteen rivi ("Agentti siirsi
   tiedoksi 2 · luonnosteli 3 · jätti 2 sinulle") ja kohinaryhmä
   Palauta-painikkeineen. *Simuloi: vastaat Liisalle puhelimella* näyttää,
   miten Habitat seuraa puhelinta: agentin luonnos poistuu, ja keskusteluun
   tulee rivi "Puhelimesta agentille". Puhelimella paneeli on arkki.
2. **Kolme suuntaa samassa kohdassa.** Sama aamu kolmena sarakkeena viidessä
   tarinan kohdassa (ennen, agentti kävi läpi, avasit Mikon chatin, lähetit
   Mikolle, vastasit Liisalle puhelimella). Kussakin sarakkeessa näkyy
   Habitatin lista, puhelimen WhatsApp-lista (lukemattomat, ✓✓,
   Arkistoidut), mitä Mikko näkee, ja suunnan hinta.
3. **Mikä chatissa on toisin kuin postissa:** viisi kiinteää ratkaisua
   (alla).
4. **Yhdistäminen** kierrokselta 1 sellaisenaan (linkitetty laite, QR,
   vanhentunut koodi, puhelimella WhatsAppin puhelinnumerolinkitys). Muutos:
   oletus on oma numero ja *Valitut keskustelut*, ja ryhmät ja yritykset voi
   valita.
5. **Tila, virheet ja irrotus** kierrokselta 1. Huomautus kertoo nyt, mitä
   Viestit-paneeli näyttää katkoksessa.

### Akseli ja suunnat

Kaikki muu on sama kuin postissa. Chat eroaa postista siinä, että lukeminen
näkyy toiselle (lukukuittaus) ja puhelin on ensisijainen laite, jonka
chat-listaa ihminen katsoo joka päivä. Siksi valinta on, mikä teko tekee
chatista käsitellyn. Se ratkaisee kolme asiaa: lähteekö kuittaus, mitä
puhelin näyttää ja mitä agentin "kohinan arkistointi" chatissa tarkoittaa.

| # | Suunta | Mitä se päättää | Milloin oikea | Hinta |
|---|---|---|---|---|
| 1 | **Luettu** | Habitat on kuin puhelin. Kun avaat chatin paneelissa (rivi auki tai luonnosnäkymä), se luetaan ja lähettäjä näkee kuittauksen. Lista on puhelimen lukematta-tila. Agentti merkitsee tiedotteet ja hiljaiset ryhmät luetuksi. Painike: *Merkitse luetuksi*. | Puhelin ja Habitat halutaan aina täsmälleen samaan tilaan. | Pelkkä vilkaisu lähettää kuittauksen, ja lähettäjä odottaa vastausta. Agentin läpikäynti kuittaa nimelläsi. Palauttaminen ei peru jo lähtenyttä kuittausta. |
| 2 | **Vastattu** (suositus) | Lukeminen Habitatissa on hiljaista. Chat on käsitelty, kun vastaat (täällä tai puhelimella) tai painat *Ei vastausta*. Vasta silloin chat merkitään luetuksi ja kuittaus lähtee. Agentti siirtää kohinan paneelin *Tiedoksi*-ryhmään (Merkitse luetuksi kerralla) eikä koske puhelimeen. | Habitatissa halutaan lukea ja valmistella rauhassa, ja puhelin halutaan pitää omana. | Puhelimessa näkyy lukemattomia, kunnes vastaat tai kuittaat. Tiedoksi on vain Habitatissa (agentin merkintä keskustelussa, ei uusi varasto). |
| 3 | **Arkistoitu** | Kuten posti: käsitelty chat arkistoidaan sovelluksessa. Lukeminen on hiljaista, vastaus arkistoi, ja *Arkistoi vastaamatta* ei kuittaa. Agentti arkistoi kohinan itse Perun kera. | Halutaan sama malli kuin postissa ja siisti chat-lista puhelimessakin. | Habitat järjestää puhelimen chat-listaa. Uusi viesti tuo chatin takaisin. Puhelimella vastattu chat jää Habitatin listalle, kunnes arkistoit sen. |

Suositus on 2, koska kuittaus on sekin jotain, mikä lähtee nimelläsi.
Silloin sama sääntö kuin luonnoksissa pätee: se lähtee vain sinun teostasi.
Puhelin pysyy ensisijaisena, eikä Habitat muuta sen chat-listaa.
Suunnan 3 yhdenmukaisuus postin kanssa on houkutteleva, mutta chatissa
arkisto on harvoin käytetty sivupaikka, ja puhelimella vastattu chat jäisi
Habitatiin roikkumaan.

### Kiinteät ratkaisut kaikissa suunnissa

- **Rivi on keskustelu, ei viesti.** Kolme lyhyttä viestiä peräkkäin on yksi
  rivi lukumäärineen. Luonnosnäkymä näyttää chatin viimeiset viestit
  kuplina (aiemmat himmeinä). Luonnos on yksi lyhyt viesti merkkimäärineen,
  ilman aihetta tai allekirjoitusta. Ydin-rivi näkyy vain ryhmässä
  tiivistelmänä.
- **Ryhmät tiivistetään.** Valittu ryhmä näkyy listassa tiivistelmänä.
  Maininta tai kysymys sinulle jätetään sinulle; ryhmä ilman kysymyksiä on
  kohinaa. Ryhmään agentti luonnostelee vain pyynnöstä, ja vahvistus kertoo
  jäsenmäärän. "Mitä taloyhtiön ryhmässä puhuttiin?" vastataan
  keskustelussa.
- **Ääni ja kuvat.** Agentti purkaa ääniviestin ja kuvaa kuvan. Molemmat on
  merkitty agentin tekemiksi ("tarkista kuuntelemalla"), ja alkuperäinen on
  puhelimessa.
- **Puhelin on ensisijainen.** Tila tulee sovelluksesta. Puhelimella
  vastattu chat poistaa agentin luonnoksen, jotta samaa asiaa ei lähetetä
  kahdesti, ja keskustelu saa rivin "Puhelimesta agentille".
- **Mitä agentti saa tehdä itse** on sama kuin postissa. Pyydetyssä
  läpikäynnissä se luonnostelee, jättää sinulle syineen ja hoitaa kohinan
  suunnan tavalla, rivillä peruttavasti. Viesti lähtee vain Lähetä nyt
  -painalluksesta.

### Postin avoimet kysymykset: käytetty suositus

Postin `result.md`:n kierroksen 3 kysymykset ovat yhä auki. Tässä on
käytetty postin suosituksia:

- **Suunta:** Kohdistus, ja Koosteen ryhmät erän lopputulokseksi listan
  yläreunaan.
- **Saako agentti hoitaa kohinan itse:** kyllä, pyydetyssä läpikäynnissä ja
  peruttavasti. Chatissa "kohina" tarkoittaa tiedotteita ja ryhmiä, joissa
  sinulta ei kysytä mitään, ja teko on suunnan mukainen (luetuksi /
  tiedoksi / arkistoon).
- **Näkymän vaihto:** agentti vaihtaa näkymää vain, kun olet listassa;
  muuten se tarjoaa (Avaa luonnos / Myöhemmin).
- **Peruutusaika:** sekunti rivillä.
- **Puhelin:** arkki keskustelun ja kentän välissä.
- **Lähetyksen vahvistus** (postin kierros 1): näkymän sisäinen
  kaksivaiheinen vahvistus riittää, eikä viivästettyä lähetystä ole.

### Kumpi sovellus ensin

**Signal omalla numerolla, Valitut keskustelut.** Postin mallissa agentti
käy läpi *sinun* keskustelujasi. Kierroksen 1 suositus "erillinen numero
agentille" ei siksi enää kanna: erillisessä numerossa ei ole läpikäytävää.
Signal on silti ensin, koska signal-cli on avoin, ajetaan käyttäjän
daemonin alla stdion yli, kuittaukset ja vastaanotto ovat sen omia
komentoja, eikä kuluttajaehtojen tilinrajoitusriski ole WhatsAppin luokkaa.
Hinta: useimpien suomalaisten arki on WhatsAppissa, joten Signal todistaa
mallin, mutta suurin hyöty tulee vasta WhatsAppista. WhatsApp seuraa samalla
paneelilla, kun malli on todettu toimivaksi oikeilla chateilla.

### Host-faktat: mitä nyt on ja mitä tuotanto tarvitsisi

Kierroksen 1 lista pätee (käyttäjäkohtainen lapsiprosessi, linkityksen tila
sopimukseen, lähetystyökalu vain valittuihin chatteihin, ehtojen ja
lisenssien tarkistus, eristetyt testit). Tämä kierros lisää:

- **Paneeli on sama komponentti kuin postissa,** ja vain lähde vaihtuu.
  Joukko "lukematta / vastaamatta" kysytään sovellukselta (signal-cli:n
  vastaanottama historia linkityksen jälkeen, Baileysin chat-tila). Habitat
  ei pidä omaa viestivarastoa. Agentin merkinnät (Luonnos valmis, Sinulle,
  Tiedoksi) ovat sen työkalukutsuja keskustelussa kuten postissa.
- **Lukukuittaus on erillinen, nimetty komento,** joka ei koskaan tapahdu
  lukemisen sivuvaikutuksena: signal-cli `sendReceipt --type read`,
  Baileys `readMessages`. Suunnassa 2 sen tuottavat vain vastaus ja Ei
  vastausta. Jos käyttäjä on kytkenyt kuittaukset pois sovelluksesta,
  mitään ei lähde, ja rivin pitää sanoa se.
- **Arkistointi** (suunta 3) on sovelluksen chat-tila: Baileys
  `chatModify archive`. Signal-clin tuki arkistoinnille linkitetyltä
  laitteelta pitää tarkistaa. Tämä on suunnan 3 tekninen riski.
- **Ääniviestin purku** on agentin työkalu, joka hakee liitteen ja vie sen
  mallille. Se on uusi tietovirta (ääni lähtee mallintarjoajalle), joten
  purun ottaminen käyttöön on käyttäjän asetus tai suunnitteluvalinta, ei
  oletus ilman päätöstä.
- **Puhelimella vastaaminen** näkyy linkitetylle laitteelle synkronoituna
  omana viestinä. Daemonin pitää sen nähdessään hylätä saman chatin
  odottava luonnos.

### Päätökset myöhempään tarkistukseen

- **Akseli on "mitä käsitelty tarkoittaa".** Vaihtoehtoja olivat ryhmien
  laajuus tai luonnosnäkymän muoto. Akseli valittiin, koska se on ainoa
  chat-ero, joka näkyy muille ihmisille (kuittaus) ja muuttaa puhelinta.
  Muissa eroissa on yksi selvästi järkevä ratkaisu.
- **Oletustaso muuttui** omaksi numeroksi ja valituiksi keskusteluiksi
  molemmissa sovelluksissa. Erillinen numero ja "vain viestit itsellesi"
  jäivät vaihtoehdoiksi. Syy: läpikäynti tarvitsee keskustelusi.
- **Ryhmät ovat nyt valittavissa** (kierroksella 1 ne olivat harmaana),
  mutta vain tiivistettäviksi. Agentti ei luonnostele ryhmään itse.
  Vaihtoehto: pitää ryhmät pois ensimmäisestä versiosta. Valittu, koska
  ryhmissä tulee suuri osa viesteistä ja maininta sinulle on juuri sitä,
  mitä läpikäynnin pitää nostaa esiin.
- **Yritysviestit (tiedotteet) ovat kohinaa,** kuten postin kuitit ja
  uutiskirjeet.
- **Kiitos-viesti ihmiseltä jätetään sinulle,** ei kohinaksi, koska postissakaan agentti
  ei arkistoi ihmisten viestejä.
- **Suunnan 1 "luettu" rivillä** pysyy listassa merkinnällä "Luettu ·
  kuittaus lähti", kunnes vastaat tai painat Merkitse luetuksi. Muuten
  pelkkä katsominen tyhjentäisi listan kesken lukemisen.
- **Viestit ja Posti ovat railissa omia rivejään** ja omia keskustelujaan.
  Vaihtoehto: yksi yhteinen läpikäynti. Valittu, koska tahti on eri (chatit
  pitkin päivää, posti aamulla), mutta paneeli on sama komponentti.
- **Luonnos on aina yksi viesti.** Agentti ei pilko vastausta useaksi
  lyhyeksi viestiksi, vaikka ihmiset chatissa tekevät niin, koska yksi
  hyväksyntä vastaa yhtä lähtevää viestiä.
- **Purku ja kuvaus näytetään oletuksena** prototyypissä. Tietovirta
  mallille on yllä host-faktoissa ja kysymyksissä.

### Kysymykset Jarille

1. **Mikä suunta?** 1 · Luettu, 2 · Vastattu (suositus) vai 3 · Arkistoitu.
2. **Kumpi sovellus ensin?** Suositus: Signal omalla numerolla valituin
   keskusteluin, WhatsApp heti mallin todettua. Vai suoraan WhatsApp, jossa
   hyöty on suurin?
3. **Saako agentti purkaa ääniviestit ja kuvata kuvat** (ääni ja kuva
   lähtevät mallille), vai tehdäänkö se vain pyynnöstä?
4. **Ryhmät:** kelpaako "valittavissa, tiivistetään, maininnat sinulle,
   ei omia luonnoksia", vai pois ensimmäisestä versiosta?
5. **Viestit ja Posti:** omat rivit ja keskustelut (kuten nyt), vai yksi
   yhteinen läpikäynti?

### Ehdotus seuraavaksi kierrokseksi

Kun suunta ja sovellus on valittu, kierros 3 kokoaa **yhden päivän
oikeassa rytmissä valitulla suunnalla**: viestejä tulee pitkin päivää eikä
erissä, joten näytetään, miten Viestit-rivi ja paneeli kertovat uudesta
chatista ilman pyydettyä läpikäyntiä (ilmoittaako agentti, luonnosteleeko se
heti vai odottaako pyyntöä). Akselina on tämä: kolme tapaa sille, mitä
agentti tekee itsestään viestin saapuessa, kun et ole pyytänyt
läpikäyntiä. Samalla kehys vedostetaan yhteiseksi postin kanssa, jotta
paneelikomponentti on yksi. Rinnalle kannattaa tehdä arkkitehtuuriehdotus
(GitHub-issue) käyttäjäkohtaisesta viestiapuprosessista daemonin alla,
koska se vaatii maintainerin päätöksen ennen koodia.
