# Prototyyppikirjasto

Uusista ominaisuuksista tehdään prototyyppi ennen toteutusta, ja Jarin
hyväksymä toimiva prototyyppi on ominaisuuden speksi. Tämä hakemisto on
niiden `/prototype`-kierrosten lähde. Kierros näyttää Jarille kolme suuntaa
yhdellä nimetyllä akselilla valitsimen takana, sisältö samana kaikissa, jotta
hän vertaa yhtä ratkaisua kerrallaan eikä kolmea eri näkymää. Valittu suunta
siirtyy kirjastoon ja jäädytetään `../drafts/`-vedokseksi, jotta seuraava
kierros alkaa todellisuudesta eikä muistikuvasta.

Kirjasto on esityskielen kopio tokenien päällä, ei tuotantokomponentit.
Toteutuksen vastaavuus vedokseen todennetaan labin vertailulla
(`../process.md`), joten prototyypin koodi ei ole toteutuksen malli; malli
on se, miltä sivu näyttää ja miten se käyttäytyy. Visuaaliset säännöt ovat
`../design.md`:ssä ja koskevat kierroksia samoin kuin tuotantoa.

## Kierros

Kierros on hakemisto `rounds/<pvm>-<nimi>/`. `round.mjs` vie `title`-otsikon
ja `variants`-listan (`name`, `axis`, `fn`); `round.css` ja `round.js` antavat
kierroksen omat säännöt ja piirtofunktiot. Jokainen `fn` määritellään
`round.js`:ssä ja palauttaa näyttämön HTML:n.
`withLive(luokka, threadR(komento))` piirtää historian ja käynnistää vuoron,
joten suunta, joka vaihtaa vain yhden palan, ohittaa sen piirtäjän ja käyttää
muuten kirjastoa. `build.mjs`:n alku kuvaa kierrostiedoston kytkimet.

`agentin-vuoro/` on kirjaston nykytila yhtenä suuntana, ja siitä rakennetaan
`../drafts/Agentin vuoro.proto.html`; `etusivu/` on samassa muodossa valittu
etusivu.
`rounds/2026-10-12-pitka-komento/` on kierrostiedoston esimerkki. Muut
kierrokset ovat puussa kierrostyön ajan ja poistuvat, kun valittu suunta on
toteutettu; hylätyt suunnat löytyvät sen jälkeen Git-historiasta
(`scripts/from-history.sh design-system/prototypes/rounds/<kierros>`). Vanha
kierros on siis usein hylätty suunta eikä malli uudelle.

## Kirjasto

`lib/` upotetaan jokaiseen sivuun samassa järjestyksessä kuin `build.mjs`
sen lukee.

Aina mukana:

- `language.css` on esityskieli (kuplat, lanka, tilanauha, tuloste- ja
  komentolaatikot) ja `chrome.css` sivun kehys.
- `fixture.js` on sisältö: historia `CONVO` ja elävä vuoro `LIVE`, jonka
  `script()` soittaa tapahtumina.
- `turn.js` piirtää historian langat, `live.js` soittaa vuoron ja kokoaa
  valitun yhdistelmän (`threadR`, `withLive`), ja `output.js` piirtää
  tuloste- ja komentolaatikot. `pieces.js`, `icons.js` ja `markdown.js` ovat
  yhteisiä palasia.
- `stage.js` on näyttämön vieritys, teema, puhelinkehys ja klikkausten
  välitys.
- `picker.css` ja `picker.js` ovat `/prototype`-taidon `PICKER.md`
  sanatarkasti; vain `stage`-muuttujan määrittely on jätetty pois, koska
  `stage.js` antaa sen. `replay.js` on yhden suunnan sivun johdotus ilman
  valitsinta.
- `vendor/hljs.js` on highlight.js tuotannon kielillä, ja `output.js`
  korostaa laatikoiden koodin `--ah-syntax-*`-tokeneilla kuten tuotanto
  (ADR 0015). `node vendor-hljs.mjs` tekee tiedoston uudelleen, kun tuotannon
  kielilista (`web/src/components/SyntaxCode.tsx`) muuttuu.

Valitut ratkaisut, jotka kierros saa käyttöönsä tai korvaa omallaan:

- `app.js` ja `app.css` ovat sovelluskehys näyttämön ympärillä: sivupalkki,
  keskustelun yläpalkki ja niiden toiminnot. Ne tulevat mukaan, kun kierros
  vie `app = true`. Suunnan `fn` on silloin `appView()`, ja kierros vaihtaa
  palan korvaamalla `APP.row`-, `APP.list`- tai `APP.actions`-hookin.
- Kehyksen mukana tulevat `composer.*` (alakerta: kenttä, Lähetä, Stop,
  jono), `recap.*` (tilannekatsauksen kortti), `account.*` (sivupalkin
  tilivalikko ja työtilarivin `…`-valikko) ja `quiet.*` (hiljainen työ:
  säikeet kiinni, inforivi ja sen alussa Näytä työ -painike, joka pysyy
  osoittimen alla, sekä tilivalikon "Agentin työ"). Kierros, joka piirtää
  omansa, vie `composer = false`, `recap = false`, `account = false` tai
  `quiet = false`. `R.startOpen = false` saa elävän vuoron alkamaan työ
  piilossa.
- `density.css` on Tiivis tiheys; `density = false` jättää sen pois.
- `strip.js` ja `strip.css` ovat taustatyön palkki (Merkit): spinoffien ja
  prosessien merkit kentän yllä, paneeli lajeittain ja prosessin ikkuna. Ne
  tulevat mukaan vain, kun kierros vie `strip = true`. `STRIP.B` on tarinan
  tila ja `STRIP.reset()` palauttaa sen.

`merkki/` on Open Habitatin merkin parametrinen peti, ei kierros. `peti.js`
piirtää kaksi lomittuvaa kaarta ja auringon nimetyistä parametreista siistiksi
SVG:ksi (kaaret ja Bézier-käyrät, sauma maskina), `vedos.svg` on Jarin vedos
vertailukuvaksi, ja oletusarvot on sovitettu siihen. `node merkki/build.mjs`
rakentaa `dist/merkki-peti.html`:n fontteineen; tiedoston alku kertoo, miksi
kolme fonttia haetaan eikä niitä commitoida.

## Mikä ei näy koodista

Kierros avautuu Habitatissa näkymänä siinä teemassa, jota Habitat näyttää.
Habitat antaa teeman kehykselle `prefers-color-scheme`-arvona ja
`#ah-theme=light|dark`-fragmenttina, koska kaikki selaimet eivät vie kehyksen
`color-scheme`a näkymän mediakyselyyn. `stage.js` lukee molemmat. Omalla
`build.mjs`:llä rakennettu kierros ottaa Teema-valitsimensa alkuarvon
`lib/view-theme.js`:n `initialTheme()`-funktiosta eikä kiinnitä sitä
vaaleaksi; kierroksen oma `?theme=` voittaa edelleen. Näkymät ovat
jäädytettyjä kopioita, joten vanha kierros muuttuu vasta rakennettuna ja
tarjottuna uudelleen.

Tuotannon CSS lukitsee `html`:n ja `body`:n ikkunan korkuisiksi, kun
sivulla on sovelluksen kuori navigaatioineen
(`html/body:has(.ah-app-shell .ah-rail)`), ja avoin react-aria-ikkuna lukitsee
`html`:n. Pitkä arviointisivu, joka piirtää kuoren kehyksiin, ei silloin
vieri lainkaan. Sellainen kierros palauttaa molemmat juuret normaaliin
virtaan omassa CSS:ssään, ja sen tarkistus vierittää dokumenttia rullalla ja
kosketuksella loppuun asti myös `sandbox="allow-scripts"`-kehyksessä, koska
Habitatin näkymä on sellainen.

Näkymä kehystää vain omia tiedostojaan. Puhelinlevyinen esikatselu tai muu
upotettu sivu on kierroksen oma tiedosto `<iframe src="puhelin.html">`-
kehyksessä tai `srcdoc`- tai `data:`-kehys (`blob:`-kehys voi jäädä
Safarissa tyhjäksi); kehyksellä on oma leveytensä, joten mediakyselyt toimivat siinä
sellaisinaan. Habitatin sivu, toinen näkymä tai ulkoinen osoite estetään: sen
paikka jää tyhjäksi, ja muu näkymä toimii. Näkymän aloitussivua ei voi
kehystää itsensä sisään.

`stage.js`:n seuranta katkeaa vain lukijan omasta vierityksestä (rulla,
kosketus, näppäimet, vierityspalkki). Sisällön kutistuminen laskee myös
`scrollTop`ia, joten sen muutos ei yksin kerro lukijan teosta.

Valitsin, joka hakee ylöspäin attribuutilla, kuten
`closest('[data-theme]')`, osuu myös sivun juureen, jolla on sama
attribuutti. Dokumenttitason kuuntelija nielee silloin kaikki klikkaukset,
joten valitsin rajataan omaan komponenttiinsa (`.p-theme [data-theme]`).

Elävästä rivistä, jossa on painike, päivitetään kellon takia vain muuttuva
teksti: kokonaan uudelleen piirretty elementti hukkaa painallukset ja
välkyttää korostusta.

## Rakentaminen ja näyttäminen

Uusi TSX-kierros käyttää yhteisiä `build-round.mjs rounds/<nimi>`- ja
`check-round.mjs rounds/<nimi> --out <kuvahakemisto>`-komentoja tämän
hakemiston alta (repojuuresta `node design-system/prototypes/…`). Näin
valitsimen tarkistus ja rakennus eivät jää workerin oman kopion varaan.
Kierroksessa ovat `round.tsx`, `round.css` ja `NOTES.md` sekä tarvittava
fixturedata. `round.tsx` vie literaalivakiot `title` ja
`check = {ready: '<näkyvä valitsin>', clicks: [['<CSS-valitsin>', …], …]}`:
yksi klikkauslista kutakin `?v=1…N`-suuntaa kohti. Tarkistus käy kaikki
suunnat läpi vaaleana ja tummana, 1440 ja 390 pikselin levyisinä; listat
kattavat kierroksen olennaiset vuorovaikutukset. Tulos on
`dist/<nimi>/{offline.html,index.html,build-inputs.json}`. Vanhat
`round.mjs`-kierrokset käyttävät edelleen alla olevaa rakentajaa.

```
node build.mjs rounds/<kierros>                     # dist/<kierros>.html
node build.mjs rounds/<kierros> --out ../../issues/<slug>/prototype.html
node build.mjs agentin-vuoro --out "../drafts/Agentin vuoro.proto.html"
```

Tulos on yksi itsenäinen HTML: tokenit `../tokens/`-hakemistosta, fontit
`../fonts/`-hakemistosta upotettuina, kirjasto, kierroksen koodi ja valitsin,
kun suuntia on useampi kuin yksi. Yhden suunnan vedos ei ole vertailukierros.
`dist/` ei ole versionhallinnassa. Sivu avautuu suoraan selaimessa;
sivustopalvelun tiukka CSP voi estää upotetut fontit.

Jari valitsee suunnan joka kierroksella samalla valitsimella. Siksi myös
tuotantokomponenteista omalla `build.mjs`:llä rakennettu kierros käyttää
`lib/picker.css`:ää ja `lib/picker.js`:n käyttäytymistä, ja `check.mjs`
hylkää vertailun, jonka valitsin ei ole näkyvissä (`picker-check.mjs`).

Ennen näyttämistä sivu tarkistetaan `check.mjs`:llä headless-Chromiumissa
(`PLAYWRIGHT_BROWSERS_PATH=$PWD/.cache/ms-playwright`, Playwright
`web/node_modules`ista). Se käy jokaisen suunnan läpi vaaleana, tummana ja
puhelinleveydessä, odottaa vuoron asettumisen, klikkaa annetut valitsimet,
kirjoittaa kuvat ja epäonnistuu, jos konsoliin tuli virhe. Klikkaukset
tehdään vain yhdessä suunnassa ensimmäisessä tilassa, joten muut suunnat
kokeillaan omilla ajoillaan (`--at`). Ohje on tiedoston alussa. `check.mjs`
tyhjentää tuloshakemistonsa ennen ajoa, joten sille annetaan vain omaan
tarkistukseen varattu hakemisto.

## Kun suunta valitaan

Valitun suunnan säännöt ja piirtäjät siirretään `lib/`-tiedostoihin ilman
suuntaluokkaa. Sen jälkeen `agentin-vuoro` rakennetaan vedokseksi, ja
kierroksen päätös kirjataan omistavaan issueen ja `../design.md`:hen.
Hylätyt suunnat jäävät kierroshakemistoon, kunnes toteutus on laskeutunut ja
kierros siirtyy historiaan.

Kaksi asiaa rikkoo siirron huomaamatta. `lib/language.css`:n yleiset säännöt
kuten `.tool-body pre` voittavat paljaan luokan, joten siirretty sääntö
tarvitsee saman tarkkuuden kuin sillä oli suuntaluokan alla. Ja kun kierros
on siirretty kirjastoon, se määrittelee usein samoja nimiä kuin kirjasto:
`const`-nimet törmäävät eikä kierros enää rakennu. Kierroksen koodi kääritään
silloin omaan näkyvyysalueeseensa, `(() => { … window.v1 = … })()`, jotta
hylätyt suunnat voi yhä avata niin kauan kuin kierros on puussa.

Prototyypin omat tokenit (`--ah-sunken`, `--ah-hover`) ovat yhä
`language.css`:n alussa paikallisina ohitusarvoina; yhteiset tokenit ovat jo
`../tokens/colors.css`:ssä.

## Kierros workerina

Kierrokset tehdään omissa worktreeissään, jotta työtä koordinoivan istunnon
konteksti säästyy, ja Jari arvioi ne. Hän näkee kierroksesta rakennetun
sivun ja issuen `result.md`:n, joten ne kantavat kaiken, mitä hän tarvitsee
valintaan.

Suunnat lähtevät nykytilasta: tuotannon näkymästä labissa (`web/AGENTS.md`,
`scripts/lab.sh`, `web/lab/session.mjs`; oma `OH_PORT_BASE`), sen
komponenttikoodista, `../design.md`:stä ja issueen kirjatusta
arkkitehtuurivedoksesta.

Worker kirjoittaa vain omaan kierroshakemistoonsa. `lib/` on yhteinen ja
muut workerit ajavat rinnakkain, joten kirjastomuutos tehdään kierroksen
omana ohituksena ja ehdotus kirjataan issueen.

Rakennettu HTML, `dist/`, vedokset ja `lib/vendor/` ovat satoja kilotavuja
tiedostoa kohden, ja kokonaan luettuina ne täyttävät kontekstin. `grep`,
`head`, `check.mjs` ja muutama ruutukaappaus riittävät.

Issueen liittyvät ruutukaappaukset pidetään versionhallinnan ulkopuolella,
ja niiden sijainti kirjataan issueen.
`python3 scripts/screenshots-to-avif.py <evidence-directory>` muuntaa ne
AVIF-kuviksi niin, että se varmistaa jokaisen AVIFin ja poistaa vasta sitten
juuri sen PNG:n; käsin ketjutettu `convert … && rm` voi hävittää ainoan
kopion. Kierroshakemisto commitoidaan. Koska `dist/` ei ole
versionhallinnassa, raportti kertoo rakennuskomennon ja suuntien nimet.

`result.md` kertoo akselin, suunnat, mitä kukin niistä päättää, mitä
host-tietoja näkymä olettaa, ja kysymykset Jarille.
