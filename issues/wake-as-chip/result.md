# Odottava herätys siruna kentän yllä

## Kierros 2

Kierros: `design-system/prototypes/rounds/2026-11-29-heratys-siruna-2/`
(rakennus- ja tarkistusohje sen `NOTES.md`:ssä). Näkymä kokoaa tuotannon
kehyksen, keskustelun, kentän, taustapalkin, tiedostosirun ja nykyisen
herätyspaneelin muuttamattomina; herätyssiru ja suuntien 1 ja 3 paneelit ovat
kierroksen omia. *Tilanne*-valinta näyttää yhden herätyksen, sirun
avattuna, pian heräävän herätyksen ja kolme herätystä; *Leveys* näyttää
puhelinsarakkeen. `check.mjs`: 1052 tarkistusta läpi (vaalea ja tumma 1440,
vaalea 390, kaikki tilat ja vuorovaikutukset, konsoli puhdas).

Akseli: **mitä siru sanoo ja mihin aika, muistiinpano ja toiminnot
avautuvat**.

- **1 Ponnahdus**: siru sanoo kellonajan (`22.22`, useammasta `+2`);
  painallus avaa kelluvan paneelin sirujen yläpuolelle tiedostolistan
  tapaan, keskustelu ei liiku, ja jokaisella herätyksellä on oma korttinsa ja
  toimintonsa.
- **2 Paikallaan**: siru sanoo `Herätys 22.22`; painallus näyttää nykyisen
  paneelin sellaisenaan nykyisellä paikallaan, keskustelu nousee, ja vain
  seuraavaa herätystä voi muuttaa kuten nyt.
- **3 Taustatyössä**: siru on taustatyön merkki (kello ja lukumäärä);
  painallus avaa taustapaneelin Herätykset-välilehden, jossa herätys on yksi
  rivi, ja rivi avaa muistiinpanon ja toiminnot.

Kaikissa: alle 15 minuutin päässä siru näyttää lähtölaskennan (`4 min`)
korostusreunuksella, ja viimeisen herätyksen peruminen vie sirun.

**Suositus: 1 Ponnahdus.** Siru kertoo yhdellä silmäyksellä sen, mitä
herätyksestä useimmiten halutaan tietää (milloin), ilman että se pitää
avata, ja avattu paneeli toimii kuten viereinen tiedostosiru, joten uutta
mallia ei tule. Keskustelu ei hyppää avattaessa, ja useampi herätys on
hallittavissa yksitellen. 2 on pienin muutos mutta jättää useamman
herätyksen ongelman ennalleen ja liikuttaa keskustelua; 3 sopii yhteen
taustatyön kanssa, mutta pelkkä lukumäärä piilottaa ajan, joka on
herätyksen tärkein tieto, ja herätys ei ole taustalla käynnissä olevaa työtä.

### Kysymykset Jarille

1. Mikä suunta? (Suositus 1.)
2. Riittääkö sirussa pelkkä kellonaika (`22.22`, `su 22.22`), vai pitääkö
   sanan *Herätys* näkyä sirussa, kuten suunnassa 2?
3. Pitääkö herätyksen herättää huomio, kun se on pian (nyt lähtölaskenta ja
   korostusreunus alle 15 minuuttia ennen), vai riittääkö tavallinen siru
   herätykseen asti?

### Päätökset myöhempää tarkistusta varten

- **Sirun paikka rivissä**: tiedostosirun jälkeen, viimeisenä. Vaihtoehto:
  ensimmäisenä. Syy: herätys on harvinaisempi kuin tiedostot, ja tuotannossa
  `assets`-paikka on jo taustatyön merkkien jälkeen; herätys tulee samaan
  paikkaan, joten tuotantomuutos on pieni.
- **"Pian"-raja 15 minuuttia**. Vaihtoehdot: 5 tai 60 minuuttia. Syy:
  riittää ehtimään perua tai siirtää herätyksen ennen kuin agentti herää.
- **Useampi herätys suunnassa 1 ja 3: jokaisella omat toiminnot**.
  Tuotanto sallii nyt vain seuraavan muuttamisen (`ja 2 herätystä
  myöhemmin`). Syy: avattu paneeli on tilaa näyttää kaikki, ja daemonin
  `changeWake` ottaa jo herätyksen tunnisteen, joten muutos on
  käyttöliittymän.
- **Peruminen ilman vahvistusta** kaikissa, kuten tuotannossa nyt; kierros
  näyttää ilmoituksen, että agentille kerrotaan perumisesta seuraavan viestin
  mukana (tuotannon `cancelled`-rivin sisältö).
- **Avattu paneeli sulkeutuu** Escapella, rististä ja painalluksesta sen
  ulkopuolelle, kuten tiedostolista; suunnan 2 paneeli sulkeutuu vain
  sirusta, koska se on keskustelun virrassa eikä kellu.
- **Puhelinleveys ilman iframea**: *Leveys: Puhelin* näyttää keskustelun 390
  px sarakkeessa työpöydällä, joten tuotannon puhelimen mediakyselyt eivät
  siinä vaikuta; oikea puhelinasettelu näkyy, kun näkymän avaa puhelimessa
  (tarkistettu 390 px ikkunassa).

### Mitä näkymä olettaa hostilta

Ei mitään uutta: odottavat herätykset (`pendingWakeModels`: tunniste, aika,
muistiinpano) ja `changeWake`-toiminto (siirrä, peru) ovat jo
snapshotissa ja daemonissa.

Ruutukaappaukset: `/var/tmp/agent-keep/wake-as-chip/` (ei commitoitu).
