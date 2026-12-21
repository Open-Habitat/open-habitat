# Tarkistus 21.12.: valittu ja toteutettu, uutta kierrosta ei piirretty

**Suositus: sulje tämä issue.** Sulkeminen jää Jarille.

- **Valinta on tehty.** Kierroksen 1 *Lukukohta* ja kierroksen 2
  *Paikallaan* ovat yhdessä määrittely (item.md, päätökset 10.12.).
  Alla olevien kierrosten kysymys suunnasta ei siis ole enää auki.
- **Toteutus on mainissa** ja kuuluu julkaisuihin v0.1.16:sta alkaen:
  tavallinen ominaisuus ilman kokeilukytkintä (`b587c59f1`). Koodi on
  `web/src/app/useNewSinceAway.ts`, ja sitä käyttävät sekä oma keskustelu
  (`BrowserConversation.tsx`) että luettava historia (`HistoryView.tsx`).
- **Koodi vastaa määrittelyä pääkohdissa:** avautuminen erottimeen, kun
  uusi ei mahdu näkyviin; muistettu lukupaikka ensin, kun oli vieritetty
  ylös; painike ”Uutta alempana” / ”Seuraava lukematon”; viesti on luettu,
  kun sen loppu on näkynyt sekunnin. Selaintestit:
  `web/tests/conversation-return.spec.ts`. Tämä tarkistus luki koodin ja
  testien sisällön, ei ajanut testejä uudelleen.
- **Yksi sääntö muuttui valinnan jälkeen:** kirjoittaminen ei kuittaa
  lukemattomia (Jarin päätös 11.12., issue `new-since-away`).

Avoimeksi jääneet kohdat eivät ole tämän prototyypin valintoja:

- erottimen kellonaika, jaetun keskustelun osallistujan ja workerin
  tarkemmat näkymät, nopeasti ohi vieritetyn kuittaus sekä vanhemmalla
  sivulla oleva lukukohta on kirjattu toteutuksen issueen `new-since-away`
  (tila `testing`)
- luetun kulku laitteelta toiselle vaatisi hostiin uuden tallennetun
  tiedon; se on arkkitehtuuripäätös, ja toteutus jätti sen tietoisesti pois
- kierroksen 1 ehdottama palkin rivin laskuri ei ole hyväksyttyä työtä; jos
  se halutaan, se on oma prototyyppinsä.

# Kierros: ”Uutta, kun olit poissa”, kun olit vierittänyt ylös (10.12., kierros 2)

## Lyhyesti Jarille

Kierroksen 1 Lukukohta sellaisenaan, ja nyt sen avoin tapaus: Aino oli
vierittänyt keskustelussa ylös katsomaan sarakkeiden taulukkoa (klo 12.56),
kun lähti klo 13.27, ja sillä välin tuli uutta. Kierros näyttää, mihin
keskustelu avautuu, mistä hän tietää uudesta alempana ja mitä erottimelle
tapahtuu, sekä hetken vilkaisun (palaa 13.33, 2 viestiä) että pitkän
poissaolon (palaa 14.25, 7 viestiä) jälkeen. Vasemmalla tuotannon kuori
työpöydällä, oikealla 390 px:n keskustelusarake; puhelimella avattuna sivu
näyttää puhelinasettelun.

- Lähde: `design-system/prototypes/rounds/2026-12-10-uutta-kun-olit-poissa-2/`
- Rakennettu näkymä (ei versionhallinnassa):
  `design-system/prototypes/dist/2026-12-10-uutta-kun-olit-poissa-2/offline.html`
  (kopio: `/var/tmp/agent-keep/proto-new-since-away/round-2/offline.html`).
  Yksi itsenäinen tiedosto, ei iframeja eikä verkkoa.
- Kuvat: `/var/tmp/agent-keep/proto-new-since-away/round-2/check/`
  (`check-round.mjs`: kaikki suunnat vaaleana ja tummana, 1440 ja 390 px,
  jokaisen klikkauksen jälkeen; 72 kuvaa, konsoli puhdas).

Sivun kytkimet: **Pitkä poissaolo / Hetken muualla**, **Poistu tästä
kohdasta** (vieritä mihin tahansa, paina: paluu muistaa kohdan ja uusi
raportti tulee) ja **Alusta paluu**.

Suositus: **3 · Tauon mukaan**, raja 15 minuuttia.

- Hetken vilkaisu muualle ei siirrä lukijaa: hän oli kesken jonkin, ja
  ”Uutta alempana · 2 viestiä” kertoo, että alla on uutta.
- Tunnin päästä tärkein on se, mitä tuli (raportit, päätöksiä odottavat
  kysymykset), joten keskustelu avautuu erottimeen. Vanha kohta ei katoa:
  se on merkitty lankaan, ja erottimen ”Luit ylempänä ↑” vie sinne.
- Hinta: sama ele (paluu) avautuu eri kohtaan ajan mukaan, ja raja on
  näkymätön. Kumpikin tila kertoo kuitenkin itse, missä ollaan: alhaalla
  ”Uutta alempana” tai ylhäällä erotin ja lukukohdan linkki.

## Suunnat

Akseli: **mihin keskustelu avautuu, kun olit vierittänyt ylös, ja miten
uudesta tai vanhasta kohdasta kerrotaan**. Muu on kierroksen 1 Lukukohta.

- **1 · Paikallaan.** Avautuu täsmälleen siihen kohtaan, jota luit.
  Alhaalla kentän yllä ”Uutta alempana · 7 viestiä” vie erottimeen; kun
  erotin on näkynyt, painike vaihtuu Lukukohdan ”Seuraava lukematon”
  -painikkeeksi. Hetken ja pitkän poissaolon jälkeen sama. Ei koskaan siirrä
  lukijaa, mutta tunnin päästä uusi jää painikkeen taakse, ja vanha kohta
  ei välttämättä enää muistu mieleen.
- **2 · Uuteen.** Lukukohdan avautuminen sellaisenaan: erottimeen, tai
  loppuun, jos uusi mahtuu. Yläreunan ”Takaisin kohtaan, jota luit · klo
  12.56 ↑” vie vanhaan kohtaan täsmälleen; sen jälkeen alhaalla on ”Uutta
  alempana”. Painike näkyy, kunnes sitä käytetään tai kirjoitat. Uusi on aina
  edessä, mutta kesken jäänyt lukeminen keskeytyy myös minuutin
  vilkaisusta.
- **3 · Tauon mukaan.** Alle 15 minuutin tauko kuten 1, pidempi kuten 2,
  mutta vanha kohta on lankaan merkitty rivi ”Tässä luit, kun lähdit” ja
  erottimessa on linkki ”Luit ylempänä ↑” kelluvan painikkeen sijaan.

Sama kaikissa suunnissa:

- **Erotin** on ensimmäisen näkemättömän viestin yläpuolella. Vanhan
  lukeminen ei siirrä sitä, koska ylempänä luettu oli jo nähty. Se laskee
  lukemattomat (”7/7 lukematta” … ”7 viestiä, luettu”), pysyy käynnin ajan,
  ja lukemattomilla on reunaviiva. Kirjoittaminen kuittaa kaiken, vie
  loppuun ja poistaa myös lukukohdan merkin ja painikkeen.
- **Jos olit lopussa**, kun lähdit, mikään ei muutu kierroksesta 1.
- **Jos mitään uutta ei tullut**, keskustelu avautuu siihen kohtaan, jota
  luit.
- Toinen paluu (Poistu tästä kohdasta) muistaa sen kohdan, jossa olit
  silloin; erotin on ensimmäisen sen jälkeen näkemättömän yläpuolella.
- Puhelimella sama: alapainike kentän yllä, yläpainike yläpalkin alla.

## Host-tiedot

- Lukukohta on selaimen muistia keskustelua kohden: ylimmän näkyvän viestin
  `entry_key` ja siirtymä sen alusta, kuten kierroksen 1 nähdyt viestit.
  Hostiin ei tarvita uutta tilaa. Jos muistettua viestiä ei enää ole
  (tiivistetty pois), avautuminen menee kuten ”olit lopussa”.
- Suunta 3 tarvitsee lähtöhetken: selain kirjaa ajan, jolloin keskustelu
  viimeksi oli näkyvissä (välilehti piiloon, toinen keskustelu, sulkeminen).
  Sekin on selaimen omaa tietoa.
- Laitteiden välinen lukukohta on sama avoin arkkitehtuurikysymys kuin
  kierroksessa 1 (kysymys 2 alla).

## Myöhemmin tarkistettavat päätökset

- **Raja 15 minuuttia** suunnassa 3. Vaihtoehdot: 5 min (vain todellinen
  vilkaisu) tai 30 min. 15 min kattaa kahvin ja lyhyen palaverin, joiden
  jälkeen lukija vielä muistaa, mitä luki.
- **Raja on aika eikä uuden määrä.** Vaihtoehto: paikallaan, jos uutta on
  vähän. Määrä ei kerro, muistaako lukija vielä, mitä oli lukemassa; aika
  kertoo.
- **Paikallaan avautuminen, kun uutta ei tullut** (kaikissa suunnissa).
  Vaihtoehto: loppuun kuten nyt tuotannossa. Kun mitään ei tapahtunut, ei
  ole syytä siirtää lukijaa.
- **Lukukohdan merkki häviää vasta kirjoittaessa tai lähtiessä**, ei kun
  sen kohdalla käy. Muuten paluu uuteen ja takaisin vanhaan ei onnistuisi.
- **Suunnan 2 painike on yläreunassa**, koska vanha kohta on ylempänä;
  alhaalla on Uutta alempana. Kaksi kelluvaa painiketta ei ole näkyvissä
  yhtä aikaa.
- **Lukukohta tallentuu jatkuvasti** (ylin näkyvä viesti ja siirtymä), ei
  vain lähtiessä, koska välilehden sulkemista ei voi luotettavasti kuulla.

## Kysymyksiä Jarille

1. Mikä suunta, tai suositus 3 · Tauon mukaan? Jos 3, kelpaako 15 minuutin
   raja?
2. Kierroksen 1 kysymykset 2 (luettu laitteelta toiselle) ja 3 (erotin
   workerin omassa keskustelussa) ovat yhä auki ja koskevat lukukohtaa
   samalla tavalla.

## Mitä seuraavaksi

Jos suunta valitaan, seuraava askel on toteutus-issue: Lukukohta
(kierros 1) ja valittu avautumissääntö `ConversationTimeline`en selaimen
muistilla. Kierroksen 1 ehdottamat kaksi avointa asiaa (uutta kesken
lukemisen, palkin rivin laskuri) voi tehdä kierroksena 3 ennen sitä tai
ratkaista toteutuksessa Lukukohdan logiikalla; ehdotan jälkimmäistä, koska
laskuri ja reunaviiva jo kertovat saman.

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
