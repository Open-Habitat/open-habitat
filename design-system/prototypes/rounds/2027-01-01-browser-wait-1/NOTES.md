# Miten huomaan, että minua odotetaan selaimessa?

Kokeile ensin **Ennen pyyntöä**. Kirjoita viestiä ja paina **Pyyntö saapuu**. Et siirry pois keskustelusta. Avaa sininen painike, ota ohjaus, kirjaudu mallisivulla ja paina **Valmis**. Viesti on yhä kentässä. Kokeile samaa puhelimella ja anna sitten agentin jatkaa ilman sinua. **Nykyinen** vaihtaa vertailuksi tämänhetkisen esityksen: reunassa pisteen väri vaihtuu, valikon luku kertoo odottavien keskustelujen määrän, itse keskustelun kortissa on jo pyyntö.

## Yksi valinta: miten pitkälle pyyntö tulee vastaan?

1. **Koputus.** Ikkuna heilahtaa kahdesti paikallaan. Painike jää siniseksi ja sanoo *Selain odottaa*. Puhelimessa se nousee otsikkoon. Muut paikat säilyvät rauhallisina, mutta jos luen oikeaa alakulmaa isolla näytöllä, lyhyt liike vasemmassa reunassa voi jäädä näkemättä.
2. **Pyyntö.** Painike pitenee: *Kirjaudu · Vedosta*. Puhelimessa se avautuu otsikon alle koko riviksi. Tehtävän voi tunnistaa ennen siirtymistä. Muut paikat siirtyvät alemmas, ja lyhyt, turvallinen teksti pitää saada erikseen. Agentin vapaata tekstiä ei voi vain katkaista tai näyttää muiden keskustelujen vieressä.
3. **Lippu.** Sama pystyviivasta alkava sininen merkki ilmestyy peräkkäin reunaan, odottavan keskustelun riville ja lukemani keskustelun otsikkoon. Puhelimessa otsikon lippu riittää, vaikka valikko on kiinni. Reuna ja otsikko avaavat sivun nykyisen keskustelun rinnalle. Lipullinen keskustelurivi avaa myös kyseisen keskustelun. Tämä maksaa otsikkotilaa ja muuttaa rivin tavallista toimintaa.

**Suosittelen Lippua.** Pyyntö löytyy lukemastani paikasta, vaikka liike olisi jo ohi, ja näen isolla näytöllä myös mistä se tuli. Kokeile erityisesti kahta odottajaa: riviltä pääsee suoraan jälkimmäiseen, yhteisestä painikkeesta ensin vanhimpaan. Paneelissa voi vaihtaa toiseen ennen ohjauksen ottamista. Yhtä selainta ohjaa yksi henkilö kerrallaan.

## Mikä loppuu ja milloin?

- Liike kuuluu uuden pyynnön saapumiseen. Se kestää enintään 560 ms. Tunnin kohdalla näkyy sama pysyvä merkki ilman liikettä. **Liike pois** ja laitteen vähennetty liike jättävät sanat, muodon ja saavutettavan nimen. Odottajat luetaan tilailmoituksena; liike ei siirrä kohdistusta eikä avaa paneelia itsestään.
- Katsominen ei kuittaa pyyntöä. Jos sivu on jo näkyvissä, huomio tulee pyynnön viereen, *Ota ohjaus* -painikkeelle. Kun otan ohjauksen, kutsu väistyy ja tilalla on *Sinä ohjaat*. **Valmis** palauttaa ohjauksen ja sulkee paneelin. Myös agentin jatkaminen poistaa juuri sen pyynnön. Muut odottajat säilyvät.
- **Paikan osoitus** näyttää vertailuksi vihreän selitysrajauksen pysäytettynä. Se osoittaa paikkaa, ei odotusta. Odotus ei himmennä näkymää tai käytä kehää. Agentin työpiste, oma ohjaus, vihreät lukumäärät ja palvelimen punainen varoitus säilyttävät merkityksensä. Kahden pyynnön määrä on osa painiketta, ei uusi vihreä laskuri.

## Mitä toteutus tarvitsee?

`web/src/app/serverBrowser.ts` tuntee yhden pyynnön (`window`, `text`, `age_ms`). `browserConversations.ts` yhdistää ikkunan keskusteluun vain, jos tässä välilehdessä on nähty sitä vastaava tulos. Kaksi pyyntöä on tässä **oletus**, ei väite nykyisestä palvelimesta. Tarvitaan ajantasainen tieto avoimista pyynnöistä, niiden tunnisteista, järjestyksestä, oikeasta ikkunasta ja päättymisestä. Keskustelun ja tarvittaessa välilehden pitää olla yksiselitteisiä. Jos yhteys tai kohde katoaa, vanha viesti ei kelpaa odotuksen todisteeksi. Uudelleen yhdistäminen ei saa soittaa vanhaa koputusta. Toteutustapa ja sopimus ratkaistaan erikseen.

Näytä vain omistajalle kuuluva tieto. Älä nosta sivun otsikkoa, tunnuksia tai agentin vapaata tekstiä toisiin keskusteluihin. Suunnan 2 verbi ja palvelun nimi ovat esimerkkejä erikseen hyväksytystä tiivistelmästä. Käytä agentin ohjeessa näkymän ja käyttäjän kielen mukaista nimeä (*Selain*, valikossa *Oma selain*). Tuotannossa tarvitaan kaikki katalogikielet, selityskortit ja näppäimistö- sekä ruudunlukijakoe. Tämä suomenkielinen kierros ei tee verkkopyyntöjä tai kirjaudu palveluihin. Muun kuoren toimintojen tilalla on paikallinen ilmoitus.

## Ohjaus ja video

Rakenna repojuuresta:

```sh
P=design-system/prototypes
R=2027-01-01-browser-wait-1
node "$P/build-round.mjs" rounds/$R
node "$P/check-round.mjs" rounds/$R --out "$TMPDIR/picker"
node "$P/rounds/$R/check-view.mjs" "$P/dist/$R/offline.html" "$TMPDIR/view"
```

Valitsin: 1–3, nuolinäppäimet, R aloittaa valitun tilanteen alusta. Aloitustila esimerkiksi `?v=3&at=two&w=390&theme=dark&reduce=1`. `now=1` näyttää nykyisen. Hiekkalaatikossa ei muuteta osoitetta. Samassa dokumentissa voi kutsua:

```js
await window.browserWait.show({v:3, at:'before', w:900, theme:'dark', now:false, reduce:false});
window.browserWait.arrive(); // liike tästä; ei vaihda keskustelua
window.browserWait.proceed(); // näkyvä tai vanhin pyyntö poistuu
window.browserWait.state(); // tilanne kopiona
```

`show` piirtää suoraan tilanteeseen ja palauttaa tilan kolmen piirtoaskeleen jälkeen. `v`: 1 Koputus, 2 Pyyntö, 3 Lippu. `at`: `before`, `other`, `same`, `open`, `two`, `hour`, `ring`, `take`, `finished`, `back`, `gone`. `w`: 0 = ikkunan leveys, 390, 760, 900, 1280 tai 1920. `theme`: `light`, `dark` tai `contrast`. Leveä kuva pienenee tilaan; tarkimman kuvan saa asettamalla ikkunan haluttuun leveyteen ja `w:0`. `.product` on kuvattava alue. `[data-testid=place-browser]` tai puhelimen `[data-door]`, `#take`, `#do` ja `[data-testid=browser-done]` vievät koko polun läpi. `.another` vaihtaa odottajaa. Kaikki nimet ja sivut ovat keksittyjä.
