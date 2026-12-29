# Avoimen kysymyksen kortti 1 · miten vastaukset näyttävät vastauksilta

1. **Yksi lista**: vastaukset ovat kortin rivejä, joita erottaa ohut viiva. Vastausnuoli rivin lopussa kertoo, että painallus vastaa.
2. **Sanan mittaiset**: vastaus on niin leveä nappi kuin sen teksti, ja seuraus lukee napin alla.
3. **Suositus edellä**: suositeltu vastaus on iso toiminto omalla paikallaan. Muut ovat pieniä nappeja, ja niiden seuraus lukee vieressä.

**Suositus: 1 Yksi lista.** Kysymykset Jarille ovat alempana.

Kierros 1 issuelle `open-question-card-look`. Palaute 29.12.2026: napit ovat
leveitä, ja kortin ulkoasua voisi prototypoida. Kysymyksen oma sivu ja ketju,
vastaaminen yhdellä painalluksella, seurausrivi, suositus, vastausten järjestys
ja oma vastaus pysyvät. **Akseli: mikä tekee vastauksista vastauksia ilman
seinää laatikoita.**

| | 1 Yksi lista | 2 Sanan mittaiset | 3 Suositus edellä |
| --- | --- | --- | --- |
| Vastauksen tunnistaa | Rivistä ja vastausnuolesta | Napista | Napista; suositus on isoin |
| Seuraus | Samalla rivillä | Napin alla | Vieressä, suosituksella napissa |
| Kuusi vastausta | Yksi luettava lista | Matalin, mutta luetaan kahteen suuntaan | Yksi rivi kutakin |
| Pitkät vastaukset | Seuraus siirtyy vastauksen alle, muoto pysyy | Napeista tulee taas leveitä laatikoita | Samoin, ja suositus kasvaa eniten |
| Ei suositusta | Sama lista ilman sanaa | Samat napit ilman sanaa | Pelkät pienet napit, joten suunnan idea katoaa |
| Milloin oikea | Vastausten määrä ja pituus vaihtelevat | Vastaukset ovat lähes aina yhden sanan mittaisia | Suositusta seurataan yleensä |
| Hinta | Koko rivi on yhä painettava, vaikka se ei näytä leveältä napilta | Kolmella vastauksella puhelimessa on kaksi palstaa ja yksi yksin | Ohjaa suositukseen, vaikka väri on pehmeä |

## Suositus

**Yksi lista.** Se on ainoa, jonka muoto kestää kaikki tapaukset kahdesta
lyhyestä kolmeen monirivisen vastaukseen. Vastaukset ovat samanarvoisia, ja
suositus on yksi sana. Kun suositus vaihtuu selvennyksen jälkeen, mikään ei
liiku. Sanan mittaiset on matalampi lyhyillä vastauksilla, mutta agentti
kirjoittaa vastaukset, eikä niiden pituuteen voi luottaa.

## Kortin korkeus

Pikseleinä samalla kysymyksellä. Ensin nykyinen, sitten suunnat 1 / 2 / 3.

| Tilanne | Paneeli keskustelun vieressä, 420 px | Puhelin, 390 px |
| --- | --- | --- |
| Kuten kuvassa | 279 → 183 / 172 / 219 | 298 → 215 / 250 / 250 |
| Kaksi lyhyttä | 156 → 145 / 117 / 117 | 177 → 171 / 139 / 139 |
| Kuusi vastausta | 405 → 297 / 251 / 339 | 420 → 347 / 356 / 394 |
| Pitkät vastaukset | 338 → 336 / 363 / 360 | 369 → 371 / 394 / 404 |
| Ei seurauksia | 196 → 183 / 117 / 117 | 223 → 215 / 191 / 187 |
| Ei suositusta | 241 → 183 / 172 / 197 | 252 → 215 / 267 / 235 |
| Vain omin sanoin | 77 → 107 / 117 / 117 | 85 → 127 / 139 / 139 |
| Kaksi näkymää | 262 → 145 / 155 / 179 | 289 → 215 / 221 / 246 |
| Kolme näkymää, yksi poistettu | 289 → 175 / 185 / 209 | 316 → 259 / 265 / 290 |
| Neljä kysymystä | 850 → 771 / 769 / 813 | 929 → 884 / 922 / 932 |
| Vastattu + kaksi avointa | 743 → 447 / 408 / 433 | 795 → 519 / 539 / 507 |
| Oma vastaus kesken | 279 → 221 / 214 / 261 | 298 → 259 / 300 / 300 |

Kaksi kohtaa ei parane. Pitkät vastaukset vievät saman tilan kuin nyt tai
enemmän, koska korkeus tulee tekstistä. *Vain omin sanoin* kasvaa, koska
korttiin tulee vastausnappi, jota siinä ei nyt ole.

## Sama kaikissa suunnissa

- **Avattavat ovat linkkejä ja tulevat ennen vastauksia.** Näkymä, sen avaus
  uuteen välilehteen ja *Lisätietoa* ovat kysymyksen alla samalla rivillä.
  Kortin loppuosassa on vain vastauksia. Näkymällä on silmä ja uudella
  välilehdellä nuoli; nyt molemmilla on sama kuvake.
- **Kortti on enintään 600 px leveä**, joten levennetty paneeli ei venytä
  vastauksia.
- **Vastattu kysymys kutistuu** valittuun vastaukseen. Nyt kaikki napit jäävät
  näkyviin harmaina. Koska seuraava kysymys nousee ylemmäs, vastaaminen on
  lukittu puoli sekuntia: kaksoisnapsautus ei vastaa kahteen.
- **Oma vastaus kortissa** näkyy kahdessa tilanteessa: kun valmiita
  vastauksia ei ole ja kun oma vastaus on jäänyt lähettämättä. Se avaa
  kysymyksen sivun kentän kohdalta. Muuten se on vain sivulla kuten nyt.
- **Kysymyksen sivulla** ovat samat vastaukset samassa muodossa.
- Hoveria ei tarvita mihinkään: seuraus näkyy aina, myös puhelimessa ja
  näppäimistöllä. Tab kulkee linkeistä vastauksiin niiden järjestyksessä.

## Kysymykset Jarille

1. Mikä suunta? (Suositus 1.)
2. Saako *Lisätietoa* olla linkki? Painikesäännön mukaan sanalla nimetyllä
   toiminnolla on aina pinta. (Suositus: kyllä, koska se vie sivulle eikä tee
   mitään. Sääntöön kirjataan, että siirtyminen saa olla linkki.)

## Mitä voi kokeilla

*Tilanne* vaihtaa tapauksen, *Nykyinen* näyttää saman kysymyksen tuotannon
komponentilla, ja sen vieressä lukee kortin korkeus nyt ja tässä suunnassa.
Paneelin leveyttä voi vetää. Kortti on siinä, mihin tuotanto sen avaa:
paneelissa keskustelun vieressä, kapeassa ikkunassa sen päällä. Viestikentän
yllä on vain rivi, joka avaa paneelin.

Näkymät eivät aukea, vaan yläpalkki kertoo, mitä tapahtuisi. Vastauksen jälkeen
agentti ei jatka, joten vastattu kortti jää näkyviin. Selvennys jää jonoon.

## Osoitteet videota ja tarkistusta varten

```js
await window.questions.show({ v: 2, at: "long", page: true, theme: "dark" });
```

| Kenttä | Arvot |
| --- | --- |
| `v` | 1, 2, 3 |
| `at` | `picture`, `two`, `six`, `long`, `noeffects`, `norec`, `own`, `links2`, `links3`, `several`, `answered`, `draft` |
| `page` | `true` avaa ensimmäisen kysymyksen sivun; tunnus (`"store"`) tietyn kysymyksen |
| `now` | `true` näyttää nykyisen ulkoasun |
| `open` | `false` sulkee paneelin |
| `field`, `drafts`, `answers` | oman vastauksen kenttä, `{store: "teksti"}`, `{store: "Pilveen"}` |
| `theme` | `light`, `dark` |

Pois jätetty kenttä palaa oletukseen, joten jokainen kutsu on koko tila.
`window.questions.cases` luettelee tilanteet, `state()` kertoo nykyisen tilan ja
`heights()` korttien korkeudet. Selaimen osoitteessa toimivat myös
`?v=2&at=long&page&now&theme=dark`.

## Mitä toteutus tarvitsee

Työ mahtuu yhdelle workerille, eikä palvelin, sopimus tai agentin työkalu muutu.

- `QuestionChoices` piirtää rivit, ja sama komponentti palvelee korttia ja
  sivua. Lukijan näkymässä (`readOnly`) rivit ovat ilman nuolta ja painallusta;
  yhteyden katketessa ne ovat estettyjä. Näitä kahta kierros ei piirrä.
- Rivi näyttää vastauksen ja seurauksen vierekkäin, kun jokainen vastaus on
  enintään 13 merkkiä ja seuraus 44. Muuten koko lista pinotaan.
- `QuestionOfferActions` (`ViewHost.tsx`) piirtää linkit, ja *Lisätietoa*
  siirtyy niiden riville.
- `PendingAnswer` korvaa vastaukset. Nykyinen puolen sekunnin suoja koskee vain
  saapuvaa selvennystä, joten vastaamisen jälkeinen suoja on uusi.
- Uusi teksti *Jatka omaa vastausta* kaikilla kielillä; *Oma vastaus* on jo.
  Lisäksi `design.md`:n painikesääntö, jos kysymykseen 2 vastataan kyllä.
- Korkea kontrasti tarkistetaan toteutuksessa; kierroksessa on vaalea ja tumma.

## Tuotantoa ja omaa

Tuotantoa: AppShell, WorkspaceRail, NowSections, AgentHeader,
ConversationTimeline, UserMessage, AgentTurn, Composer, OpenQuestionsNotice,
OpenQuestionsList (*Nykyinen*), ViewSplit, ViewHeader, ControlButton, TextArea ja
Markdown. Omaa: kortti, linkkirivi, vastaukset kolmessa muodossa, kysymyksen
sivu ja vastattu tila. Kehys on kierroksesta `2026-12-28-server-resources-3`.
Sisältö on keksitty.

## Rakentaminen ja tarkistus

```sh
npm ci --prefix web
node design-system/prototypes/build-round.mjs rounds/2026-12-29-question-card-look-1
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright \
  node design-system/prototypes/check-round.mjs rounds/2026-12-29-question-card-look-1 --out <kuvahakemisto>
PLAYWRIGHT_BROWSERS_PATH=$HOME/.cache/ms-playwright \
  node design-system/prototypes/rounds/2026-12-29-question-card-look-1/check-view.mjs \
  design-system/prototypes/dist/2026-12-29-question-card-look-1/offline.html <kuvahakemisto>
```

`check-view.mjs` avaa sivun Habitatin sisältökäytännöllä leveyksillä 390, 760,
900 ja 1280 kummassakin teemassa. Valitsin: 1–3 tai ←/→.
