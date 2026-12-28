# Mihin seuranta aukeaa?

Kirjoita viestiä ja paina **Palvelin**. Kentän varoituksesta pääsee samaan paikkaan. Paina Palvelin uudelleen tai selaimen Takaisin. Keskustelu on pysynyt auki, ja voit jatkaa kirjoittamista. Kokeilun yläreuna näyttää ehdotetun osoitteen ja tarjoaa saman paluun. Sivu itse ei vaihda osoitetta: selaimen historiaan tulee yksi tila käyntiä kohti. Lajittelu, prosessin tutkiminen ja sivun leventäminen eivät tee lisää paluuaskelia.

1. **Yksi sivu** (`/server`). Ylhäällä näkyvät syy, kuorma, säikeet ja renkaat. Alla ovat heti ohjelmat ja niiden keskustelut. Ylläpitäjä avaa tilin alta prosessit. Sivua voi vierittää yhtenä kokonaisuutena. Vertailu käy nopeasti, mutta myös satunnainen kävijä saa eteensä haun, lajittelun ja prosessinumerot.
2. **Kasvava kortti** (`/server`). Ensin keskustelujen tai tilien summat. Oman työn voi pysäyttää jo tässä. **Avaa seuranta** (`/server/monitor`) levittää samat mittarit taulukon ylle. **Yhteenveto** supistaa sivun. Ylläpitäjälle tulee yksi painallus lisää, mutta pieneenkin tilaan mahtuu vastaus siihen, voiko työtä jatkaa.
3. **Rinnakkain** (`/c/2?panel=server`). Keskusteluun voi kirjoittaa samalla kun seuraa lukemia. Tuotteen jakajaa voi vetää tai siirtää nuolilla. Kun paneeli on vähintään 560 px leveä, taulukko tulee näkyviin. Kaksoispainallus palauttaa kortin. **Avaa seuranta** (`&wide=1`) antaa seurannalle koko tilan, keskustelukaistasta saa jaon takaisin. Rasti sulkee paneelin. Hinta on kapeampi keskustelu, eikä jako auta kapealla näytöllä.

Kun jaettavaa tilaa on alle 922 px, leveään taulukkoon ja keskusteluun ei riitä tilaa yhtä aikaa. Myös 900 px ikkunassa kolmas suunta varaa pääsisällön palvelimelle. Puhelimessa pääsisältö täyttää ruudun kaikissa suunnissa. **Palvelin** löytyy valikosta ja keskustelun yläpalkista. Työhön pääsee myös painamalla **Keskusteluun** tai paneelin rastia.

**Suosittelen kasvavaa korttia.** Varoituksen saanut tunnistaa työn keskustelun nimestä. Hänen ei tarvitse valita ohjelmaa ennen kuin hän on nähnyt, onko syytä pysäyttää mitään. Sama järjestys toimii myös puhelimessa. Päätettäväksi jää, onko seuranta niin usein tarpeen, että se kannattaa näyttää heti, tai onko tärkeämpää kirjoittaa samalla. Ennen toteutusta tarvitaan lisäksi päätös tilien välisestä lukuoikeudesta ja siitä, pitääkö vuorokauden historian säilyä käynnistyksen yli.

## Kokeile

- **Tavallinen päivä**: ei pistettä. Vaihda tilanteeksi **Päivästä varoitukseen**. Piste syttyy 20 sekunnissa, myös jos olet jo palvelimen sivulla.
- **Kaksi omaa työtä**: avaa tarvittaessa Kuvien käsittely, sitten `magick` ja pysäytys. Tarkista ennen vahvistusta, mitä jää kesken. Piste poistuu minuutin vakaamman tilanteen jälkeen.
- **Kuorma muualla**: vaihda ylläpitäjäksi ja avaa seuranta. Paina **Tili** tai **Mt/s**, avaa `havu` ja sen ohjelma. Luvut muuttuvat, järjestys vaihtuu vasta pyydettäessä.
- **Ei vastausta**: kirjoita jotakin. Avaa varoitus ja paina **Yritä uudelleen**. Palaa keskusteluun. Viesti on edelleen lähettämättä. **Katko klo 13.46** näyttää aukon tunnin ja vuorokauden kuvissa. Aukko ei kerro, miksi yhteys katkesi.

## Toteutuksen lähtökohdat

Kaikki luvut ja toimet, myös **Avaa btop**, ovat esimerkkejä. Ehdotus: yhdyskäytävä lukee yhteiset luvut kerran kahdessa sekunnissa, levytilan minuutin välein. Säilytetään tunti tarkkoja näytteitä muistissa ja vuorokausi minuutin viimeisiä arvoja, ääriarvoja ja aukkoja. Lähteen aika mukaan. Selain havaitsee vastaamattomuuden 15 sekunnissa erillään mittausaukosta ja palvelun 503-vastauksesta. Ei uutta lähetystä ilman kuittausten tarkistusta. [Toisen kierroksen mittausrajat](../2026-12-28-server-resources-2/NOTES.md) ovat edelleen ehdotus.

Oman tilin taustapalvelu tunnistaa työt ja niiden osat käynnistystiedoista. Käyttäjä saa koneen luvut, oman erittelyn ja yhden muun käytön summan, ei muiden tunnisteita edes piilossa. Pysäytys tarkistaa omistajan ja työn käynnistystunnisteen uudelleen ja kuittaa lopputuloksen henkilölle ja agentille. Pääte toimii omana käyttäjänä.

Ylläpitäjän oikeus tarkistetaan ennen tietojen lähettämistä. Tarvitaan rajattu lukulähde tilien ja palvelujen summille, ohjelmalle, iälle ja työn yhteydelle keskusteluun. Ei muiden otsikoita, polkuja tai argumentteja, ei kenenkään salaisuuksia, ei toisen työn pysäytystä. Tilien ja prosessien lyhyet käyrät vain avoimen näkymän muistissa. Tämän kierroksen valitsin vaihtaa esimerkkihenkilöä, ei oikeuksia.

## Videon ohjaus

Odota `window.resources`. `show` aloittaa oletuksista, `state()` antaa nykytilan ja `moments` kaikki tilanteet nimineen. Oletus on auki oleva palvelin; ensilataus ilman parametreja näyttää keskustelun. Myös `?v=2&open&full&at=other&role=admin#ah-theme=dark` toimii. Vaihda teemaa `document.documentElement.dataset.theme = 'light'`. Numeroilla 1–3 voi vaihtaa suuntaa.

```js
const r = window.resources;
const show = state => r.show({live:false, ...state});
await show({v:1, open:false, at:'own', draft:'Jätä vielä'});
await show({v:2, at:'demo', tick:9, live:true}); // askel 10: piste
await show({v:2, at:'own', expanded:['images']});
await show({...r.state(), selected:3412, confirm:3412});
await show({v:2, at:'own', stopped:[3412], since:0, tick:30});
await show({v:3, glance:true, width:410}); // keskustelun vieressä
await show({v:3, glance:false, width:600}); // jakajasta levennetty
await show({v:3, glance:false, admin:true, at:'other', sort:'io', expanded:['havu']});
await show({v:1, at:'history', history:true, cursor:826, day:true});
```

`v` on 1–3 yllä olevassa järjestyksessä. `glance:true` on yhteenveto suunnissa 2 ja 3, `false` seuranta. `open:false` palaa keskusteluun. `at` on jokin `Object.keys(r.moments)` -arvoista. `live` jatkaa kahden sekunnin askelin. `rank` on lajittelun askel. `group`: `accounts`, `jobs`, `processes`; `direct` tililtä suoraan prosesseihin. `sort` ja `inner`: `name`, `memory`, `cpu`, `io`; `asc` kääntää järjestyksen. `filter` on haku. `expanded` sisältää avatut tilit tai työt. `selected` ja `confirm` ovat prosessinumeroita, `stopped` lista. `history`, `day`, `cursor` (minuutti keskiyöstä), `terminal`, `draft`, `sent` ja `copy` toimivat kuten toisella kierroksella.

Rakennus hakemistossa `design-system/prototypes`, `OUT` oma tyhjä kuvahakemisto:

```sh
R=2026-12-28-server-resources-3
node build-round.mjs rounds/$R
node check-round.mjs rounds/$R --out "$OUT/round"
node rounds/$R/check-view.mjs dist/$R/offline.html "$OUT/view"
```
