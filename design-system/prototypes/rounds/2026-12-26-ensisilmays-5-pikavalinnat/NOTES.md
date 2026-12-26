# Ensisilmäys 5: kuka valitsee napit ja oletuksen

Issue `first-conversation-hard-to-find`. Kierroksesta 4 on valittu
**Vakiopaikat** ja sen lisäksi `#` viestin alussa. Ne ovat samat joka suunnassa.
Alussa napit ovat aina eniten käytetyt, joten kenenkään ei ole pakko valita
mitään.

Akseli: **missä ihminen sanoo sanansa.**

## Suunnat

| | 1 Napeista | 2 Omassa listassa | 3 Työtilasta |
| --- | --- | --- | --- |
| Missä | Napin oma valikko (⋮) | *Muokkaa* avaa listan nappien päälle | Työtilan sivu: *Pikavalinnoissa* ja *Oletus* |
| Käyttö | Täyttää napit, joita et pidä paikallaan | Täyttää vain, kunnes muokkaat | Täyttää ne, joissa lukee *Käytön mukaan* |
| Oletus | Merkitään, nappi ei siirry | Listan ensimmäinen | Kytkin, ja nappi siirtyy ensimmäiseksi |
| Järjestys | *Vaihda tähän toinen…* | Vetämällä tai nuolilla | Ei voi valita |
| Montako | Viisi, jos käytettyjä on niin monta | 1–5, loput ensimmäisinä kohdassa *Muut* | Viisi, jos käytettyjä on niin monta |
| Muistetaan | Paikat, pidetyt, pois otetut, oletus | Yksi lista ja vastatut tarjoukset | Sama kuin 1 |

### Mitä kukin maksaa

- **1 Napeista.** Joka napissa on toinen, pieni painike. Kapeassa paneelissa ja
  puhelimessa se vie nimeltä tilaa, joten pitkät nimet katkeavat aiemmin. Kaikki
  viisi näkee kerralla, mutta muuttaa vain yhden kerrallaan.
- **2 Omassa listassa.** Lista vanhenee: ensimmäisen muutoksen jälkeen käyttö ei
  enää vaihda mitään. Uudesta tavallisesta on siksi kysyttävä (*Lisää* / *Ei*),
  ja vastaus on muistettava. Joka muutos vie yhden tai kaksi painallusta enemmän.
- **3 Työtilasta.** Valinta tehdään muualla kuin tarve syntyy. Uuden keskustelun
  sivulta lähdetään pois, ja teksti jää kesken odottamaan. Mikään paikka ei näytä
  kaikkia valintoja yhdessä.

### Painallukset

Uuden keskustelun sivulta siihen, että muutos on tehty ja kenttä taas valmis.
`check-view.mjs … tasks` painaa ja laskee ne.

| | 1 | 2 | 3 |
| --- | --- | --- | --- |
| Toinen oletukseksi | 2 | 3 | 4 |
| Harvinainen mukaan | 2 | 4 | 4 |
| Yksi pois | 2 | 3 | 4 |
| Takaisin käytetyimpiin | 2 | 3 | 2 |

Harvinaisen nimen kirjoittaminen hakuun ei ole luvuissa.

## Mitä oletus tarkoittaa

**Oletus on ehdotus silloin, kun mikään työtila ei ole auki.** Etusivulla,
Ajastuksissa ja Asetuksissa se voittaa. Työtilassa ja sen keskustelussa voittaa
se työtila. Sivulla lukee aina syy: *oletuksesi*, *käytät tätä eniten* tai *olit
juuri täällä*.

Yksi valinta riittää. Kierroksen 4 keksityssä päivässä sääntö ”aina sama” vei
kolme jatkoviestiä kahdestakymmenestä väärään työtilaan, ja juuri niissä kukaan
ei tarkista paikkaa. Siksi sille ei ole omaa kytkintä.

Pelkkä sana *Oletus* luetaan helposti ”aina”. Siksi sen vieressä on joka
paikassa sama lause: *kun mikään työtila ei ole auki*. Oletuksen vaihtaminen ei
siirrä viestiä, jota juuri kirjoitat.

Rinnakkainen kierros `2026-12-26-ilman-etusivua-1` kysyy, tarvitaanko etusivua.
Jos ei, oletus on se työtila, johon uusi keskustelu avautuu Habitatiin tultaessa,
ja sääntö pysyy samana. Etusivun kentän sijasta samat pikavalinnat ovat silloin
Työtilat-sivulla.

## `#` viestin alussa

**Vain alussa, kuten ylläpitäjä sanoi. Mikään ei puhu sitä vastaan.** Keskellä
viestiä `#` on usein tekstiä: `#header`, `#fff`, `#12`. Kierroksen 4 ”missä
tahansa” olisi avannut niistä luettelon. Myös alussa `# Otsikko` ja `#12` ovat
tekstiä.

- `#ta` ja Enter vaihtaa paikan, ja merkintä katoaa viestistä. Kokonainen nimi
  ja välilyönti tekee saman.
- Jos viesti on jo kirjoitettu, `#` toimii, kun kohdistin on viestin alussa. Alt+N
  toimii mistä kohdasta tahansa.
- Pelkkä `#` näyttää pikavalinnat ensin. Esc jättää merkinnän tekstiksi.
- Keskustelun alettua `#` on tekstiä.

## Käyttö ja valinta yhdessä (1 ja 3)

- **Kysymystä ei enää tarvita.** Napin, jonka ei pidä vaihtua, voi pitää. Muut
  vaihtuvat itse, ja sivu kertoo sen kerran: *X tuli nappeihin, koska käytät sitä
  nyt usein. Y on kohdassa Muut.* Vieressä on *Palauta entinen*.
- **Nappi vaihtuu harvoin.** Uusi tarvitsee kolme käyttöpäivää neljässä viikossa,
  ja väistyvällä niitä on oltava alle kolme. Uusi tulee samaan kohtaan, eivätkä
  muut liiku.
- **Pidetty, jota ei käytetä,** pysyy. Siitä ei huomauteta. Valikossa lukee,
  milloin sitä on käytetty.
- **Kuudes yleistyy.** Kun mitään ei pidetä tai osa pidetään, se tulee väsyneimmän
  vapaan tilalle. Kun kaikki viisi pidetään, mikään ei muutu, ja se on
  ensimmäisenä kohdassa *Muut*. Jos sen tuo silti nappeihin, ihminen sanoo, minkä
  kohdalle.
- **Pois otettu** ei palaa itsestään, vaikka sitä käytettäisiin.
- **Oletus on aina pidetty.** Kun sen päästää irti, oletuskin poistuu.

## Muut ratkaisut

- **Montako:** enintään viisi, koska silloin rivejä on kaksi ja numeronäppäimet
  riittävät. Puhelimessa rivejä on kolme. Yhdellä tai kahdella napilla rivejä on
  yksi. Kun suunnan 2 listalla on kuusi, kuudes on viivan alla.
- **Järjestys:** suunnassa 1 oletus ei siirry ensimmäiseksi, koska käsi muistaa
  paikat. Suunnissa 2 ja 3 oletus ja ensimmäinen vaihtavat paikkaa, joten vain
  kaksi nappia liikkuu.
- **Kumoaminen:** jokaisen muutoksen vieressä on *Kumoa*. *Palauta käytetyimmät*
  on yksi painallus napin valikossa (1), listassa (2) tai kohdassa *Muut* ja
  työtilan sivulla (3).
- **Piilotettu tai roskakorissa:** paikka täyttyy käytön mukaan, suunnassa 2
  lista lyhenee. Sivulla lukee, mitä tapahtui ja mikä on ehdotus nyt. *Näytä taas*
  tai *Palauta* tuo valinnan entiselleen.
- **Näyttönimi vaihtuu:** nappi näyttää uuden nimen, valinta säilyy.
- **Kansio puuttuu:** sama kuin roskakorissa, mutta ilman painiketta. Kansion
  nimen muuttaminen levyllä näyttää samalta, koska työtilan tunniste tehdään
  kansion nimestä. Valinta on silloin tehtävä uudelleen.
- **Ensimmäiset päivät:** nappeja on niin monta kuin on käytettyjä työtiloja.
  Uudet tulevat loppuun. Kun mitään ei ole käytetty, ehdotus on ensimmäinen nimen
  mukaan, mikä on arvaus.
- **Neljä työtilaa:** kaikki ovat nappeina. **Yksi:** paikkaa ei näytetä eikä
  valita.
- **Muualla:** samat ovat samassa järjestyksessä ensimmäisinä etusivun kentän,
  ajastuksen ja Työtilat-luettelon alussa. Ajastus alkaa oletuksesta.
- **Sama joka koneella:** valinta on ihmisen asetus palvelimella, ei selaimen.
- **Näppäimillä:** Alt+N, Alt+N ja numero kuten ennen. Suunnassa 1 Sarkain vie
  napista sen valikkoon. Suunnassa 2 nuolet siirtävät riviä. Oikea painike avaa
  suunnan 1 valikon myös, mutta se on vain lisätie.
- **Ruudunlukijalle** napin nimi on ”talous, oletus” ja valikon ”talous: oletus,
  pysyy tässä. Muuta”. Muutokset kerrotaan ääneen.

## Suositus

**1 Napeista.** Se on lyhin joka muutoksessa. Muutos tehdään siinä, missä sen
tarve huomataan. Käyttö auttaa edelleen niissä napeissa, joista ihminen ei ole
sanonut mitään, joten valinta ei vanhene kokonaan.

2 on hyvä, jos halutaan sama tapa kuin mallien listassa tai jos mikään ei saa
muuttua itsestään. Sen tallennus on yksinkertaisin: yksi järjestetty lista.
3 ei yksin riitä, mutta sen kaksi riviä sopivat myöhemmin työtilan sivulle
suunnan 1 rinnalle, koska ne muuttavat samaa tietoa.

## Mitä toteutus vaatii, kierrokset 3–5 yhtenä listana

1. **Plus** sivupalkkiin ja puhelimen yläkulmaan, ja Alt+N. *Uusi työtila*
   -kuvakkeen tilalle sana.
2. **Paikka kentän yhteyteen** tyhjässä keskustelussa: iso nimi, syy, viisi
   nappia ja *Muut*. Vaihto sulkee tyhjän keskustelun ja aloittaa uuden, ja teksti
   liitteineen siirtyy. Tyhjä keskustelu suljetaan myös, kun siitä lähtee.
3. **Kesken jäänyt teksti** selaimeen luonnokseksi, jonka plus löytää. Agenttia
   ei pidetä sen takia käynnissä.
4. **Käyttöpäivät** työtilaa kohti neljältä viikolta keskustelujen ajoista,
   arkistoidut mukaan lukien. Säännöt: kolme päivää, väistyminen, eniten käytetty.
   Ne lasketaan daemonissa, jotta joka selain näyttää samat napit.
5. **Ihmisen valinta** tilin asetuksiin (`account-preferences`,
   `preferences.json`), jossa on jo mallin valinta työtilaa kohti. Uutta
   tallennuspaikkaa ei tarvita. Suunta 1: viiden paikat, pidetyt, pois otetut ja
   oletus. Työtilat tunnisteina, ja puuttuva tunniste säilyy.
6. **Napin valikko** (suunta 1) ja muutoksen rivi, jossa on *Kumoa*.
7. **Yksi luettelo** kaikkialle: pikavalinnat, usein käytetyt, muut, haku, uusi
   työtila. Etusivun kenttä ja ajastus avaavat sen nimestä.
8. **`#`** viestin alkuun kentän omaksi merkiksi `@`:n ja `/`:n rinnalle, vain
   ennen ensimmäistä viestiä.
9. **`@`-tiedoston työtila**, jotta väärästä paikasta voi huomauttaa.
10. **Selitystilan ohjeet** ja Alt+N:n toinen merkitys kaikilla kielillä.

## Mitä ylläpitäjä päättää

1. Suunta: 1, 2 vai 3. Suosittelen: 1.
2. Käykö, että oletus koskee vain sitä, kun mikään työtila ei ole auki?
   Suosittelen: kyllä.
3. Saako käyttö vaihtaa napin, jota ei pidetä, kysymättä, kun siitä kerrotaan?
   Suosittelen: kyllä. Kierroksella 4 ehdotin kysymistä, mutta silloin nappia ei
   voinut pitää.

## Kokeileminen ja video

Yläpalkissa ovat hetket, hetken tapaukset, *Kirjoita puolestani*, *Alusta*,
työtilojen määrä, *Puhelimena* ja *Yö*. Jokaiseen pääsee osoitteella tai
kutsulla, myös eristetyssä kehyksessä. Hetki alkaa aina alusta.

- `?v=1&m=5&s=3&at=auki&n=40&puhelin=1&theme=dark`
- `round5.show({v: 1, m: 5, s: 3, at: "auki", n: 40, phone: true})`
- `round5.moments` luettelee hetket ja niiden tapaukset.

`v` on suunta 1–3, `s` hetken tapaus ja `n` 1, 4, 20 tai 40. `m` on hetki:

1. Ei valintoja
2. Toinen oletukseksi
3. Harvinainen mukaan
4. Yksi pois
5. Kuudes yleistyy: 1 ei valintoja, 2 kolme valittu, 3 kaikki viisi
6. `#` viestin alussa: 1 alussa, 2 keskellä, 3 alkuun jälkikäteen
7. Mistä painat: 1 etusivulta, 2 työtilasta. Alkaa ennen plussan painamista.
8. Valittu katoaa: 1 piilotettiin, 2 uusi nimi, 3 roskakori, 4 kansio puuttuu
9. Neljä työtilaa
10. Puhelin
11. Muualla: 1 etusivun kenttä, 2 ajastus
12. Ensimmäiset päivät

`at` on tila: `painettu` (plus on painettu, oletus), `ennen` (ei vielä painettu),
`auki` (valikko, lista tai työtilan sivu on auki; muissa hetkissä kuin 2–4, 9 ja
10 työtilan valinta), `teksti` (viesti on kirjoitettu) ja `tehty` (hetken muutos
on tehty, tai muissa hetkissä viesti on kirjoitettu ja paikka vaihdettu).

Tunnisteet: `#uusi`, `#paikka-<nimi>`, `#muut`, `#rivi-<nimi>`,
`#esille-<nimi>`, `#told-kumoa`, `#news-back`, `#fate-back`. Suunta 1:
`#valikko-<nimi>`, `#pida`, `#oletus`, `#vaihda`, `#pois`, `#palauta`. Suunta 2:
`#muokkaa`, `#lisaa`, `#oletus-<nimi>`, `#pois-<nimi>`, `#palauta`, `#valmis`,
`#offer-add`. Suunta 3: `#asetukset`, `#tapa-always`, `#tapa-use`,
`#tapa-never`, `#oletus`, `#palauta`.

Sivupalkki, kortit, keskustelu ja viestikenttä ovat tuotannon komponentteja.
Työtilan asetukset, valikko, lista ja puhelimen näppäimistö ovat kierroksen omia.
Näyttönimen vaihto, haku ja oma selain vain kertovat, mitä aukeaisi. Sisältö on
keksittyä eikä mikään tallennu.

```sh
round=rounds/2026-12-26-ensisilmays-5-pikavalinnat
cd design-system/prototypes
node build-round.mjs "$round"
export PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright
node check-round.mjs "$round" --out <kuvahakemisto>
node "$round/check-view.mjs" dist/${round#rounds/}/offline.html <toinen hakemisto> light 1280 1 tasks
```

`check-view.mjs` avaa sivun Habitatin sisältökäytännöllä eristetyssä kehyksessä.
Osat (`shots`, `tasks`, `press 1`–`9`) ovat toisistaan riippumattomia, joten ne
ajetaan rinnakkain.
