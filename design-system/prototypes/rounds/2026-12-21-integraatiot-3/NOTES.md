# Integraatiot yhdeksi – kierros 3

1. **Asetuksissa**: agentin vastaus linkittää kortille, ja kirjautuminen uusitaan Asetuksissa. Keskusteluun ei palaa mitään. Tilivalikossa on yksi täytetty piste.
2. **Paluulinkki**: linkki muistaa keskustelun. Kortti kertoo, että keskustelu odottaa, ja ikkuna päättyy painikkeeseen *Palaa ja jatka*. Piste on täytetty tai rengas. Toteutus olisi vain selaimessa.
3. **Keskustelussa**: Habitat merkitsee epäonnistuneen kutsun keskusteluun ja antaa uusimispainikkeen. Uusimisen jälkeen keskusteluun tulee rivi *IPRally on taas käytössä* ja painike *Jatka hakua*. Piste näkyy vain päättyneestä. Vaatii hostin tapahtuman.

**Suositus: 2 Paluulinkki.** Kysymykset Jarille ovat alempana.

Issue `integrations-unification`, suunnitelman §3. Kierrosten 1–2 valinnat
pysyvät ennallaan: kortti Otsikossa, huomiota vaativat ensin, yksi
Integraatiot-osio, katkoviivapilleri pyydetylle tasolle, ei toistettua
agenttivaroitusta, Kokeellinen-merkki ja ⋯-pudotusvalikko myös puhelimessa
(Valikko, Jari 2.12.2026). Kierros 2 jätti auki kolme kysymystä: tilivalikon
pisteen muodot, keskusteluun tulevan rivin uusitun kirjautumisen jälkeen ja
tason oman rivin puhelimessa. Kaksi ensimmäistä ovat saman asian osia, ja
niistä tuli tämän kierroksen akseli.

**Akseli: kuinka lähellä keskustelua kirjautuminen uusitaan.** Suunta
päättää neljä asiaa yhdessä: miltä agentin vastaus näyttää, mitä tilivalikko
kertoo, miten uusimisikkuna päättyy ja mitä keskustelussa näkyy sen jälkeen.
Kortti, lista, ikkunoiden vaiheet ja katkaisu ovat kaikissa suunnissa samat.

| Suunta | Keskustelussa | Tilivalikossa | Ikkunan lopussa | Takaisin keskustelussa | Milloin oikea | Hinta |
| --- | --- | --- | --- | --- | --- | --- |
| 1 Asetuksissa | Agentin oma vastaus ja linkki kortille | Sama täytetty piste päättyneestä ja vanhenevasta | ”Keskustelu ei jatku itsestään” | Ei mitään uutta; ihminen kirjoittaa itse | Kirjautuminen päättyy harvoin, ja halutaan pienin muutos | Ihminen etsii keskustelun itse ja kirjoittaa saman pyynnön uudelleen. Piste ei kerro, onko jokin jo rikki |
| 2 Paluulinkki | Sama vastaus ja linkki; linkki muistaa keskustelun | Täytetty piste päättyneestä, rengas vanhenevasta | Odottava keskustelu nimetty; *Jää tähän* tai *Palaa ja jatka* | *Palaa ja jatka* lähetti ihmisen nimissä tavallisen viestin, ja agentti jatkaa | Halutaan sujuva paluu ilman uutta hostin tietoa | Odottava keskustelu tunnetaan vain, kun Asetuksiin tultiin linkistä. Tilivalikon tai sivupalkin kautta tultaessa paluuta ei ole |
| 3 Keskustelussa | Agentti sanoo lyhyesti, ettei päässyt; alla Habitatin oma merkintä ja *Kirjaudu uudelleen* | Piste vain päättyneestä; vanheneva on valikon rivi ilman pistettä | Ikkuna avautui keskustelun päälle; ”keskustelu näyttää nyt…” | Merkintä vaihtuu riviksi *IPRally on taas käytössä*; *Jatka hakua* lähettää viestin | Kirjautumisia päättyy usein (Pi-MCP-yhteydet), ja keskustelu on se paikka, jossa asia huomataan | Uusi keskustelun tapahtumalaji ja sopimuksen muutos: daemonin pitää tunnistaa työkalukutsun epäonnistuminen päättyneen kirjautumisen takia ja kirjata se historiaan. Agentin teksti ja Habitatin merkintä sanovat saman asian kahdesti |

Suositus 2, koska se korjaa kierroksen 2 havaitseman aukon, eli
odottavaa keskustelua ei voi jatkaa painamalla, ilman uutta tapahtumaa
daemonilta keskusteluun. Suunnan 3 merkintä olisi paras silloin, kun
kirjautuminen päättyy kesken työn, mutta se on uusi host-tapahtuma ja
sopimusmuutos. Lisäksi Pi-MCP-yhteyksien epäonnistumisen syy pitäisi
tunnistaa työkalun tulosteesta, ja suunnitelman §2 vasta yleistää sen tiedon.
Siihen kannattaa palata, kun vaihe 4 (yhteinen `sign_in`) on tehty.
Suunnan 1 yhteinen piste on yksinkertaisin, mutta se ei erota rikkinäistä
vanhenevasta. Suunnan 2 kaksi muotoa erottavat ne ilman väriä.

## Sivu

Sivu alkaa osiolla *Polku*, jossa sama tapaus on neljänä kehyksenä
valitsimen suunnassa: 1 keskustelu (elävä: linkki tai painike vie
uusimiseen, ja keskustelu muuttuu, kun uusiminen onnistuu), 2 tilivalikko
(pisteet kahdessa tapauksessa ja valikko auki), 3 uusimisikkunan
viimeinen vaihe ja 4 keskustelu uusimisen jälkeen. Kehysten yllä on rivi
siitä, mitä suunta päättää. Ero näkyy siis heti avattaessa, eikä sitä
tarvitse etsiä puhelinleveydeltä kuten kierroksella 2.

Polun alla ovat kierroksen 2 pinnat valitussa muodossa: Asetukset ›
Integraatiot (Paluulinkissä IPRally-kortilla on rivi *Odottaa tätä
yhteyttä*, kun sinne tultiin vastauksen linkistä), tilivalikon piste
elävänä, kortin jokainen kirjautumisen tila, yhdistämis-, pääsyn muutos- ja
uudelleenkirjautumisikkuna sekä katkaisu.

Yläpalkissa ovat kieli, teema, keskustelun tila (Päättynyt, Uusittu,
Jatkettu) ja tilivalikon tila (IPRally päättynyt ja GitLab vanhenee, vain
GitLab vanhenee, kaikki kunnossa). Kun IPRally uusitaan, lista ja tilivalikko
seuraavat mukana.

Tuotannon osat sellaisinaan: `ControlButton`, `ControlMenuItem`, `Icon`,
`LetterMark`, `Menu`, `TextField`, `Callout`, `AccountIdentity`,
`ConversationTimeline`, `UserMessage`, `AssistantMessage`, Asetusten
kehyksen luokat, tilivalikon luokat, `ah-overlay`/`ah-modal` ja `ig-*`.
Yhteistä korttia ei ole tuotannossa, joten se on koottu näistä osista.
Katkoviivakehykset ovat arvioinnin kehys, eivät tuotetta. Tilit, osoitteet,
organisaatio (Example Studio Oy) ja palvelimet ovat synteettisiä
(`.example`).

URL: `?v=` suunta (1–3), `?theme=dark`, `?lang=en`,
`?convo=ended|renewed|resumed`, `?acct=ended|expiring|none`,
`?list=full|three|empty|onboarding`,
`?kind=atlassian|iprally|microsoft|imap|gitlab`,
`?entry=connect|change|renew`, `?disc=google|googleFailed|atlassian|imap`.

## Mitä näkymä olettaa hostilta

Kaikki suunnat olettavat kierrosten 1–2 tavoin suunnitelman §2:n tiedot:
yhteyskohtaisen `sign_in`-tilan, `observed`-tiedon, palvelukohtaisen
`reach`-tilan ja `enforced_by`-tiedon. Lisäksi tilivalikko tarvitsee
sovelluksen tasolla kevyen yhteenvedon huomiota vaativista yhteyksistä.
Suunta 2 ei tarvitse muuta: agentin kirjoittama linkki
Asetuksiin saa selaimessa mukaansa keskustelun tunnisteen, ja *Palaa ja
jatka* on tavallinen ihmisen lähettämä viesti. Suunta 3 tarvitsee uuden
keskustelun tapahtuman: työkalukutsu epäonnistui yhteyden `sign_in_required`
takia ja myöhemmin yhteys toimii taas. Se on sopimusmuutos, ja daemonin
pitää kirjata tapahtuma, jotta merkintä näkyy myös toisella laitteella ja
uudelleenlatauksen jälkeen.

## Kysymykset Jarille

1. Mikä suunta? (Suositus 2.)
2. Jos 2: riittääkö, että paluu tunnetaan vain vastauksen linkistä tultaessa,
   vai pitäisikö kortin muistaa odottava keskustelu myös sivupalkin kautta
   tultaessa? Jälkimmäinen on taas host-tieto.
3. *Palaa ja jatka* lähettää valmiin viestin ”IPRally on taas käytössä.
   Jatka.” Pitäisikö sen sijaan viedä viesti keskustelun kenttään
   lähetettäväksi?
4. Kierroksen 2 kysymys 4 on yhä auki: puhelimessa taso näkyy omalla
   rivillään otsikon alla. Käykö?

## Rakentaminen ja tarkistus

```
npm ci --prefix web
node design-system/prototypes/build-round.mjs rounds/2026-12-21-integraatiot-3
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright timeout 590 \
  node design-system/prototypes/check-round.mjs rounds/2026-12-21-integraatiot-3 --out <kuvahakemisto>
```
