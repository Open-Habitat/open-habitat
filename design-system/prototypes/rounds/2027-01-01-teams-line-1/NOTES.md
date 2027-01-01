# Miten Anna näkee agentin rivin ennen kuin antaa luvan?

**Suosittelen suuntaa 1, Viestissä**, ja sen toista sanamuotoa: *Lähetetty tekoälyagentin avulla* / *Sent with the help of an AI agent*. Vastaanottaja näkee lähettäjän nimen Teamsissa. Tekoälyagentti erottaa avun ihmisenä toimivasta edustajasta, eikä nimeä tarvitse taivuttaa. Habitat tietää, mitä reittiä viesti lähtee. Se ei tiedä, kenen sanoja siinä on. Anna tarkistaa yhden kokonaisen viestin eikä joudu erikseen kuvailemaan työtään.

## Kokeile samaa viestiä kolmella tavalla

Vaihda suuntaa alaosan lupakorttia katsoen (1–3 tai nuolet). **Sanamuoto** näyttää molemmat kielet rinnakkain ja vaihtaa tekstin kokeilussa; se ei ehdota uutta henkilökohtaista sanavalikkoa. **Viesti: FI / EN** vaihtaa itse viestin kielen. **Nykytila** palauttaa saman pyynnön nykyiseen lupakorttiin. Pitkässä viestissä ero näkyy selvästi: nykyinen yhteenveto tasoittaa kappaleet ja katkaisee tekstin 240 merkkiin. Ehdotuksissa vierität korttia alusta loppuun, ja päätös on vasta tekstin jälkeen. **Tekninen kutsu** näyttää, mikä teksti esimerkissä lähtisi. Salli, Älä salli ja pysäytys palauttavat kirjoituskentän. Kokeilu ei lähetä mitään.

1. **Viestissä.** Rivi päättää viestin tyhjän rivin jälkeen. *Lähetetty Annan agentin avulla* / *Sent with the help of Anna’s agent* on henkilökohtainen, mutta nimen muoto voi mennä väärin. Nimetön vaihtoehto yllä toimii myös silloin, kun tililtä ei saada etunimeä. Hinta: rivin poistaminen vaatii käynnin tilin asetuksessa ja muuttaa myös seuraavaa lähetystä.
2. **Oma rivi.** Viestin jälkeen tulee erillinen valinta ja sen alle vastaanottajalle lähtevä rivi. *Lähetin tämän tekoälyagenttini avulla.* / *I sent this with the help of my AI agent.* sopii lähettäjän nimissä näkyvään viestiin. *Lähetetty agentin avulla* / *Sent with an agent’s help* on lyhyempi, mutta ei nimeä tekoälyä. Vain tässä suunnassa Anna voi poiketa tilin valinnasta kerran, esimerkiksi sanellessaan. Valinta ja selitys eivät lähde. Hinta: kokonaisuus pitää lukea kahdesta paikasta, ja rivin saa vahingossa pois yhdellä painalluksella.
3. **Työnjako.** Anna vahvistaa tai korjaa arvion. *Annan agentti kirjoitti viestin.* / *Anna’s agent wrote this message.* vaihtuu muotoon *Annan agentti viimeisteli tekstin.* / *Anna’s agent polished the wording.* tai *Teksti on Annan oma. Agentti vain lähetti viestin.* / *These are Anna’s own words. The agent only sent the message.* Sanamuoto näyttää myös lyhyet vaihtoehdot. Ero on arvokas, jos lukijalle on tärkeää, kuka valitsi sanat. Hinta: rajaa on vaikea vetää. Virheellinen oletus tekisi rivistä harhaanjohtavan. Esimerkeissä osuus tunnetaan; jos sitä ei tiedetä, henkilön pitää valita ennen hyväksymistä. Ylläpitäjä voi vaatia maininnan, ei todistaa tekijyyttä.

## Kaikissa kolmessa

- **Rivin asetukset** näyttää Microsoft 365 -tilin valinnan Integraatioissa. Oletus on päällä, myös itse kirjoitetussa, uudelleen kirjoitetussa tai sanellussa viestissä. Vain 3 erottaa pelkän lähetyksen sanoissaan. **Ylläpitäjä** näyttää eri henkilön asetuksen Palvelimen integraatioissa Microsoft-organisaation kohdalla. Vaatimus ohittaa oman valinnan sitä hävittämättä. Lukittu asetus kertoo syyn. Kokeile myös valmiita tilanteita *Rivi pois* ja *Pakollinen rivi*. Tämä ei laajenna lähetysoikeutta eikä poista lupakysymystä.
- Rivi seuraa viestin kieltä, ei Habitatin kieltä tai arvattua vastaanottajaa. Jos kieli ei selviä lyhyestä tai monikielisestä tekstistä, ehdota käyttöliittymän kieltä ja anna vaihtaa rivin kieli ennen hyväksyntää. Kierros näyttää selvät suomen- ja englanninkieliset tapaukset. Tuotteeseen tarvitaan käännökset kaikille tuetuille kielille. En antaisi ylläpitäjälle omaa vapaata tekstiä aluksi: sen pitäisi olla saatavilla jokaisella tarvittavalla kielellä, eikä tyhjä teksti saa kumota sääntöä.
- Jokainen keskusteluviesti, kanavajulkaisu ja ketjuvastaus saa oman rivinsä kerran. Edellisen viestin riviä ei kopioida vastaukseen. *Korjattu luonnos* on muutos **ennen** lähetystä. Rivi pidetään erillään tekstistä ja muodostetaan aina uudestaan, ei lisätä vanhan perään. Lainauksesta ei poisteta vastaavaa lausetta. Jos luonnoksen lopussa on jo sama maininta, näytä yksi ja varmista lopullinen teksti uudelleen. Habitatin Teams-työkaluilla ei voi muokata lähetettyä viestiä. Jos muokkaus joskus tulee, korvataan oma loppurivi ja pyydetään uusi lupa. Teamsissa itse tehtyä muokkausta Habitat ei hallitse.
- Postiin en lisäisi riviä luonnoksen tallennuksessa. Ihminen voi jatkaa tekstiä ja lähettää sen itse. Suorassa lähetyksessä 1 voisi toimia, mutta oikea paikka suhteessa allekirjoitukseen ja lainattuun ketjuun pitää ratkaista erikseen.

## Mitä Teams säilyttää?

Microsoft Graphin [chatMessage](https://learn.microsoft.com/en-us/graph/api/resources/chatmessage?view=graph-rest-1.0) sallii rungoksi tekstin tai HTML:n. Maininnat edellyttävät HTML:ää. [Keskusteluun ja kanavalle lähettäminen](https://learn.microsoft.com/en-us/graph/api/chatmessage-post?view=graph-rest-1.0) varoittaa Teamsin HTML-rajoista, esimerkiksi `div` ja rivinsisäiset tyylit eivät välttämättä toimi. Myös [kanavavastaus](https://learn.microsoft.com/en-us/graph/api/chatmessage-post-replies?view=graph-rest-1.0) käyttää viestirunkoa. [Graphin muokkaus](https://learn.microsoft.com/en-us/graph/api/chatmessage-update?view=graph-rest-1.0) on erillinen toiminto.

Näissä ohjeissa ei luvata kursiiville samaa ulkoasua kaikissa asiakkaissa. Siksi kokeilu lähettäisi tavallista tekstiä (`contentType: text`), kaksi rivinvaihtoa ja sanat sellaisinaan. Ei Markdown-tähtiä, väriä, pienennystä eikä HTML:ää pelkän kursiivin takia. Kortin tausta ja valinnat ovat Habitatia. Rivien automaattinen taitto ja kappalevälien korkeus riippuvat lukijan Teamsista. HTML-viestissä säilytä maininnat ja muu turvallinen rakenne, lisää loppuun erotettu, HTML-koodattu teksti. Varmista ennen käyttöönottoa erikseen vastaanottajan näkymä keskustelussa, kanavalla ja vastauksessa tietokoneella ja puhelimella. Tämä kierros ei ole Microsoft-tilillä tehty toimituskoe.

## Mitä toteutus tarvitsee?

`runtime/profiles/integrations` kiinnittää Microsoft-palvelimen. Lähetyksen kuvaus tulee `internal/daemon/microsoft-permission.mjs`:stä (`describe`, `teamsText`, `plain`), ei Microsoftin kirjautumisesta. `internal/msmcp/areas.go` rajaa kolme lähetyskutsua. Releen tarkistus tunnistaa lupaa kysyvän Pi-prosessin; se ei vertaile hyväksyttyä tekstiä lähetykseen. `PermissionQuestion` korvaa kirjoituskentän ja `PermissionLine` jää keskusteluun.

Tarvitaan luotettava tilin ja organisaation sääntö, koko lopullinen viesti ja kohde rakenteisena lupapyyntöön sekä sama sisältö lähetykseen. Yhdistä teksti ja rivi Habitatin valvomalla lähetysreitillä, ei agentin ohjeella tai toisella automaattisella allekirjoituksella. Sido lupa yhteen tiliin, kohteeseen ja lopulliseen kutsuun. Tarkista vaatimus vielä lähettäessä. Jos sisältö tai vaatimus muuttuu, vanha lupa ei kelpaa. Jos sääntöä ei saada tai koko viestiä ei pystytä näyttämään turvallisesti, älä lähetä. HTML ei saa päätyä sellaisenaan sivulle. Suunnat 2 ja 3 vaativat lisäksi hyväksyjän viestikohtaisen valinnan kuljettamisen. Tämä on suunnitteluehdotus, ei muutos sopimukseen tai oikeuksiin.

## Rakennus ja videon ohjaus

Aja hakemistossa `design-system/prototypes` (asennetut `web`-riippuvuudet, `kuvat` on oma tyhjä hakemisto):

```sh
nimi=2027-01-01-teams-line-1
node build-round.mjs rounds/$nimi
node check-round.mjs rounds/$nimi --out "$kuvat/kierros"
node rounds/$nimi/check-view.mjs dist/$nimi/offline.html "$kuvat/kehys"
```

Avaa `dist/2027-01-01-teams-line-1/offline.html`. Leveys on näkymän todellinen CSS-leveys, ei skaalattu puhelinkuva. Playwrightissa sama kutsu toimii myös Habitatin kehystä vastaavalla `frame`-oliolla (`view` on sivu tai kehys):

```js
async function kuva(page, view, width, tila) {
  await page.setViewportSize({width, height: width === 390 ? 844 : 800});
  await view.waitForFunction(() => !!window.teams);
  await view.evaluate(o => window.teams.show(o), tila);
  if (!tila.decision && !tila.panel)
    await view.locator('[data-testid=permission-allow]:enabled').waitFor();
}
await kuva(page, page, 390, {v: 2, at: 'long', scroll: 'end', theme: 'dark'});
```

Kutsu `await window.teams.show({...})` aloittaa itsenäisen tilanteen. `window.teams.state()` antaa myös lähetettävän `content`-tekstin. Leveydet 390, 760, 900, 1280 ja 1920. `v`: 1–3 yllä olevassa järjestyksessä. `at`: `chat`, `exact`, `dictated`, `channel`, `reply`, `edit`, `long`, `off`, `required`. Valinnaiset: `theme: 'light'|'dark'`, `en: true`, `now: true`, `role: 0|1|2` (kirjoitti, viimeisteli, vain lähetti), `wording: 0|1`, `enabled`, `required` ja `once` (totuusarvot), `panel: 'personal'|'admin'|'words'`, `technical: true`, `scroll: 'start'|'end'`, `decision: 'allow'|'deny'|'stop'`. Oletuksena suunta 1, keskustelu, suomi ja kehyksen teema. Suoraan avatessa käy myös `?v=3&at=dictated&en`. Valitsin ei navigoi eikä muuta kehyksen osoitetta.
