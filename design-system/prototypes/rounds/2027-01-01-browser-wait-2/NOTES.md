# Miten lippu koputtaa?

Valitse **Luen toista keskustelua** ja kirjoita viestiä. Paina **Toista** tai **Hitaasti ¼×**. Kokeile sitten **Toinen pyyntö**: ensimmäinen odottaa yhä, kun Salin varaus pyytää apua. **Pelkkä lippu** näyttää ensimmäisen kierroksen saapumisen ilman koputusta. **Liike pois** näyttää merkin heti, kuten laitteen vähennetty liike. Kokeile myös 390 pikselin leveyttä valikko kiinni ja tilannetta **Selain on jo auki**.

1. **Ikkuna.** Kaikkien näkyvien lippujen kuvakkeet heilahtavat kahdesti samaan tahtiin. Toisella pyynnöllä vain uusi rivi ja päivitetty otsikko koputtavat. Sanat pysyvät paikoillaan, mutta kolmessa kohdassa on liikettä yhtä aikaa.
2. **Reuna.** Koko lippu vetäytyy ja kopauttaa vasenta reunaa kahdesti. Toisella pyynnöllä samat kohteet kuin Ikkunassa. Liikkeen näkee syrjäsilmälläkin. Hinta on, että myös odotuksen teksti ja painike liikkuvat.
3. **Viesti.** Kuvake heilahtaa kerran kussakin paikassa: ensin reunassa, sitten pyynnön omalla rivillä ja lopuksi otsikossa. Toinenkin pyyntö lähtee reunasta, jossa lukumäärä vaihtuu. Näin näkee, miten paikat liittyvät toisiinsa. Puhelimessa jäljelle jää vain yksi lyhyt koputus.
4. **Lähellä.** Otsikkolipun sininen viiva paksunee kahdesti sisäänpäin. Kun sivu on jo auki, koputtaa *Ota ohjaus* -painikkeen vieressä oleva viiva. Toisesta pyynnöstä koputtaa vain muuttunut otsikko. Katse saa pysyä paikallaan, mutta viivan muutos voi jäädä huomaamatta.

**Suosittelen Ikkunaa.** Kun valikko on kiinni, pienikin ikkuna ehtii koputtaa kahdesti. Leveällä näytöllä yhteinen rytmi yhdistää kolme merkkiä yhdeksi pyynnöksi. Liikkeen aikana pystyn lukemaan, mikä keskustelu odottaa.

## Mikä säilyy?

Lippu, tekstit ja toiminta ovat [ensimmäiseltä kierrokselta](../2027-01-01-browser-wait-1/NOTES.md). Reuna ja otsikko avaavat vanhimman pyynnön, rivi kyseisen keskustelun ja sen sivun. Katsominen ei kuittaa pyyntöä. Oman ohjauksen alkaminen tai agentin jatkaminen poistaa kyseisen kutsun. Kahden pyynnön järjestys ja kohdistus ovat edelleen mallin oletuksia. Esimerkkisivut eivät ota yhteyttä verkkoon.

Lippuun ei tarvittu lisää tilaa. Jotta viesti ei siirry lipun tullessa, otsikolle varataan jo ennen pyyntöä työpöydällä vähintään lipun korkeus (34 px) ja puhelimessa kaksi tekstiriviä. Kapealla otsikko voi lyhentyä kuten ensimmäisellä kierroksella. Koputus ei siirrä kohdistusta. Vanha pyyntö ei koputa valikkoa avattaessa, sivua suljettaessa eikä ajan kulumisen vuoksi. **Tunti kulunut** näyttää lopputilan. Toisto on katselijan komento, ei muistutus.

## Liike toteutusta varten

Ajat ovat millisekunteja uuden pyynnön saapumisesta. Vähennetyllä liikkeellä ei edes sisääntuloa. Toisesta pyynnöstä vanha rivi pysyy paikallaan, yhteiset luvut päivittyvät heti ja vain uusi rivi saapuu. Piilossa olevat paikat ohitetaan. Jos näkyvissä on vain reuna, se riittää myös toiselle pyynnölle. Avoimen sivun merkki korvaa kyseisen pyynnön otsikkolipun.

- **Pohja:** reunassa kuvakeryhmä, muualla koko lippu siirtyy x = −9 → 0 px, 240 ms `ease-out`. Alut: reuna ja avoin sivu 0, rivi 90, otsikko 180. Ennen omaa alkuaan osa pysyy lähtökohdassa. Pelkkä lippu lopettaa tähän.
- **Ikkuna:** aloitus 440, kaksi 280 ms jaksoa. SVG:n alareunan keskikohdan ympäri: 0 % lepo → 36 % y = −3 px, −13°, koko 113 % → 68 % +8°, koko 100 %, y = 0 → 100 % lepo. Väleillä `ease-out`, `ease-in`, `ease-out`.
- **Reuna:** aloitus 440, kaksi 250 ms jaksoa. Koko lipun x = 0 → +6 px (40 %, `ease-out`) → 0 (70 %, `ease-in`), loppu paikallaan.
- **Viesti:** sama 280 ms heilahdus kuin Ikkunassa, kerran per näkyvä paikka. Ensimmäinen alkaa 440, seuraava aina 220 ms myöhemmin. Viimeinen päättyy viimeistään 1160.
- **Lähellä:** aloitus 440, kaksi 260 ms jaksoa. Sisävarjo viivan värillä, ei sumennusta. Leveys 0 → 5 px (30 %, `ease-in`) → 0 (100 %, `ease-out`). Vain yksi kohde: otsikko tai avoin sivu, niiden puuttuessa rivi, viimeisenä reuna.

## Ohjaus ja video

```sh
P=design-system/prototypes
R=2027-01-01-browser-wait-2
node "$P/build-round.mjs" rounds/$R
node "$P/check-round.mjs" rounds/$R --out "$TMPDIR/picker"
node "$P/rounds/$R/check-view.mjs" "$P/dist/$R/offline.html" "$TMPDIR/view"
```

Avaa `dist/2027-01-01-browser-wait-2/offline.html` esimerkiksi parametrein `?v=3&at=two&w=900&theme=dark`. Numerot 1–4 ja nuolet vaihtavat suuntaa, R tai ↻ toistaa saapumisen kirjoitettua viestiä hävittämättä. Käyttöliittymä ei muuta osoitetta. Kuvattava alue on `.product`.

```js
await window.browserWait.show({v:1, at:'before', w:900, theme:'light', now:false, reduce:false});
window.browserWait.arrive(); // ensimmäinen pyyntö tai valitun tilanteen toisto
window.browserWait.second(); // yhdestä kahteen, kun paneeli on kiinni
window.browserWait.slow(); // valitun saapumisen toisto neljäsosanopeudella
window.browserWait.proceed(); // näkyvä tai vanhin pyyntö poistuu
window.browserWait.state(); // tilanne kopiona
```

`show` palauttaa tilan kolmen piirtoaskeleen jälkeen. Odotustilanteessa saapuminen käynnistyy heti paitsi tunnin kohdalla. `v`: 1 Ikkuna, 2 Reuna, 3 Viesti, 4 Lähellä. `now:true`: Pelkkä lippu. `at`: `before`, `other`, `same`, `open`, `two`, `hour`, `ring`, `take`, `finished`, `back`, `gone`. `w`: 0 = ikkunan leveys, 390, 760, 900, 1280 tai 1920. `theme`: `light`, `dark`, `contrast`. Leveä kuva pienenee tilaan. Toisto ei keskeytä omaa ohjausta. `[data-door]`, `#take`, `#do` ja `[data-testid=browser-done]` vievät pyynnöstä takaisin keskusteluun. `.another` vaihtaa odottajaa.
