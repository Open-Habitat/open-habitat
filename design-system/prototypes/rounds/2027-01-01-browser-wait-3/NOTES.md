# Miten odotus tulee näkyviin?

Paina **Toista**. Painon tarjous tarvitsee sinua, kun kirjoitat avajaiskutsua. **Hitaasti ¼×** näyttää saman uudestaan. **Agentti jatkaa** näyttää paluun viimeksi valitulla nopeudella. **Painike**, **Rivi** ja **Otsikko** suurentavat yhden kohdan ja toistavat sen. **Kaikki** palauttaa koko näkymän. **Nykyinen** vaihtaa kaikki kolme kerralla, kuten tuote nyt. Se on vertailutila, ei neljäs ehdotus.

1. **Viiva.** Sama sininen viiva piirtyy kolmeen paikkaan ja avaa kunkin merkin oikealle. Viiva yhdistää kaukaisetkin merkit, mutta sanaa joutuu odottamaan ja rivi vaihtaa paikkaa katseen sitä seuraamatta.
2. **Siirto.** Painon tarjous nousee Sinun vuorosi -otsikon alle, painikkeen sisältö vaihtuu alhaalta ja ilmoitus liukuu otsikon viereen. Rivin tunnistaa matkalla. Pitkällä matkalla se peittää hetkeksi muita rivejä.
3. **Leima.** Lippu painuu paikalleen, ja väri leviää sen ympärille. Myös pelkkä kuvake puhelimessa erottuu. Leveällä näytöllä kolme yhtäaikaista muutosta kilpailee katseesta.

**Suosittelen Siirtoa.** Se näyttää mistä pyyntö tuli. Kokeile erityisesti tilannetta *Hiljaisista omaan vuoroon*: sama nimi pysyy näkyvissä matkalla, eikä listan uudelleenjärjestely näytä uuden keskustelun syntymiseltä. Jos puhelimen pieni lippu jää liian huomaamattomaksi, vertaa siihen Leimaa.

## Yhteiset rajat

Lopussa ovat tuotteen painike, rivimerkki ja otsikkopainike. Työtilasta näkyy rivillä kuvake, ei nimeä. Reuna ja otsikko avaavat pyydetyn sivun vaihtamatta keskustelua. Riviltä aukeaa myös keskustelu. Katsominen ei kuittaa. Esimerkkisivulla ensimmäinen painallus ottaa ohjauksen, seuraava tekee valinnan. **Valmis** palauttaa ohjauksen. Sivut eivät käytä verkkoa.

- Odotuksen tunniste vaihtuu vain uuden hyväksytyn pyynnön mukana. Ensimmäisen puolen tunnin aikana toinen keskustelu ei voi syrjäyttää sitä. **Toinen pyyntö** näyttää myöhemmän vaihdon: Salin varaus tulee Hiljaisista ja Painon tarjous palaa Käynnissä-listalle. Yhteiset liput jäävät rauhaan, lukua kaksi ei tule. Jos ensimmäinen ehti päättyä, seuraava saapuu tavalliseen tapaan.
- Puhelimen valikko kiinni vain otsikko liikkuu. Valikko auki vain painike ja rivi liikkuvat. Suppeassa reunassa liikkuu painike ja keskustelun pieni tunnus vaihtaa paikkaa; siihen ei lisätä lippua. Jos selain on jo auki rinnalla, näkyvät merkit saapuvat normaalisti. Koko näytön selaimessa pyynnön teksti tulee näkyviin otsikon sijasta. Sivu ei vaihdu itsestään. Piiloon jäänyt merkki ei liiku myöhemmin valikkoa avatessa.
- Järjestelmän vähennetty liike tai **Liike pois** ohittaa kaikki vaiheet. Tila, saavutettava nimi ja painalluskohde vaihtuvat heti myös liikkeen ollessa käytössä. Kuvakopiot eivät ota kohdistusta eivätkä painalluksia. Puheelle on yksi tilailmoitus. Ei ajastettua uusintaa.
- Asettelu lasketaan kerran uuteen tilaan: painikkeen teksti voi vaihtua kahdelle riville, listan osastot vaihtavat korkeutta ja otsikko lyhenee. Otsikon korkeus varataan etukäteen (työpöydällä vähintään 34 px, puhelimessa kaksi nimiriviä). Esimerkin selainkortille on myös varattu korkeus. Viestien ja kirjoituskentän koordinaatteja ei animoida. Vanhan ja uuden sijainnin erotus häviää siirrolla (`transform`), ei muuttamalla rivikorkeutta joka kuvassa. Peittävyys vaihtuu `opacity`-arvolla. Viiva ja Leima vaativat lisäksi leikkaavan maskin (`clip-path`).

## Liike millisekunteina

Ajan nolla on tilan muutos. Toistopainikkeet näyttävät sitä ennen 320 ms lähtötilaa. Muut kuin erikseen mainitut välit: `cubic-bezier(.22,.7,.25,1)`. Ajat säilyvät myös yksittäisen paikan suurennoksessa.

| Suunta | Painike alkaa | Lista alkaa | Otsikko alkaa | Viimeinen kuva |
| --- | ---: | ---: | ---: | ---: |
| Viiva | 0 | 90 | 180 | 730 |
| Siirto | 110 | 0 | 200 | 570 |
| Leima | 0 | 0 | 0 | 620 |

**Viiva.** Jokainen merkki: 490 ms. Ensin vasemman reunan 3 px viiva alhaalta ylös (34 %, tasainen), sitten maski oikealle koko leveydelle (66 %, ease-out). Vanha painike pyyhkiytyy vasemmalle. Vanha rivi katoaa vasemmalta alkaen 175 ms:ssa. Uusi paljastuu oikealta vasemmalle 105–415 ms listan alusta, sen merkki alkaa 100 ms kohdalla.

**Siirto.** Painikkeen vanha sisältö nousee 8 px ja häipyy. Uusi tulee 12 px alhaalta, otsikko- ja rivimerkki 18 px oikealta, kaikki 0 → 100 % näkyviin 310 ms:ssa. Rivi kulkee vanhasta paikasta uuteen 440 ms:ssa. Vanha kuva häipyy ensimmäisten 90 ms aikana. Rivimerkki alkaa 220 ms kohdalla.

**Leima.** Maskin keskus kuvakkeen kohdalla, pystysuunnassa keskellä. Säde 0 → 14 px (208 ms tasaisesti) → leveys + korkeus (312 ms ease-out). Lippu kasvaa keskeltä 30 → 132 → 100 % (0, 176, 270 ms). Vanha painike pienenee 70 prosenttiin. Rivi sulkeutuu ja avautuu pystysuunnassa keskiviivasta samoilla ajoilla kuin Viivassa.

**Tilan tekeminen.** Vanha painike häipyy 190 ms:ssa. Alemmat painikkeet, muut rivit ja väliotsikot siirtyvät 280 ms:ssa. Tyhjän osaston teksti häipyy 120 ms:ssa, määrä tulee 100–250 ms. Otsikon vanha loppu väistyy 230 ms:ssa ja uusi tulee 80–280 ms, puhelimessa ristiinhäivytys 0–160 ja 50–210 ms. Otsikkolippu alkaa 60 ms otsikon jälkeen. Koko näytön selain käyttää samaa paljastusta viiveettä pyynnön kohdalla.

**Poistuminen.** Ei porrastusta. Merkit häipyvät 190 ms:ssa samalla tavoin kuin suunnan vanha painike. Tavallinen painike tulee 40–210 ms. Rivin paluu: Viiva ja Leima sulkeutuvat 175 ms:ssa ja paljastuvat 105–305 ms, Siirto palaa 300 ms:ssa. Muut rivit seuraavat 280 ms:ssa. Tyhjän osaston teksti palaa 90–240 ms. Uusi tapahtuma keskeyttää aiemman liikkeen.

## Rakentaminen ja kuvaus

```sh
P=design-system/prototypes
R=2027-01-01-browser-wait-3
node "$P/build-round.mjs" rounds/$R
node "$P/check-round.mjs" rounds/$R --out "$TMPDIR/picker"
node "$P/rounds/$R/check-view.mjs" "$P/dist/$R/offline.html" "$TMPDIR/view"
```

Avaa `dist/2027-01-01-browser-wait-3/offline.html` esimerkiksi parametrein `?v=2&at=quiet&place=row&w=900&theme=dark`. Numerot 1–3 ja nuolet vaihtavat suuntaa, R tai ↻ toistaa. Osoite ei vaihdu. Leveyksillä 620–800 lähtökuva on 900 px sovitettuna, jotta kaikki kolme näkyvät. **Ikkuna** näyttää todellisen leveyden.

```js
const b = window.browserWait;
await b.show({v:2, at:"quiet", place:"row", w:900, theme:"light", now:false, reduce:false});
await b.arrive();       // liike käyntiin ilman esiviivettä
await b.slow();         // sama ¼×; myös arrive(true)
b.proceed(true);        // poistuminen ¼×, ilman parametria 1×
await b.show({v:2, at:"other", w:900, place:"all"});
b.second();             // ensimmäisestä seuraavaan
b.state();              // tilan kopio
await b.arrive(); b.seek(0); // pysäytä samassa kutsussa
b.seek(240);            // toiston kellon ms, hitaana 4 × taulukon aika
```

`show` asettaa kuvan ilman liikettä. `v`: 1 Viiva, 2 Siirto, 3 Leima. `place`: all, strip, row, header. `w`: 0 = ikkuna, 390, 760, 900, 1280, 1920. `theme`: light, dark, contrast. `now:true` = Nykyinen. `at`: before, other, same, quiet, busy, two, open, menu (390 tai 760), fold (900 tai leveämpi), take, finished, back, gone. Tilassa two toisto alkaa ensimmäisestä odotuksesta. Luettelot: `b.cases`, `b.places`, `b.widths`. Kuvaa `.stage`, joka rajaa myös suurennokset. `[data-testid=browser-wait-header]`, `[data-testid=place-browser]`, `[data-testid=agent-item-1] a`, `#do` ja `[data-testid=browser-done]` ovat toimivia kohteita.
