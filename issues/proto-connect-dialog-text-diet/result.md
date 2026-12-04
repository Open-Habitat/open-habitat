# Yhdistämisdialogit ilman tekstiseinää

## Kierros 1

Kierros: `design-system/prototypes/rounds/2026-12-04-yhdista-tili-1/`
(`NOTES.md` kertoo sivun rakenteen, rakentamisen ja tarkistuksen).
Rakennettu sivu: `design-system/prototypes/dist/2026-12-04-yhdista-tili-1/offline.html`.

Sivu on Asetukset › Tiedot agenteille himmennettynä ja sen päällä
yhdistämisdialogi. Yläpalkissa valitaan *Palvelu* (IPRally, Microsoft 365,
Trello) ja *Tilanne*: Aloitus, Kirjautuminen kesken, *palvelu* kieltäytyi ja
Yhdistetty. Dialogin painikkeet vievät tilanteesta toiseen, ja
*Nykyinen dialogi* avaa tuotannon dialogin samassa tilanteessa vertailuksi.
Henkilö, osoitteet, koodit, sovellustunnus ja Workspace ovat synteettisiä.

Akseli: **missä yksityiskohdat ovat**. Sanat ovat samat kaikissa kolmessa
suunnassa; vain niiden paikka vaihtuu.

1. **Avattava**: yksi ruutu, jossa on kaikki olennainen ja yksi painike. Sen
   alla on kaksi suljettua riviä: *Mitä tarvitset* (vain IPRallylla) ja
   *Jos yhdistäminen ei onnistu*. Ne avautuvat itsestään, kun palvelu
   kieltäytyy.
2. **Ongelmatila**: aloitusruudussa ei ole vianetsintää lainkaan.
   Kirjautumisvaiheessa on vain linkki *Eikö onnistu?*. Erillinen tila
   *Jos yhdistäminen ei onnistu* tulee siitä tai palvelun
   kieltäytymisestä. Se kysyy *Mitä tapahtui?*, ja valittu syy tuo oman
   tekonsa: *Aloita alusta*, *Hae uusi koodi* tai *Kopioi pyyntö*. Jos
   kieltäytymiselle on vain yksi mahdollinen syy (Microsoftin
   ylläpitäjän hyväksyntä), kysymystä ei esitetä.
3. **Vaiheet**: tuotannon `ig-steps` näyttää vaiheet *Valitse* (IPRallylla
   *Tarkista*), *Kirjaudu* ja *Valmis*. Jokainen ohje on siinä vaiheessa,
   jossa sitä tarvitaan. Lisenssi mainitaan ensimmäisessä vaiheessa, ja
   vianetsintä avautuu kirjautumisvaiheen sisään.

### Sama kaikissa kolmessa

- **Ensimmäinen ruutu**: mitä yhdistetään (otsikko), mitä agentit saavat ja
  yksi pääpainike. IPRallylla tämä on yksi lause ja merkki *Vain luku:
  IPRallyssa ei muuteta mitään*. Microsoftilla ja Trellolla se on
  tasovalinta, jossa kunkin tason kuvaus on yksi rivi. Tason nimi kertoo jo,
  jos taso on vain luku.
- **Riski vastaa sitä, mitä yhteys oikeasti voi tehdä**: yksi rivi, joka
  vaihtuu valitun tason mukaan. Vain luku: *Agentit voivat kertoa eteenpäin
  sen, mitä lukevat.* Microsoftin Täysi: *Agentit voivat lähettää postia ja
  Teams-viestejä sinun nimissäsi, kun hyväksyt lähetyksen.* Posti- ja
  kalenterivaroitusta ei näy IPRallylla eikä millään vain luku -tasolla.
  Sivun yleinen varoitus (`GrantLimits`: ohjeita sisältävät viestit,
  kirjautumistiedot kotihakemistossa) jää sivulle, joten dialogi ei toista
  sitä.
- **Ylläpitäjän pyyntö** näkyy vain vianetsinnässä. Siinä on yksi painike
  *Kopioi pyyntö* ja linkki *Näytä pyyntö*. Pyyntö alkaa tavallisella
  kielellä, ja sen loppuun on koottu *Tekniset tiedot*: MCP-osoite,
  loopback-paluuosoite, Client ID Metadata Document, Microsoftin
  sovellustunnus ja hyväksyntälinkki. Ne ovat vain kopioitavassa
  tekstissä. Tieto *Habitat ei lähetä mitään* näkyy kopioinnin
  vahvistuksessa.
- **Vianetsinnän syyt kerrotaan niin kuin henkilö ne näkee**: *Painoin
  IPRallyssa Peruuta*, *IPRally sanoo, ettei minulla ole oikeutta*,
  *Kirjautuminen ohjaa yrityksen kirjautumiseen, eikä se pääse läpi*.
  Kieltäytymisen jälkeen näkyvät vain ne syyt, jotka ovat yhä
  mahdollisia: IPRallyn `access_denied` jättää auki oman peruutuksen ja
  puuttuvan oikeuden, Microsoftin hyväksyntävaatimus vain ylläpitäjän.
- **Kirjautumisvaihe on yksi ruutu**: *Avaa IPRally*, yksi rivi siitä,
  että lopuksi aukeamaton sivu kuuluu asiaan, ja kenttä *Osoite, johon
  päädyit*. Loopback-osoitetta ei näytetä.
- Microsoftin koodivaihe on tuotannon oma: koodi, *Avaa
  microsoft.com/devicelogin*, odotus ja yksi turvallisuuslause.

### IPRallyn nykyisen dialogin lauseet

Lähde on tuotannon `Intro` ja `PasteStep` (`web/src/text/iprally.ts`,
`integrations.tsx`). Merkinnät: **pidetty**, **siirretty** (minne),
**pudotettu** (miksi).

Aloitusruutu:

| # | Nyt | Tila |
|---|-----|------|
| 1 | Yhdistä tili: IPRally | pidetty: *Yhdistä IPRally* |
| 2 | Agentit saavat käyttöönsä | pidetty: *Agentit saavat* |
| 3 | Patenttihaku (palvelurivi) | pudotettu omana rivinään, sisältyy lauseeseen *Agentit voivat hakea patentteja ja lukea IPRallyyn tallentamiasi töitä.* |
| 4 | Haku ja lukeminen. Mitään ei muuteta. | pidetty: merkki *Vain luku: IPRallyssa ei muuteta mitään* |
| 5 | IPRally avautuu uuteen välilehteen. | pidetty (*…ja kirjaudut siellä omalla tunnuksellasi.*) |
| 6 | Hyväksymisen jälkeen kopioit sen osoitteen, johon päädyit, takaisin tänne. | siirretty kirjautumisvaiheeseen, jossa se tehdään |
| 7 | Agentti hakee patentteja ja lukee tallentamiasi IPRally-töitä, mutta ei muuta mitään IPRallyssa. | pudotettu: toisti rivit 3–4 |
| 8 | Tarvitset IPRallyn Professional- tai Lite-lisenssin ja yrityksesi myöntämän MCP-käyttöoikeuden. | siirretty: 1 *Mitä tarvitset* -rivin taakse, 2 syyn *IPRally sanoo, ettei minulla ole oikeutta* selitykseksi, 3 ensimmäisen vaiheen riviksi. *MCP-käyttöoikeus* on henkilön tekstissä *agenttien käyttö*; MCP-sana on vain pyynnössä. |
| 9 | Haun tulokset ovat tutkimusaineistoa, eivät oikeudellinen arvio. | pudotettu dialogista: koskee tuloksia, ei yhdistämistä (ks. päätökset) |
| 10 | Jos kirjautuminen ei onnistu tai MCP-käyttö ei ole päällä | siirretty: *Jos yhdistäminen ei onnistu*, näkyy suunnan mukaan vasta tarvittaessa |
| 11 | Kopioi pyyntö ja toimita se yrityksesi IPRally-ylläpitäjälle. | pidetty: *Pyyntö, jonka voit lähettää: yrityksesi IPRally-ylläpitäjä* painikkeen yllä |
| 12 | Habitat ei lähetä mitään. | siirretty kopioinnin vahvistukseen |
| 13 | Haluan käyttää IPRallya … omalla IPRally-tililläni IPRallyn MCP-palvelimella (https://mcp.iprally.com/mcp). | siirretty: kopioitavan pyynnön alkuun tavallisin sanoin, osoite *Tekniset tiedot* -kohtaan |
| 14 | Tarkistattehan, että tililläni on Professional- tai Lite-lisenssi ja MCP-käyttöoikeus (…). | siirretty pyyntöön; asetuspolku teknisiin tietoihin |
| 15 | Kirjautuminen käyttää natiivia loopback-paluuosoitetta … Client ID Metadata Documentilla (…). | siirretty: vain pyynnön teknisiin tietoihin |
| 16 | Jos yritys käyttää kertakirjautumista, tarkistetaan, että verkkotunnuksemme on asetettu IPRallyssa. | siirretty: pyynnön teknisiin tietoihin ja henkilölle syyksi *Kirjautuminen ohjaa yrityksen kirjautumiseen, eikä se pääse läpi* |
| 17 | Kopioi (painike) | pidetty: *Kopioi pyyntö* |
| 18 | Agentit voivat lukea ja käyttää kaikkea, mitä tähän liität. | korvattu yhdellä IPRallyn omalla riskirivillä: *Agentit voivat käyttää tallennettuja töitäsi muissa tehtävissä ja kertoa niistä eteenpäin.* |
| 19 | Ne voivat lähettää postia, muuttaa kalenteria ja muokata tai poistaa tiedostoja sinun nimissäsi. | pudotettu: ei pidä paikkaansa IPRallylla |
| 20 | Liitetty viesti tai tiedosto voi myös sisältää ohjeita, joita agentti yrittää noudattaa. | pudotettu dialogista: sivun yleinen varoitus sanoo saman jokaisesta yhteydestä |
| 21 | Liitä vain se, mitä haluat agenttien käyttävän. | pudotettu: dialogi itse on tämä valinta |
| 22 | Peruuta · Jatka: IPRally | pidetty: *Peruuta* · *Kirjaudu IPRallyyn* |

Kirjautumisvaihe ennen IPRallyn avaamista ja sen jälkeen:

| # | Nyt | Tila |
|---|-----|------|
| 23 | Kirjaudu: IPRally | pidetty: *Viimeistele IPRallyssa* |
| 24 | IPRally kysyy, mille tilille ja mitkä luvat annat. | pidetty yhdistettynä: *Kirjaudu avautuneessa välilehdessä ja hyväksy pyyntö.* |
| 25 | Ylläpitäjän pyyntö (rivit 10–17) toisen kerran | pudotettu: ei toisteta |
| 26 | Lopuksi selain näyttää virhesivun, jota ei voi avata. Se kuuluu asiaan. | pidetty: *Lopuksi selain näyttää sivun, joka ei aukea. Se kuuluu asiaan:* |
| 27 | Kun olet hyväksynyt luvat, IPRally ohjaa osoitteeseen, joka alkaa http://127.0.0.1:…/callback/. | pudotettu: loopback-osoite ei kuulu henkilön tekstiin; osoitteen tarkistus pysyy koodissa |
| 28 | Älä sulje sitä välilehteä: sen osoite sisältää kirjautumisen. | pudotettu: *kopioi sen osoite tähän* kertoo saman teon |
| 29 | Kopioi osoite osoiteriviltä ja palaa tänne. | pidetty rivin 26 lopussa |
| 30 | Avaa IPRally (painike) | pidetty, ja se pysyy näkyvissä myös avaamisen jälkeen |
| 31 | Liitä osoite, johon IPRally lopuksi ohjasi | pidetty kentän nimenä: *Osoite, johon päädyit* |
| 32 | Ylläpitäjän pyyntö kolmannen kerran | pudotettu |
| 33 | Virhesivuohje (rivit 26–29) toisen kerran | pudotettu: näkyy kerran |
| 34 | Hyväksy luvat avautuneessa välilehdessä. | pidetty rivissä 24 |
| 35 | Kopioi virhesivun osoiteriviltä koko osoite ja liitä se tähän. | pidetty rivissä 26 |
| 36 | Paluuosoite (kentän nimi) | korvattu rivillä 31 |
| 37 | Kirjautuminen on voimassa N min. | pudotettu: vanhentuminen kerrotaan vasta, kun se tapahtuu, tuotannon valmiilla kieltäytymisellä *Kirjautuminen ei ole enää voimassa. Aloita alusta.* |
| 38 | Avaa IPRally uudelleen (linkki) | pudotettu: rivin 30 painike jää näkyviin |
| 39 | Yhdistä | pidetty |
| 40 | Tämä ei ole se osoite. … se alkaa http://127.0.0.1:… | ehdotus: *Tämä ei ole se osoite. Kopioi koko osoite siltä sivulta, joka ei auennut.* (ei loopback-osoitetta) |
| 41 | IPRally-kirjautuminen evättiin. Paluuosoite ilmoitti access_denied. Se ei yksin kerro, oliko syy oma peruutuksesi vai yrityksen asetus. | pidetty uusin sanoin: *IPRally ei hyväksynyt kirjautumista. Joko peruit sen itse, tai yrityksesi IPRally-asetukset estävät agenttien käytön.* `access_denied` on pudotettu. |
| 42 | Uusiminen käyttää ensin tallessa olevaa kirjautumista. … (`reauthorize`) | ei tällä kierroksella: näkyy vain tason vaihdossa, jota IPRallylla ei ole |

Microsoftista ja Trellosta on pudotettu samalla periaatteella seuraavat:
`howDevice`-lauseen *ylläpitäjän voi joutua hyväksymään sovelluksen ensin*
on siirretty vianetsintään. `levelAsked` (*Taso pyydetään Microsoftin
kirjautumisessa, joten Microsoft itse valvoo sitä*) on pudotettu. Tason
pitkät `sum`-kuvaukset ovat nyt yhden rivin mittaisia, ja Trellon oma
`sum` ei enää toistu punaisessa laatikossa. Trellon *Workspace*-lause on
lyhennetty (*Yksi yhteys pääsee yhteen Workspaceen*). Trellon pitkä
ylläpitäjäpyyntö (loopback-sääntö, IP-sallintalista) on vain
kopioitavassa tekstissä.

### Suositus

**Ongelmatila (2)**, ja siihen yksi lisäys: IPRallyn lisenssi yhtenä
hiljaisena rivinä aloitusruudun alle, kuten Vaiheiden ensimmäisessä
vaiheessa.

- Aloitusruutu on lyhin, ja vianetsintä on siellä, missä ongelma on.
  Tavallinen onnistunut yhdistäminen ei näytä riviäkään ongelmista.
- Kieltäytymisen jälkeen tila kertoo, mitä host tietää, ja kysyy vain
  sen, mitä se ei tiedä (*Mitä tapahtui?*). Jokaisella syyllä on yksi teko,
  joten henkilön ei tarvitse lukea kaikkia syitä löytääkseen omansa.
- Avattava on hyvä varavaihtoehto. Sen kaksi suljettua riviä näkyvät
  kuitenkin jokaisessa onnistuvassa yhdistämisessä, ja auki ollessaan ne
  näyttävät kaikki syyt kerralla.
- Vaiheet tuo yhden painalluksen lisää, eikä IPRallyn yksivaiheinen
  kirjautuminen hyödy siitä. Vaiheista on hyötyä vasta, kun vaiheita
  todella on useita (Dropboxin kansiot, Microsoftin organisaatio).

### Kysymykset

1. Saako IPRallyn lisenssivaatimus olla aloitusruudussa vain yhtenä
   hiljaisena rivinä, vai näytetäänkö se vasta, kun kirjautuminen ei
   onnistu?
2. Kumpi Microsoftin taso on valmiiksi valittuna: *Vain luku* (ehdotus)
   vai *Täysi* kuten nyt?
3. Lause *Haun tulokset ovat tutkimusaineistoa, eivät oikeudellinen arvio*:
   siirretäänkö se agentin IPRally-ohjeeseen, jotta agentti sanoo sen
   tuloksia antaessaan, vai jätetäänkö se pois?
4. Saako *Avaa IPRally* -painike ja osoitekenttä olla samassa ruudussa?
   Nyt kenttä tulee näkyviin vasta, kun IPRally on avattu.
5. Riittääkö dialogissa yksi tason mukainen riskirivi, kun sivun yleinen
   varoitus jää sivulle?

### Päätökset myöhempää tarkistusta varten

- **Microsoftin oletustaso on Vain luku.** Tuotanto valitsee ensimmäisen
  tarjotun tason, joka on laajin (Täysi). Vaihtoehto: pidetään laajin.
  Peruste: kapein taso on turvallisin oletus, ja laajemman valitseminen on
  yksi painallus.
- **Tasot ovat järjestyksessä kapeimmasta laajimpaan.** Tuotanto näyttää
  laajimman ensin. Peruste: oletus on ylimpänä, ja jokainen seuraava taso
  lisää jotain (*Kirjoittavat myös…*, *Voivat myös…*).
- **Tutkimusaineistolause on pudotettu dialogista.** Vaihtoehdot: pidetään
  hiljaisena rivinä tai siirretään agentin ohjeeseen. Peruste: lause koskee
  sitä, miten tuloksia käytetään, ei sitä, mitä yhdistetään.
- **Ohjeita noudattava viesti ja kirjautumistiedot kotihakemistossa on
  pudotettu dialogista.** Peruste: sivun `GrantLimits` sanoo ne jokaisesta
  yhteydestä. Vaihtoehto: pidetään yhtenä rivinä niillä tasoilla, joilla
  agentit voivat toimia nimissäsi.
- **Kirjautumisen voimassaoloaika on pudotettu.** Peruste: vanhentuminen
  kerrotaan, kun se tapahtuu. Vaihtoehto: aika näytetään vasta, kun aikaa
  on jäljellä alle viisi minuuttia.
- **Microsoftin pyynnössä on hyväksyntälinkki ja valittu taso.** Tuotannon
  `txt.org.ask` tekee jo saman organisaatioiden tapauksessa. Pyyntö ei
  luettele Graph-oikeuksia, koska linkki näyttää ne ylläpitäjälle.
- **Trellon Yhdistetty-tila näyttää myönnetyn luvan** (*Luku ja haku*
  myönnetty, *Muokkaus* ei pyydetty). Tämä noudattaa
  `proto-mcp-connect-dialog`-kierroksen kuittisuuntaa, jottei kahdessa
  rinnakkaisessa kierroksessa ole kahta eri lopputilaa.

### Mitä näkymä olettaa hostilta

Uutta host-tietoa ei tarvita. Kieltäytymisen syy on jo olemassa:
MCP-palveluilla se on `access_denied` paluuosoitteessa, Microsoftilla
organisaation hyväksyntävaatimus (`OrganisationRefusal`). Vanhentunut
kirjautuminen on `attempt_not_found`. Myönnetty lupa on `grant.granted` ja
`not_granted`. Pyynnön tekniset tiedot ovat samat kuin nykyisessä
tekstissä.

### Tarkistus ja kuvat

`check-round.mjs` meni läpi: 72 kuvaa, kaikki suunnat vaaleana ja tummana
1440 ja 390 pikselin leveydellä, konsoli puhdas eikä verkkopyyntöjä.
Kuvat ovat issuen ulkopuolella
`/var/tmp/agent-keep/proto-connect-dialog-text-diet/round-1/`:

- `check/`: tarkistuksen kuvat klikkauspoluilta.
- `states/`: kaikki suunnat × palvelut × tilanteet 1440 vaaleana, aloitus
  ja kieltäytyminen myös 390 leveänä, ja tuotannon dialogi vertailuksi
  (`prod-<palvelu>-<tilanne>.png`).
