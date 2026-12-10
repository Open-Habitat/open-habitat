# Kierros: ”Uutta, kun olit poissa” kaikissa keskusteluissa (10.12., kierros 1)

## Lyhyesti Jarille

Aino jätti tavallisen keskustelun ”Jäsenrekisterin siirto” klo 13.12, kun
kaksi workeria jäi töihin, ja palaa klo 14.25. Sillä välin tuli kolme
workerin raporttia, agentin vastauksia ja moninpelissä Eeron kaksi viestiä:
paljon uutta, monta ruudullista. Kierros näyttää, mihin keskustelu
avautuu, miten pitkä uusi luetaan ja milloin erotin lähtee. Vasemmalla
tuotannon kuori työpöydällä, oikealla 390 px:n keskustelusarake; puhelimella
avattuna sivu näyttää oikean puhelinasettelun.

- Lähde: `design-system/prototypes/rounds/2026-12-10-uutta-kun-olit-poissa-1/`
- Rakennettu näkymä (ei versionhallinnassa):
  `design-system/prototypes/dist/2026-12-10-uutta-kun-olit-poissa-1/offline.html`
  (kopio: `/var/tmp/agent-keep/proto-new-since-away/offline.html`). Yksi
  itsenäinen tiedosto, ei iframeja eikä verkkoa, joten se avautuu
  Habitat-näkymänä.
- Kuvat: `/var/tmp/agent-keep/proto-new-since-away/`: `check/` on
  kierroksen tarkistus (kaikki suunnat vaaleana ja tummana, 1440 ja 390 px,
  jokaisen klikkauksen jälkeen), `probe/` kehysten kuvat avautumisesta,
  luvusta, paluusta, kirjoittamisesta ja Vähän uutta -tilasta. Skriptit
  `probe.mjs` ja `probe-resume.mjs` samassa hakemistossa.

Sivun kytkimet: **Paljon / Vähän uutta**, **Moninpeli / Tavallinen
keskustelu**, **Poistu nyt, uusi raportti tulee, palaa** (näyttää, mihin
erotin siirtyy toisella paluulla) ja **Alusta paluu**. Keskustelussa voi
vierittää, painaa suunnan painikkeita ja kirjoittaa kenttään.

Suositus: **3 · Lukukohta**.

- Lyhyt uutinen ei muuta mitään nykyisestä: kun uusi mahtuu näkyviin,
  keskustelu avautuu loppuun ja erotin näkyy sen yläpuolella.
- Pitkä uusi ei hukkaa alkuaan: keskustelu avautuu erottimesta, kuten
  suunnassa 1, eikä ensimmäistä raporttia tarvitse etsiä ylhäältä.
- Kesken jäänyt lukeminen jatkuu oikeasta kohdasta. Suunnissa 1 ja 2
  pelkkä avaaminen kuittaa kaiken, myös sen, mitä ei koskaan vieritetty
  näkyviin; kolmannessa raportissa olevaa päätöstä ei silloin enää löydä
  erottimesta.
- Hinta: selain seuraa viestikohtaisesti, mikä on ollut näkyvissä, ja
  reunaviiva lisää langalle uuden merkin. Jos reunaviiva tuntuu liialta,
  avautuminen ja nähty-sääntö toimivat ilman sitäkin; erottimen laskuri
  kertoo saman.

## Suunnat

Akseli: **mihin keskustelu avautuu, kun palaat sinne, ja milloin uusi
lasketaan nähdyksi**.

- **1 · Erottimeen.**
  - *Avautuu*: aina erottimesta, ensimmäinen uusi viesti ylimpänä.
    Kelluva ”Viimeisimpään · 7 alempana” kertoo, paljonko uutta on vielä
    näkymän alapuolella, ja vie loppuun.
  - *Nähty*: koko käynti. Erotin pysyy paikallaan käynnin ajan, myös
    kirjoittaessa, ja poistuu, kun lähdet. Seuraavalla paluulla erotin on
    vain sen edellä, mikä tuli tämän käynnin jälkeen.
  - Lyhyt uutinen: avautuu silti erottimesta, mikä on käytännössä loppu.
- **2 · Uusimpaan.**
  - *Avautuu*: uusimpaan kuten nyt. Erotin odottaa langassa, ja
    yläreunan ”Uutta, kun olit poissa · 11 viestiä ↑” vie siihen, kunnes
    erotin on vieritetty näkyviin. Sen jälkeen tuotannon oma
    Viimeisimpään-painike vie takaisin.
  - *Nähty*: avaaminen. Erotin poistuu, kun kirjoitat (vastaat siis jo
    nykyhetkeen) tai lähdet.
  - Vähiten muutosta tuotantoon, mutta pitkän uuden alku jää
    painikkeen taakse.
- **3 · Lukukohta.**
  - *Avautuu*: loppuun, jos kaikki uusi mahtuu näkyviin; muuten
    erottimesta.
  - *Nähty*: viesti on nähty, kun sen loppu on ollut näkyvissä noin
    sekunnin (tai se on vieritetty ohi ylöspäin). Lukemattomilla on
    vasemmalla korostusvärinen reunaviiva, joka häipyy, kun viesti on
    nähty. Erotin laskee ”7/11 lukematta” ja lopuksi ”11 viestiä, luettu”.
    Kelluva ”Seuraava lukematon · 7” vie seuraavaan, jota ei ole vielä
    nähty. Kirjoittaminen kuittaa kaiken.
  - Kesken jäänyt jatkuu: jos lähdet ennen loppua, seuraava paluu avautuu
    ensimmäisestä näkemättömästä, ja erotin on siinä.

Sama kaikissa suunnissa:

- Erotin on ensimmäisen näkemättömän viestin yläpuolella. Uutta on
  agentin vastaus, workerin raportti (tuotannon `AgentLetter`, kuten
  agenttien väliset viestit nyt) ja moninpelissä toisen ihmisen viesti.
  Omat viestit eivät koskaan ole uutta.
- Erotin tulee vain, kun keskustelussa on jotain näkemätöntä. Keskustelu,
  jossa kävit ja jossa ei sen jälkeen tapahtunut mitään, avautuu kuten nyt.
- Erottimen ulkoasu on moninpelin kierroksen suunnan 2 viiva ja teksti
  korostusvärillä; teksti kertoo, mistä asti (”klo 13.12 jälkeen”) ja
  kuinka paljon.
- Puhelimella sama: kelluvat painikkeet ovat tuotannon paikoilla (alhaalla
  kentän yllä, suunnan 2 painike yläpalkin alla).

## Host-tiedot: mitä on nyt ja mitä tuotanto tarvitsisi

- **Kaikki suunnat toimivat selaimen omalla muistilla.** Selain muistaa
  keskustelukohtaisesti, mitkä viestit se on näyttänyt (suunnat 1 ja 2:
  viimeisin näytetty viesti; suunta 3: näytetyt viestit tai niiden
  viimeinen yhtenäinen kohta). Hostiin ei tarvita uutta tilaa, kuten
  moninpelin kierroksessa jo todettiin.
- **Toinen laite**: selaimen muisti on laitekohtainen. Puhelimella luettu
  näyttää työpöydällä yhä uutena. Jos sen pitää kulkea laitteelta
  toiselle, tarvitaan henkilön lukukohta keskustelua kohden hostissa,
  mikä on uusi tallennettu tieto ja siis arkkitehtuuripäätös (kysymys 2).
- **Viestien tunnisteet**: erotin tarvitsee vakaan tunnisteen jokaiselle
  historian viestille, jotta muistettu kohta löytyy uudelleen. Historian
  merkinnöillä on jo pakollinen `entry_key` (`history.schema.json`,
  `entry`), ja sivutus osaa hakea kohdan ympäriltä (`next_before`,
  `next_after`); kierros olettaa, että avain pysyy samana keskustelun
  tiivistyksen ja uudelleenkäynnistyksen yli, mikä tarkistetaan
  toteutuksessa. Jos muistettu viesti on tiivistetty pois, erotin
  jätetään pois ja keskustelu avautuu loppuun.
- Rivin lukumerkki palkissa (”luettu”) on eri asia kuin erotin: se kertoo,
  onko vuoro avattu, ei mitä on luettu. Kierros ei muuta sitä.

## Myöhemmin tarkistettavat päätökset

- **Workerin raportti on uutta kuten agentin vastaus.** Vaihtoehto:
  vain agentin oma vastaus. Raportti on usein se, minkä takia palaa.
- **Kirjoittaminen**: suunnassa 1 erotin jää, suunnassa 2 se lähtee ja
  suunnassa 3 kaikki kuitataan nähdyksi. Valitsin suunnan omaan
  logiikkaan sopivan säännön; kirjoittaminen tarkoittaa, että olet
  nykyhetkessä.
- **Lukukohdan raja on noin sekunti näkyvissä.** Vaihtoehto: heti, kun
  viestin loppu näkyy. Heti merkitseminen kuittasi avautuessa kaiken
  ruudulla näkyvän ennen kuin ehti lukea, ja reunaviiva katosi
  välittömästi.
- **Ohi vieritetty ylöspäin on nähty.** Vaihtoehto: vain viipymällä.
  Muuten nopea vieritys loppuun jättäisi kaiken lukemattomaksi.
- **Suunnan 3 avautuminen loppuun, jos uusi mahtuu.** Vaihtoehto: aina
  erottimesta. Lyhyellä uutisella ero on pieni, mutta loppuun avautuminen
  pitää kentän ja uusimman vierekkäin kuten nyt.
- **Viimeisimpään-painikkeen teksti suunnassa 1 on kierroksen oma**
  (”Viimeisimpään · 7 alempana”). Tuotannon painike sanoo ”● Uusi vastaus
  (n)”, mikä ei sovi, kun alempana on raportteja ja ihmisten viestejä.
- **Erotin ei ole tarttuva** yläreunaan. Vaihtoehto: tarttuva erotin
  näyttäisi laskurin koko ajan. Jätin sen pois, koska yläreunassa on jo
  otsikko, ja puhelimella tila on niukka.

## Kysymyksiä Jarille

1. Mikä suunta, tai suositus 3 · Lukukohta? Jos 3, pidetäänkö reunaviiva
   vai riittääkö erottimen laskuri?
2. Pitääkö luetun kulkea laitteelta toiselle (luet puhelimella, työpöytä
   ei näytä sitä uutena)? Jos pitää, teen hostin lukukohdasta oman
   arkkitehtuuri-issuen ennen koodia. Jos ei, kaikki jää selaimeen.
3. Kuuluuko erotin myös workerin omaan keskusteluun (kun avaat workerin
   näkymän, jossa se on tehnyt työtä poissa ollessasi), vai vain
   keskusteluihin, joissa olet itse puhunut?

## Mitä seuraavaksi

Ehdotan kierrosta 2 valitun suunnan ympäriltä kahdella asialla, jotka
tämä kierros jätti auki: (a) mitä tapahtuu, kun uutta tulee **kesken
lukemisen** (agentti vastaa tai raportti saapuu, kun olet erottimen
kohdalla: siirtyykö laskuri, ilmestyykö painike, liikkuuko näkymä), ja
(b) **palkin rivi** palatessa: näkyykö rivillä, kuinka paljon uutta
keskustelussa on, ja häviääkö se lukiessa samaan tahtiin kuin erotin.
Jos suunta valitaan sellaisenaan, seuraava askel on toteutus-issue
selaimen muistilla ja erottimella `ConversationTimeline`en.
