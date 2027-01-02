# Missä ihminen saa ajoissa tietää, että Claude-kirjautuminen päättyy?

Issue `claude-sign-in-ends-soon`. Claude-tilauksen kirjautuminen kestää noin neljä viikkoa, eikä käyttö jatka sitä. Kun se päättyy, agentit eivät vastaa eivätkä ajastukset käynnisty.

Kokeile näin: paina **Kirjaudu uudelleen**, avaa Clauden sivu, paina **Kopioi koodi ja palaa** ja **Vahvista koodi**. Palaat samaan kohtaan, varoitus on poissa ja seuraava päivä kerrotaan kerran. Mikään ei käytä verkkoa. Ylärivin valikoista vaihtuvat tilanne, sivu, Clauden käyttö ja muut ilmoitukset.

1. **Kello.** Yläpalkkiin tulee viikkoa ennen kello, jossa on numero. Kaksi päivää ennen kellon viereen tulee teksti *Kirjaudu Claudeen*. Mitään ei tarvitse kuitata.
2. **Käyttöpaikka.** Asia kerrotaan kentän yllä, mutta vain Claude-keskustelussa. Ajastukset-sivu kertoo, mikä ajo jää vaaraan. Kentän yllä olevan ilmoituksen voi siirtää.
3. **Koko sivuston rivi.** Yksi rivi näkyy jokaisen sivun yläreunassa, kunnes ihminen kirjautuu tai siirtää sen.

**Suosittelen Kelloa ja siihen suunnan 2 merkintää ajastuksen riville.** Kello on jo se paikka, jossa Habitat sanoo *Claude poikki*, kun kirjautuminen on päättynyt. Sama ilmoitus siis vain muuttuu vakavammaksi, eikä uutta paikkaa tai siirtojen muistamista tarvita. Kello näkyy myös puhelimessa ja silloin, kun ihminen vain lukee. Hinta on, että viikkoa ennen pelkkä numero voi jäädä huomaamatta. Siksi sanat tulevat jo kaksi päivää ennen. Jos haluat, ettei kukaan voi ohittaa asiaa, valitse Koko sivuston rivi.

## Milloin mitäkin näkyy

Esimerkissä Claude ilmoittaa, että kirjautuminen päättyy 12.3.–15.3. Habitat sanoo vain yhden päivän: **viimeistään to 11.3.** Se on viimeinen päivä, jona kirjautuminen on varmasti voimassa. Kellonaikaa ei sanota.

| | Kello | Käyttöpaikka | Koko sivuston rivi |
| --- | --- | --- | --- |
| Viikkoa ennen | Kello ja numero | Yksi harmaa rivi kentän yllä | Harmaa rivi |
| Kaksi päivää ennen | Kello ja *Kirjaudu Claudeen* (puhelimessa *Kirjaudu*) | Keltainen ilmoitus | Keltainen rivi |
| Viimeinen varma päivä | Sama, tekstissä *tänään* | Sama, tekstissä *tänään* | Sama, tekstissä *tänään* |
| 12.3. alkaen | *voi päättyä milloin tahansa* | Sama | Sama |
| Päättynyt | *Claude poikki*, kuten nyt | Nykyinen ilmoitus kentän yllä ja kello | Nykyinen ilmoitus ja kello. Rivi poistuu |
| Siirtäminen | Ei tarvita | Viikkoa ennen: *Muistuta ti 9.3.* Sitten *Muistuta huomenna*. Lopuksi *Piilota täksi päiväksi* | Sama kuin suunnassa 2 |
| Ajastus päättymisen jälkeen | Nimi ja päivä kellon tekstissä | Lisäksi ajastuksen rivillä, myös siirron jälkeen | Nimi ja päivä rivin tekstissä |
| Claude on toinen malli | Kello vasta kaksi päivää ennen, ilman sanoja | Vain Claude-keskustelussa | Yksi harmaa rivi kaksi päivää ennen. *Älä muistuta enää* |
| Claudea ei ole käytetty 4 viikkoon | Ei mitään | Ei mitään, ellei avaa Claude-keskustelua | Ei mitään |
| Ylläpitäjä on keskeyttänyt Clauden | Ei mitään | Ei mitään | Ei mitään |
| Päivä ei ole tiedossa | Ei mitään | Ei mitään | Ei mitään |
| Yhtä aikaa muuta | Numero kasvaa, vakavin ensin | Vakavin ylimpänä, kysymys lähinnä kenttää | Päivitysilmoitus menee edelle |

Jos Claudea käyttää jokin ajastus, Claude lasketaan päämalliksi. Ajastus, jolla on varamalli, käynnistyy silti, ja sen rivi sanoo sen.

## Mitä suunnat maksavat

| | Kello | Käyttöpaikka | Koko sivuston rivi |
| --- | --- | --- | --- |
| Painalluksia kirjautumiseen | 2: kello, sitten painike | 1 | 1 |
| Tila | Ei vie tilaa keskustelulta. Puhelimessa sanat lyhentävät otsikkoa | Noin 90–130 px kentän yllä | Noin 65 px, puhelimessa noin 110–150 px joka sivulla |
| Mitä muistetaan | Ei mitään | Siirto, ihmisen selaimessa | Siirto, ihmisen selaimessa. Toinen laite muistuttaa erikseen |
| Kuka jää ilman | Se, joka ei katso kelloa | Se, joka avaa vain toisen mallin keskusteluja eikä Ajastuksia | Ei kukaan, joka avaa Habitatin |
| Häiriö | Pieni | Keskisuuri, juuri oikeassa paikassa | Suurin, enintään neljä kertaa jaksossa, jos siirtää joka kerta |

Mikään suunta ei tavoita ihmistä, joka ei avaa Habitatia viikkoon. Se vaatisi sähköpostin tai ilmoituksen laitteelle. Sitä ei ole piirretty, koska se on oma päätöksensä.

Yhteistä kaikille: **Asetukset › Tekoäly** näyttää päivän Clauden rivillä. Painike avaa nykyisen kirjautumisikkunan auki olevan sivun päälle eikä vie asetuksiin. Näin ihminen palaa suoraan siihen, missä oli. *Peruuta* jättää varoituksen paikalleen.

## Mitä tiedetään

Kokeiltu Claude Code 2.1.358:lla, luettu [Anthropicin ohjeesta](https://code.claude.com/docs/en/authentication):

- `claude auth status --text` antaa rivin *Sign-in ends: between … and …* (versiosta 2.1.318 alkaen). Rivi voi olla myös *any day now* tai *may have ended*. Se puuttuu, jos päivää ei tiedetä.
- JSON-muodossa on vain `loginExpiresAt`, joka on välin myöhempi pää. Aiempaa päätä ei ole JSONissa.
- Kirjautumistiedostossa päättymistä vastaa kenttä `claudeAiOauth.refreshTokenExpiresAt`. Viereinen `expiresAt` koskee lyhyttä, itsestään uusiutuvaa osaa, eikä siitä saa varoittaa. Kentistä katsottiin vain nimet ja tyypit.
- Uudelleen voi kirjautua ennen päättymistä, ja ohje neuvoo tekemään sen ennen aiempaa päivää.
- Ennen versiota 2.1.318 uusi kirjautuminen poisti vanhan ennen uuden tallentamista, ja yhtä aikaa ajossa ollut työ saattoi katketa. Sen jälkeen näin ei ohjeen mukaan käy, kun tili ja organisaatio pysyvät samoina.
- Jos avoin Claude Code on jo ilmoittanut puuttuvasta kirjautumisesta, se ottaa toisessa ikkunassa tehdyn kirjautumisen käyttöön itse. Ohje sanoo tämän vain vuorovaikutteisesta istunnosta.

## Mitä ei tiedetä

- **Häiritseekö aikainen uusiminen työskentelevää agenttia Habitatissa.** Ohje viittaa siihen, ettei häiritse, mutta Habitatin agentit eivät ole vuorovaikutteisia istuntoja. Tätä ei kokeiltu, koska se vaatisi oikean kirjautumisen. Siksi mikään teksti ei lupaa, että työ jatkuu.
- Mitä tapahtuu, jos ihminen kirjautuu eri tilille kuin aiemmin.
- Onko väli aina kolme päivää. Omassa kokeessa ja ohjeen esimerkissä oli, mutta sitä ei luvata. Siksi aiempaa päivää ei pidä laskea JSONista.
- Onko `--text`-rivin päivä UTC-aikaa. Yhden päivän varmuusväli kattaa eron.

## Muut tilaukset

- **ChatGPT:** Habitat ei saa päättymispäivää mistään tuntemastani lähteestä, eikä tällä koneella ollut ChatGPT-kirjautumista tarkistettavaksi. Ei piirretty.
- **Google AI Ultra:** nykyinen teksti sanoo kirjautumisen päättyvän 7 päivän kuluttua, mutta alkuperäistä päivämäärää ei löytynyt. Viikon varoitus olisi siinä koko ajan näkyvissä. Ei piirretty.
- **API-avaimet:** ei päättymispäivää.

## Toteutus (Kello ja ajastuksen merkintä)

1. Daemon lukee päivän komennolla `claude auth status --text` samassa kohdassa kuin nykyisen tilan. Se hyväksyy vain tunnetun rivin. Tuntematon muoto tarkoittaa, ettei päivää tiedetä. Habitat ei lue päivää kirjautumistiedostosta eikä tallenna sitä muualle.
2. Sopimukseen vapaaehtoinen kenttä, jossa on viimeinen varma päivä tai tieto *milloin tahansa*. Kenttä puuttuu, kun päivää ei tiedetä. Tieto snapshotiin, jotta kello näkee sen joka sivulla.
3. Kellon uusi ilmoitus `statusItems.tsx`:ään. Se ei näy, jos sivuston sääntö keskeyttää Clauden tai kirjautuminen on jo päättynyt.
4. `StatusBell` kirjoittaa nyt sanat vain vakavalle asialle, punaisella. Se tarvitsee keltaisen version, myös avatun luettelon riville. Punainen jää päättyneelle kirjautumiselle. Kierros tekee sen tyylillä.
5. Käyttösääntö: Claude on oletusmalli tai jokin käytössä oleva ajastus käyttää sitä, tai viimeisin Claude-keskustelu on alle neljän viikon takaa. Tiedot ovat jo Habitatissa.
6. Painike kutsuu `aiSignIn.open("claude-bridge")`. Ikkunan rivi *Kentissä ei ole odottavia viestejä* jää pois, kun kirjautuminen on vielä voimassa. Kierros näyttää ikkunan nykyisellään.
7. Onnistumisen jälkeen päivä luetaan uudelleen ja kerrotaan kerran kentän yllä. Muualla se näkyy lyhyenä ilmoituksena.
8. Ajastukset-sivu: rivi, jos seuraava ajo on viimeisen varman päivän jälkeen ja ajastus käyttää Claudea. Varamallista sanotaan erikseen.
9. Asetusten Claude-riville päivä.
10. Tekstit kaikilla kielillä ja päivämäärät kielen omalla muodolla.
11. Testit: jokainen `--text`-rivin muoto, tuntematon muoto, sivuston tauko, uusiminen kesken varoituksen, kaksi laitetta.
12. Kokeilu oikealla kirjautumisella ennen julkaisua: uusi kirjautuminen samalle tilille, kun yksi agentti työskentelee ja ajastus käynnistyy. Kirjaa, katkesiko kumpikaan.

Suunta 3 vaatisi lisäksi, että puhelimen Uusi keskustelu -painike väistää yläreunan riviä. Nyt se peittää rivin pään, myös päivitysilmoituksen (issue `fiercely-homeless-school`). Kierros korjaa paikan omassa tyylissään.

## Rakentaminen ja kuvaus

```sh
P=design-system/prototypes
R=2027-01-02-claude-ends-1
node "$P/build-round.mjs" rounds/$R
node "$P/check-round.mjs" rounds/$R --out "$TMPDIR/picker"
node "$P/rounds/$R/check-view.mjs" "$P/dist/$R/offline.html" "$TMPDIR/view"
```

`check-view.mjs` ottaa lopuksi myös osan: `ways` (tilanteet ja polut), `controls` (jokainen painike) tai yhden leveyden, kuten `390`.

Osoite avaa tilanteen, esimerkiksi `?v=2&at=schedule&w=390&theme=dark`. Näppäimet 1–3 ja nuolet vaihtavat suuntaa, R palauttaa tilanteen alkuun.

```js
const c = window.claudeEnds;
await c.show({v:1, at:"days", w:900, theme:"light"});
await c.show({v:2, at:"schedules"});
await c.show({v:3, at:"week", other:"github", runs:true, page:"schedules"});
c.state(); // tilan kopio
```

- `v`: 1 Kello, 2 Käyttöpaikka, 3 Koko sivuston rivi.
- `at`: week, days, last, range, ended, later, next, signing, claude, renewed, schedule, schedules, settings, both, rare, paused, unknown, github, question, many.
- Valinnaiset, jotka ohittavat tilanteen oletuksen: `stage` (week, days, last, range, ended), `page` (talk, schedules, settings), `use` (main, side, none), `other` (none, github, question, many), `runs` (true, false).
- `w`: 0 = ikkuna, 390, 760, 900, 1280, 1920. `theme`: light, dark, contrast.
- Luettelot: `c.cases`, `c.stages`, `c.pages`, `c.uses`, `c.others`, `c.widths`, `c.names`.

Kuvaa `.product`. Kuvitus Clauden sivusta on `.outside`.

Painettavat kohdat, `data-testid`: `status-bell`, `ends-renew`, `ends-later`, `ends-close`, `claude-sign-in-link`, `outside-copy`, `outside-cancel`, `claude-code-confirm`, `sign-in-cancel`, `place-schedules`, `settings-close`. Ilmoitukset: `ends-field`, `ends-site`, `ends-schedules`, `ends-settings`, `ends-done`.

Kuori, kello, ilmoitukset, kirjautumisikkuna, Clauden asetusrivi ja Ajastukset-sivu ovat tuotannon komponentteja. Kirjautumista ja ajastuksia varten sivulla on pieni palvelimen sijainen (`offline.ts`).
