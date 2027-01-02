# Kaiken tehdyn selaaminen ja rajaaminen

Kierros ratkaisee, millä yhdellä asialla ihminen selaa ja rajaa kaikkea tekemäänsä. Aika on yksi rajaus muiden joukossa.

Valitse tilanne ja vaihda suuntaa näppäimillä 1–4. **Nykyinen** näyttää saman tilin tuotteen nykyisissä paikoissa.

## Miksi tänne tullaan

Arvio tuotteen käytöstä, ei mittaus. Yleiset ratkaisevat.

| Syy | Kuinka usein |
| --- | --- |
| "Tein tästä jotain, missä se on?" Yksi sana muistuu. | Yleinen |
| "Mitä viime viikolla valmistui?" | Yleinen |
| "Se sivu tai tiedosto, jonka agentti teki." | Yleinen |
| "Kaikki yhdestä asiasta, missä työtilassa tahansa." | Melko yleinen |
| "Mitä tässä työtilassa on tehty?" | Melko yleinen |
| "Se sivu syksyltä", nimeä ei muista. | Harvinainen |
| "Tuo tämä takaisin." | Harvinainen |
| "Mitkä sivut ovat auki linkillä?" | Harvinainen, mutta silloin tärkeä |

Otsikosta ei ole aina apua: joka neljäs on tilillä *Jatka tästä* tai *Kumpi näistä*.

## Suunnat

| Suunta | Miten rajataan | Hinta |
| --- | --- | --- |
| 1 Kenttä | Yksi kenttä ja yksi luettelo. Sana rajaa heti. Aika, työtila ja *Sivut* tarjotaan kentän alla, ja painettuna ehdotus on pala kentässä. | Ehdotukset näkyvät vasta, kun kenttää painaa. |
| 2 Rivit | Painetaan sitä, mikä rivillä jo on: työtilaa, päivää, tuotosta tai ajan otsikkoa. Sanalle on suurennuslasi. | Vain näkyvää voi painaa. Rivillä on monta kohdetta, joten puhelimessa rivit ovat korkeita. |
| 3 Jakauma | Kapea palsta näyttää lukuina, miten osumat jakautuvat ajan, tuotosten ja työtilojen kesken. | Eniten luettavaa: yli 40 riviä ennen kuin mitään on tehty. Puhelimessa palsta on kolmen painikkeen takana. |
| 4 Kysymys | Kirjoitetaan omin sanoin. Kentän alla lukee, miten se ymmärrettiin, ja jokaisen kohdan voi vaihtaa. Tämä on rohkein. | Ei näe, mitä ymmärretään, ennen kuin kokeilee. Säännöt ymmärtävät vain tutut ilmaukset. Mallilla joka haku maksaisi ja kestäisi. |

## Mitä nykyisille paikoille käy

| | Arkisto Työtilat-sivulla | Haku | Tuotokset | Paikkoja vähemmän |
| --- | --- | --- | --- | ---: |
| 1 Kenttä | Poistuu | Muuttuu tämän sivun kentäksi. Ctrl+K vie siihen. | Poistuu: *Sivut*, *Tiedostot*, *Kuvat* ja *Linkillä jaetut* ovat rajauksia. | 1 |
| 2 Rivit | Tilalle tulee luettelo sivun osien alle. | Poistuu: suurennuslasi on luettelon päällä. | Poistuu | 2 |
| 3 Jakauma | Poistuu | Paikan nimi on *Kaikki*. | Poistuu | 1 |
| 4 Kysymys | Poistuu | Muuttuu tämän sivun kentäksi. | Poistuu | 1 |

Työtilan omalla sivulla on rivi *Kaikki keskustelut 455*, joka avaa saman luettelon siihen työtilaan rajattuna. Riveissä luettelo on sivulla valmiina.

**Avoimet keskustelut ovat samassa luettelossa.** Avoimella on tilamerkki, arkistoidulla ei ole merkkiä. Ruudunlukija sanoo *arkistoitu*. Ihminen muistaa, mitä teki, eikä sitä, arkistoiko sen.

## Viisi etsintää

Painallukset + näppäilyt / luetut rivit. Lähtökohtana on suunnan oma paikka, ja keskustelun avaaminen on mukana. Etsijä muistaa syksyn mutta ei kuukautta, joten Rivit ja Jakauma kokeilevat ensin marraskuuta. Työtilaa etsivä muistaa nimen *mökki*. Luvut antaa `check-view.mjs … count`.

| | Ensin rivejä (1280 / puhelin) | Sana *takuu* | Viime viikko | *Pakettiauto* kaikkialta | Sivu syksyltä | Vanha takaisin |
| --- | ---: | --- | --- | --- | --- | --- |
| Nykyinen | – | 2 + 5 / 4 | 2 / 16 | 2 + 11 / 5 | 1 / 154 | 4 / 8 |
| 1 Kenttä | 21 / 15 | 2 + 5 / 5 | 3 / 14 | 2 + 11 / 5 | 4 + 5 / 35 | 3 + 5 / 15 |
| 2 Rivit | 17 / 10 | 2 + 5 / 7 | 2 / 20 | 2 + 11 / 7 | 5 / 50 | 4 / 20 |
| 3 Jakauma | 42 / 17 | 2 + 5 / 5 | 2 / 16 | 2 + 11 / 5 | 4 / 44 | 3 + 5 / 15 |
| 4 Kysymys | 23 / 15 | 2 + 5 / 5 | 2 + 14 / 13 | 2 + 11 / 5 | 2 + 13 / 31 | 3 + 5 / 9 |

Puhelimessa Jakauma vaatii viime viikkoon 3 ja syksyn sivuun 8 painallusta. Muut ovat samat.

**Nykyinen on jo hyvä, kun sanan muistaa.** Ero on muualla: nykyisessä pitää ensin tietää, mihin kolmesta paikasta mennä, eikä tuotosta voi rajata ajalla tai lajilla. Syksyn sivuun luetaan siksi 154 riviä.

## Suosittelen Kenttää

Yleisin syy on yksi muistettu sana, ja siihen kenttä on suorin. Sama kenttä riittää muihinkin syihin, eikä mitään tarvitse opetella: ehdotukset kertovat, mitä voi rajata, ja luku kertoo, mitä on jäljellä. Kysymys on melkein sama asia, mutta siinä ihminen arvaa, mitä kone ymmärtää. Kentässä hän näkee sen ennen painamista.

Jos kirjoittaminen puhelimessa on sinulle vastenmielistä, valitse Rivit. Se on ainoa, jossa harvinaisetkin löytyvät kirjoittamatta ja josta poistuu kaksi paikkaa.

## Mikä on kaikissa samaa

- **Toimii, kun mitään ei ole valittu:** kaikki uusin ensin, ajan nimien alla.
- **Yksi kutakin:** yksi aika, yksi työtila ja yksi laji kerrallaan, lisäksi sanat. Uusi korvaa vanhan.
- **Rajaus näkyy aina,** myös luetteloa vieritettäessä, ja yksi painallus poistaa sen. Kysymyksessä sen poistaa valikosta (*Mikä aika tahansa*) tai tyhjentämällä kentän.
- **Ei osumia** ei ole umpikuja: näkyvissä ovat lähin oma sana ja jokainen rajaus, jonka poistamalla löytyy, lukuineen. Kysymys jättää turhan sanan pois ja sanoo sen.
- **Huono otsikko** saa vierelleen, mitä keskustelussa tehtiin. Kun rajataan sivuihin, rivin nimi on sivun nimi.
- **Aika** on lähellä viikkoina, kauempana kuukausina, vuodenaikoina ja vuosina. Enintään 25 osumaa näytetään ilman otsikoita.
- **Paluu:** sama rajaus, sama kohta ja sama rivi, myös palautuksen jälkeen.
- **Näppäimistö:** nuoli alas vie kentästä riveille, Enter avaa ensimmäisen, Esc tyhjentää. Kentässä Enter ottaa korostetun ehdotuksen ja askelpalautin poistaa viimeisen palan.

## Mitä palvelimen pitää osata, mitä se ei nyt osaa

- **Haku rajattuna** ajalla, työtilalla ja lajilla, ja osumien kokonaismäärä. Nyt haku palauttaa enintään 50 keskustelua eikä kerro, jäikö niitä yli.
- **Tuotosten nimet haussa.** Nyt haku lukee vain viestit.
- **Tiedoston laji luettelossa.** Nyt se selviää vasta tuotoksen omista tiedoista, yksi kerrallaan.
- **Katsauksen ensimmäinen rivi luettelossa** huonoja otsikoita varten. Nyt se luetaan joka riville erikseen.

Otsikon, työtilan, viimeisen muutoksen ja arkistoinnin selain saa jo jokaisesta keskustelusta. Aika ja työtila toimivat siis ilman uutta palvelintyötä.

## Pienin ensimmäinen versio

Kenttä ja luettelo *Haku*-paikassa, rajauksina sana, aika ja työtila. Arkisto poistuu Työtilat-sivulta samalla. Tämä ei vaadi palvelimelta uutta, mutta hakusanan yli 50 osumaa on sanottava (*50 uusinta*).

Sitten *Sivut*, *Tiedostot*, *Kuvat* ja *Linkillä jaetut*. Tuotokset poistuu vasta, kun linkin voi sulkea tuotoksesta itsestään.

Testattavaa: vuodenvaihde ja kesäaika ajan nimissä, ehdotukset kaikilla katalogin kielillä (suomen päätteet, englannin *last week*), rivien piirto vieritettäessä 2 500 keskustelulla, paluu ja kohdistus, osuma jota tilannekuvassa ei ole.

## Avaaminen kutsulla

```js
await browse.show({ v: 1, at: "page", now: false, w: 0, theme: "dark" });
browse.state();
browse.way(1, "page"); // painettavat ja kirjoitettavat järjestyksessä
```

`v` on suunta 1–4, ja `now: true` näyttää nykyisen tuotteen. `at` on `start`, `word`, `week`, `matter`, `page`, `restore`, `back` (palattu keskustelusta), `none` (ei osumia), `young`, `own` tai `spaces`. `w` on 0, 390, 760, 900, 1280 tai 1920. Sama osoitteena: `?v=1&at=page&w=390&theme=dark`.

Nykyisessä Työtilat ja Haku ovat tuotteen omat komponentit. Tuotokset on piirretty sen tyyleillä. Ihmiset, työtilat ja keskustelut on keksitty, ja päivä on aina tiistai 5.1.2027.

## Rakentaminen ja tarkistus

```sh
P=design-system/prototypes
R=2027-01-02-browse-1
node "$P/build-round.mjs" rounds/$R
node "$P/check-round.mjs" rounds/$R --out "$TMPDIR/picker"
node "$P/rounds/$R/check-view.mjs" "$P/dist/$R/offline.html" "$TMPDIR/kuvat" moments both
```

`check-view.mjs` avaa kierroksen Habitatin näkymän kehyksessä. Osat ovat `moments` (jokainen tilanne ja leveys), `ways:<suunta>` (viisi etsintää, paluu, näppäimistö), `press:<suunta>` (jokainen painike) ja `count` (yllä olevat luvut).
