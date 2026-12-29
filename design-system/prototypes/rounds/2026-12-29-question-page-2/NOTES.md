# Kysymyksen oma sivu leveässä paneelissa · kierros 2

Kaksi valintaa, jotka tehdään erikseen.

**Sivu** (valitsin 1–3):

1. **Yksi palsta**: teksti, vastaukset ja kenttä ovat allekkain samassa, enintään 600 px leveässä palstassa.
2. **Kaksi puolta**: leveässä paneelissa teksti on vasemmalla ja vastaaminen oikealla näkyvissä koko ajan. Kapeassa sama kuin 1.
3. **Vastaukset alhaalla**: vastaukset ovat kiinni paneelin alareunassa, ja teksti vierii niiden yllä.

**Kenttä** (yläpalkin *Kenttä*, toimii joka suunnassa):

1. **Sama kenttä**: keskustelun viestikenttä sellaisenaan.
2. **Sama kirjoittaminen**: sanelu, liitteet, taidot, tiedostot ja kasvu, mutta ei agentin ohjausta.
3. **Kevyt**: yksi rivi ja mikrofoni, joka aukeaa kakkoseksi, kun sitä käyttää.

**Suositus: sivu 2 Kaksi puolta, kenttä 2 Sama kirjoittaminen.** Kysymykset
Jarille ovat alempana.

Kierros issuelle `open-question-card-look`. Kierroksesta 1 jäävät voimaan
*Yksi lista*, kevyet linkit ja siirtymä vastauksen jälkeen. **Akseli: mikä pitää
sivun koossa leveänä, ja missä vastataan.**

## Sivu

| | 1 Yksi palsta | 2 Kaksi puolta | 3 Vastaukset alhaalla |
| --- | --- | --- | --- |
| Pitkä selitys | Vastaukset ovat sen alla, vierityksen takana | Vastaukset näkyvät lukiessa | Vastaukset näkyvät lukiessa |
| Leveän paneelin tila | Oikea puoli jää tyhjäksi | Käytössä | Oikea puoli jää tyhjäksi |
| Pitkä selvennysketju | Vanhat taittuvat yhdeksi riviksi, uusin on auki | Jokainen on rivi, uusin auki | Kaikki auki kuin keskustelu |
| Näkymän linkki | Otsikon alla | Otsikon alla | Yläpalkissa, aina näkyvissä |
| Lyhyt kysymys | Tiivis | Kaksi lyhyttä palstaa, silmä käy sivulla | Tyhjää kysymyksen ja vastausten välissä |
| Puhelin | Kuten kortti | Sama kuin 1 | Viisi vastausta vie yli puolet ruudusta, ja kirjoittaessa kysymyksestä näkyy pari riviä |
| Milloin oikea | Paneeli on yleensä kapea | Selitys luetaan ja siihen verrataan vastauksia | Vastaaminen on tärkeämpää kuin lukeminen |
| Hinta | Leveys ei auta mitään, ja vastaamaan vieritetään | Kaksi asettelua. Teksti kapenee 489 px:iin, kun paneeli on 900 px | Kaksi vieritettävää aluetta, joiden korkeudet riippuvat näppäimistöstä ja kentästä |

### Suositus: 2 Kaksi puolta

Sivu avataan, kun kortin teksti ei riitä, joten selitys on tavallisesti pitkä.
Silloin 1 vie vastaukset ruudun ulkopuolelle ja jättää kolmanneksen paneelista
tyhjäksi. 2 on ainoa, joka saa levennyksestä jotain: selityksen ja vastaukset
yhtä aikaa. Kapeassa paneelissa ja puhelimessa se on täsmälleen 1, joten lisää
on vain yksi leveysraja. 3 ratkaisee saman, mutta sen hinta maksetaan
puhelimessa, missä tilaa on vähiten.

Jos kaksi asettelua tuntuu liialta, 1 on turvallinen valinta, ja 2 voidaan lisätä
sen päälle myöhemmin purkamatta mitään.

### Leveydet

Samaan ryhmään kuuluvilla on sama vasen ja oikea reuna. `check-view.mjs` mittaa
ne kaikissa suunnissa ja kentissä. Luvut ovat leveyksiä pikseleinä.

| Paneeli | Nykyinen: teksti / vastaukset / kenttä | 1 ja 3: kaikki | 2: teksti + vastaukset ja kenttä |
| --- | --- | --- | --- |
| 390 | 357 / 357 / 357 | 357 | 357, allekkain |
| 420 | 387 / 387 / 387 | 387 | 387, allekkain |
| 600 | 567 / 567 / 567 | 567 | 567, allekkain |
| 900 | 867 / 867 / **672** | 600 | 489 + 347 |
| 1200 | 1167 / 1167 / **672** | 600 | 600 + 360 |

Nykyinen näyttää virheen: kenttä on lyhyempi kuin sen yllä oleva lista ja alla
oleva nappi. Selvennyskenttä kuuluu tekstiin ja saa tekstin reunat; oma vastaus
kuuluu vastauksiin ja saa niiden. *Lähetä vastaus* on sanansa mittainen kentän
oikeassa alakulmassa, ei koko rivin levyinen.

Suunnan 2 raja on 760 px paneelia, ei ikkunaa. Vastausten palsta on 300–360 px.

### Sama kaikissa suunnissa

- **Ennen kirjoittamista** *Lähetä vastaus* on vaimea ja estetty, sen jälkeen
  sivun ainoa täysi nappi. *Kysy* ei ole koskaan täysi.
- **Selvennys ja vastaus eivät sekoitu.** Selvennys on tekstin alla, vastaus
  listan viimeinen rivi, ja vain toinen on auki. Kentän alla lukee aina, sulkeeko
  lähetys kysymyksen.
- **Kysymysmerkkiin päättyvä oma vastaus** ei lähde heti, vaan sivu kysyy, oliko
  se kysymys agentille. Molemmat jatkot ovat yhden painalluksen päässä.
- **Rivin painaminen, kun oma vastaus on kesken**, vastaa rivillä. Oma teksti jää
  näkyviin ja sen voi siirtää viestikenttään. Sama, kun kysymys perutaan.
- **Vastauksen jälkeen** siirtymä näkyy, ja noin sekunnin päästä palataan
  listaan.
- **Saapuva selvennys ei liikuta vastauksia** sormen tai osoittimen alla.
- **Takaisin** vie kevyt linkki *Lista*. Esc kentässä sulkee kentän, ei paneelia.

## Kenttä

Nykyisestä keskustelun kentästä luettu, mitä siinä on. *Muuttuu* kertoo, miten.

| Toiminto tai käytös | 1 Sama kenttä | 2 Sama kirjoittaminen | 3 Kevyt | Miksi 2:ssa näin |
| --- | --- | --- | --- | --- |
| Sanelu, myös pikanäppäin ja pito | kyllä | kyllä | kyllä, jo suljettuna | Vastaaminen puhumalla on puhelimessa nopein |
| *Liitä*, liittäminen leikepöydältä, pudotus, etenemä, poisto ja esikatselu | kyllä | kyllä | kun auki | Kuva on usein koko vastaus |
| Tiedosto `@`, puu, haku, esikatselu, Ctrl/⌘+P | kyllä | kyllä | kun auki | Tiedosto täsmentää vastausta |
| Taidot `/`-listassa | kyllä | muuttuu: maininta kursorin kohtaan | kuten 2 | Vastaus ei käynnistä mitään |
| Komennot, pohjat, `/compact`, `/new` | kyllä, mutta menevät keskusteluun | ei | ei | Kysymys jäisi auki, vaikka näytti vastatulta |
| `!` ja `!!`, komento työtilassa | kyllä, mutta ei vastaa | ei | ei | Sama syy |
| Kasvu tekstin mukana, vieritys rajan jälkeen | kyllä | kyllä | kyllä | Pitkä vastaus on luettavissa |
| Enter | lähettää | muuttuu: vaihtaa riviä | kuten 2 | Lähetys sulkee kysymyksen lopullisesti |
| Ctrl/⌘+Enter | lähettää | lähettää | lähettää | Näppäimistöllä on yhä lähetys |
| Lähetysnuoli | kyllä | muuttuu: *Lähetä vastaus* | kuten 2 | Sana kertoo, mihin teksti menee |
| Ohjaa / Jonoon, Alt+Enter | kyllä | ei | ei | Vastaus ei ole vuoron ohjausta |
| *Pysäytä agentti* | kyllä | ei | ei | Ei kuulu kysymykseen |
| Esc | pysäyttää agentin | muuttuu: sulkee kentän | kuten 2 | Kentästä poistuminen ei saa pysäyttää työtä |
| Mallin valinta | ei | ei | ei | On keskustelun otsikossa, kentässä vain ennen ensimmäistä viestiä |
| Jonokortti ja jonon palautus | ei | ei | ei | Kuuluu keskustelun kenttään |
| Tavoitteet ja valmis ehdotus | ei | ei | ei | Kysymys on ehdotus |
| Edelliset viestit nuolella ylös tyhjässä kentässä | ei | ei | ei | Vanha viesti ei vastaa tähän |
| Lainattu viesti, sivukysymys | ei | ei | ei | Sivu kertoo jo, mihin vastataan |
| 16 px teksti kosketusnäytöllä | kyllä | kyllä | kyllä | Muuten puhelin suurentaa sivun |
| Luonnos säilyy | kyllä | kyllä | kyllä | Kuten nyt |

Kentässä 1 kohdat "ei" ovat asioita, joita kierros ei anna kentälle, koska ne
kuuluvat keskustelun tilaan eivätkä kirjoittamiseen.

| | 1 Sama kenttä | 2 Sama kirjoittaminen | 3 Kevyt |
| --- | --- | --- | --- |
| Milloin oikea | Kentän pitää olla kaikkialla täsmälleen sama | Omia vastauksia kirjoitetaan ja sanellaan usein | Valmis vastaus riittää yleensä |
| Hinta | Kolme tapaa tehdä muuta kuin vastata: Enter kesken, Esc, komento | Kentästä on kaksi muotoa opittavana | Liitteet ja taidot ovat piilossa, ja kenttä vaihtaa korkeutta |

### Suositus: 2 Sama kirjoittaminen

Kaikki, millä teksti syntyy, on samalla paikalla kuin keskustelussa. Pois jää
vain se, mikä ohjaa agenttia. 1 ei ole lähempänä tuttua, vaan vaarallisempi:
samannäköinen kenttä, jossa Esc pysäyttää työn ja komento jättää kysymyksen auki.
3 säästää yhden painalluksen, mutta piilottaa napit, joiden puuttumisesta palaute
tuli. Suunnan 2 oikealla puolella on tilaa näyttää ne.

### Mitä kentästä ratkaistiin

- **Komento tai taito vastauksessa ei aja mitään**, ei alussa eikä keskellä.
  Vastaus lähtee kysymyksen tunnisteen kanssa, joten agentti saa taidon nimen
  tekstinä ja voi käyttää sitä. Siksi listassa on vain taitoja ja sen otsikko on
  *Mainitse taito vastauksessa*.
- **Liite kulkee vastauksen tekstissä** kuten viestissä. Se säilyy luonnoksessa
  ja siirtyy viestikenttään tekstin mukana.
- **Selvennyskenttä** on sama ilman taitoja ja tiedostoja: sanelu, liite, Enter
  lähettää. Lähetys ei sulje mitään, joten Enter saa lähettää.
- **Puhelimen näppäimistö**: Enter vaihtaa riviä. Lähetysnappi on kentän
  alarivillä, joka pysyy näkyvissä, kun kenttä vieritetään esiin.
- **Vain yksi täysi kenttä.** Kun sivun kenttä on auki, keskustelun kenttä
  kutistuu riviksi *Kirjoita viesti*, joka vie takaisin siihen. Syy ei ole vain
  ulkonäkö: pudotettu tiedosto ja sanelun pikanäppäin menisivät molempiin.
- **Mihin teksti menee**, näkyy kolmesta: kenttä on vastauslistan sisällä, napissa
  lukee *Lähetä vastaus* ja alla *Vastaus sulkee kysymyksen*.

## Kysymykset Jarille

1. Mikä sivu? (Suositus 2.)
2. Mikä kenttä? (Suositus 2.)

## Mitä toteutus tarvitsee

Yhden workerin työ, kun rakenteilla oleva kortti on mainissa. Palvelin muuttuu
yhdestä kohdasta; sopimus ja agentin työkalu eivät.

**Sivu**, `OpenQuestions.tsx` ja `.css`:

1. Sivulle `container: … / inline-size` ja yksi raja 760 px. Alle sen yksi palsta,
   `max-width: 600px`, vasempaan reunaan. Yli sen
   `minmax(0, 600px) clamp(300px, 40%, 360px)`, väli 32 px, vastaukset `sticky`.
   DOM-järjestys on aina teksti, selvennykset, vastaukset.
2. Kentän `max-width` pois. Kenttä on `QuestionChoices`-pinnan viimeinen rivi,
   ei erillinen lohko. Leveä *Lähetä vastaus* pois.
3. `OwnAnswer` toimii sivulla avaajana (`aria-expanded`) ja kortissa linkkinä
   sivulle kuten nyt.
4. Vastauksen jälkeen sivu odottaa siirtymän ja noin sekunnin ennen listaa.
5. Kesken jäänyt oma teksti, kun rivi painetaan tai kysymys perutaan: näytetään
   ja *Siirrä viestikenttään* lisää sen keskustelun luonnokseen.
6. Selvennykset: jokainen `<details>`, uusin auki. Vastausten paikka säilyy, kun
   selvennys saapuu.
7. Kysymysmerkin tarkistus ennen lähetystä.

**Kenttä**, `Composer.tsx`. Komponenttia ei tarvitse purkaa: samaa käytetään jo
toisena kenttänä työtilan kuvakkeen ehdotuksissa, ja kun ohjauksen propseja ei
anneta, ohjaus puuttuu. Kierroksen kentät ovat tuotannon `Composer`. Siihen
tarvitaan:

8. Propsi, jolla Enter vaihtaa riviä ja Ctrl/⌘+Enter lähettää.
9. Propsi sanalliselle lähetysnapille nuolen tilalle. Se lopettaa ensin sanelun
   kuten nuoli.
10. Mainintatila `sources`iin: vain taidot, lisäys aina kursorin kohtaan, oma
    otsikko ja napin nimi *Taidot*.
11. Taitolistan kaksi palstaa oman leveyden mukaan. Nyt raja on ikkunan leveys,
    ja 350 px kentässä kuvaukset ahtautuvat.
12. Keskustelun `Composer` piiloon (`hidden`), kun sivun kenttä on auki. Piilossa
    se jo luopuu pudotuksista ja pikanäppäimistä. Tilalle rivi *Kirjoita viesti*.

**Palvelin**, `internal/daemon/conversation_linux.go`:

13. Vastaus, joka alkaa `/`-merkillä, hylätään nyt virheenä
    `invalid_request`. Avoimen kysymyksen vastauksessa se pitää sallia: daemon
    lisää tunnisteen tekstin eteen, joten komentoa ei synny. Ilman tätä taidolla
    alkava vastaus ei lähde.

Uudet tekstit kaikilla kielillä: kentän vihjeet, *Mainitse taito vastauksessa*,
*Taidot*, kysymysmerkin tarkistus, *Siirrä viestikenttään*, *Oma tekstisi jäi
lähettämättä*, *Kirjoita viesti*.

Suunta 1 on sama ilman kohdan 1 rajaa. Suunta 3 tarvitsee lisäksi kiinteän
alapalkin, sen korkeusrajat ja ratkaisun puhelimen näppäimistölle. Kenttä 1
tarvitsee vain kohdat 12 ja 13, kenttä 3 kohtien 8–13 lisäksi avautuvan rivin.

### Mitä tämä muuttaa siinä, mitä nyt rakennetaan

- **Rivien pinoaminen.** Merkkirajat 13 ja 44 pinoavat kuvan viisi vastausta
  myös 600 px leveässä listassa, missä ne mahtuvat yhdelle riville. Kierros
  mittaa, mahtuvatko kaikki. Sivulla lista on silloin puolet matalampi. Kortin
  voi jättää ennalleen.
- **`max-width: 600px`** on jo kortilla. Sama raja sivulle.
- **Oma vastaus sivulla** siirtyy listan sisään.
- Rivit, linkit, siirtymä ja vastattu tila pysyvät.

## Mitä voi kokeilla

Sivu avautuu suuntaan 1 kuvan tapauksella 900 px leveässä paneelissa. *Tilanne*
vaihtaa tapauksen, *Paneelin leveys* leveyden, ja paneelin reunaa voi vetää.
Jos paneeli ei mahdu ikkunaan, kuva pienennetään, ja yläpalkki kertoo prosentin.
Se kertoo myös tekstin, vastausten ja kentän leveydet. *Nykyinen* näyttää saman
tuotannon nykyisellä komponentilla. *Selvennys saapuu* vastaa odottavaan
selvennykseen. *Liitä kuva* liittää keksityn kuvan.

Alle 480 px ikkunassa paneeli on puhelimen levyinen eikä leveyttä valita.
Pienennetyssä kuvassa vastaukset pinoutuvat hieman aiemmin, koska kapean ikkunan
kirjasinkoko on suurempi. Näkymät eivät aukea, sanelu on valmis lause eikä
mikään lähde verkkoon.

## Osoitteet videota ja tarkistusta varten

Sivu avautuu tilaan myös osoitteesta:
`?v=2&f=2&at=lists&w=900&theme=dark&now=1&page=0`.

```js
await window.questions.show({
  v: 2,          // sivu: 1 Yksi palsta, 2 Kaksi puolta, 3 Vastaukset alhaalla
  f: 2,          // kenttä: 1 Sama kenttä, 2 Sama kirjoittaminen, 3 Kevyt
  at: "lists",   // tilanne, ks. alla
  w: 900,        // paneelin leveys: 390, 420, 600, 900, 1200 tai muu luku
  theme: "dark", // "light" tai "dark"
  now: false,    // true: nykyinen sivu
  page: true,    // false: lista
  own: "teksti", // oma vastaus auki tällä tekstillä
  ask: "teksti", // tai selvennys auki tällä tekstillä
  scroll: "end", // "end" tai "answers"
});
window.questions.reply();        // odottava selvennys saa vastauksen
await window.questions.attach(); // kuva auki olevaan kenttään
window.questions.edges();        // vasen ja oikea reuna ryhmittäin
```

Kutsu aloittaa tilanteen aina alusta. Tilanteet:

- `picture` kuten kuvassa, `lists` pitkä luettelo ja oma kesken, `short` ei
  selitystä, `two` kaksi vastausta, `long` pitkät vastaukset, `own` vain omin
  sanoin
- `draft` oma kesken, `left` oma kesken ja rivi painettu, `thread` pitkä ketju ja
  yksi matkalla, `changed` suositus muuttui, `withdrawn` peruttu, `answered`
  vastattu
- kenttä: `dictate` sanelu, `attach` kuva, `slash` taitolista, `files`
  tiedostolista, `mention` taito mainittu, `writing` pitkä teksti

Kentän jakso videoon: `{ v: 2, at: "slash", w: 900 }` arvoilla `f: 1`, `2` ja `3`,
sitten `{ v: 2, f: 2, at: "dictate" }` ja `{ v: 2, f: 2, at: "attach" }`. Kevyen
avautuminen: `{ v: 2, f: 3 }` ja painallus kohtaan
`[data-testid=qp-own-input]`. Siirtymä: `{ v: 2 }` ja painallus kohtaan
`[data-answer]`.

## Tuotantoa ja omaa

Tuotantoa: `Composer` kaikissa kentissä, `Markdown`, `AttachmentChips`,
`OpenQuestionsList` (*Nykyinen*), `ControlButton`, `ViewSplit`, `ViewHeader` ja
keskustelun kehys. Omaa: sivun asettelut, vastausrivit, selvennykset, Enterin ja
sanallisen lähetysnapin kääre `Composer`in ympärillä sekä kutistettu keskustelun
kenttä. Sisältö on keksitty.

Ei tarkistettu: oikea puhelin ja sen näppäimistö, ruudunlukija, korkea
kontrasti, lukijan näkymä ja katkennut yhteys. Kentän omat pikkunapit ovat
puhelimessa 36 px kuten keskustelussa; muut ovat vähintään 44 px.

## Rakentaminen ja tarkistus

```sh
npm ci --prefix web
node design-system/prototypes/build-round.mjs rounds/2026-12-29-question-page-2
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright \
  node design-system/prototypes/check-round.mjs rounds/2026-12-29-question-page-2 --out <kuvahakemisto>
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright \
  node design-system/prototypes/rounds/2026-12-29-question-page-2/check-view.mjs \
  design-system/prototypes/dist/2026-12-29-question-page-2/offline.html <kuvahakemisto> [widths,reach,flows,sweep-390]
```

`check-view.mjs` avaa sivun Habitatin sisältökäytännöllä leveyksillä 390, 760,
900, 1280 ja 1920 kummassakin teemassa.
