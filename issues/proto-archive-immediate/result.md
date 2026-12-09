# Arkistointi ja Kumoa heti · kierros 1

Kierros: `design-system/prototypes/rounds/2026-12-09-arkistointi-heti-1/`.
Rakennettu sivu: `design-system/prototypes/dist/2026-12-09-arkistointi-heti-1/offline.html`
(`node design-system/prototypes/build-round.mjs rounds/2026-12-09-arkistointi-heti-1`).
Tarkistuskuvat (96, vaalea/tumma, 1440/390): `/var/tmp/agent-keep/proto-archive-immediate/check/`.

**Akseli:** mitä palkin rivi tekee arkistointiklikkauksen ja
avustajakyselyn vastauksen välissä.

Sivu soittaa kahdeksan tilannetta omalla kellollaan (hidas tyhjä vastaus
1,5 s, nimetyt avustajat, tunnettu herätys, kieltäytyminen, kadonnut
vastaus, Kumoa ennen kuittausta, kolme nopeasti, toinen välilehti
palauttaa). Työpöytä ja 390 px puhelinkehys soittavat saman tilanteen
rinnakkain, ja loki näyttää ajat klikkauksesta (klikkaus → palaute, klikkaus
tai Arkistoi-vastaus → rivi poistuu). Kello-valinnan ¼× hidastus näyttää
välivaiheet. Rivejä voi myös arkistoida itse.

## Suunnat

- **0 Nyt (tuotanto).** Rivi ei muutu. Muotoilematon "Luetaan avustajien
  tilaa…" ilmestyy sovelluskehyksen yläpuolelle, koska tuotanto piirtää sen
  ennen kehystä, ja koko näkymä siirtyy rivin verran alas. Rivi lähtee vasta
  vastauksen jälkeen (1,5 s:n vastauksella noin 1,5 s). Kun tarkistus on
  kesken, toisen rivin klikkaus ei tee mitään
  (`useHelperArchiveConfirmation`: `if (active.current) return false`), joten
  "kolme nopeasti" arkistoi vain ensimmäisen. Kun toinen välilehti palauttaa
  keskustelun, Kumoa-ilmoitus jää kiireiseksi (Palauta pois käytöstä) ja
  näkyviin, kunnes sen sulkee.
- **1 Heti.** Rivi lähtee aina heti, ilmoitus ja Palauta näkyvät heti, ja
  arkistointi ja avustajakysely lähtevät rinnakkain. Herätys (tilannekuvasta)
  kerrotaan ilmoituksessa heti ja avustajat vastauksen jälkeen. Silloin
  ilmoitus ei sulkeudu 8 s:n kuluttua vaan odottaa ×:ää. Kysymysikkunaa ei
  ole. Hinta: herätys perutaan kysymättä, ja ainoa paluutie on ilmoituksen
  Palauta (vain ilmoituksen Kumoa tuo herätykset takaisin, myöhempi palautus
  arkistosta ei tuo). Nopeissa arkistoinneissa uusi ilmoitus korvaa vanhan,
  joten aiempien arkistointien avustaja- ja herätystieto katoaa näkyvistä.
- **2 Kuittaa.** Rivi himmenee heti tuotannon odottavan rivin tyylillä
  (`pendingLabel`, `.ah-pending-item`) ja sanoo ajan paikalla
  "tarkistetaan…". Se lähtee, kun host vastaa tyhjää, tai kysymys aukeaa,
  jolloin rivi pysyy himmeänä vastaukseen asti. Arkistoi-vastauksen jälkeen
  rivi lähtee heti, ja Peruuta palauttaa rivin ennalleen. Rivit tarkistuvat
  toisistaan riippumatta, joten kolme nopeaa klikkausta himmentää kolme
  riviä. Palaute tulee heti, mutta rivi lähtee vasta vastauksen jälkeen, joten
  tutkimuksen alle 100 ms:n tavoite rivin poistumiselle ei täyty.
- **3 Todistettu.** Jos tilannekuvassa on tuore havainto, ettei
  keskustelulla ole avustajia, rivi lähtee heti ilman kyselyä. Herätys
  kysytään heti ilman kyselyä, koska tilannekuva jo nimeää sen. Jos havainto
  puuttuu tai on vanha ("Reittikartan päivitys") tai tilannekuva laskee
  ajoja ("Kuvagallerian koko"), rivi kuittaa kuten suunnassa 2. Kolme
  nopeasti: kaksi lähtee 0 ms:ssa, kolmas tarkistuu.

Kaikissa suunnissa on sama Kumoa ennen kuittausta: rivi palaa heti, palautus
jonoutuu arkistoinnin perään (MutationLayerin yksi kirjoitus kerrallaan), ja
ilmoitus näyttää etenemistä, kunnes host vahvistaa. Kieltäytyminen palauttaa
rivin, ja ilmoitus kertoo syyn. Kadonneen vastauksen jälkeen rivi pysyy
poissa, ja ilmoitus sanoo "tarkistetaan", kunnes uusi tilannekuva vahvistaa.

**Suositus: 3 Todistettu**, jos host voi antaa tuoreen negatiivisen
havainnon. Se on ainoa suunta, jossa tavallinen arkistointi täyttää alle
100 ms:n tavoitteen rivin poistumiselle eikä silti piilota kysymystä
herätyksestä tai avustajista, joista Jarin pitää päättää. Ilman havaintoa se
on suunta 2, joka on rehellinen mutta ei tavoitteen nopeuksinen.
Suunta 1 on nopein, mutta se muuttaa herätyksen perumisen kysytystä
jälkikäteen kerrotuksi.

## Host-faktat

Nyt olemassa:

- `GET /api/v1/agents/<id>/spinoffs` (natiivit havainnot ja Taskfleetin
  version, listan ja yksityiskohdat, 5 s:n raja hostissa ja 10 s
  selaimessa); `useHelperArchiveConfirmation` odottaa sitä aina ennen
  riviä.
- Tilannekuvassa ovat `spinoffs_working`/`spinoffs_idle` ja keskustelun
  herätykset (`wakes`). Tyhjät laskurit eivät ole tuore negatiivinen havainto
  (tutkimus, kohta "Before row removal").
- `MutationLayer`: avaimen mukainen overlay, yksi kirjoitus kerrallaan ja
  seuraaja jonoon, hidas vaihe 2 s:n jälkeen, sekä kieltäytymisen,
  kadonneen ja epävarman vastauksen erottelu. Arkistointi-POST tarkistaa
  havaintotokenin.
- Tuotannon `pendingLabel` + `.ah-pending-item` (tasainen himmennys, ei
  vilkkumista; ADR 0023) on jo olemassa sulkemisessa. Rivillä ei ole
  näkyvää tekstiä odotukselle, vain `title`/kuvaus.
- `ArchiveNotice`: 8 s:n elinaika, jota pitävät hover, fokus, `busy` ja
  `problem`. Toimintoa ei voi pitää auki niin, että Palauta pysyy käytössä.

Mitä tuotanto tarvitsisi:

- Suunta 2: `AgentNavItem`-rivi, joka näyttää odotuksen sanan ajan
  paikalla (prop, ei kierroksen CSS-temppua). Samalla poistetaan yhden
  aktiivisen tarkistuksen rajoitus, ja kysymykset jonoutuvat yksi
  kerrallaan.
- Suunta 3: tilannekuvaan keskustelukohtainen avustajahavainto, joka
  kertoo tilan (ei avustajia, on avustajia, tuntematon) ja kursorin, jolla se
  havaittiin. Lisäksi arkistointi-POSTin pitää tarkistaa, ettei uusia
  avustajia ole tullut havainnon jälkeen, ja kieltäytyä muuten. Tämä on
  sopimusmuutos (`contracts/v1/`) ja hostin havaintopolku, joten se kulkee
  arkkitehtuuripäätöksenä ennen koodia. Yksikkö A:n (arkistoinnin esitarkistuksen
  nopeutus) mittaus kertoo, saako havainnon halvalla tilannekuvan
  rakennuksessa.
- Suunta 1: `ArchiveNotice` tarvitsee pitotilan, joka ei poista Palauta-
  painiketta käytöstä (kierros simuloi sitä ohittamalla ajastimen
  sulkemisen). Lisäksi pitää päättää, saako herätyksen perua kysymättä.

## Päätökset myöhempää tarkistusta varten

- **Tuotannon kuvaus.** Tilarivi näytetään kehyksen yläpuolella
  muotoilemattomana, koska tuotanto piirtää sen `AccountPreferencesProvider`in
  ensimmäiseksi lapseksi ennen kuorta. Vaihtoehto oli näyttää se ilmoitusalueella.
  Kuvaus perustuu koodin jäljitykseen, ei labikaappaukseen.
- **Puhelimen ilmoitus** on palkin yläreunassa. Tuotannossa palkki on
  puhelimessa laatikko, ja ilmoitus menee sivun yläpalkkiin (NoticeArea).
  Vaihtoehto oli mallintaa laatikko. Valinta tehtiin, jotta kierros
  vertaa riviä eikä laatikon kerrosta. Toteutuksessa tarkistetaan, näkyykö
  ilmoitus laatikon ollessa auki.
- **Ilmoitus nopeissa arkistoinneissa** korvautuu kaikissa suunnissa uudella,
  kuten tuotannossa (sama laji korvaa vanhan). Vaihtoehto oli koottu
  "Arkistoitu 3 keskustelua · Palauta kaikki". Se jätettiin pois, jotta akseli
  pysyy rivissä. Kysymys alla.
- **Kadonnut vastaus:** simuloitu host oli ehtinyt arkistoida, joten
  uudelleenluku vahvistaa. Tapaus "ei arkistoitu" (rivi palaa ja ilmoitus
  kertoo) jätettiin pois, koska se näyttää samalta kuin kieltäytyminen.
- **Suunta 1 lukee avustajat myös herätysriville.** Herätys tunnetaan
  tilannekuvasta, mutta avustajat eivät, joten tieto täydentyy.
- **Ajat** ovat sivun simuloituja millisekunteja eivätkä piirtoaikoja.
  Tutkimuksen labimittaukset ovat issuessa
  `snappy-actions-research`.
- **Herätyksen kysymys suunnassa 3** aukeaa heti klikkauksesta ilman
  rivin kuittausta, koska kysymys itse on palaute. Vaihtoehto oli himmentää
  rivi kysymyksen alla. Tällä kierroksella rivi pysyy normaalina.

## Kysymykset Jarille

1. Saako tavallinen arkistointi poistaa rivin ennen kuin host on vastannut
   avustajista (suunnat 1 ja 3), vai pitääkö rivin pysyä näkyvissä, kunnes
   tiedetään, että kysyttävää ei ole (suunta 2)?
2. Jos suunta 3: hyväksytkö tilannekuvaan keskustelukohtaisen tuoreen
   avustajahavainnon ja arkistointi-POSTin uudelleentarkistuksen (sopimus-
   ja host-muutos, oma päätös ennen koodia)?
3. Saako herätyksen perua kysymättä, kun ilmoitus kertoo sen ja Palauta tuo
   sen takaisin (suunta 1), vai kysytäänkö aina ennen kuin rivi lähtee?
4. Kun arkistoit monta peräkkäin, riittääkö viimeisimmän Kumoa, vai
   kootaanko ilmoitus ("Arkistoitu 3 · Palauta kaikki")?

## Sivulöydökset (tuotanto, koodista jäljitetty)

- Toinen arkistointi avustajatarkistuksen aikana ohitetaan hiljaa.
- Kun toinen välilehti palauttaa keskustelun, Kumoa-ilmoitus jää kiireiseksi
  ja pidetyksi, kunnes sen sulkee (`busy` lasketaan tilannekuvasta).
- Tilarivi "Luetaan avustajien tilaa…" piirretään muotoilematta
  sovelluskehyksen yläpuolelle.

Valittu suunta korjaa nämä toteutuksessaan, joten niistä ei tehty erillisiä
issueita.
