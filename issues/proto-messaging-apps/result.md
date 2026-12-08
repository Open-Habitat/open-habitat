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
