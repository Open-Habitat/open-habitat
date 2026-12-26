# Habitat ilman etusivua · kierros 1

Issue `first-conversation-hard-to-find`. Ylläpitäjä kysyi 26.12.2026, tarvitaanko
etusivua tai sen nappia, kun Työtilat on oma sivunsa ja plus avaa uuden
keskustelun. Tässä valitut osat ovat ensimmäisen kerran yhdessä: plus (*Heti
kirjoittamaan*), *Vakiopaikat*, reuna (*Kevyt*) ja Työtilat sivuna. Missään
versiossa ei ole Etusivu-nappia.

Akseli: **mihin tullaan.**

## Vastaus kysymykseen

Erillistä etusivua ei tarvita, eikä sen nappia. Uuden keskustelun sivu riittää
siksi, mihin tullaan. Kaikella, mitä etusivu tekee, on jo toinen paikka, paitsi
kahdella asialla, jotka ovat alla kohdassa *Mille ei ole hyvää paikkaa*.

**Paras vastaväite:** useimmiten tullaan lukemaan vastauksia, ei aloittamaan
uutta. Tyhjä kenttä vie silloin ruudun suurimman paikan asialta, jota ei tultu
tekemään, ja odottavat ovat pieninä riveinä sivussa. Jos käyttö on enimmäkseen
monen työn seuraamista, versio 2 on oikeampi. Valitsisin silti ykkösen:
odottava on siinäkin yhden painalluksen päässä, ja uusi ihminen näkee heti, mitä
tehdä.

## Versiot

| | 1 Uusi keskustelu | 2 Työtilat | 3 Siihen, missä olit |
| --- | --- | --- | --- |
| Tullaan | Tyhjään kenttään, kohdistin valmiina | Työtilat-sivulle | Viimeksi auki olleeseen, muuten uuteen keskusteluun |
| Eri sivuja | Kaksi: uusi keskustelu ja Työtilat | Samat kaksi | Samat kaksi ja sääntö siitä, mikä oli viimeksi |
| Paras, kun | Tullaan pyytämään jotain | Seurataan monta työtä | Sama asia jatkuu päivästä toiseen |

### Mitä kukin maksaa

- **1 Uusi keskustelu.** Sivun keskellä ei näy, mitä on tapahtunut. Kun
  luettelot on piilotettu tai ollaan puhelimessa, odottavat on näytettävä
  kentän yllä, joten sivulla on silloin kaksi asiaa.
- **2 Työtilat.** Odottavat näkyvät kahdesti, palstassa ja sivulla. Ensimmäisellä
  kerralla sivu on tyhjä ja puhuu työtiloista, vaikka ihmisen pitäisi kirjoittaa
  viesti. Se on sama vika, josta tämä issue alkoi. Sivulla on siksi
  *Kirjoita ensimmäinen viesti*, yksi painallus enemmän kuin muissa.
- **3 Siihen, missä olit.** Alku on joka kerta eri näköinen. Usein se on jo
  valmis asia. Avautuva keskustelu merkitään samalla luetuksi, vaikka sitä ei
  tultu lukemaan. Uusi välilehti avaa saman keskustelun toiseen kertaan.
  Muistettava asia on konekohtainen, joten toisella koneella alku on toinen.

## Tavalliset tilanteet

| | 1 | 2 | 3 | Nyt |
| --- | --- | --- | --- | --- |
| Aamu, kolme odottaa | Kenttä, odottavat vieressä | Työtilat, *Kesken* ylimpänä | Eilinen keskustelu ja rivi *3 odottaa sinua* | Etusivu |
| Tunnin päästä, välilehti auki | Ei muutu | Ei muutu | Ei muutu | Ei muutu |
| Linkki keskusteluun | Keskustelu | Keskustelu | Keskustelu | Keskustelu |
| Uusi välilehti | Kenttä | Työtilat | Sama keskustelu toisen kerran | Etusivu |
| Arkistoinnin jälkeen | Kenttä samassa työtilassa | Työtilat | Seuraava odottava, muuten kenttä | Työtilan sivu |
| Toinen kone | Kenttä | Työtilat | Kenttä | Etusivu |
| Nimi *Habitat* vasemmalla ylhäällä | Kenttä | Työtilat | Kenttä | Etusivu |

Habitat ei nyt lähetä ilmoituksia laitteelle. *Linkistä* tarkoittaa siis
linkkiä, jonka joku on lähettänyt tai jonka on itse tallentanut.

### Painallukset

Kirjoittamista ja lähettämistä ei ole laskettu.

| | 1 | 2 | 3 | Nyt |
| --- | --- | --- | --- | --- |
| Uusi asia tavallisimmassa työtilassa | 0 | 1 | 1 | 1 |
| Uusi asia työtilassa `puutarha` | 1 | 1 | 2 | 1 |
| Ensimmäinen odottava | 1 | 1 | 1 | 1 |
| Sama puhelimessa | 1 | 1 | 2 | 1 |
| Miten kaikki on | 1 | 0 | 1 | 0 |
| Ensimmäinen viesti tekoälyyn kirjautumisen jälkeen | 0 | 1 | 0 | 3 |

Versiossa 3 on oletettu, että viimeksi auki ollut on jo valmis. Jos se on juuri
se, johon vastaus tuli, luku on 0.

## Mitä ratkaistiin

- **Uuden keskustelun sivu jää kaikkiin.** Plus tuo sen joka tapauksessa.
  Versiossa 1 tulo on sama sivu, joten sivuja on yksi vähemmän kuin nyt.
- **Plus ja kenttä samalla ruudulla.** Plus jää paikalleen mutta menettää
  vihreänsä, kun sen oma sivu on auki. Se kertoo silloin, missä ollaan, eikä
  kutsu painamaan. Jos sen piilottaisi, luettelot hyppäisivät joka kerta.
  Painallus vie kohdistimen kenttään.
- **Reuna** näyttää paikan vain, kun ollaan jossakin sen paikoista.
  Uudessa keskustelussa sen kertoo plus ja keskustelussa palstan rivi.
- **Puhelin.** Valikko ei riitä: sen alussa ovat plus ja viisi paikkaa, ja
  luettelo voi avautua vieritettynä valitun keskustelun kohdalle. Siksi versio 1
  näyttää enintään kolme odottavaa kentän yllä ja versio 3 rivin, joka avaa ne.
  Versiossa 2 ne ovat jo sivulla. Tullessa näppäimistö pysyy poissa, koska se
  peittäisi odottavat. Plussan painallus nostaa sen. Yläpalkin talokuvake
  poistuu, ja plus tulee sen kohdalle.
- **Luettelot piilotettuina** tietokoneella versio 1 toimii kuten puhelin.
- **Aivan ensimmäinen kerta.** Tekoälyyn kirjaudutaan kuten nyt. Sen jälkeen
  viestin voi lähettää ilman työtilaa: `muistiinpanot` syntyy lähetyksestä.
  Tuote tekee jo nyt samoin, kun ohjekeskustelu aloitetaan. Kaikki kolme
  versiota päätyvät tässä uuden keskustelun sivulle, mikä on vahvin peruste
  ykköselle.
- **Vieras,** jolla on vain jaettu keskustelu ja ei omaa tekoälyä, tulee suoraan
  siihen jokaisessa versiossa. Plus vie kirjautumiseen. Nyt hän tulee
  käyttöönottoon, jonka yllä jaettu on linkkinä. Jos jaettuja on monta,
  Tuotokset-sivu on oikea tulo.
- **Aloita tästä** kuuluu työtilaan, ei etusivuun. Se on uuden keskustelun
  sivulla ja vaihtuu työtilan mukana. Kun odottavat ovat samassa kohdassa, se
  väistyy.
- **Kesken jäänyt viesti** on kentässä, kun palataan. Versiossa 1 se siis
  näkyy heti tullessa.
- **Säikeestä A säilyy yksi asia:** *Lähetä ja jää tähän*. Kenttä tyhjenee,
  lähetetty jää sen ylle ja vastaus tulee samaan kohtaan. Se on teksti kentän
  alla ja näkyy vasta, kun viestissä on jotain. Tavallinen lähetys vie yhä
  keskusteluun. Suosittelen sitä versioon 1, mutta vasta toisena vaiheena.
  Haun ja kirjoittamisen yhdistävä kenttä kannattaa jättää pois.

## Mitä etusivu tekee nyt ja minne se menee

| Nyt | Ilman etusivua |
| --- | --- |
| Osoite `/`, joka vaihtuu osoitteeksi `/workspaces` | `/` on tulo, `/workspaces` on Työtilat. Vanhat kirjanmerkit toimivat. |
| Puhelimeen asennetun sovelluksen aloitusosoite `/` | Sama tulo |
| Työtilat ja niiden avoimet keskustelut kortteina | Työtilat-sivu ja palsta |
| Kortin tilannekatsaus ja *Seuraavaksi* | Työtilan oma sivu, **ks. alla** |
| Arkistointi kortista | Palstan rivi ja työtilan sivu |
| Git-haara ja muutosten määrä | Työtilan sivu |
| *Uusi työtila* | Työtilat-sivu, ja nimen voi kirjoittaa *Muut*-luetteloon |
| Uusi keskustelu työtilan rivistä | Plus ja Työtilat-sivun rivit |
| Tekoälyyn kirjautuminen ja muu käyttöönotto, joka tulee kaiken tilalle | Ennallaan, ei riipu etusivusta |
| Vieraan jaettu tuotos käyttöönoton yllä | Jaettu avautuu suoraan |
| Huomautus: arkistoa ei voitu lukea kokonaan, luettelo puuttuu | **Ks. alla** |
| Huomautus erillisen työkopion säännöstä | **Ks. alla** |
| Kirjautuminen ja uloskirjautuminen ohjaavat sinne | Tuloon |
| Asetusten ja paikkojen sulkeminen, kun takana ei ole mitään | Tuloon |
| Poistettu työtila, linkki *Kaikki työtilat*, puuttuva keskustelu | Työtilat-sivulle |
| Uusi keskustelu, kun tekoäly puuttuu | Käyttöönottoon kuten nyt |
| Palvelimen nimi, puhelimen talokuvake, puhelimen otsikko *Etusivu* | Nimi vie tuloon, talon paikalla on plus |
| Arkistoinnin jälkeen | Ei ole nytkään etusivu vaan työtilan sivu |

### Mille ei ole hyvää paikkaa

1. **Koko palvelimen huomautukset.** Kolme yllä mainittua näkyy vain etusivulla.
   Työtilat-sivulla niitä ei huomaisi, jos sinne ei tulla. Niiden paikka on
   yläpalkin kello, joka on jo tehty tällaista varten.
2. **Kaikkien keskustelujen tilannekatsaukset yhdellä sivulla.** Tämä katoaa.
   Työtilat-sivun rivillä on vain otsikko ja tila. Joka lukee aamulla
   *Seuraavaksi*-rivit läpi, joutuu avaamaan työtilat yksitellen. Kysymys kuuluu
   Työtilat-sivun sisällön kierrokseen. Se on myös ainoa syy, jonka takia
   etusivua kannattaisi vielä puolustaa.

### Mitä vaihto maksaa etusivuun tottuneelle

Vasemman yläkulman ensimmäinen paikka on nyt Työtilat eikä Etusivu, mutta sen
takana on lähes sama sisältö samassa kohdassa. Tottunut käsi siis osuu oikein.
Uutta on, että Habitat aukeaa toiseen näkymään. *Vertaa: nyt* näyttää nykyisen
etusivun samassa hetkessä.

## Suositus

**1 Uusi keskustelu.** Yksi sivu vähemmän, ei uutta muistettavaa, sama alku joka
koneella, ja ensimmäinen kerta on sama kuin kaikki muut. Versio 3 on paras
silloin, kun arvaus osuu, mutta muina kertoina se avaa väärän asian ja merkitsee
sen luetuksi.

## Mitä toteutus tarvitsee

1. Osoite `/` uudeksi keskusteluksi ja `/workspaces` Työtilat-sivuksi. Kirjautuminen
   palaa osoitteeseen `/`. Sekä selain että gateway tarkistavat paluuosoitteen.
   Osoite `/workspaces/new` on jo uuden työtilan sivu.
2. Tulo ei saa luoda keskustelua eikä käynnistää agenttia. Molemmat tapahtuvat
   vasta kirjoittamisesta, muuten jokainen käynti jättäisi tyhjän keskustelun.
3. Uuden keskustelun sivu ilman työtilaa: ensimmäinen lähetys luo
   `muistiinpanot`. Jos kansion luonti epäonnistuu, viesti jää kenttään.
4. Odottavat kentän yllä, kun palsta ei ole näkyvissä.
5. Plussan hiljainen muoto omalla sivullaan.
6. Etusivun huomautukset kelloon.
7. Arkistoinnin jälkeen kenttä, työtilana se, josta arkistoitiin. *Palauta* pysyy
   näkyvissä kuten nyt.
8. Vieraan suora tulo jaettuun.
9. Ohjekeskustelun aloitus toimii nyt vain osoitteissa `/` ja `/workspaces`, ja
   Selitä-tilan tekstit puhuvat etusivusta. Molemmat pitää muuttaa.

Versio 3 tarvitsisi lisäksi viimeksi avatun muistamisen selaimessa ja päätöksen
siitä, merkitseekö itsestään avautunut keskustelun luetuksi.

## Mitä ylläpitäjä päättää

1. Mihin tullaan: 1, 2 vai 3?
2. Saavatko tilannekatsaukset kadota yhteiseltä sivulta, vai otetaanko ne
   Työtilat-sivulle? Suosittelen, että odottavan rivillä näkyy *Seuraavaksi*.
3. Saako ensimmäinen viesti luoda työtilan `muistiinpanot` kysymättä? Suosittelen
   kyllä.
4. Tuleeko *Lähetä ja jää tähän* heti, myöhemmin vai ei lainkaan? Suosittelen
   myöhemmin.

## Kokeileminen ja video

Sivu aukeaa aamuun. *Seuraava painallus* tekee hetken seuraavan askeleen, ja
kaikkea voi painaa myös itse. Jokaiseen kohtaan pääsee osoitteella
`?v=1&at=uusi&step=2` tai kutsulla, joka valmistuu, kun hetki on ruudulla:

```js
await round.show({v: 1, at: "uusi", step: 2, theme: "dark"});
round.next();                                   // seuraava askel
round.length();                                 // montako askelta hetkessä on
await round.show({at: "aamu", how: "linkki"});  // tilanne hetken sisällä
await round.show({at: "aamu", compare: true});  // nykyinen etusivu
```

- `at`: `aamu`, `uusi`, `odottavat`, `tilanne`, `arkisto`, `eka`, `puhelin`.
- `how`: hetkessä `aamu` `aamu`, `tunti`, `linkki`, `valilehti`, `kone`, ja
  hetkessä `eka` `oma`, `vieras`.
- `step`: montako askelta on jo tehty, 0 on alku. Askeleet ovat `text.ts`:n
  `walkOf`-funktiossa. `phone: true` näyttää minkä tahansa hetken puhelimena.
- Osoitteessa `nyt=1` on vertailu ja `puhelin=1` puhelin.
- Tunnisteet: `#uusi`, `#paikka-<nimi>`, `#muut`, `#laheta-jaa`, `#palauta`,
  `#nayta-odottavat`, `#kirjaudu`, `#eka-viesti`.

## Mikä on tuotannosta

Kuori, palsta, keskustelu, kenttä, kortit, *Aloita tästä*, työtilan toiminnot ja
nykyinen etusivu ovat tuotannon osia. Kentän paikka on kopio kierroksesta
`2026-12-26-ensisilmays-4-tyotila`, reuna ja Työtilat-sivu kierroksesta
`2026-12-26-tyotilat-reunassa-4`. Niiden sisältöön ei ole koskettu, paitsi että
tyhjä Työtilat-sivu tarjoaa ensin viestiä. Tekoälyyn kirjautuminen ja uuden
työtilan sivu ovat lyhennettyjä. Selain, haku ja tilivalikko vain kertovat, mitä
ne tekisivät. Agentin vastaukset ovat valmiita tekstejä, puhelimen näppäimistö on
piirretty, ja ihmiset ja työtilat ovat keksittyjä.

## Rakentaminen ja tarkistus

```sh
round=rounds/2026-12-26-ilman-etusivua-1
cd design-system/prototypes
node build-round.mjs "$round"
export PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright
node check-round.mjs "$round" --out <kuvahakemisto>
node "$round/check-view.mjs" dist/${round#rounds/}/offline.html <toinen hakemisto> light 1280 1 1/6 press
```

`check-view.mjs` tarkistaa yhden version yhdessä teemassa (`light`, `dark`) ja
leveydessä (1280, 900, 760, 390) eristetyssä kehyksessä Habitatin
sisältökäytännöllä. `1/6` on kuudesosa hetkistä. Osat eivät riipu toisistaan,
joten ne ajetaan rinnakkain. `press` painaa lisäksi jokaista näkyvää ohjainta.
