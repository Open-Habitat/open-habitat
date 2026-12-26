# Ensisilmäys 4: oikea työtila kahdestakymmenestä

Issue `first-conversation-hard-to-find`. Kierroksesta 3 on valittu **Heti
kirjoittamaan**: plus avaa uuden keskustelun heti, ja kohdistin on kentässä.
Se ja plussan nappi ovat tässä samat joka suunnassa. Kysymys on, miten
työtilan vaihtaa ennen ensimmäistä viestiä, kun työtiloja on kaksikymmentä,
niistä viisi on tavallisia ja yhdessä ollaan eniten.

Akseli: **miten oikea on käden ulottuvilla.**

## Suunnat

| | 1 Vakiopaikat | 2 Nimestä | 3 Viestissä |
| --- | --- | --- | --- |
| Vaihto | Viisi nappia, aina samoissa kohdissa | Paina isoa nimeä, luettelo aukeaa | Kirjoita `#` ja nimen alku |
| Loput | *Muut 15…* ja nimen alku | Samassa luettelossa | Samassa luettelossa |
| Järjestys | Ei muutu itsestään | Käytön mukaan, tavalliset ensin | Käytön mukaan, tavalliset ensin |
| Kuka päättää viisi | Käyttö ehdottaa, ihminen hyväksyy | Käyttö | Käyttö |
| Uusi tallennettava | Viiden järjestys | Ei mitään | Ei mitään |
| Paras, kun | Vaihdat usein samojen välillä | Haluat vähän ruudulle | Kirjoitat etkä koske hiireen |

### Mitä kukin maksaa

- **1 Vakiopaikat.** Kaksi riviä nappeja joka kerta, myös silloin, kun paikka
  on jo oikea: 172 px kentän yllä, muissa 100 px. Puhelimessa näppäimistön
  kanssa 196 px ja 76 px. Pitkä viesti ja huomautus yhdessä työntävät napit
  siellä vierityksen taakse. Suunta tarvitsee pienen henkilökohtaisen asetuksen ja
  joskus kysymyksen.
- **2 Nimestä.** Yksi painallus enemmän jokaiseen viidestä. Nuoli nimen perässä
  on ainoa vihje siitä, että nimeä voi painaa. Järjestys elää, joten rivi pitää
  lukea joka kerta.
- **3 Viestissä.** Pitää tietää merkki. Se lukee kentässä ja nimen vieressä,
  mutta uusi ihminen ei etsi sitä. Merkki toimii vain ennen ensimmäistä
  viestiä, vaikka `@` ja `/` toimivat aina. Puhelimen näppäimistöllä `#` on
  toisella sivulla, joten siellä painetaan nimeä.

## Mitä ehdotetaan

**Avoinna oleva työtila. Jos mikään ei ole auki, se, jota käytät eniten.**

Keksitty päivä, 20 painallusta: enimmäkseen `kotisivu`, käyntejä neljässä
muussa, välillä etusivulla. `node paiva.mjs` laskee sen uudelleen.

| Sääntö | Oikein | Väärin, kun jatkat samassa työtilassa | Väärin, kun menet etusivulta tavallisimpaan | Muut |
| --- | --- | --- | --- | --- |
| Avoin, muuten viimeisin (kierros 3) | 11 | 0 | 1 | 8 |
| Viimeisin aina | 11 | 0 | 1 | 8 |
| Tavallisin aina | 12 | 3 | 0 | 5 |
| **Avoin, muuten tavallisin** | **12** | **0** | **0** | **8** |

Osumissa ero on pieni, ja päivä on keksitty. Ratkaisevaa on, millainen huti on.
Kun jatkat samaa asiaa, et tarkista paikkaa, joten huti siinä vie viestin
väärään työtilaan. *Tavallisin aina* erehtyy juuri siinä. Valitun säännön hudit
tulevat, kun olet menossa muualle ja ajattelet paikkaa muutenkin.

Hutien jälkeen tavallisin on lähimpänä: suunnassa 1 se on ensimmäinen nappi, ja
suunnissa 2 ja 3 luettelon ensimmäinen rivi. Muualta kotiin pääsee näppäimillä
Alt+N, Alt+N, Enter (suunnassa 3 Alt+N, `#`, Enter).

Kierroksen 3 kolme viimeisintä: vaihto tarvittiin yhdeksän kertaa, ja oikea oli
näkyvissä kuusi. Nappien järjestys oli joka kerta eri.

## Painallukset ja näppäimet

Mukana on plussan oma painallus tai Alt+N.

| | Kierros 3 | 1 | 2 | 3 |
| --- | --- | --- | --- | --- |
| Ehdotettu | 1 | 1 | 1 | 1 |
| Yksi viidestä | 2, tai 3 jos ei ole näkyvissä | **2** | 3 | 3 |
| Yksi viidestätoista | 3 ja etsiminen | 3 ja etsiminen | 3 ja etsiminen | 3 ja etsiminen |
| Uusi työtila | Oma sivunsa | Muut, nimi, painallus | Nimi, nimi, painallus | Nimi, nimi, painallus |
| Näppäimillä: yksi viidestä | Alt+N, Vaihto+Sarkain ja nuolet | Alt+N, Alt+N, numero | Alt+N, Alt+N, nimen alku, Enter | Alt+N, `#`, nimen alku, Enter |
| Näppäimillä: muut | Alt+N, Vaihto+Sarkain, Enter, nimi, Enter | Alt+N, Alt+N, nimen alku, Enter | Sama kuin yllä | Sama kuin yllä |

Alt+N kentässä vie paikan valintaan ja sieltä takaisin. Numeroita ei voi painaa
suoraan kentästä: Alt+numero vaihtaa Linuxin selaimissa välilehteä, ja Macin
suomalaisella näppäimistöllä ⌥2 on `@`. Siksi numerot näkyvät napeissa vasta,
kun Alt+N on vienyt niihin.

## Yhteiset ratkaisut

- **Paikka on kiinni kentässä,** ei sivulla sen yllä. Pitkä teksti, liite tai
  puhelimen näppäimistö ei vie nimeä pois näkyvistä ennen lähetystä. Matalassa
  ikkunassa nimen alla olevat napit väistyvät ensin.
- **Teksti ensin, paikka sitten.** Teksti, liitteet ja kohdistimen paikka
  säilyvät. Nimi välähtää, ja alla lukee *Vaihdettu, oli kotisivu* ja *Kumoa*.
- **Tiedosto työtilasta** (`@yhteystiedot.html`) ei seuraa. Siitä lukee, missä
  se on, ja sen voi poistaa viestistä. Lähettämistä ei estetä.
- **Kun tavat vaihtuvat.** Tavallinen on työtila, jossa on työskennelty kolmena
  päivänä neljän viikon aikana, enintään viisi. Suunnassa 1 uusi tarjoutuu
  vähiten käytetyn kohtaan. *Vaihda* vaihtaa vain sen napin, muut eivät liiku,
  koska kaikki ruudut ovat samanlevyisiä. *Ei nyt* jättää kaiken ennalleen.
  Kukaan ei putoa ennen kuin tilalle on tulija. Luettelossa *Esille* tekee
  saman heti. Suunnissa 2 ja 3 järjestys vaihtuu kysymättä.
- **Samannäköiset nimet.** Kokonainen nimi voittaa: `kotisivu` on ennen nimeä
  `kotisivu-vanha`. Rivillä on myös kuvaus ja milloin työtilaa on käytetty.
- **Pitkät nimet** näkyvät kokonaan isossa nimessä ja luettelossa. Napissa ne
  katkeavat keskeltä, koska ero on usein lopussa.
- **Kirjainkuvakkeet** ovat aina nimen vieressä, eivät koskaan yksin.
- **Etsiminen** löytää `pyörä`-sanalla työtilan `pyoraretki`, kuvauksen sanalla
  sen työtilan, ja sietää puuttuvan kirjaimen.
- **Piilotettu työtila** ei näy luettelossa eikä viidessä. Se löytyy nimen
  alulla, ja rivillä lukee *piilotettu*.
- **Uusi työtila** syntyy samasta luettelosta kirjoittamalla nimen, jota ei
  ole. Ensimmäinen Enter vain valitsee rivin, toinen luo, jottei kirjoitusvirhe
  tee kansiota.
- **Yksi työtila:** paikkaa ei näytetä eikä kysytä. **Neljä:** suunnassa 1
  kaikki ovat nappeina ja viimeisenä *Uusi…*. **Neljäkymmentä:** sama kuin
  kaksikymmentä, luettelo on vain pidempi.
- **Suunnan 3 merkki.** `#` toimii, kun perään tulee kirjain. `#12` ja otsikon
  `# ` ovat tekstiä. Merkintä, jota mikään työtila ei vastaa, jää viestiin. Esc
  jättää merkinnän tekstiksi. Tavallisista sanoista ei päätellä mitään.

## Etusivun kenttä ja ajastus

Kaikki kolme toimivat molemmissa sellaisinaan (hetket 10 ja 11). Ehdotus on
silloin tavallisin. Ero on tilassa: ensimmäinen odottava keskustelu on etusivun
yläreunasta

| | Nyt | 1 | 2 ja 3 |
| --- | --- | --- | --- |
| 1280 px | 187 px | 401 px | 329 px |
| 390 px | 198 px | 486 px | 344 px |

Kierroksessa 3 etusivun kentän suositus ei siirtänyt odottavia lainkaan.
Etusivulle sopii siis suunnan 2 nimi pienempänä, tai paikka vasta, kun kentässä
on tekstiä. Suunta 1 ei sovi sinne sellaisenaan. Ajastuksessa Alt+N vaihtaa
paikkaa vain, kun kohdistin on ajastuksen kentässä. Muualla se aloittaa uuden
keskustelun.

## Puhelin

Näppäimistö ylhäällä (390 × 844) suunnassa 1 näkyvät kaikki viisi ja *Muut*.
Suunnissa 2 ja 3 luettelosta näkyy seitsemän riviä kerralla (matalammassa
puhelimessa viisi), ja loput saa vierittämällä tai kirjoittamalla. Suunnassa 3 näppäimistö ja kohdistin eivät
vaihdu lainkaan. Suunnassa 2 kohdistus käy hakukentässä.

Näppäimistö on piirretty. Oikealla puhelimella ei ole kokeiltu. iPhone nostaa
näppäimistön vain, jos kohdistus tapahtuu itse painalluksessa, joten kentän on
oltava silloin jo olemassa.

## Suositus

**1 Vakiopaikat** uuden keskustelun sivulle.

Se vastaa suoraan siihen, mikä kierroksessa 3 oli vikana: viisi samaa ovat aina
esillä ja aina samassa kohdassa, ja jokainen on kahden painalluksen päässä.
*Muut* on jo suunnan 2 luettelo, joten etusivu ja ajastus saavat saman
luettelon nimestä avattuna ilman nappeja. `#` on hyvä lisä myöhemmin, mutta
yksin se jää löytämättä.

Jos kaksi riviä nappeja tuntuu liialta, 2 on hyvä valinta. Se maksaa yhden
painalluksen vaihtoa kohti eikä tallenna mitään.

## Mitä toteutus vaatii

1. Paikka kentän yhteyteen tyhjässä keskustelussa. Vaihto sulkee tyhjän
   keskustelun ja aloittaa uuden, ja luonnos liitteineen siirtyy.
2. Käyttöpäivät työtilaa kohti neljältä viikolta. Ne luetaan keskustelujen
   ajoista. Arkistoidut on laskettava mukaan, muuten siivoaminen muuttaa
   tavallisia.
3. Vain suunta 1: viiden järjestys henkilökohtaisena asetuksena, sama kaikilla
   laitteilla, ja muisti siitä, mihin on vastattu *Ei nyt*. Poistettu tai
   piilotettu työtila vapauttaa kohtansa. Prototyyppi unohtaa vastauksen, kun
   hetken avaa uudelleen.
4. Yksi luettelo kaikkiin paikkoihin: tavalliset, muut, haku, uusi työtila.
5. Tieto siitä, mihin työtilaan viestissä nimetty `@`-tiedosto kuuluu.
6. Vain suunta 3: `#` kentän omaksi merkiksi `@`:n ja `/`:n rinnalle.
7. Selitystilan ohjeet ja Alt+N:n toinen merkitys kaikilla kielillä.

## Mitä ylläpitäjä päättää

1. Suunta: 1, 2 vai 3.
2. Ehdotetaanko etusivulta tavallisinta eikä viimeisintä? Suosittelen kyllä.
3. Vain suunta 1: saako viiden järjestyksen tallentaa asetukseksi, ja kysytäänkö
   ennen vaihtoa? Suosittelen molempiin kyllä.

## Kokeileminen ja video

Yläpalkissa ovat yksitoista hetkeä, *Kirjoita puolestani*, *Alusta*, työtilojen
määrä, *Puhelimena* ja *Yö*. Sivu aukeaa ensimmäiseen hetkeen, plus painettuna.

Jokaiseen suuntaan ja hetkeen pääsee osoitteella tai kutsulla:

- `?v=1&m=5&at=vaihdettu&n=40&puhelin=1&theme=dark`
- `round4.show({v: 1, m: 5, at: "vaihdettu", n: 40, phone: true})` sivulla, myös
  eristetyssä kehyksessä. Hetki alkaa aina alusta.

`v` on suunta 1–3. `m` on hetki: 1 Samaan, 2 Muualta tavalliseen, 3 Yhteen
viidestä, 4 Harvinaiseen, 5 Teksti ensin, 6 Tavat vaihtuvat, 7 Neljä työtilaa,
8 Yksi, 9 Puhelin, 10 Etusivun kenttä, 11 Ajastus. `n` on 1, 4, 20 tai 40.
`at` on tila:

- `painettu`: plus on juuri painettu (oletus)
- `ennen`: plussaa ei ole vielä painettu (hetkissä 1–9)
- `auki`: valinta on auki tai kohdistettuna
- `teksti`: hetken viesti on kirjoitettu
- `vaihdettu`: viesti on kirjoitettu ja paikka vaihdettu sen jälkeen

Painikkeiden tunnisteet: `#uusi`, `#paikka-<nimi>`, `#muut`, `#nimi`,
`#rivi-<nimi>`, `#hae`, `#luo`, `#kumoa`, `#ota`, `#ei`.

Sivupalkki, kortit, keskustelu ja viestikenttä ovat tuotannon komponentteja.
Agentin vastaukset ovat valmiita tekstejä. Oma selain, haku ja *Lisää…* vain
kertovat, mitä aukeaisi. Ihmiset ja työtilat ovat keksittyjä.

```sh
node design-system/prototypes/build-round.mjs rounds/2026-12-26-ensisilmays-4-tyotila
node design-system/prototypes/check-round.mjs rounds/2026-12-26-ensisilmays-4-tyotila --out <kuvahakemisto>
node design-system/prototypes/rounds/2026-12-26-ensisilmays-4-tyotila/paiva.mjs
```
