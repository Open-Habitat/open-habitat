# Miten teen agentin allekirjoituksesta oman?

**Suosittelen Paikallaan-suuntaa ja nimeä Agentin allekirjoitus.** Kun vaihdan suomen englanniksi yhtä viestiä varten, näen sanat heti oikeassa kohdassa. Vasta kirjoitettuani päätän, haluanko ne myös seuraavaan viestiin. Oletusta ei muuta vahingossa pelkkä tekstin korjaus. *Teams-allekirjoitus* voi kuulostaa siltä, että muutos koskee myös Teamsissa itse kirjoitettuja viestejä. *Omat allekirjoitukset* lupaa valikoiman, mutta ei kerro, miksi viestiin tuli allekirjoitus.

## Kokeile

Ensimmäisen viestin lopussa lukee valmiiksi **Lähetetty tekoälyagentin avulla**. Lähetysreitti tiedetään myös, kun Anna saneli jokaisen sanan. Viesti on valmis hyväksyttäväksi; mitään ei tarvitse ensin valita. Avaa allekirjoitus viestin alta. Vaihda tekstiä, paina **Salli** ja sitten yläreunan **Seuraava viesti**. Mitkä sanat palaavat? Kokeile myös **Jätä tästä pois** ja sen jälkeen **Kumoa**.

1. **Paikallaan.** Viimeisen kappaleen tilalle avautuu kirjoituskenttä. *Vain tähän* on ensisijainen, *Myös jatkossa* tallentaa tilille. Hinta: pitkän viestin lopussa kirjoitetaan vieritettävässä laatikossa, ja pienellä näytöllä näppäimistö vie tilaa päätöksiltä.
2. **Oma oletus.** Viestistä avautuu tilin tekstin pieni muokkain. *Myös jatkossa* on valmiina, *Vain tähän* vaihtaa kohteen ilman että sanat katoavat. Näet viestin lopun kirjoittaessasi. Hinta: teksti näkyy kahdesti ja tilin oletuksen voi vaihtaa tarkoittamattaan. Siksi tallennuspainike sanoo, mihin muutos ulottuu.
3. **Valikoima.** Valitse yksi teksti vain tähän viestiin. *Muokkaa* ja *Uusi allekirjoitus* antavat kirjoittaa kertakäyttöisen, lisätä oman vaihtoehdon vaihtamatta oletusta tai asettaa uuden oletuksen. Muokkaus tekee kopion; vanha teksti säilyy. Hinta: pidempi polku, ja kasvavalle kokoelmalle tarvittaisiin myös siivous. Etu on suurin, jos vaihtelet kieliä usein.

**Tilin asetukset** on oikotie samaan kohtaan kuin tilivalikon Asetukset → Integraatiot → Microsoft 365 → Teams. Vaihda siellä tilin teksti tai poista automaattinen lisäys. Tallennus päivittää myös avoimen ehdotuksen ennen hyväksymistä. Pois kytkeminen säilyttää viimeksi tallennetun tekstin. *Aina mukana* jättää poistovalinnat pois sekä kortista että asetuksista. Tyhjää tai pelkkiä välilyöntejä ei tallenneta. Kirjoita sanat uudelleen tai palauta ehdotus. Enter tekee rivinvaihdon, Esc peruu, Tab siirtyy valintaan. Kun tekstiä muokataan, viestiä ei voi hyväksyä.

Tilannevalikko aloittaa itsenäisen esimerkin. *Tavallinen viesti* näyttää jo oman tekstin kirjoittaneen tilin. Painike *Seuraava viesti* jatkaa juuri tekemilläsi asetuksilla. *Erikielinen viesti* pitää oman suomenkielisen tekstin myös englannin perässä: omia sanoja ei käännetä huomaamatta. *Pitkä viesti* ja *Pitkä allekirjoitus* vierivät samassa esikatselussa, ilman lyhennystä. **Oma rivi · 1** palauttaa ensimmäisen kierroksen erillisen valinnan ja sanamuodon vertailuun. Se ei ole neljäs suunta. Prototyyppi ei lähetä eikä tallenna mitään selaimeen.

## Mitä toteutus edellyttää?

- Säilytä automaattinen lisäys ja henkilön teksti (suunnassa 3 myös vaihtoehdot) käyttäjän daemonin Microsoft-yhteyden asetuksissa, sidottuna pysyvään organisaatio- ja tilitunnisteeseen. Ei osoitteen perusteella, selaimessa, agentin ohjeessa tai yhteisenä kaikille tileille. Kertavalinta kuuluu vain avoimeen lupapyyntöön. Tarvitaan myös luotettava tieto siitä, saako allekirjoituksen jättää pois. Vapaasti kirjoitettu teksti ei todista, että siinä kerrotaan agentin avusta. Jos juuri maininta pitää taata, pelkkä tyhjän tekstin esto ei riitä. Tämä on ratkaistava ennen toteutusta.
- [Graphin viestirunko](https://learn.microsoft.com/en-us/graph/api/resources/chatmessage?view=graph-rest-1.0) voi olla tekstiä tai HTML:ää. Maininnat edellyttävät HTML:ää. [Teamsin lähetysohje](https://learn.microsoft.com/en-us/graph/api/chatmessage-post?view=graph-rest-1.0) varoittaa muun muassa `div`-elementin ja tyylimääreiden rajoista. Tässä käytetään `contentType: text`, kahta rivinvaihtoa ja henkilön sanoja sellaisinaan. Ei Markdownia eikä kursivointia. Rivien taittuminen riippuu lukijan näytöstä. HTML-polulla koodaa lisäys tekstiksi, säilytä maininnat ja tarkista lopputulos erikseen. Älä tulkitse HTML:ää selaimessa. Vastaanottajan ulkoasua ei ole testattu Microsoft-tilillä.
- Kokoa viestin runko ja allekirjoitus erillisistä osista kerran, myös kanavalla ja vastauksessa. Korjaus ennen lähetystä rakentaa kokonaisuuden uudelleen. Älä poista lainauksesta samannäköisiä sanoja. Jos luonnos jo päättyy samaan allekirjoitukseen, näytä se vain kerran. Lähetetyn viestin muokkausta ei ole mukana.
- Nykyinen lupakortti näyttää ehdotetun kutsun, ei vielä sido lähetystä siihen. Muodosta lopullinen pyyntö luotetulla lähetysreitillä **muunnosten jälkeen**. Näytä se kokonaan. Sido kertalupa tiliin, kohteeseen, sisältöön ja muihin lähetysparametreihin. Käytä täsmälleen tätä pyyntöä, älä lue allekirjoitusta uudelleen lähetyksessä. Tarkista oikeus ja poistettavuus vielä ennen lähetystä. Muutos edellyttää uutta esikatselua ja lupaa. Nykyinen 4 000 merkin esikatseluraja, piilomerkit ja puuttuvat tiedot on käsiteltävä: estä lähetys, ellei kokonaisuutta voida tarkistaa. Selaimen valinnat eivät itsessään valvo lähetysreittiä.

## Rakennus ja videon ohjaus

Aja `design-system/prototypes`-hakemistossa asennetuilla web-riippuvuuksilla. Anna `kuvat`-muuttujassa oma tuloshakemisto.

```sh
nimi=2027-01-01-teams-signature-2
node build-round.mjs rounds/$nimi
node check-round.mjs rounds/$nimi --out "$kuvat/kierros"
node rounds/$nimi/check-view.mjs dist/$nimi/offline.html "$kuvat/kehys"
```

Avaa `dist/2027-01-01-teams-signature-2/offline.html`. Suunnat 1–3, nuolinäppäimet tai esimerkiksi `?v=2&at=english`. Leveys on sivun tai kehyksen todellinen CSS-leveys. Kun kehys täyttää sivun, `view` voi olla Playwrightin `page` tai sen `frame`:

```js
async function kuva(page, view, width, tila) {
  await page.setViewportSize({width, height: width === 390 ? 844 : 800});
  await view.waitForFunction(() => !!window.teams);
  await view.evaluate(o => window.teams.show(o), tila);
  if (!tila.decision && !tila.panel)
    await view.locator('[data-testid=permission-allow]:enabled').waitFor();
}
await kuva(page, page, 390, {v: 1, at: 'long', scroll: 'end', theme: 'dark'});
await kuva(page, page, 760, {v: 2, at: 'english', panel: 'edit', permanent: false, draft: 'Sent with the help of an AI agent'});
await kuva(page, page, 900, {v: 3, at: 'chat', panel: 'list'});
```

`window.teams.show({...})` aloittaa aina uuden esimerkin. `window.teams.state()` antaa myös `body`, `signature`, `content` ja `call`. Leveydet 390, 760, 900, 1280, 1920. `v`: 1–3. `at`: `first`, `chat`, `dictated`, `long`, `multi`, `english`, `huge`, `off`, `required`, `channel`, `reply`. Oletus on 1, `first` ja kehyksen teema. Valinnaiset:

- `theme: 'light'|'dark'`, `scroll: 'start'|'end'`, `technical: true`, `old: true` (vertailu), `decision: 'allow'|'deny'|'stop'`.
- `saved` on tilin teksti, `enabled` ja `required` totuusarvoja, `once` tämän viestin teksti (`''` jättää pois), `choices` suunnan 3 tekstitaulukko.
- `panel: 'settings'|'edit'` tai suunnassa 3 myös `'list'`. `draft` avaa keskeneräisen tekstin, `permanent` määrää suunnassa 2 tallennuksen kohteen. Kortin `#open` avaa muokkauksen tai valikoiman, `#draft` on kenttä, `#next` jatkaa seuraavaan viestiin.
