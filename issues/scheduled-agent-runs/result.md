# Result: scheduled agent runs

## Kierros 1

Konsepti: [design.md](design.md). Prototyyppi:
`design-system/prototypes/rounds/2026-11-28-ajastetut-ajot-1/` (rakennus ja
tarkistus sen `NOTES.md`:ssä; `dist/` ei ole versionhallinnassa).

**Akseli: missä ajastukset listataan ja missä niitä hoidetaan.**

- **A · Paikka**: sivupalkin yläosassa on oma paikka *Ajastukset*
  Tuotokset-paikan vieressä. Sen sivulla on kaikki ajastukset ja valitun
  ajastuksen tiedot rinnakkain (puhelimessa ensin lista). Paikassa näkyy
  luku vain, kun jokin vaatii huomiota (epäonnistunut ajo). Työtilan sivulla
  on sama lista rajattuna siihen työtilaan.
- **B · Työtila**: paikkaa ei ole. Ajastukset ja niiden tiedot ovat vain
  työtilan sivulla. Epäonnistuneesta ajosta kertoo vain Sinun vuorosi -rivi.

Suositus on A: ajastus toimii puolestasi silloin, kun kukaan ei katso, joten
tarvitaan yksi näkymä kaikesta, mitä ajetaan.

Muu on molemmissa samaa ja tulee suoraan konseptista:

- Jokainen ajo on uusi keskustelu. Ensin tulee Open Habitatin rivi ("aloitti
  ajastetun ajon … ma 30.11. klo 6.00", *Avaa ajastus*) ja sitten ohje.
  Keskustelun nimi on ajastuksen nimi ja päivä. Ajon aikana keskustelu on
  Käynnissä-osiossa. Valmis ajo nousee Sinun vuorosi -osioon, tai valinnan
  mukaan se jää Hiljaisiin, paitsi jos agentti kysyy jotain tai ajo
  epäonnistuu.
- Ajastuksen sivulla ovat *Aja nyt*, *Keskeytä* tai *Jatka* sekä ⋯-valikossa
  *Muokkaa…* ja *Poista…*. Sivu kertoo myös työtilan, mallin, toistuvuuden
  sanoin, aikavyöhykkeen, seuraavan ajon, minne valmis ajo menee ja sen,
  oliko ajastus agentin ehdotus. Ohje näkyy kokonaan, ja ajohistoriassa on
  rivi kustakin ajosta: Valmis, Kysyi sinulta, Epäonnistui, Ohitettu tai
  Myöhässä, ja linkki ajon keskusteluun.
- Jos palvelin oli alhaalla, väliin jääneistä ajoista tehdään yksi
  myöhästynyt ajo, ja muut kirjataan ohitetuiksi. Kun kiintiö on täynnä, ajo
  epäonnistuu eikä sitä yritetä uudelleen. Kolmannen peräkkäisen
  epäonnistumisen jälkeen ajastus keskeytyy itsestään.
- Agentti ei luo ajastusta itse. Se näyttää keskustelussa ehdotuskortin, jossa
  ovat *Luo ajastus*, *Muokkaa…* ja *Ei*. Siksi Vaarallisiin toimintoihin ei
  tarvita kytkintä.

Näkymä olettaa hostilta: ajastusten listan tilatietoineen, kunkin ajon tilan
ja keskustelun tunnisteen, ohitettujen ajojen syyn, ajon keskustelun
merkinnän ajastukseksi (sivupalkin riville ja Open Habitatin riville) sekä
seuraavan ajon ajan laskettuna aikavyöhykkeessä.

Kierroksen omana ohituksena `PLACE_ICONS` saa `schedules`-avaimen. Jos A
valitaan, toteutus lisää `RailPlaceId`:hen paikan ja sivupalkin ajoriville
kellomerkin. Tässä kierroksessa ajon tunnistaa riviltä vain nimestä ja
päivästä.

Päätettäväksi myöhemmin, kun suunta on valittu: missä ajastus on tallessa
(suositus `design.md`:ssä: yksi systemd-käyttäjäajastin kutakin ajastusta
kohden, ja ajastimet ovat koko kirjanpito) ja ylläpitäjän rajat.

Kysymykset Jarille:

1. A vai B: oma *Ajastukset*-paikka sivupalkissa vai vain työtilan sivu?
2. Riittääkö, että agentti voi vain ehdottaa ajastusta kortilla? Vai
   halutaanko myös suora luonti Vaarallisten toimintojen kytkimen takana?
3. Onko uusi keskustelu jokaisella ajolla oikea oletus? Vaihtoehto on yksi
   pysyvä keskustelu, joka herätetään joka kerta.

## Kierros 2

Jarin päätökset 29.11.2026: suunta A (oma *Ajastukset*-paikka), agentti tekee
ajastukset, jokainen ajo on uusi keskustelu, joka voi viitata aiempiin, ja
`open-habitat agent` -komentorivi listaa ajastukset ja ajot. Konsepti on
päivitetty: [design.md](design.md). Prototyyppi:
`design-system/prototypes/rounds/2026-11-29-ajastetut-ajot-2/` (rakennus ja
tarkistus sen `NOTES.md`:ssä; `dist/` ei ole versionhallinnassa).
Tarkistuksen kuvat: `/var/tmp/agent-keep/scheduled-agent-runs/round-2-check/`.

**Akseli: miten Ajastukset-sivu esittää ajastukset ja niiden ajot.**

- **A · Lista ja ajot**: ajastukset listana vasemmalla, valitun ajastuksen
  tiedot ja ajot taulukkona oikealla (kierroksen 1 asettelu).
- **B · Ajonauhat**: jokainen ajastus on kortti, jossa näkyvät viimeisimmät
  ajot nauhana (kukin avaa keskustelunsa) ja seuraava ajo; kortti avautuu
  paikallaan koko tiedoiksi.
- **C · Aikajana**: ensin ajot, tulevat ja tehdyt, kaikista ajastuksista
  yhdellä janalla; ajastuksen siru rajaa janan ja näyttää sen tiedot.

Suositus on B: yhdellä silmäyksellä näkee, mitä kukin ajastus on tehnyt ja
tekee seuraavaksi, ja agentin luoma uusi ajastus erottuu omana korttinaan.
A on tutuin. C on paras, kun ajastuksia on paljon, mutta yksittäisen
ajastuksen hallinta jää janan alle.

Kaikissa sama:

- Lomaketta ei ole. Agentti luo ajastuksen, ja luontikeskustelussa sen
  vastauksen alla on Open Habitatin rivi: "Agentti loi ajastuksen
  *Rikkinäiset linkit*: kuukauden 1. päivä klo 8.00 työtilassa `kotisivu`.
  Ensimmäinen ajo ti 1.12. klo 8.00." sekä *Avaa ajastus*, *Keskeytä* ja
  *Poista…*.
- Agentin luoma ajastus on *Uusi*, kunnes henkilö avaa sen, ja se näkyy
  Ajastukset-paikan luvussa epäonnistuneen ajon tavoin. Hyväksyntää ei
  tarvita, ja ajastus ajetaan ajallaan, vaikka sitä ei olisi avattu.
- Ajastuksen tiedoissa lukee, missä keskustelussa agentti loi sen
  (linkkinä) ja mikä sitä viimeksi muutti. Henkilöllä on *Aja nyt*,
  *Keskeytä* / *Jatka* ja *Poista…*; ohjeen ja aikataulun muutos tehdään
  *Muuta keskustelussa*, joka avaa luontikeskustelun luonnoksella
  "Muutetaan ajastusta *README-tarkistus* (`sch_readme`): ".
- Ajon ensimmäinen rivi kertoo ajon numeron ja edellisen ajon linkkinä
  ("Edellinen ajo: ma 23.11., valmis"), ja agentin vastaus voi verrata
  siihen.

Näkymä olettaa hostilta: `agent schedule list` -näkymän (tila, seuraava
ajo, `new`, `created_by`/`changed_by` keskustelun tunnisteella ja nimellä,
viimeisimmän ajon tila), `agent schedule-run list` -näkymän (numero,
ajastettu ja todellinen alkuaika, tila, syy, keskustelun tunniste), tiedon
ajon keskustelun ajastuksesta ja edellisestä ajosta (rivin ja sivupalkin
merkintään) sekä luonti- ja muutosrivit keskusteluun. Kierroksen omana
ohituksena `PLACE_ICONS` saa `schedules`-avaimen; toteutus lisää
`RailPlaceId`:hen paikan.

Kysymykset Jarille:

1. A, B vai C Ajastukset-sivun asetteluksi?
2. Riittääkö näkyvyys (luontirivi, *Uusi*-merkki ja paikan luku) ilman
   Vaarallisten toimintojen kytkintä? Perustelu alla ja `design.md`:ssä.
3. Säilytys: `schedules.json` ja yhteinen ajastin kuten herätyksillä (nyt
   suositus) vai systemd-ajastin kutakin ajastusta kohden (kierroksen 1
   suositus)? Tämä on arkkitehtuuripäätös ennen toteutusta.

## Kierros 3

Jarin päätös 29.11.2026: kierroksen 2 suunta A, *Lista ja ajot*, on selvästi
paras, mutta yhden ajon tiedot ovat sekavat. Tämä kierros pitää A:n
asettelun ja vaihtaa vain sitä, miten yksi ajo näytetään. Prototyyppi:
`design-system/prototypes/rounds/2026-11-29-ajastetut-ajot-3/` (rakennus ja
tarkistus sen `NOTES.md`:ssä; `dist/` ei ole versionhallinnassa).
Tarkistuksen kuvat: `/var/tmp/agent-keep/scheduled-agent-runs/round-3-check/`.

**Akseli: mitä yhden ajon tiedot kertovat ensin ja missä avattu ajo näkyy.**

- **1 · Lause ensin**: ajon rivi on lause, joka alkaa lopputuloksesta
  ("Valmis: 3 päivitystä, testit vihreinä"), ja sen alla on milloin ja
  kauanko. Rivi avautuu paikallaan: mitä agentti teki, edellinen ajo ja
  *Avaa keskustelu*.
- **2 · Ajokortti**: valittu ajo on kokonainen kortti ajojen yllä (numero,
  tila, alku, kesto, malli, mitä tehtiin, *Vanhempi* / *Uudempi*). Taulukko on
  tiivis hakemisto, joka vain valitsee ajon.
- **3 · Agentin sanoin**: rivillä on agentin oman loppuvastauksen
  ensimmäinen lause. Ajo avautuu keskustelun esikatseluna ajastuslistan
  paikalle (puhelimessa koko ruudulle): Open Habitatin rivi ja agentin vastaus.

Suositus on 1: rivi vastaa jo sellaisenaan kysymykseen "miten kävi", ja
avattu rivi pysyy taulukossa paikallaan, myös puhelimessa. 2 sopii, jos ajoja
verrataan usein toisiinsa. 3 on lähimpänä natiivia keskustelua, mutta
epäonnistunut ja väliin jäänyt ajo jäävät siinä ilman agentin sanoja.

Tilat ovat kaikissa samat, mutta kukin suunta sanoo ne omalla tavallaan:

- **Epäonnistui**: syy Habitatin sanoin ("Mallin käyttökiintiö oli täynnä"),
  "Ajoa ei yritetty uudelleen, eikä agentti ehtinyt tehdä mitään" sekä se,
  mitä seuraavaksi tapahtui tai tapahtuu. *Aja nyt uudelleen* näkyy vain, kun epäonnistunut ajo on
  viimeisin. Suunnassa 3 näkyy lisäksi Pi:n oma virheilmoitus.
- **Jäi väliin**: ajolla ei ole numeroa eikä keskustelua. Rivi kertoo syyn
  ja nimeää linkkinä sen myöhästyneen ajon, joka tehtiin tilalle.
- **Myöhässä**: alkuaika on todellinen, ja sen perässä lukee ajastettu aika.
- **Kysyi sinulta**: kysymys näkyy avatussa ajossa, ja pääpainike on
  *Vastaa keskustelussa*.
- **Käynnissä**: kulunut aika päivittyy, ja rivillä tai kortissa näkyy nykyinen
  vaihe; painike on *Seuraa keskustelua*.

Yhteinen muutos kierrokseen 2 nähden: ajot tulevat ennen ajastuksen tietoja
ja ohjetta, ja erillinen "Ajo jäi väliin" -palkki on poistettu, koska ajon
oma rivi kertoo sen.

Näkymä olettaa hostilta kierroksen 2 tietojen lisäksi: ajon päättymisajan
(`ended_at`) keston laskemiseen, ohitetun ajon viittauksen tilalle tehtyyn
ajoon sekä keskustelun natiivin otsikon ja yhteenvedon (suunnat 1 ja 2), sen
viimeisen vastauksen alun (suunta 3) ja käynnissä olevan ajon nykyisen
vaiheen. Kaikki muu kuin `ended_at` ja ohitetun ajon viittaus tulee
keskustelusta.

Kysymykset Jarille:

1. Mikä suunnista, 1, 2 vai 3, näyttää yhden ajon parhaiten?
2. Saako rivin lopputulos olla keskustelun natiivi otsikko ja yhteenveto,
   vai pitääkö agentin kirjoittaa ajon lopuksi oma yksirivinen tulos
   (`schedule-run` -tietueeseen)? Jälkimmäinen olisi tarkempi, mutta se olisi
   toinen tallennettu kuvaus ajosta.
3. Kierroksen 2 avoimet kysymykset ovat yhä auki: ei Vaarallisten
   toimintojen kytkintä, ja säilytys `schedules.json` vai systemd-ajastin.

## Kierros 4

Jarin palaute 29.11.2026: kierroksen 3 kaikki suunnat ovat heikkoja.
Ajastuksen näkymän keskiössä pitää olla ohje ja se, milloin ajo tehdään;
muut tiedot katsotaan tarvittaessa tai näytetään tiiviisti. Prototyyppi:
`design-system/prototypes/rounds/2026-11-29-ajastetut-ajot-4/` (rakennus ja
tarkistus sen `NOTES.md`:ssä; `dist/` ei ole versionhallinnassa).
Tarkistuksen kuvat: `/var/tmp/agent-keep/scheduled-agent-runs/round-4-check/`.

Kaikissa suunnissa sama iso osa: toistuvuus isolla ("Arkisin klo 7.30"),
sen alla seuraava ajo ja työtila, sitten ohje kokonaan suurella tekstillä
ja sen alla *Muuta ohjetta tai aikaa keskustelussa*. Tila näkyy otsikon
merkkinä (Käytössä, Ajo käynnissä, Keskeytetty, Viimeisin ajo epäonnistui).

**Akseli: miten toissijaiset tiedot (ajot, kuka loi ja muutti, malli,
ilmoitus, rajat, tunniste) tavoitetaan.**

- **1 · Kuvakkeet**: ohjeen alla rivi hiljaisia kuvakepainikkeita (ajojen
  määrä viimeisimmän ajon tilan kuvakkeella, kuka loi, muutos, malli,
  ilmoitus, rajat); vihje kertoo asian osoittaessa, painallus avaa sen
  ponnahdukseen.
- **2 · Avattavat**: ohjeen alla kolme suljettua osiota, *Ajot*,
  *Alkuperä* ja *Asetukset ja rajat*, joiden yhteenveto kertoo pääasian
  ("6 ajoa · nyt käynnissä, edellinen pe 27.11. valmis").
- **3 · Sivupaneeli**: sivulla on vain aika ja ohje; otsikon *Tiedot*
  avaa sivupaneelin listan paikalle (puhelimessa alapaneelin), jossa ovat
  välilehdet *Ajot* ja *Tiedot*.

Suositus on 2: ohje ja aika ovat sivun ainoa iso asia, mutta ajojen tila
näkyy yhteenvedosta avaamatta mitään, ja sama toimii puhelimessa ilman
vihjeitä. 1 on tiivein, mutta kuvakkeiden merkitys pitää oppia, eikä
kosketusnäytöllä ole vihjettä ennen painallusta. 3 pitää sivun
puhtaimpana, mutta ajot ovat aina yhden painalluksen päässä.

Oikean yläkulman ⋯ on nyt tuotannon `Menu` (`web/src/components/Overlays.tsx`)
samoin kuin keskustelun otsikon ja oman viestin valikossa:
`triggerPresentation="icon"`, laukaisimena `<Icon name="more" />`, luokka,
joka piilottaa yleisen valikkonuolen (`ah-rewind-more`), ja pelkät
tekstikohdat (*Muuta keskustelussa*, *Kopioi tunniste*, *Poista…*).
Kierroksen 3 outo kulma oli juuri tuo nuoli, koska luokka puuttui.
Toteutus voi antaa nuolen piilottavalle säännölle yleisemmän nimen.

Ajot avaavat edelleen oman keskustelunsa, ja ajon Open Habitat -rivin
*Avaa ajastus* palaa ajastuksen ajoihin. Yhden ajon omaa tietonäkymää ei
enää ole: ajon rivi kertoo tilan, ajan, tuloksen ja keston, ja loput ovat
keskustelussa.

Näkymä olettaa hostilta kierroksen 2 tiedot sekä henkilön alkuperäisen
pyynnön tekstin luontikeskustelusta (*Alkuperä*-tiedossa) ja
henkilökohtaisen rajan (käytössä/enimmäismäärä).

Kysymykset Jarille:

1. Mikä suunnista, 1, 2 vai 3, tavoittaa toissijaiset tiedot parhaiten?
2. Riittääkö iso osa sellaisenaan: toistuvuus, seuraava ajo, työtila ja
   ohje? Puuttuuko jotain, minkä pitäisi olla näkyvissä aina (esimerkiksi
   viimeisimmän ajon tulos)?
3. Kierroksen 2 avoimet kysymykset (ei Vaarallisten toimintojen kytkintä,
   `schedules.json`) on päätetty 29.11.; tämä kierros ei muuta niitä.

## Kierros 5

Jarin päätös 1.12.2026: kierroksen 4 suunta 2, *Avattavat*, on hyvä, mutta
ohjelohkon sivuraita on `design-system/design.md`:n vastainen. Tämä kierros
pitää Avattavat-sivun ennallaan: lista vasemmalla, toistuvuus isolla,
seuraava ajo, ohje kokonaan, *Muuta ohjetta tai aikaa keskustelussa* ja
kolme suljettua osiota (*Ajot*, *Alkuperä*, *Asetukset ja rajat*)
yhteenvetoineen. Oikean yläkulman ⋯ on edelleen tuotannon ikoni-`Menu`.
Prototyyppi:
`design-system/prototypes/rounds/2026-12-01-ajastetut-ajot-5/` (rakennus ja
tarkistus sen `NOTES.md`:ssä; `dist/` ei ole versionhallinnassa).
Tarkistuksen kuvat: `/var/tmp/agent-keep/scheduled-agent-runs/round-5-check/`.

**Akseli: kuinka paljon pintaa ohje ja aika saavat**, ja kukin suunta
käyttää siihen pintaan kuuluvaa tuotannon avattavaa.

- **1 · Kortti**: aika, ohje ja avattavat ovat yksi asetuskortti
  (`Settings.css`:n `s-card`), jonka rivit erottaa kortin oma 1 px viiva;
  avattavat ovat tuotannon `Disclosure` kortin riveinä.
- **2 · Viestinä**: ohje näkyy tuotannon `UserMessage`-kuplana, samana kuin
  jokainen ajo alkaa ("Jokainen ajo alkaa tällä viestillä"); avattavat ovat
  natiivi `<details>` tuotannon nuolella kuten *Valmiit* ja *Arkisto*.
- **3 · Teksti**: ei pintaa, vaan pienet otsikot *Milloin* ja *Mitä agentti
  tekee*, ja niiden alla aika isolla ja ohje lukutekstinä; avattavat ovat
  tuotannon `Disclosure` sellaisenaan.

Suositus on 3: ohje on tekstiä, ja otsikko ja leipäteksti kantavat sen ilman
laatikkoa, joka pitäisi taas erottaa jotenkin. Avattavat ovat silloin
tuotannon komponentti ilman kierroksen omia sääntöjä. 1 on jäsennellyin,
mutta ohje näyttää siinä asetukselta. 2 kertoo parhaiten, mitä agentti
oikeasti saa, mutta kupla on keskustelun pinta hallintasivun keskellä, ja
sen "Sinä" on vähän harhaanjohtava, koska ohjeen kirjoitti agentti.

`design.md`:n säännöt, joita kierros noudattaa:

- *Ilme ja luettavuus*: ei värillistä reunaraitaa eikä levennettyä
  `border-left`iä tai `inset`-varjoa. Pinnalla on joko koko reunan 1 px:n
  viiva (kortti, kupla) tai ei pintaa lainkaan. `check.mjs` hylkää raidan
  listasta ja ajastuksen tiedoista. Paneelien välinen neutraali 1 px:n
  jakoviiva säilyy, koska sääntö sallii sen nimenomaisesti.
- *Ilme ja luettavuus*: hiljainen oletustila. Toiminnoista mikään ei ole
  ensisijainen, ja *Aja nyt*, *Keskeytä* ja ⋯ ovat toissijaisia, eikä
  korostus tule pinnasta vaan koosta (toistuvuus ja ohje ovat sivun
  suurimmat tekstit).
- *Ilme ja luettavuus*: Instrument Sans ihmisen tekstille ja JetBrains
  Mono tunnisteille (`kirjasto-api`, `npm outdated`, `sch_…`) sellaisinaan.
- *Tilat*: tila näkyy merkistä ja tekstistä (otsikon ja rivin merkki).
  Uuden ajastuksen rivi ei enää saa aksenttireunaa, koska *Uusi*-merkki
  kertoo sen.
- *Tilat*: nykyinen navigaatiokohde erottuu neutraalilla pinnalla. Listan
  valittu ajastus käyttää nyt `--ah-current`-pintaa aksentin sijaan.
- *Painikkeet*: kaikki painikkeet ovat `ControlButton` roolin mukaisessa
  koossa. ⋯ on ikonipainike toissijaisella pinnalla nimettyjen painikkeiden
  vieressä, ja *Poista…* on valikon viimeinen ja punainen.
- *Painikkeet*: natiivit avattavat saavat sivupalkin nuolen selaimen kolmion
  sijaan (suunta 2).
- *Ilme ja luettavuus*: lainauksen harmaa viiva olisi sallittu, mutta
  henkilön pyyntö *Alkuperä*-kohdassa on nyt lainausmerkeissä ilman viivaa,
  ettei sitäkään lueta raidaksi.
- Toimii työpöydällä ja puhelimessa, vaaleana ja tummana. Vähennetty liike
  pysäyttää käynnissä olevan ajon pulssin.

Näkymä olettaa hostilta saman kuin kierros 4.

Kysymykset Jarille:

1. Mikä suunnista, 1, 2 vai 3, esittää ohjeen ja ajan parhaiten?
2. Jos 2: pitäisikö kuplan puhujan olla "Sinä" (kuten ajon keskustelussa nyt
   on) vai esimerkiksi "Ajastus", koska ohjeen kirjoitti agentti?
3. Onko sivu nyt valmis speksiksi, kun suunta on valittu? Silloin seuraava
   askel on toteutus.

## Kierros 6

Jarin päätös 1.12.2026: kierroksen 5 suunta 2, *Viestinä*, mutta viestin
puhujalla pitää olla oma nimensä (ei "Sinä" eikä pelkkä "Ajastus"), ja
tekstikoot ovat isoja muuhun käyttöliittymään verrattuna. Sivu on muuten
Viestinä sellaisenaan. Prototyyppi:
`design-system/prototypes/rounds/2026-12-01-ajastetut-ajot-6/` (rakennus ja
tarkistus sen `NOTES.md`:ssä; `dist/` ei ole versionhallinnassa).
Tarkistuksen kuvat: `/var/tmp/agent-keep/scheduled-agent-runs/round-6-check/`.

Koot ovat nyt kaikissa suunnissa samat ja tulevat tuotannon tekstirooleista
kuten Asetuksissa: sivun otsikko `--ah-size-h1`, ajastuksen nimi
`--ah-size-h2`, toistuvuus `--ah-size-title` (15,5 px, kierroksessa 5 oli
28 px), ohje viestin omalla leipätekstillä (14,5 px, oli 17 px) ja muu
`--ah-size-ui`, `-meta` ja `-label`. `check.mjs` hylkää ajastuksen tiedoista
tekstin, joka on `--ah-size-h2`:ta suurempi.

**Akseli: kenen viesti ohje on.** Sama puhuja aloittaa myös jokaisen ajon
keskustelun (tilanne *Ajon keskustelu*).

- **1 · Ajastuksen nimi**: lähettäjä on ajastus itse, kello ja nimi
  (*Riippuvuuksien päivitys*), toisen lähettäjän viestipinnalla
  (tuotannon agentin kirjeen pinta); ajon keskustelussa nimi avaa ajastuksen.
- **2 · Ajastin**: kaikkien ajastettujen viestien lähettäjä on sama nimetty
  *Ajastin*, ja viesti on omassa kuplassasi kuten nyt; vain puhuja vaihtuu.
- **3 · Agentin kirje**: viesti on tuotannon agentin kirje siitä
  keskustelusta, jossa agentti kirjoitti ohjeen (*Riippuvuudet ajan
  tasalle*); nimi avaa sen keskustelun.

Suositus on 1: ajon keskustelussa näkee heti, mikä työ alkoi, nimi on sama
kuin Ajastukset-listassa ja sivupalkin ajorivillä, ja se vie ajastukseen.
2 on pienin muutos tuotantoon, mutta *Ajastin* on sama kaikille ajastuksille
eikä kerro, mikä niistä puhuu, ja oma kupla näyttää yhä siltä kuin
henkilö olisi kirjoittanut ohjeen. 3 kertoo rehellisimmin, kuka ohjeen
kirjoitti, mutta luontikeskustelun nimi ei kerro ajosta mitään, ja
keskustelu voi olla arkistoitu tai poistettu.

Näkymä olettaa hostilta saman kuin kierros 4. Suunta 1 tarvitsee lisäksi
ajon keskustelun ensimmäiselle viestille tiedon siitä, että sen lähetti
ajastus (tunniste ja nimi), jotta historia piirtää sen ajastuksen viestinä
eikä henkilön viestinä; suunta 3 tarvitsee saman tiedon luontikeskustelusta.

Kysymykset Jarille:

1. Mikä puhujista, 1, 2 vai 3, on oikea?
2. Ovatko koot nyt oikeat, eli toistuvuus vain vähän leipätekstiä
   suurempi ja ohje keskustelun viestin kokoinen?
3. Onko sivu tämän jälkeen valmis speksiksi ja toteutukseen?

## Toteutus

Jarin päätökset 29.11.–1.12.2026 on toteutettu kokeellisena ominaisuutena
(Asetukset › Kokeelliset ominaisuudet › *Ajastetut ajot*, oletuksena pois).

- **Host.** Henkilön daemon pitää ajastukset ja ajoindeksin tiedostossa
  `~/.local/state/open-habitat/schedules.json` (0600) herätysten vieressä, ja
  herätysten ajastimet (prosessin oma ajastin ja käyttäjän
  `open-habitat-wake.timer`, joka ajaa `agent wake due`) käynnistävät myös
  ajot. Jokainen ajo on uusi keskustelu ajastuksen työtilassa; sen nimi on
  ajastuksen nimi ja päivä, ja ensimmäinen viesti on ohje
  `<scheduled-run>`-lohkon takana (`internal/scheduleblock`), joka kertoo
  agentille ajastuksen, ajon numeron ja edellisen ajon keskustelun.
  Väliin jääneistä ajoista tehdään yksi myöhästynyt ajo vuorokauden sisällä,
  muut kirjataan ohitetuiksi (`missed`, enintään 10 kerrallaan); käynnissä
  olevan ajon päälle ei aloiteta uutta (`previous_running`); kolme
  epäonnistumista peräkkäin keskeyttää ajastuksen, samoin puuttuva työtila.
  Ajon tila luetaan sen keskustelusta (käynnissä, kysyi, epäonnistui,
  valmis); Habitat ei tallenna omaa yhteenvetoa.
- **Komentorivi.** `open-habitat agent schedule create|list|show|update|delete|due`
  ja `agent schedule-run list|create` (`--json`, ohje, kanoniset virheet,
  idempotenssiavain luonnille). Agentin taito (`skill print agent`) ja
  hostin konteksti opettavat, milloin ajastus tehdään ja miten ohje
  kirjoitetaan.
- **Sopimus.** `contracts/v1/agent-schedule.schema.json` (lista, muutos,
  ajot, henkilön toiminto), historian `scheduled_run` ja `schedule_change`
  sekä niiden esimerkit ja negatiiviset tarkistukset.
- **Selain.** Ajastukset-paikka sivupalkissa (luku: uusi ajastus,
  epäonnistunut viimeisin ajo, itsestään keskeytynyt), sivu kierrosten
  mukaan: lista ja valittu ajastus, toistuvuus ja seuraava ajo, ohje
  *Ajastimen* viestinä, *Muuta ohjetta tai aikaa keskustelussa* ja kolme
  avattavaa (*Ajot*, *Alkuperä*, *Asetukset ja rajat*), *Aja nyt*,
  *Keskeytä*/*Jatka* ja tuotannon ikoni-`Menu` (*Muuta keskustelussa*,
  *Kopioi tunniste*, *Poista…*). Ajon keskustelu alkaa Open Habitatin
  rivillä ja Ajastimen viestillä; luonti- ja muutoskeskustelussa on Open
  Habitatin rivi agentin vastauksen alla (*Avaa ajastus*, *Keskeytä*,
  *Poista…*). Selitystilan kortit SR01–SR12 suomeksi ja englanniksi.
- **Ylläpitäjä.** `site.json`:n `scheduled_runs.enabled` ja
  `scheduled_runs.max_active` (1–100, oletus 20); host apply julkaisee ne
  site-tiedoissa, joita jokainen daemon lukee (`docs/operations.md`).

Tarkistukset: Go-yksikkötestit (`TestSchedule*`: toistuvuus kesäajan yli,
tallennus, rajat, kytkimet, väliin jääneet ajot, epäonnistumiset, oikea
ajokeskustelu ja sopimuksen mukaiset vastaukset), CLI:n argumenttitesti,
sopimustarkistus, selaimen yksikkötesti ja `web/tests/scheduled-runs.spec.ts`
(paikka, ajastus, aja nyt, keskeytä/jatka, poista, puhelin, luontirivi,
kytkin pois). Kuvat: `/var/tmp/agent-keep/scheduled-agent-runs/implementation/`.

### Katselmointi

Riippumaton `/llm-review` (etsijä gpt-6-astra, todentaja claude-fable-5-2)
ja `/assess-findings`: kuusi havaintoa, kaikki todennettu koodista. Viisi
korjattiin samassa työssä (edellisen henkilön ajastukset tilinvaihdon
jälkeen, tallentamaton varaus, keskeneräisen käynnistyksen tulkinta
hylätyksi, ajastimen herätys kytkimen palatessa, keskeytetty vuoro
"käynnissä"). Kuudes, Habitatin luontirivin riippuvuus agentin
tulosteesta, on oma suunnittelunsa ja kirjattu intake-issueksi
`massively-melodic-toys`.

### Live check

1. Asetukset › Kokeelliset ominaisuudet: kytke *Ajastetut ajot* päälle.
   Sivupalkin yläosaan tulee *Ajastukset*.
2. Pyydä jossain keskustelussa: "Tarkista joka maanantaiaamu klo 6,
   vastaako README sovellusta." Agentti ajaa `open-habitat agent schedule
   create`; vastauksen alla on Open Habitatin rivi "Agentti loi ajastuksen …:
   joka maanantai klo 6.00 työtilassa …. Ensimmäinen ajo …" ja *Avaa
   ajastus*, *Keskeytä*, *Poista…*. Paikan luku on 1.
3. Avaa Ajastukset: ajastus on *Uusi*, kunnes sen avaa; sitten luku häviää.
   Toistuvuus "Joka maanantai klo 6.00", seuraava ajo, ohje *Ajastimen*
   viestinä, kolme avattavaa.
4. *Aja nyt*: "Ajo aloitettu uutena keskusteluna." Uusi keskustelu
   "README-tarkistus · <päivä>" on Käynnissä-osiossa; sen ensimmäinen rivi on
   "Open Habitat aloitti ajastetun ajon … (1. ajo) …, kun pyysit Aja nyt.
   Tämä on ensimmäinen ajo." ja ohje on Ajastimen viesti, ei "Sinä".
5. *Keskeytä* → "Ei ajoja: keskeytit …"; *Jatka* palauttaa seuraavan ajon.
   ⋯ › *Poista…* kysyy kerran; ajot jäävät keskusteluiksi.
6. SSH:ssa `open-habitat agent schedule list --json` näyttää saman.

## Decisions for later review

- **Agent creation is an ordinary capability, no Vaaralliset toiminnot
  switch.** Alternatives: a switch "Agentti saa luoda toistuvia ajoja"; the
  round-1 proposal card. Why: Pi already runs as the person with a shell and
  can write `crontab` or systemd user timers, so the switch would close only
  Habitat's visible route and push agents to invisible ones. Visibility
  (creation line, *Uusi* until opened, place count, origin on every run) and
  the administrator's site switch and per-person maximum carry the
  protection instead.
- **No create or edit form; changes go through an agent.** Alternatives:
  keep round 1's form for editing. Why: Jari's "agents make them"; one
  writer keeps one shape of schedule. The person keeps buttons for what
  must work without asking anyone: pause/resume, run now, delete.
- **Any of the person's agents may change or delete any of their
  schedules**, each change recorded with the conversation. Alternative:
  only the creating conversation (like wakes, `--current`). Why: the
  schedule is the person's, and "stop the README check" should work from
  wherever they are.
- **CLI shape** `agent schedule create|list|show|update|delete|due` and
  `agent schedule-run list|create`, with `--every/--on/--time/--zone`
  instead of free cron. Alternatives: `pause`/`resume` verbs, systemd
  `OnCalendar` strings. Why: canon's CRUD verbs (`update --state`) and what
  the UI can say in words is what can be made.
- **A run's continuity is one pointer**: the preamble gives the previous
  run's conversation id; more is read on demand with `schedule-run list
  --current` and `history list`. Alternative: inject the previous reply.
  Why: bounded context and cost; the prompt decides when comparison is
  needed.
- **Run descriptions come from the conversation's native title and recap**;
  Habitat stores no run summary. Why: no second history store.
- **Storage recommendation changed to `schedules.json` + the wake timer**,
  pending Jari's decision. Why: the run index and the *new* marker need a
  file anyway, and wakes already chose this shape.
- **Per-person limits**: 20 active schedules, daily as the finest cadence in
  the CLI vocabulary (round 1 allowed hourly in principle). Why: the
  vocabulary has no hourly form, and the UI can describe every schedule in
  words.
- **Round 3's run outcome line comes from the conversation's native title
  and recap** (directions 1 and 2) or its last reply (direction 3).
  Alternative: the agent writes a one-line result into the run record at
  the end. Why: no second stored description of a run; asked of Jari as
  round 3's question 2.
- **A run's duration needs `ended_at` in `schedule-run list`.** Alternative:
  derive it from the conversation's last message time. Why: the list must
  not open every conversation to draw a table.
- **A skipped run names its catch-up run** (`catch_up_run` in the run
  index). Why: "jäi väliin" alone leaves the reader wondering whether the
  work was ever done.
- **Aja nyt uudelleen only on the latest failed run.** Why: retrying an old
  failure after later runs succeeded means nothing.
- **Round directory named `…-ajastetut-ajot-3`** although the brief's
  pattern said `-2`, which is round 2's existing directory; the summary is
  "Kierros 3" for the same reason.
- **Round 4 drops the separate record of a single run.** A run is one row
  (state, time, outcome, duration) that opens its conversation.
  Alternative: keep round 3's opened run. Why: Jari put the prompt and
  the schedule at the centre; a run's detail already lives in its
  conversation.
- **Round 4's ⋯ menu has text-only items** and a *Kopioi tunniste* item;
  *Muuta keskustelussa* is also a quiet button under the prompt. Why:
  production's text menus carry no icons, and changing the prompt belongs
  next to it.
- **Round 4's Alkuperä shows the person's original request** from the
  creating conversation. Alternative: only the link. Why: it says in the
  person's own words why the schedule exists; it is read from the native
  conversation, not stored again.
- **Round 5's axis is how much surface the prompt gets, with the matching
  production disclosure per direction.** Alternative: keep one disclosure
  style and vary only the prompt block. Why: Jari asked for both
  questions; tying them keeps three whole, shippable pages rather than
  combinations.
- **Round 5 also removes round 4's other departures from design.md**: the
  accent on the selected list row (now the neutral current surface), the
  accent border on a new schedule's row (the *Uusi* badge says it) and the
  quote line on the person's request. Why: same rule family as the stripe;
  leaving them would invite the same correction next round.
- **Round 6 makes sizes common to all directions, not part of the axis.**
  Alternative: vary the type scale per direction. Why: Jari's note was a
  correction (use the product's type roles as production views do), not a
  question; one fixed scale keeps the picker on one axis, who speaks.
- **Round 6's three speakers: the schedule's name, one named sender
  "Ajastin", and the creating conversation as an agent letter.**
  Alternatives considered: "Open Habitat" as the sender (already the run's
  first line, so the message would repeat it), the person's name (the
  person did not write the prompt). Why: these three are the distinct
  answers to "who is sending this": the schedule, the scheduler, the agent
  that wrote it.
- **Direction 1 borrows production's agent-letter surface** (surface and a
  full 1 px accent line), with a clock instead of the agent icon. Why: the
  message is not the person's own, and that surface already says "from
  another sender" in the product. It is a full border, not a side stripe.
- **Direction 2 names the speaker through the `SharedViewer` context**,
  which already gives a message's speaker in shared views. Why: it keeps
  production `UserMessage` unchanged in the prototype; an implementation
  would add a speaker prop instead.
- **The run's conversation opens with the same speaker as the schedule
  page.** Why: the page's label promises "every run begins with this
  message", so the two must be the same.
- **Implementation: the administrator's switch is a site declaration
  field** (`scheduled_runs.enabled`, `max_active`), published in the site
  facts, not a browser setting in Palvelin. Alternative: a Palvelin card
  written through the root broker like the live-conversation limit. Why:
  the broker route is a new root write path (an authority change worth its
  own decision); the declaration needs none and already reaches every
  daemon.
- **Weekly days are `--days mon,thu` on the CLI**, not `--on` as design.md
  wrote. Why: the CLI's help/parser arity check requires one meaning per
  flag name, and `--on` is already the experimental switch's boolean. The
  wire field stays `on`.
- **`--dry-run` is refused with `dry_run_unsupported`** for schedule create,
  update, delete and schedule-run create, as for wakes; create has a
  durable idempotency key instead. Alternative: a client-side preview. Why:
  a preview that the daemon did not validate (workspace, limits, switches)
  would promise more than it knows.
- **Update and delete work without a conversation context** (from the
  person's own terminal, which is the same Unix user); the change then
  records no conversation (`agent_id: null`, "komentoriviltä"). Create
  needs the conversation, which it records as the maker. Why: design.md's
  "any of the person's agents" plus SSH parity with the browser.
- **notify attention is carried out twice**: the run's block asks the agent
  to finish with `section update --section quiet` when nothing needs the
  person, and the daemon places a run that ended done in Hiljaiset when it
  settles the outcome. Why: the agent's own choice is immediate; the
  daemon's is the guarantee.
- **A run's outcome is read lazily** (on every list, every timer pass and
  each minute while a run is open), not on Pi's turn-end event. Why: no new
  hook into the event path; the timer already runs.
- **Runs due at the same minute spread by a fixed 0–3 min offset per
  schedule id.** Why: design.md's "spread over a few minutes" without a
  queue.
- **A run fails at once when Habitat is at capacity** (`capacity`) rather
  than retrying. Alternative: wakes' retry each minute for an hour. Why:
  simpler and visible; three such failures pause the schedule. Revisit if
  pilots hit it.
- **Alkuperä links the making conversation instead of quoting the person's
  original request** (round 4 showed the request). Why: quoting needs a
  read of the other conversation's history per page view; the link is one
  press away. Revisit with the place's usage.
- **The place's selection is `/schedules?schedule=…&pane=…`**, like
  Tuotokset' `?share=`, instead of round 6's `/schedules/<id>/<pane>`. Why:
  the places share one navigation model (`placeNavigation.ts`).
- **The place count and Habitat's lines read the list by polling** (every
  20–60 s, on focus and after each action), not through the snapshot. Why:
  no snapshot contract change for an experimental feature; the daemon
  still publishes a snapshot invalidation on every change.
- **While the feature is off (site or person), schedules stay listed and no
  run starts**; a run due meanwhile is a missed run when it comes back on
  (one catch-up within a day). Why: the same rule as a server outage.

