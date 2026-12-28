# Kenen tilaus? · kierros 1

Versolla on oma ChatGPT-tilaus ja oma paikka Kuutamolavan organisaatiossa. Hän nimeää jälkimmäisen **Lavaksi**. `lipunmyynti` ja `oviskanneri` kuuluvat Lavalle, `kasvimaa` omalle tilille. Nimi on Versoa varten. Sen vieressä näkyy ChatGPT:n ilmoittama organisaatio ja tunnus, sillä pelkkä nimi ei todista maksajaa.

## Missä valinta tulee vastaan?

1. **Työtila.** Työtilat → Käytä vain tätä. Ensimmäisellä kerralla kolmen työtilan asetukset ovat allekkain. Myöhemmin tilauksen nimestä keskustelun yläpalkissa pääsee työtilan asetukseen. Valinta on mallin vieressä mutta mallia vaihtamalla sitä ei voi ohittaa. Yhden työtilan tarkistus käy nopeasti. Kaikkia saman asiakkaan työtiloja joutuu etsimään erikseen.
2. **Tilaus.** Asetukset → Tekoäly → Tilaukset. Siirrä kaksi työtilaa Oma-sarakkeesta Lavaan. Tarkista kumpikin lista, myös se, mitä jäi omalle tilille. Kentän vieressä näkyvät nimi ja jäljellä oleva käyttö. Kun tilauksia on neljä tai näyttö on kapea, kaikkia listoja ei näe yhtä aikaa. Käyttömäärä myös vie tilaa joka viestin luona, vaikka asia olisi kunnossa.
3. **Kysymys.** Habitat näyttää työtilan kerrallaan eikä ehdota maksajaa. Uusi työtila ja klooni kysyvät saman kysymyksen. Myöhemmin tilaus löytyy mallin vierestä ja sitä pääsee vaihtamaan mallivalitsimen kautta. Yhtään työtilaa ei voi ohittaa vahingossa. Kymmenien työtilojen läpikäynti on pitkä, ja valitsimesta voi luulla, että tilaus koskee vain tätä keskustelua.

**Suosittelen 2:ta.** Virhe voi olla kummalla puolella tahansa. Kahdesta nimilistasta näkee yhdellä silmäyksellä, puuttuuko asiakkaalta toinen työtila tai onko oma kasvimaa päätynyt asiakkaan laskulle. Jättäisin arkikäytössä prosenttiluvun nimen taakse, jos tilaa on vähän.

## Kokeile

Valitse tilanne sivun yläreunasta. Numerot 1–3 ja nuolet vaihtavat suuntaa, R aloittaa tilanteen alusta. Toisen tilauksen lisäys alkaa heti kuvitteellisen kirjautumisen jälkeen. Koko polku alkaa kohdasta **Vain yksi tilaus** → Verso → Asetukset → Lisää tilaus… Valinnan raja kerrotaan kerran nimeämisen yhteydessä. Saman käyttäjän ohjelmat voivat lukea samoja tiedostoja, eikä ominaisuus estä päätteessä itse käynnistettyä työkalua käyttämästä toista tiliä.

- Vahvista jako. Myös omassa työtilassa vanha keskustelu on vain luettavissa, koska sen tilausta ei tunneta. Kokeile ajastuksen hyväksymistä. Tavallinen päivä on erillinen tilanne **Asiakkaan keskustelu**. Vaihda sivupalkista omaan keskusteluun ja takaisin. Kentän yltä pääset ajastukseen ja työntekijään.
- **Käyttö loppui**: paina Enter ja käy omassa työtilassa. Viesti jää asiakkaan luonnokseksi. **Kirjautuminen vanheni**: kirjaudu ensin omalle tilille, sitten Kuutamolavaan. Viesti ei lähde ennen kuin itse lähetät sen. Ajastus on yhä tauolla.
- **Vaihda tilausta** näyttää kunkin suunnan lähtöpaikan. Valitse Oma, tarkista pysähtyvät työt ja peruuta tai vahvista. Tämä on tietoinen poikkeus esimerkin normaaliin jakoon. Vanhasta keskustelusta ei voi lähettää viestiä. Uusi on tyhjä. Pysäytetty työntekijä näyttää yhä aiemman tilauksensa.

## Mitä tämä edellyttää?

Kaikki kolme kuvaavat ehdotetun ADR 0058:n **toista vaihetta**, eivät nykyistä tuotetta. Yksikään ei saa siirtää työtä automaattisesti. Myöskään kolmosessa ”kysy tarvittaessa” ei saa tarkoittaa ensimmäistä viestiä: valinta tarvitaan ennen ensimmäistäkään tekoälypyyntöä. Erillinen klooni ei peri tilausta osoitteen perusteella. Yhdessäkään suunnassa ei ole tarkoituksellista ristiriitaa ADR:n kanssa.

- Kaikki olettavat luvan käyttää palvelua, todennettavan laskutusorganisaation ja käyttäjän, näyttökelpoisen nimen sekä työntekijöiden tarkistetun käynnistyksen. ADR ei takaa sähköpostia, organisaation selväkielistä nimeä eikä käyttöprosenttia tai palautumisaikaa. Älä korvaa puuttuvaa tunnistusta lempinimellä. Jos mittaus puuttuu, näytä ”Ei tietoa”. Tieto ei ole kulukatto.
- Ensimmäinen vahvistus näyttää jaon yhdellä kertaa. ADR ei lupaa usean työtilan yhtä yhteistä tallennusta. Tuotannossa on kerrottava, mitkä valinnat onnistuivat, ja estettävä työ keskeneräisissä työtiloissa. Yksittäistäkään vaihtoa ei saa kuitata ennen kuin vanha työ on varmasti pysähtynyt.
- Suunta 2 olettaa riittävän tuoreen käyttömittauksen suoraan kentän viereen. Suunta 3 tarvitsee kesken jääneelle kyselylle paluutien. Kierros ei tallenna mitään. Tässä esimerkissä näkyy yksi aiempi keskustelu työtilaa kohti, ei koko arkistoa. Kirjautumispainikkeet esittävät palvelusta palaavia tuloksia, eivät Habitatin hallitsemaa tilivalikkoa.

**Päätettävä:** missä jako ja myöhempi vaihto tehdään, näkyykö arjessa nimen lisäksi käyttömäärä, ja hyväksytäänkö saman Habitat-tilin tarjoama erehdysten ehkäisy vai edellyttääkö asiakastyö erillisiä tilejä. Historiat eivät siirry kummassakaan tapauksessa.

## Video ja tarkistus

Avaa `offline.html` tai anna aloituksessa `?v=2&at=quota`. Sivu ei muuta osoitetta. Kehyksen sisällä:

```js
const demo = window.subscriptions;
await demo.show({v: 1, at: 'add'});
await demo.show({v: 2, at: 'assign', proposed: [1,0,0]});
await demo.show({v: 3, at: 'assign', step: 1, proposed: [1,0,0]});
await demo.show({v: 2, at: 'quota'});
const frame = demo.state(); // koko tila kopiona
await demo.show(frame);     // paluu samaan kohtaan
```

`demo.moments` sisältää kaikki tilanteet: `single`, `add`, `assign`, `review`, `chat`, `personal`, `schedule`, `worker`, `quota`, `expired`, `wrong`, `change`, `confirm`, `archive`, `fresh`, `create`, `clone`, `many`. `show` palauttaa alkutilan seuraavassa kuvassa; odota myös `document.fonts.ready`. Välivaiheisiin pääsee samalla kutsulla: `at:'single', page:'login'`, `at:'expired', page:'renew'`, `at:'clone', page:'choose', target:-1`, `at:'fresh', page:'resume'` tai `at:'chat'` ja `page:'spaces'|'ai'|'model'|'detail'|'change'`. `demo.set({draft:'…'})` muuttaa nykyistä tilaa. Työtilat ovat järjestyksessä lipunmyynti, oviskanneri, kasvimaa. `index` ja `step` alkavat nollasta. `owners` on voimassa oleva jako, `proposed` ehdotus (0 Oma, 1 Lava). Teema tulee fragmentista `#ah-theme=light` tai `#ah-theme=dark`. `check-view.mjs` sisältää painalluspolut.

Aja `design-system/prototypes/`-hakemistossa, omaan tyhjään kuvahakemistoon:

```sh
r=2026-12-28-subscriptions-1
node build-round.mjs rounds/$r
node check-round.mjs rounds/$r --out "$TMPDIR/shared"
node rounds/$r/check-view.mjs dist/$r/offline.html "$TMPDIR/view"
```
