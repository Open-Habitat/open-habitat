# Kierros: osallistujan kuvakaappaus (21.12., vaihe 9, kierros 1)

Missä osallistuja tarkistaa yhden kuvakaappauksen ja sen yleisön ennen
lähetystä?

- **1 Kentän yllä**: kuva, yleisö ja malli viestikentässä tekstin yllä; tavallinen Lähetä.
- **2 Tarkistusarkki**: iso kuva, ihmiset nimeltä ja kuvateksti arkissa keskustelun päällä; arkin oma Lähetä.

Suositus: **1**. Yleisö ja malli lukevat molemmissa ennen lähetystä, ja kuva on
silti tavallinen viesti. Suunta 2 on parempi, jos suurin huoli on kuvaan
vahingossa jäänyt sisältö.

- Perustelut, tilanteet, hostin oletukset ja kysymykset: `design-system/prototypes/rounds/2026-12-21-moninpeli-kuvakaappaus-1/NOTES.md`
- Rakennettu näkymä (ei versionhallinnassa): `design-system/prototypes/dist/2026-12-21-moninpeli-kuvakaappaus-1/offline.html`
- Kuvat: `/var/tmp/agent-keep/2026-12-21-moninpeli-kuvakaappaus-1/` (`tilat/` jokainen tilanne kehyksittäin DSF 2, `check/` kierroksen tarkistus)

Ratkaistava ennen toteutusta: `multiplayer-participant-images` pitää jonossa
olevan kuvan vain lähettäjällä, mutta 9.12. valittiin, että jonon viestit
näkyvät kaikille heti. Kierros noudattaa jälkimmäistä.

---

# Kierros: palkin tila, kun keskustelu kysyy sinulta lupaa (10.12., vaihe 8, kierros 2)

## Lyhyesti Jarille

Tänään palkki näyttää työkalun luvan, osallistujan odottavan pyynnön ja
agentin kysymyksen täsmälleen samoin kuin uuden vastauksen: koputtava
merkki Sinun vuorosi -osiossa. Kierros vertaa kolmea tapaa erottaa
kysyminen uudesta vastauksesta ja työstä. Kaikki keskustelut, ei vain
moninpeli. Ainon palkissa kolme kysyy (lupa, Villen pyyntö, kysymys),
kaksi on uusia vastauksia ja kolme työskentelee.

- Lähde: `design-system/prototypes/rounds/2026-12-10-lupa-palkissa-1/`
- Rakennettu näkymä (ei versionhallinnassa):
  `design-system/prototypes/dist/2026-12-10-lupa-palkissa-1/offline.html`
  (kopio: `/var/tmp/agent-keep/proto-multiplayer-views/lupa-palkissa-1/offline.html`).
  Yksi tiedosto, ei kehyksiä, ei verkkopyyntöjä.
- Kuvat: `/var/tmp/agent-keep/proto-multiplayer-views/lupa-palkissa-1/check/`
  (kaikki suunnat vaaleana ja tummana, 1440 ja 390 px, jokaisen klikkauksen
  jälkeen).

Joka suunnassa rinnakkain leveä palkki, kapea palkki, avattu keskustelu ja
puhelin valikko auki. Avaa kysyvä rivi ja päätä: rivi siirtyy heti
Käynnissä-osioon ja näyttää hetken ”Sallittu”, ”Ei sallittu” tai
”Vastattu”. *Uusi lupapyyntö saapuu* tuo uuden kysyvän rivin.

Suositus: **1 Merkki**, kapeassa palkissa ja puhelimessa samoin.

- Se on ainoa, joka erottaa kysymisen kaikissa paikoissa samalla tavalla:
  leveä rivi, kapea rengas, työtilarivi ja puhelimen valikkomerkki.
  Sana ei mahdu kapeaan palkkiin eikä valikkomerkkiin, ja suunnan 3
  järjestys katoaa kapeasta palkista ja valikosta kokonaan.
- Rivit pysyvät aikajärjestyksessä, joten rivi ei hyppää, kun sama
  keskustelu vuorottelee kysymisen ja vastaamisen välillä. Suunnassa 3 rivi
  vaihtaa ryhmää joka kerta.
- Aika säilyy näkyvissä; suunta 2 vie sen, ja ”kauanko lupa on odottanut”
  on juuri se, mitä kysyvästä rivistä haluaa tietää.
- Kuvake on pieni (14 px), joten se nojaa myös lihavointiin. Jos se on
  liian hento, suunnan 3 sävypohja on helppo lisätä samaan riviin ilman
  omaa ryhmää.

## Suunnat

Akseli: **miten kysyminen erottuu uudesta vastauksesta ja työstä**.
Kaikissa suunnissa kysyvä keskustelu on Sinun vuorosi -osiossa (kuten
tänään), merkki koputtaa vuoron värissä, ja päätöksen jälkeen rivi siirtyy
Käynnissä-osioon, koska agentti jatkaa.

- **1 · Merkki.** Avain (lupa tai osallistujan pyyntö) tai kysymysmerkki
  (agentin kysymys) vuoron värisenä pyöränä rivin merkin kulmassa ja
  otsikko lihavoituna. Kapeassa palkissa sama pyörä renkaan kulmassa.
  Työtilarivillä avain luvun vieressä. Puhelimen valikkomerkissä luku ja
  avain.
- **2 · Sana.** Ajan paikalla vuoron värinen pilli Lupa, Pyyntö tai
  Kysyy, otsikko lihavoituna. Kapeassa palkissa pilli kuvakkeen alla.
  Työtilarivillä ”1 lupa”. Puhelimen yläpalkissa valikon vieressä
  ”3 lupaa”.
- **3 · Kärjessä.** Kysyvät rivit Sinun vuorosi -osion kärkeen omaan
  ryhmäänsä ”Kysyy sinulta” vuoron sävypohjalla ja -reunalla, uudet
  vastaukset alle ryhmään ”Uudet vastaukset”. Kapeassa palkissa kysyvät
  ensin sävypohjalla. Valikkomerkki ja työtilarivin luku vuoron värisiä,
  kun jokin kysyy.

## Host-tiedot: mitä on nyt ja mitä tuotanto tarvitsisi

- Rivin malli tuntee jo `question`-lipun (agentti kysyy ja odottaa), ja
  `agentMark` antaa sille saman `waiting`-tilan kuin uudelle vastaukselle.
  Suunnat 1 ja 2 tarvitsevat rivimalliin kysymisen lajin (lupa, pyyntö,
  kysymys); suunta 3 pelkän lipun.
- Työkalun lupa ja osallistujan odottava pyyntö täytyy näkyä
  snapshotissa keskustelun tilana, jotta palkki voi näyttää ne avaamatta
  keskustelua. Odottava pyyntö on jo päätetty telakkaan (vaiheen 4
  kierros 2); onko työkalun lupa snapshotissa nyt kaikille keskusteluille,
  on tarkistettava ennen toteutusta. Uutta tallennetta ei tarvita: tila on
  Pin ja hostin nykyinen odotustila.
- Työtilarivin vihje (`WorkspaceHint`) tarvitsee kysyvien määrän
  odottavien rinnalle.

## Myöhemmin tarkistettavat päätökset

- **Kysyvä keskustelu on Sinun vuorosi -osiossa.** Vaihtoehto oli oma
  osio palkin ylimpänä. Valittu, koska kysyminen on vuorosi siinä missä
  vastauskin, ja oma osio olisi neljäs osio palkkiin.
- **Lupa ja osallistujan pyyntö näyttävät samalta (avain).** Vaihtoehto
  oli kasvot tai ihmisten kuvake pyynnölle. Valittu, koska omistajalle
  molemmat ovat samaa: agentti ei jatka ennen kuin sallit. Moninpelirivillä
  on lisäksi sovittu ihmisten kuvake, ja kuka pyysi, kerrotaan rivin
  kuvauksessa.
- **Osallistujan rivi, joka odottaa omistajaa, ei ole kysyvä.** Se on
  Käynnissä-osiossa odottavana (Kirjaston aukioloajat), koska häneltä ei
  kysytä mitään.
- **Päätöksen jälkeen rivi siirtyy heti Käynnissä-osioon** ja näyttää
  hetken vihreän ”Sallittu”-pillin. Vaihtoehto oli jäädä paikalleen kunnes
  agentti on vastannut. Valittu, koska agentti oikeasti jatkaa työtä heti.
- **Ääni.** Kysyminen soi kerran kuten uusi vastaus nyt; eri ääntä luvalle
  ei ehdoteta tällä kierroksella.

## Kysymyksiä Jarille

1. Riittääkö pieni kuvake, vai tarvitaanko suunnan 3 sävypohja lisäksi?
2. Pitäisikö kysymisen soida eri äänellä kuin uusi vastaus?
3. Kertooko avain myös osallistujan pyynnön, vai tarvitseeko se oman
   kuvakkeen?

## Mitä seuraavaksi

Ehdotus: kun palkin tila on valittu, vaihe 7 (luvat keskustelukohtaisesti:
muistetut luvat ja Salli aina tässä keskustelussa), koska avattu
keskustelu tällä kierroksella jo näyttää sen napin ilman sovittua
merkitystä. Vaihtoehtona `proto-new-since-away` (paluun erotin) omana
kierroksenaan.

# Kierros: läsnäolo ja ilmoitukset (10.12., vaihe 8, kierros 1)

## Lyhyesti Jarille

Aino (omistaja) kutsuu Villen ja Eeron moninpeliin. Ville pyytää jotain,
mikä tarvitsee työkaluja, kun Aino on toisessa keskustelussa. Aino päättää,
kun Ville on jo omassa keskustelussaan, ja Eero kirjoittaa sillä välin.
Kierros näyttää kaksi asiaa: kuka on keskustelussa nyt (vihreän pisteen
lisäksi) ja miten ihminen saa tietää kutsusta, toisen ihmisen viestistä,
omistajan päätöksestä ja agentin kysymyksestä omistajalle. Vasemmalla
osallistuja (Ville) ja oikealla omistaja (Aino) samalla hetkellä,
työpöydällä ja 390 px puhelimessa.

- Lähde: `design-system/prototypes/rounds/2026-12-10-moninpeli-lasnaolo-1/`
- Rakennettu näkymä (ei versionhallinnassa):
  `design-system/prototypes/dist/2026-12-10-moninpeli-lasnaolo-1/offline.html`
  (kopio: `/var/tmp/agent-keep/proto-multiplayer-views/lasnaolo-1/offline.html`)
- Kuvat: `/var/tmp/agent-keep/proto-multiplayer-views/lasnaolo-1/`
  (`check/`: kierroksen tarkistus kaikista suunnista vaaleana ja tummana,
  1440 ja 390 px leveinä jokaisen vaiheen jälkeen; `frames/`: jokainen
  kehys täysikokoisena joka vaiheessa ja teemassa, suunnan 3 järjestelmän
  ilmoitus sekä kehysten sisäinen kokeilu: kutsurivin avaus, sirun avaus ja
  paluu, ilmoituksen avaus ja Salli kaikki, ilmoituksen sulkeminen, Lähetä;
  kokeilun skripti on `frames-check.mjs` samassa hakemistossa)

Yläpalkin *Vaihe*: 1 Aino kutsuu, 2 paikalla ja Eero kirjoittaa, 3 agentti
kysyy Ainolta, 4 Aino päätti ja Eero kirjoitti (oletus), 5 Ville palaa.
Kehyksissä voi avata keskustelun palkin riviltä, sirusta tai ilmoituksesta
ja päättää omistajana; Villen kutsun tai paluun avaaminen vie tarinan
vaiheeseen 2 tai 5. Kehyksen otsikkorivi kertoo, soiko ääni ja mitä
välilehti näyttää.

Suositus: **1 Palkissa** ja suunnasta 2 vain **”Uutta, kun olit poissa”**.

- Palkki, Sinun vuorosi -osio, ääni ja puhelimen valikon luku kertovat jo
  kaikki neljä tapahtumaa. Mikä tulee Sinun vuorosi -osioon (kutsu,
  päätös sinun pyynnöstäsi, agentti kysyy sinulta), soi kerran; muiden
  viestit näkyvät lukuna eivätkä keskeytä. Sama sääntö kuin yksin
  käytettäessä, joten moninpeli ei tuo uutta tapaa saada tietoa.
- Läsnäolo kuuluu valikkoon, jossa ihmiset jo ovat, ja kirjoittajan nimi
  sirurivillä on ainoa jatkuvasti näkyvä lisä. Se vie vähiten tilaa.
- Paluun erotin on halpa ja hyödyllinen: selain tietää itse, mihin asti
  ihminen luki, eikä host tarvitse uutta tilaa.
- Suunnan 2 lukukohdan kasvot vaatisivat hostiin jokaisen jäsenen
  tallennetun lukukohdan ja lisäävät lankaan merkkejä joka viestin alle.
  Suunnan 3 ilmoitus toistaa sen, minkä palkki ja ääni jo kertovat, ja peittää
  kentän. Järjestelmän ilmoitus on hyödyllinen vain silloin, kun Habitat
  on kiinni, ja se on oma arkkitehtuuripäätöksensä (katso host-tiedot).

## Suunnat

Akseli: **mihin uutiset ja läsnäolo tulevat**. Kaikissa suunnissa on
sovittu pohja (alla), ja suunta lisää siihen oman paikkansa.

- **1 · Palkissa.**
  - *Läsnäolo*: ihmisten valikko (siru Merkki) kertoo jokaisesta
    Paikalla, Kirjoittaa…, Kävi viimeksi klo 14.06 tai Kutsuttu, ei ole
    vielä avannut. Kun joku kirjoittaa, sirurivillä on ihmisten sirun
    vieressä ”Eero kirjoittaa…”. Oletusnäkymässä omistajan valikko on auki.
  - *Uutiset*: vain sovittu pohja. Avoin keskustelu ei muutu.
- **2 · Keskustelussa.**
  - *Läsnäolo*: lanka näyttää pieninä kasvoina, mihin viestiin asti kukin
    on lukenut (Ville jäi agentin pysähdykseen, kun lähti), ja kirjoittaja
    on kuplana langan lopussa (”Eero kirjoittaa…”).
  - *Uutiset*: muun keskustelun tapahtuma on siru sen keskustelun
    sirurivillä, jota katsot (”Kevään tapahtumasivu · Aino salli pyyntösi
    · 1 uusi viesti”). Siru avaa keskustelun. Palatessa lanka avautuu
    erottimeen ”Uutta, kun olit poissa · 3 tapahtumaa” eikä uusimpaan.
- **3 · Ilmoituksena.**
  - *Läsnäolo*: keskustelun yläpalkissa mallin vieressä ”Paikalla: Eero ·
    Ville kävi klo 14.06” tai ”Eero kirjoittaa…”.
  - *Uutiset*: Habitatin ilmoitus tuotannon ilmoituspaikalla (työpöydällä
    oikeassa alakulmassa, puhelimessa yläpalkin alla) missä tahansa
    näkymässä: otsikko, keskustelu, Avaa ja sulje. Se pysyy, kunnes sen
    avaa tai sulkee. Kun Habitat on taustalla, samasta tulee järjestelmän
    ilmoitus (kuva kehysten alla), mutta vain Sinun vuorosi -tapahtumista.

Yhteistä kaikille (sovittu tai tuotannon nykyinen sääntö):

- **Palkki**: palkin kierroksen 2 merkit (kuvake ja luku). Kutsu on
  lihavoitu Sinun vuorosi -rivi; omistajan päätös tuo osallistujan rivin
  Sinun vuorosi -osioon (”Aino salli pyyntösi”, luku 1 Eeron viestistä);
  agentin kysymys tuo omistajan rivin sinne (”Agentti kysyy lupaa”). Toisen
  ihmisen tavallinen viesti näkyy vain lukuna.
- **Ääni** soi kerran, kun keskustelu siirtyy Sinun vuorosi -osioon, kuten
  nyt. Puhelimen valikkopainikkeen luku ja välilehden otsikko ”(1) Habitat”
  seuraavat samaa.
- **Ihmisten valikko** kertoo läsnäolon kaikissa suunnissa; suunnat eroavat
  siinä, mitä valikon ulkopuolella näkyy.
- **Odottava pyyntö** on telakassa (Kentässä). Osallistujan telakka kertoo,
  jos omistaja ei ole paikalla (”Aino ei ole paikalla, kävi klo 14.02”),
  jotta hän tietää, ettei päätöstä ehkä tule heti.

## Host-tiedot: mitä on nyt ja mitä tuotanto tarvitsisi

- **Paikalla ja kirjoittaa on jo olemassa.** Selain ilmoittaa läsnäolon
  (`POST /api/v1/shared/<share_id>/presence`: paikalla 60 s ja kirjoittaa
  8 s, ellei uusita), ja omistajan daemon pitää listan muistissa ja lähettää
  sen `presence.changed`-tapahtumana (`contracts/v1/conversation-guest.schema.json`).
  Suunnat 1 ja 3 tarvitsevat vain sen, että omistajan oma näkymä saa saman
  listan.
- **Kävi viimeksi klo …** puuttuu. Halvin tapa on, että daemon muistaa
  muistissaan, milloin kukin lähti listalta. Daemonin uudelleenkäynnistys
  hävittää ajan, ja valikko sanoo silloin vain ”Mukana”. Ei uutta
  tallennetta.
- **Osallistujan palkki** tarvitsee jaetun keskustelun tilan (kutsu,
  lukemattomat, päätös hänen pyynnöstään) omaan palkkiinsa. Tämä kuuluu
  palkin toteutukseen (`multiplayer-conversations-in-rail`), ei tälle
  kierrokselle.
- **”Uutta, kun olit poissa”** (suositus): selain muistaa keskustelukohtaisesti
  viimeisen näkemänsä kohdan. Hostiin ei tarvita mitään. Toisella laitteella
  avattuna erotin puuttuu, ja lanka avautuu uusimpaan kuten nyt.
- **Lukukohdan kasvot** (suunta 2) vaativat jokaisen jäsenen lukukohdan
  omistajan daemonissa ja jakamisen muille jäsenille. Se olisi uusi
  tallennettu tieto, ja se kertoo muille, mitä kukin on lukenut.
- **Habitatin ilmoitus** (suunta 3) voi käyttää samaa tietoa kuin ääni
  (rivin `readyKey` vaihtuu); uutta host-tilaa ei tarvita.
- **Järjestelmän ilmoitus** (suunta 3): avoimen välilehden ilmoitus
  onnistuu selaimen Notification-rajapinnalla luvan jälkeen ilman hostin
  muutoksia. Kun selain on kiinni tai puhelin lukittuna, tarvitaan Web Push:
  service worker, palvelimen avainpari ja tilaustallenne. Se on uusi
  palvelu ja uusi tallenne, siis arkkitehtuuripäätös, joka tehdään omassa
  issuessaan ennen koodia. Habitat ei nyt lähetä järjestelmän ilmoituksia,
  ja ääniasetukset sanovat niin.
- Epätodennäköiset viat (läsnäolo ei päivity, ilmoitusta ei voi avata)
  näyttävät tuotteen yleisen virheen; niistä ei tehty prototyyppiä.

## Myöhemmin tarkistettavat päätökset

- **Toisen ihmisen viesti ei vie keskustelua Sinun vuorosi -osioon eikä
  soita.** Vaihtoehto: jokainen ihmisen viesti on sinun vuorosi. Valitsin
  luvun, koska vaiheessa 5 sovittiin, että viestit ovat tavallisia
  viestejä agentille. Ne eivät pyydä sinulta mitään, ja kolmen ihmisen
  keskustelu soittaisi jatkuvasti.
- **Omistajan päätös vie osallistujan rivin Sinun vuorosi -osioon ja
  soittaa.** Vaihtoehto: pelkkä luku. Päätös on vastaus osallistujan omaan
  pyyntöön, kuten agentin vastaus yksin käytettäessä.
- **Kävi viimeksi -aika näkyy kaikille keskustelun jäsenille.**
  Vaihtoehdot: vain omistajalle, tai ei aikaa lainkaan (vain paikalla /
  ei paikalla). Näytin sen kaikille, koska vastaavat sovellukset tekevät
  niin ja osallistuja tarvitsee sitä tietääkseen, milloin omistaja
  ehtii päättää. Kysymys alla.
- **Kirjoittaa näkyy kaikille jäsenille**, kuten host jo lähettää.
- **Osallistujan telakka kertoo, ettei omistaja ole paikalla.**
  Vaihtoehto: vain valikossa. Telakka on se paikka, jossa osallistuja
  odottaa päätöstä.
- **Suunnan 3 ilmoitus pysyy, kunnes sen avaa tai sulkee**, eikä katoa
  8 sekunnin jälkeen. Muuten taustalla ollut ihminen ei näe sitä palatessaan.
- **Suunnan 3 järjestelmän ilmoitus vain Sinun vuorosi -tapahtumista**,
  samalla rajalla kuin ääni.
- **Suunnan 2 siru on vain toisen keskustelun näkymässä**, ei saman
  moninpelin näkymässä, jossa tapahtuma jo näkyy langassa.
- **Suunnan 3 läsnäolo yläpalkissa vie puhelimessa tilaa otsikolta**
  (”Kevä…”). Jätin sen näkyviin, koska se on suunnan todellinen hinta.

## Kysymyksiä Jarille

1. Mikä suunta, tai suositus: 1 ja suunnasta 2 vain paluun erotin?
2. Saako ”Kävi viimeksi klo …” näkyä kaikille jäsenille, vain omistajalle
   vai ei kenellekään (vain paikalla / ei paikalla)?
3. Tarvitaanko järjestelmän ilmoituksia (Habitat kiinni, puhelin
   lukittuna)? Jos tarvitaan, teen Web Pushista oman arkkitehtuuri-issuen
   ennen koodia. Jos ei, kutsu odottaa palkissa, kunnes ihminen avaa Habitatin.
4. Pitääkö toisen ihmisen viestin koskaan soittaa, esimerkiksi kun
   keskustelussa ei ole muita ja viesti on ensimmäinen pitkään aikaan?

## Mitä seuraavaksi

Seuraava sovitussa järjestyksessä on vaihe 9, kuvakaappaukset
(osallistujan kuvat): miten osallistuja liittää kuvan, kuka sen näkee ja
miten agentti käyttää sitä, kun osallistujalla ei ole työkaluja. Jos vaihe 7
(hyväksynnät keskustelukohtaisesti) on vielä tekemättä, ehdotan sitä ensin,
koska se muuttaa sitä, kuinka usein omistajan päätös-ilmoitus tulee
lainkaan.

# Kierros: viestit usean ihmisen kesken (9.12., vaihe 5, kierros 1)

## Lyhyesti Jarille

Aino (omistaja) pyysi agentilta ilmoittautumislomaketta, ja agentti teki
pitkän työn. Sitten Ville ja Eero kirjoittivat 20 sekunnin välein. Kierros
näyttää samassa langassa kolme asiaa: kenelle agentti vastaa ja miten
vastaus kertoo sen, miten agentin pitkä työ pysyy ihmisten viestien
rinnalla luettavana, ja mitä Maija näkee liittyessään pitkään
keskusteluun. Vasemmalla osallistuja (Ville) ja oikealla omistaja (Aino)
samalla hetkellä, työpöydällä ja 390 px puhelimessa, ja alla Maijan näkymä
liittymisen hetkellä.

- Lähde: `design-system/prototypes/rounds/2026-12-09-moninpeli-viestit-1/`
- Rakennettu näkymä (ei versionhallinnassa):
  `design-system/prototypes/dist/2026-12-09-moninpeli-viestit-1/offline.html`
  (kopio: `/var/tmp/agent-keep/proto-multiplayer-views/viestit-1/offline.html`)
- Kuvat: `/var/tmp/agent-keep/proto-multiplayer-views/viestit-1/`
  (`check/` kierroksen tarkistus kaikista suunnista vaaleana ja tummana 1440
  ja 390 px leveinä jokaisen vaiheen jälkeen, `frames/` jokainen kehys
  täysikokoisena vaiheittain ja kehysten sisäinen kokeilu: koko vastaus auki,
  lainauksen hyppy, historia auki, yhteenveto pienennettynä, Siirry alkuun,
  Lähetä)

Yläpalkin *Vaihe*: 1 Ville ja Eero kirjoittavat (agentti vastaa), 2 agentti
vastasi (oletus), 3 Maija liittyi. Kehyksissä toimivat Näytä koko vastaus,
lainauksen hyppy viestiin, yhteenvedon painikkeet ja Lähetä.

Suositus: **1 Vuorotellen** kahdessa ensimmäisessä asiassa ja **2:n
yhteenveto yläreunassa** liittyjälle.

- *Kenelle*: vastaus viestiä kohti on aina oikein, ja oikeudet pysyvät
  selvinä: jokainen vastaus ajetaan sen pyytäjän oikeuksilla. Yhteinen
  vastaus on lukijalle mukavampi, mutta se toimii vain viesteille, joilla on
  samat oikeudet (katso host-tiedot), joten agentti vastaisi välillä yhdessä
  ja välillä erikseen. Sitä on vaikeampi ymmärtää kuin yhtä sääntöä.
- *Tiivistäminen*: kakkosen tiivis lohko jättää eniten tilaa ihmisille, ja
  sen voi yhdistää ykköseen: tiivis lohko pitkälle työlle ja viesti kohti
  vastaukselle.
- *Liittyjä*: yläreunan yhteenveto ei piilota mitään, ja tuotannossa on jo
  sille paikka (tilannekatsaus on sticky virran yläreunassa).

## Suunnat

Akseli: **pitääkö agentti jokaisen viestin omana asianaan vai lukeeko se
monen ihmisen keskustelun yhtenä**. Sama valinta näkyy kolmessa kohdassa.

- **1 · Vuorotellen.**
  - *Kenelle*: agentti vastaa viesti kerrallaan tulojärjestyksessä. Toinen
    viesti odottaa merkinnällä "Jonossa · seuraavana" (vaiheen 4 merkintä),
    joka poistuu, kun agentti alkaa vastata siihen.
  - *Mistä näkee*: vastauksen yllä on hiljainen rivi "Pyytäjä: Ville" ja
    yhden rivin lainaus viestistä ("Mitä muuta lomakkeessa…"). Lainaus vie
    viestiin ja korostaa sen hetkeksi, koska vastaus ei usein ole viestin
    vieressä. Omasta viestistä rivi on lihavoitu "Pyytäjä: sinä". Elävänä
    "Agentti vastaa · Pyytäjä: Ville" (vaiheen 4 kierroksen 1 rivi).
  - *Pitkä työ*: tuotannon vuoro sellaisenaan (työvaiheet suljettuina
    riveinä, välivastaus näkyvissä), mutta pitkästä vastauksesta näkyy viisi
    riviä häivytettynä ja **Näytä koko vastaus**.
  - *Liittyjä*: yhteenveto on langan ensimmäinen kortti, ja aiempi historia
    on sen alla kiinni: **Näytä aiempi historia (9 viestiä)**. Sen alla
    näkyvät viimeisin keskustelu ja liittymisrivi.
- **2 · Yhdessä.**
  - *Kenelle*: agentti lukee samaan aikaan tulleet viestit yhdessä ja
    vastaa kerran nimi kerrallaan ("**Ville:** … **Eero:** …").
  - *Mistä näkee*: "Pyytäjät: Ville, Eero" vastauksen yllä, ei lainausta;
    nimet ovat vastauksessa itsessään.
  - *Pitkä työ*: koko agentin vuoro on yksi tiivis lohko: vastauksen
    ensimmäinen kappale (agentti kirjoittaa tuloksen ensin), **Näytä koko
    vastaus ja työ** ja yhteenvetorivi "1 välivastaus · 5 työkalua · 2 min
    40 s". Avattuna se on tuotannon vuoro kokonaan.
  - *Liittyjä*: yhteenveto pysyy näkymän yläreunassa tuotannon
    tilannekatsauksen paikalla, ja koko historia on paikallaan sen alla.
    Kortin voi pienentää yhdeksi riviksi, ja ↑ vie keskustelun alkuun.
- **Rinnakkain.** Molemmat suunnat puhelimessa, osallistuja ja liittyjä.

Yhteistä molemmille:

- **Yhteenveto liittyjälle** on tuotannon tilannekatsauksen kortti (sama
  `Surface`, samat luokat): otsikko "Mitä tähän mennessä", merkki **Mallin
  kirjoittama**, "13 viestistä, kun liityit 14.20 · Vain sinä näet tämän",
  kaksi lausetta tilanteesta ja **Auki**-rivi (tilannekatsauksen
  Seuraavaksi-rivin paikalla). Muut näkevät vain tuotannon liittymisrivin.
- Vastaukset ovat samat sanat kummassakin suunnassa; vain jako eroaa.
  Villen kysymykseen agentti vastaa tekstillä ja sanoo, että lomakkeen
  muuttaminen tarvitsee työkaluja ja Aino päättää (vaiheen 4 sääntö).
- Ennallaan: rail, ihmisten siru Merkki rivin viimeisenä ja sen valikko,
  omat viestit oikealla ja muiden vasemmalla nimen ja nimikirjainten kanssa.

## Host-tiedot: mitä on nyt ja mitä tuotanto tarvitsisi

On nyt:

- Agentti saa osallistujien viestit yksi kerrallaan omina vuoroinaan.
  Agentin ollessa varattu osallistujan viesti odottaa kirjoittajallaan
  (`ah-mp-held`) eikä näy muille. Vuoron moodi valitaan viestin lähettäjän
  oikeuksista (`turn_modes`).
- Vastauksessa ei ole tietoa siitä, kenen viestiin se vastaa; historia on
  järjestys, ei pari.
- `AgentTurn` sulkee työvaiheet riveiksi ("1 ajatus · 2 työkalua · 40 s"),
  mutta välivastaukset ja loppuvastaus näkyvät kokonaan.
- Tilannekatsaus (`RecapCard`) on mallin kirjoittama yhteenveto omistajan
  keskustelusta: sticky virran yläreunassa, daemon kirjoittaa sen
  hiljaisuuden jälkeen omistajan mallilla. Osallistujalla sitä ei ole.

Tuotanto tarvitsisi:

- **Vastauksen pyytäjä** historiaan: vuoron aloittaneet viestit (subject ja
  entry) vastausta kohti, molempien tilaan. Suunta 1 tarvitsee yhden, suunta
  2 useita. Daemon tietää sen jo vuoroa aloittaessaan.
- **Jono, joka näkyy kaikille** (vaiheen 4 kierroksen 2 tarve): viesti
  menee keskusteluun heti ja agentin jonoon, ja "Jonossa · seuraavana"
  luetaan jonon tilasta.
- **Suunta 2: viestien yhdistäminen vuoroksi** daemonissa: lyhyt
  odotusikkuna ja sääntö siitä, mitkä viestit saa yhdistää. **Vain samat
  oikeudet**: omistajan työkaluvuoroon ei voi ottaa osallistujan viestiä,
  koska silloin osallistujan sanat ohjaisivat omistajan työkaluja ohi
  vaiheen 4 pysähdyksen. Tämä ei muuta oikeuksia, mutta suunta 2 on
  daemonissa ykköstä vaativampi.
- **Leikkaus** (suunta 1) on pelkkää näkymää. **Tiivis lohko** (suunta 2)
  tarvitsee agentilta tuloksen ensimmäiseksi kappaleeksi: moninpelin
  järjestelmäohjeeseen lause "aloita vastaus tuloksella yhdellä
  lauseella". Ilman sitä ensimmäinen kappale voi olla "Selvä, katson…".
- **Liittyjän yhteenveto**: daemon kirjoittaa sen liittyessä
  palvelimen moninpelimallilla (ei omistajan mallilla eikä kiintiöllä,
  7.12. päätös) ja antaa sen vain liittyjälle. Tilannekatsauksen nykyinen
  koneisto (malli, kirjoitus, epäonnistumisen syyt) käy pohjaksi, mutta
  kohde on eri henkilö. Yhteenveto ei saa sisältää mitään, mitä liittyjä ei
  näkisi historiasta itse: se tehdään vain jaetusta historiasta, ei
  omistajan muista keskusteluista tai tiedostoista.
- **Suunta 1: historian taitto** liittyjälle on näkymän tila (kuinka monta
  viestiä taitetaan). **Suunta 2:n sticky-kortti** käyttää tuotannon
  paikkaa sellaisenaan.

## Myöhemmin tarkistettavat päätökset

- **Pyytäjä-rivi on jokaisessa agentin vastauksessa moninpelissä**, myös
  kun vastaus on heti viestin perässä. Vaihtoehto: vain kun välissä on muita
  viestejä. Valittiin aina, koska sääntö on ennustettava ja lukija ei joudu
  päättelemään, kenelle vastaus on.
- **Lainaus vain suunnassa 1.** Suunnan 2 vastaus nimeää ihmiset itse, ja
  kahden lainauksen rivi olisi raskas puhelimessa.
- **Viisi riviä** leikatun vastauksen korkeudeksi. Vaihtoehto: kolme riviä
  tai ensimmäinen kappale. Viidellä rivillä näkyy yleensä tulos ja
  ensimmäinen kohta.
- **Leikkaus ja tiivistys koskevat vain pitkiä vastauksia ja vuoroja.**
  Lyhyt tekstivastaus näkyy kokonaan kummassakin suunnassa.
- **Tiivis lohko ilman mallin kirjoittamaa tiivistelmää**: näkyvä teksti on
  agentin omaa vastausta. Vaihtoehto: erillinen mallin tiivistelmä
  vastauksesta, joka maksaisi mallikutsun joka vastauksesta ja voisi sanoa
  eri asiaa kuin agentti.
- **Yhteenveto vain liittyjälle, kerran liittyessä.** Vaihtoehto:
  kenelle tahansa, joka palaa pitkän tauon jälkeen (tilannekatsauksen
  tapaan). Se kuuluu kierrokseen 8 (läsnäolo ja ilmoitukset).
- **Yhteenvedon Auki-rivi** tilannekatsauksen Seuraavaksi-rivin paikalla:
  liittyjälle avoimet asiat ovat hyödyllisempiä kuin agentin seuraava
  askel.
- **Suunnassa 2 yhdistetään vain viestit, jotka tulivat ennen kuin agentti
  aloitti.** Vastauksen aikana tullut kolmas viesti menee jonoon kuten
  suunnassa 1. Tätä ei piirretty.

## Kysymyksiä Jarille

1. Kenelle agentti vastaa: viesti kerrallaan (1, suositus) vai yhdessä
   nimi kerrallaan (2)? Yhteinen vastaus toimisi vain samoilla oikeuksilla.
2. Pitkä agentin työ: leikattu vastaus ja tuotannon työvaiheet (1), vai yksi
   tiivis lohko (2)? Tiiviin lohkon voi ottaa myös suuntaan 1.
3. Liittyjän yhteenveto: historia kiinni yhteenvedon alla (1) vai yhteenveto
   yläreunassa ja historia paikallaan (2, suositus)?
4. Saako agentti kirjoittaa liittyjälle yhteenvedon palvelimen
   moninpelimallilla automaattisesti, vai pyytääkö liittyjä sen itse?

## Mitä seuraavaksi

Ehdotus: sovitun järjestyksen **6, osoittaminen (@-maininnat)**: viesti
ihmiselle, jota agentti ei ota tehtäväkseen, ja maininta agentille. Tämän
kierroksen Pyytäjä-rivi on sen lähtökohta: maininta kertoo etukäteen sen,
minkä Pyytäjä-rivi kertoo jälkikäteen. Jos valitset kysymyksessä 1 suunnan 2,
osoittaminen ratkaisee myös, mitkä viestit agentti yhdistää.

---

# Kierros: agentti pysähtyy osallistujan pyyntöön (9.12., vaihe 4, kierros 2)

## Lyhyesti Jarille

Kun osallistujan (Ville) pyyntö tarvitsee työkaluja, agentti sanoo yhdellä
tai kahdella lauseella, mitä se tekisi, ja pysähtyy siihen. Odottava pyyntö on
keskustelun nykyinen tila keskustelun lopussa kentän yllä, kunnes omistaja
(Aino) päättää. Omistajalla on siinä Salli kaikki / Hyväksy yksitellen / Älä
salli. Osallistujalla on siinä tieto, että pyyntö odottaa omistajaa, ja mitä
hän voi tehdä sillä välin: kirjoittaa lisää tai perua pyynnön. Vasemmalla on
osallistujan ja oikealla omistajan näkymä samalla hetkellä, työpöydällä ja
390 px puhelimessa. Puhelinriville on lisätty kolmanneksi osallistuja, joka on
vierittänyt ylös, koska siinä suunnat eroavat eniten.

- Lähde: `design-system/prototypes/rounds/2026-12-09-moninpeli-osallistuja-2/`
- Rakennettu näkymä (ei versionhallinnassa):
  `design-system/prototypes/dist/2026-12-09-moninpeli-osallistuja-2/offline.html`
  (kopio: `/var/tmp/agent-keep/proto-multiplayer-views/osallistuja-2/offline.html`)
- Kuvat: `/var/tmp/agent-keep/proto-multiplayer-views/osallistuja-2/`
  (`check/` kierroksen tarkistus kaikista suunnista vaaleana ja tummana 1440
  ja 390 px leveinä jokaisen vaiheen jälkeen, `interact-v1/2-*.png`
  kehysten sisäinen kokeilu: viesti jonoon, Salli kaikki, Peru pyyntö)

Yläpalkin *Vaihe*: 1 Ville kirjoittaa, 2 agentti pysähtyi, 3 muut kirjoittavat
odottaessa (oletus, jossa erot näkyvät), 4 Aino salli / Aino ei sallinut /
Ville perui, 5 myöhemmin. Kehysten painikkeet toimivat ja liikuttavat
molempia näkymiä: Ainon päätöspainikkeet, Villen Peru pyyntö ja kummankin
Lähetä. Odotuksen aikana lähetetty viesti menee molemmissa näkymissä jonoon.

Suositus: **2 · Kentässä**. Pysähdys on keskustelun tila eikä viesti, ja
kentän luona se on aina näkyvissä: myös osallistujalle, joka lukee ylempää,
ja omistajalle, joka avaa keskustelun kesken. Työpöydällä se vie yhden rivin,
joten lanka säilyttää tilansa. Suunta 1 on lähempänä nykyistä tuotantoa,
jossa odotuskortti on langassa, ja näyttää lopussa samalta, mutta ylös
vierittänyt ei näe sitä lainkaan, ja jokainen uusi viesti siirtää korttia.
Päätöksen jälkeen suunnat ovat samat: odotuksesta jää langan loppuun yksi
rivi, ja agentti jatkaa sen alta.

## Suunnat

Akseli: **missä odottava pyyntö on odottaessaan**.

- **1 · Lopussa.** Odottava pyyntö on langan viimeinen kortti (omistajalle
  tuotannon `WaitingCard`in sanat, osallistujalle oma kortti). Sillä välin
  kirjoitetut viestit lisätään kortin yläpuolelle, joten kortti pysyy
  viimeisenä ja vierii langan mukana.
- **2 · Kentässä.** Odottava pyyntö on telakoitu kirjoituskentän ylle
  ihmisten sirurivin päälle. Työpöydällä se on yksi rivi (otsikko, pyytäjä
  tai omistaja, lyhyt selitys, painikkeet oikealla), puhelimessa kaksi ja
  painikkeet alla. Lanka päättyy agentin sanoihin ja jonon viesteihin.
  Omistajan telakan reunaviiva on yhtenäinen (huomio), osallistujan
  katkoviiva (odottaa toista), kuten tuotannon Surface-tiloissa.
- **Rinnakkain.** Molemmat suunnat puhelimessa, osallistuja ja omistaja.

Yhteistä molemmille:

- **Agentin sanat pysähtyessä**: lyhyt agentin viesti, esimerkiksi "Tähän
  tarvitsen työkaluja: lisäisin talkoot tiedostoon `sivut/tapahtumat.md` ja
  ajaisin `make test`. Pysähdyn tähän, kunnes omistaja päättää." Agentti ei
  vastaa tekstillä pyynnön ohi, kuten kierroksessa 1.
- **Osallistujalle**: "Pyyntösi odottaa omistajan päätöstä · Omistaja: Aino
  · Agentti ei jatka ennen päätöstä. Voit kirjoittaa lisää." ja **Peru
  pyyntö**. Kentän paikkateksti: "Kirjoita viesti · agentti lukee sen, kun
  jatkaa".
- **Omistajalle**: tuotannon otsikko "Agentti pysähtyi: pyyntö tarvitsee
  työkaluja", "Pyytäjä: Ville", "Agentti odottaa päätöstäsi" ja jonon määrä
  ("Jonossa 3 viestiä") sekä tuotannon kolme painiketta.
- **Muiden viestit odotuksen aikana: jonoon.** Viesti näkyy kaikille heti,
  ja sen alla on merkintä "Jonossa · agentti lukee tämän, kun jatkaa".
  Päätöksen jälkeen ensimmäinen jäljellä oleva on "Jonossa · seuraavana", ja
  merkintä katoaa, kun agentti on vastannut. Pyytäjän omat lisäykset
  agentti lukee sallitun pyynnön kanssa.
- **Päätöksen jälkeen**: pysähtymistila poistuu ja langan loppuun tulee yksi
  Habitatin rivi. Omistajalle tuotannon rivit (`continueTools`, `declined`)
  ja perumiselle "Ville perui pyyntönsä, joten agentti ei toimi sen
  pohjalta." Osallistujalle "Aino salli pyyntösi. Agentti jatkaa siitä
  omistajan työkaluilla." / "Aino ei sallinut pyyntöäsi. Agentti ei tee
  sitä ja jatkaa jonosta." / "Peruit pyyntösi. Agentti jatkaa jonosta."
  Sallitun pyynnön jälkeen agentti tekee pyynnön ja vastaa sitten jonoon
  järjestyksessä. Muuten se siirtyy suoraan jonoon.
- Ennallaan: rail, ihmisten siru Merkki rivin viimeisenä ja sen valikko,
  oikeudet valikossa ("Sinun oikeutesi" kertoo nyt, että agentti
  pysähtyy) erillään vuoron tilasta.

## Host-tiedot: mitä on nyt ja mitä tuotanto tarvitsisi

On nyt:

- Osallistujan työkaluja tarvitseva pyyntö ajetaan tekstivuorona, ja
  agentti vastaa tekstillä. Omistajan `WaitingCard` sijoitetaan
  `withWaitingCards`illa agentin tekstivastauksen perään langan keskelle, ja
  keskustelu jatkuu sen ohi.
- Agentin ollessa varattu osallistujan viesti odottaa kentän yllä
  (`ah-mp-held`, Peru), ja muille se ei näy ennen kuin agentti saa sen.
- Osallistujan tilassa on `waiting_requests` (subject, entry_key). Päätös
  näkyy vain omistajan riveinä. Osallistuja ei voi perua odottavaa pyyntöä.

Tuotanto tarvitsisi:

- **Pysähtymisen vuorona**: kun osallistujan pyyntö tarvitsee työkaluja,
  agentti kirjoittaa lyhyen selityksen ja vuoro päättyy odotukseen. Tämä on
  daemonin vuoron moodin muutos (`turn_modes`): tekstivastauksen sijaan
  pysähdys.
- **Keskustelun odotustila** molempien tilaan: kenen pyyntö odottaa ja
  milloin alkoi. Suunta 2 piirtää sen kentän luo, suunta 1 langan loppuun.
  Kumpikaan ei sijoita sitä viestin perään.
- **Jono, joka näkyy ihmisille heti**: odotuksen aikana kirjoitettu viesti
  menee kaikille keskusteluun ja agentin jonoon (merkintä "Jonossa"). Nyt
  `ah-mp-held` pitää viestin kirjoittajalla. Päätöksen jälkeen jono
  annetaan agentille järjestyksessä, sallittu pyyntö ensin.
- **Osallistujan peruminen** omana komentona, joka on sallittu vain
  pyytäjälle itselleen ja vain odotuksen aikana, sekä perumisrivi historiaan.
  Tämä on uusi osallistujan oikeus. Se koskee vain hänen omaa odottavaa
  pyyntöään, ja omistajan päätös kumoaa sen kilpatilanteessa (kumpi ehtii
  ensin).
- **Päätösrivi osallistujalle** omana faktana (sallittu / ei sallittu /
  peruttu). Nyt se näkyy vain omistajan riveinä.

## Myöhemmin tarkistettavat päätökset

- **Muiden viestit menevät jonoon ja näkyvät ihmisille heti.**
  Vaihtoehdot: agentti vastaa niihin tekstillä odottaessaan, tai viestit
  pidetään kirjoittajalla päätökseen asti. Tekstivastaukset veisivät
  keskustelun pysähdyksen ohi, mitä Jari ei halunnut. Pidättäminen taas
  pysäyttäisi myös ihmisten keskinäisen keskustelun.
- **Omistajan omat viestit menevät odotuksen aikana jonoon samoin.**
  Vaihtoehto: omistajan viesti ohittaa odotuksen ja käynnistää vuoron.
  Valittiin jono, jotta agentti ei jatka kahteen suuntaan ennen päätöstä;
  päätös on omistajalle yksi painallus.
- **Pyytäjän omat lisäykset luetaan sallitun pyynnön kanssa.** Ne
  täydentävät todennäköisesti pyyntöä ("lisää myös sadevaihtoehto").
  Vaihtoehto: ne odottavat jonossa kuten muidenkin.
- **Päätösrivi tulee langan loppuun** (päätöksen hetkeen), ei pysähdyksen
  kohtaan. Agentti jatkaa siitä, joten rivi ja jatko ovat vierekkäin, ja
  jonon viestit jäävät rivin yläpuolelle tapahtumajärjestyksessä.
- **Peru pyyntö on osallistujan oma painike pysähtymistilassa.** Briefin
  mukaan. Vaihtoehto: peruminen viestin `…`-valikossa. Kortissa se on siellä,
  missä odotus on.
- **Muu osallistuja (Eero) näkee saman tilan ilman Peru pyyntö -painiketta**
  ("Agentti odottaa omistajan päätöstä · Pyytäjä: Ville"). Tätä ei
  piirretty kehykseksi, jotta kierros pysyy pienenä.
- **Hyväksy yksitellen näkyy osallistujalle samana kuin Salli kaikki**
  (kierroksen 1 päätös ennallaan). Yksittäisten kutsujen kysymykset
  omistajalle kuuluvat kierrokseen 7 (hyväksynnät).

## Kysymyksiä Jarille

1. Kumpi: odottava pyyntö langan viimeisenä korttina (1) vai telakoituna
   kentän ylle (2, suositus)?
2. Menevätkö muiden viestit odotuksen aikana jonoon ja näkyvät kaikille heti,
   kuten kierroksessa? Vai pitäisikö agentin vastata niihin tekstillä
   odottaessaan?
3. Saako osallistuja perua oman odottavan pyyntönsä? Se on uusi
   osallistujan oikeus, vaikka koskee vain hänen omaa pyyntöään.
4. Ohittaako omistajan oma viesti odotuksen, vai meneekö sekin jonoon?

## Mitä seuraavaksi

Ehdotus: sovitun järjestyksen **5, viestit usean ihmisen kesken**: kenelle
agentti vastaa, kun kaksi kirjoittaa peräkkäin, agentin tulosteen
tiivistäminen ihmisten viestien rinnalla, liittyjän kiinnikuronta ja jono.
Tämän kierroksen jonomerkintä ("Jonossa · seuraavana") on sen lähtökohta, ja
se korvaisi myös `ah-mp-held`in. Kierroksen 1 kysymykset 1–3 (pyytäjä-rivi,
tilarivi kentän yllä, kenen vastauksen osallistuja saa pysäyttää) ovat yhä
auki, ja ne voi ratkaista samalla.

---

# Kierros: osallistujan näkymä (9.12., järjestyksen vaihe 4)

## Lyhyesti Jarille

Kierros näyttää, mitä osallistuja (Ville) näkee ja voi tehdä keskustelussa
siinä järjestyksessä kuin se hänelle tapahtuu. Vasemmalla on osallistujan ja
oikealla omistajan (Aino) näkymä samalla hetkellä, työpöydällä ja 390 px
puhelimessa. Oikeudet ovat vain ihmisten valikossa (Merkki-siru kentän yllä,
sellaisenaan), ja vuoron tila on keskustelussa ja kentän luona. Tuotannon
osallistujan laatikkoa, joka live-testissä sekoitti nämä kaksi, ei ole
kummassakaan suunnassa.

- Lähde: `design-system/prototypes/rounds/2026-12-09-moninpeli-osallistuja-1/`
- Rakennettu näkymä (ei versionhallinnassa):
  `design-system/prototypes/dist/2026-12-09-moninpeli-osallistuja-1/offline.html`
  (kopio: `/var/tmp/agent-keep/proto-multiplayer-views/osallistuja-1/offline.html`)
- Kuvat: `/var/tmp/agent-keep/proto-multiplayer-views/osallistuja-1/`
  (`check/` kierroksen tarkistus molemmista suunnista ja Rinnakkain-sivusta
  vaaleana ja tummana 1440 ja 390 px leveinä jokaisen vaiheen jälkeen,
  `frames/` jokainen kehys täysikokoisena vaiheittain, `interact-v1/2.png`
  kehysten sisäisen kokeilun lopputila)

Yläpalkin *Vaihe* valitsee tarinan kohdan: 1 Ville kirjoittaa, 2 agentti
vastasi tekstillä, 3 agentti työskentelee Eeron pyynnöstä, 4 Aino salli tai
ei sallinut, 5 täydet oikeudet. Oletus on 3, jossa molempien suuntien erot
näkyvät heti. Kehysten painikkeet toimivat ja liikuttavat molempia näkymiä:
Villen Lähetä vaiheessa 1, Ainon kortin Salli kaikki / Hyväksy yksitellen /
Älä salli ja kummankin Pysäytä.

Suositus: **1 · Keskustelussa**. Odotus- ja ratkaisurivi ovat siinä kohdassa
keskustelua, jossa agentti pysähtyi. Sama kohta, johon omistaja saa korttinsa,
ja molemmat näkevät saman tapahtumajärjestyksen. Rivi "Agentti vastaa ·
Pyytäjä: Eero" on vastauksessa itsessään, joten se ei jää kentän yllä
vanhaksi tiedoksi. Suunnan 2 merkintä omassa viestissä on tiivein ja
puhelimessa selkein, mutta se ei kerro, *milloin* omistaja päätti. Tila
kentän yllä toimii myös silloin, kun lukija on vierittänyt ylös, joten sen
voi ottaa suuntaan 1 lisäksi (kysymys 2).

## Suunnat

Akseli: **missä vuoron kaksi tietoa ovat**: odottaako oma pyyntö omistajaa,
ja kenen pyynnöstä agentti juuri nyt työskentelee.

- **1 Keskustelussa.** Agentin tekstivastauksen alla on Habitatin rivi:
  "Pyyntösi tarvitsee työkaluja, joten agentti vastasi vain tekstillä.
  Pyyntö odottaa omistajan päätöstä. Omistaja: Aino." Kun Aino päättää, rivi
  kirjoitetaan samassa kohdassa uudelleen ("Aino salli pyyntösi. Agentti
  tekee sen nyt omistajan työkaluilla." / "Aino ei sallinut pyyntöäsi.
  Agentti ei tee sitä."). Agentin elävän vastauksen yläpuolella on rivi
  "Agentti vastaa · Pyytäjä: Eero", omasta pyynnöstä lihavoituna "Pyytäjä:
  sinä". Rivi näkyy myös omistajalle.
- **2 Kentän luona.** Villen oman viestin alla on merkintä "Odottaa omistajan
  päätöstä" ja lyhyt selitys; merkintä muuttuu muotoon "Aino salli" tai "Aino
  ei sallinut", täysillä oikeuksilla "Täydet oikeudet: ei odota". Kun agentti
  työskentelee, kentän yllä sirurivin alussa lukee "Agentti työskentelee ·
  Pyytäjä: Eero", ja ihmisten siru on rivin viimeisenä kuten sovittiin.
- **Rinnakkain.** Molemmat suunnat osallistujan näkyminä vierekkäin samassa
  vaiheessa.

Yhteistä molemmille:

- **Pysäytä** on kirjoituskentän oma Stop, sama kuin omistajalla. Se
  pysäyttää agentin vastauksen kenen tahansa pyynnöstä, ei agentin
  käynnistämiä ohjelmia (valikon "Pysäyttäminen", kierros 1). Pysäytys
  näkyy kaikille rivinä "Ville pysäytti agentin vastauksen. Pyytäjä: Eero.",
  ja jos pyyntö oli Villen oma, Villelle "… vastauksen pyyntöösi".
- **Omistaja** näkee tuotannon odotuskortin (Agentti pysähtyi: pyyntö
  tarvitsee työkaluja · Salli kaikki / Hyväksy yksitellen / Älä salli) ja
  päätöksen jälkeen tuotannon rivin.
- **Täydet oikeudet (vaihe 5).** Ero näkyy keskustelussa vain siten, että
  odotusriviä tai -merkintää ei tule ja agentti alkaa heti työskennellä
  ("Pyytäjä: sinä"). Rooli on viestin roolimerkissä ja valikossa ("Sinun
  oikeutesi · Täydet oikeudet"), joka on vaiheessa 5 auki työpöydällä.

## Host-tiedot: mitä on nyt ja mitä tuotanto tarvitsisi

On nyt:

- Osallistujan `SharedConversation` näyttää kentän yllä laatikon
  `ah-mp-strip`: rooliteksti, "N pyyntöäsi odottaa omistajan päätöstä",
  "Agentti työskentelee" ja Pysäytä vuoro. Pysäytys on `abortGuest`, joka
  pysäyttää ajon kenen tahansa pyynnöstä.
- Osallistujan tila sisältää `waiting_requests` (subject, entry_key) ja ajon
  tilan (`run`), muttei tietoa siitä, kenen pyynnöstä käynnissä oleva ajo on.
- Omistajan `WaitingCard` sijoitetaan `withWaitingCards`illa agentin
  tekstivastauksen perään. Päätöksen jälkeen omistajan historiaan tulee rivi
  (`lines.continueTools`, `continueEach`, `declined`).
- Pysäytyksestä ei synny historiaan riviä kenellekään.

Tuotanto tarvitsisi:

- **Ajon pyytäjä** osallistujan ja omistajan tilaan (subject ja nimi), koska
  "Pyytäjä: Eero" tarvitsee sen molemmissa suunnissa. Daemon tietää sen jo
  vuoron moodia valitessaan (`turn_modes`).
- **Odotus osallistujalle omana faktana** viestiä kohti: suunta 1 piirtää sen
  rivinä agentin vastauksen jälkeen (kuten `withWaitingCards`), suunta 2
  merkintänä viestissä. Kumpikin tarvitsee myös ratkaisun (sallittu / ei
  sallittu) osallistujalle näkyvänä tietona; nyt se näkyy vain omistajan
  riveinä.
- **Pysäytysrivi** historiaan: kuka pysäytti ja kenen pyynnön vastauksen.
- `ah-mp-strip` poistuu. Odottavat viestit (`ah-mp-held`, Peru) jäävät
  kentän ylle, mutta niiden paikka sirurivin alla ei ole tämän kierroksen
  alue.

## Myöhemmin tarkistettavat päätökset

- **Osallistujan Pysäytä pysäyttää kenen tahansa pyynnön vastauksen**, kuten
  tuotanto ja kierroksen 1 valikko. Vaihtoehto: vain oma pyyntö, jolloin
  Pysäytä on pois käytöstä syyn kanssa, kun agentti vastaa muille.
  Valittiin näin, koska jaettu agentti, joka karkaa toisen pyynnöstä, on
  kaikkien ongelma. Pysäytysrivi kertoo kaikille, kuka pysäytti.
- **Osallistujalle omat ratkaisurivit** ("Aino salli pyyntösi …") eikä
  omistajan rivi ("Agentti jatkaa pyyntöä kaikilla työkaluilla. Pyytäjä:
  Ville."). Vaihtoehto: kaikille sama rivi. Osoittaminen "sinulle" on
  osallistujalle selvempi, ja nimet pysyvät nominatiivissa.
- **Salli kaikki ja Hyväksy yksitellen näkyvät osallistujalle samana**
  ("Aino salli"). Yksittäisten kutsujen hyväksyntä on omistajan työtä;
  osallistujalle riittää, että pyyntö etenee.
- **Suunnassa 1 odotusrivi kirjoitetaan uudelleen samassa kohdassa** eikä
  uutta riviä lisätä päätöksen hetkelle. Vaihtoehto: alkuperäinen rivi jää
  ja uusi rivi tulee loppuun. Valittiin näin, jotta vanha "odottaa" ei jää
  keskusteluun harhaanjohtavana.
- **Pysäytetty vastaus näyttää tuotannon "Vastaus valmis"** -otsikon ja sen
  perässä pysäytysrivin. Tuotannolla voi olla oma pysäytetyn vastauksen
  merkintä; kierros ei muuttanut sitä.
- **Kun osallistuja kirjoittaa agentin työskennellessä**, viesti lisätään
  keskusteluun heti. Tuotannossa se odottaa (`ah-mp-held`), ja sen esitys
  kuuluu viestien kierrokseen.
- **Omistajan valikko on lyhennetty** ihmisiin ja malliin, koska se ei ole
  kierroksen alue. Sovittu valikko on ihmisten kierroksessa 1.

## Kysymyksiä Jarille

1. Kumpi suunta: odotus rivinä keskustelussa ja pyytäjä vastauksen yllä
   (suositus), vai merkintä omassa viestissä ja tila kentän yllä?
2. Otetaanko suunnan 2 tilarivi kentän yllä ("Agentti työskentelee ·
   Pyytäjä: Eero") suuntaan 1 lisäksi, jotta se näkyy myös ylös
   vierittäneelle?
3. Saako osallistuja pysäyttää toisen osallistujan tai omistajan pyynnön
   vastauksen, vai vain omansa?

## Mitä seuraavaksi

Ehdotus: sovitun järjestyksen **5, viestit usean ihmisen kesken**: kenelle
agentti vastaa, kun kaksi kirjoittaa peräkkäin, agentin tulosteen
tiivistäminen ihmisten viestien rinnalla, liittyjän kiinnikuronta ja
odottavat viestit (`ah-mp-held`) kentän luona. Tämän kierroksen
"Pyytäjä"-rivi ja odotusmerkintä ovat sen lähtökohta. Yksi kierros, kaksi
osallistujaa ja omistaja samassa keskustelussa.

---

# Kierros: ihmiset sirurivillä (9.12., ihmisten käsittely 2)

## Lyhyesti Jarille

Ihmisten siru on nyt kirjoituskentän yllä olevalla sirurivillä, samalla
rivillä kuin workerit, prosessit sekä näkymät ja tiedostot. Valikko on
kierroksen 1 valikko sellaisenaan, ja se aukeaa sirusta ylös. Suunnat eroavat
sirun paikasta rivillä ja siitä, mitä siru sanoo, kun rivi täyttyy.

- Lähde: `design-system/prototypes/rounds/2026-12-09-moninpeli-ihmiset-2/`
- Rakennettu näkymä (ei versionhallinnassa):
  `design-system/prototypes/dist/2026-12-09-moninpeli-ihmiset-2/offline.html`
  (kopio: `/var/tmp/agent-keep/proto-multiplayer-views/ihmiset-2/offline.html`)
- Kuvat: `/var/tmp/agent-keep/proto-multiplayer-views/ihmiset-2/`
  (`check/` kierroksen tarkistus kaikista suunnista ja teemoista 1440 ja
  390 px leveinä, `frames/` jokainen kehys täysikokoisena,
  `interact-v1..3.png` kehyksen sisäisen kokeilun lopputila)

Jokaisella suunnalla on yksi sivu: omistaja (Aino) työpöydällä valikko auki,
osallistuja (Ville) työpöydällä valikko auki ja molemmat puhelimessa agentin
työskennellessä. Omistajan rivillä on tuotannon merkit: kaksi workeria, kaksi
prosessia sekä näkymät ja tiedostot. Yläpalkin *Omistajan rivillä: Ei muuta*
näyttää rivin, joka ilman sirua olisi tyhjä. Osallistujalla ei ole
tuotannossa tätä riviä lainkaan, joten hänellä siru on aina rivillä yksin.
*Rinnakkain* näyttää kolme suuntaa puhelimessa: täysi rivi valikko kiinni,
sama valikko auki, ja osallistuja valikko auki.

Suositus: **1 · Kasvot**. Ensimmäisenä siru pysyy paikallaan, kun workerit
ja prosessit tulevat ja menevät. Viimeisenä (suunta 2) se siirtyy sivulle
aina, kun taustatyö alkaa tai loppuu. Kasvot erottavat sen taustatyön
merkeistä: ihmiset eivät ole työtä. Suunnan 3 nimet ovat tyhjällä rivillä
paras, mutta ne vievät eniten tilaa ja lyhenevät kahdessa vaiheessa, joten
rivin muut merkit hyppivät useammin. Suunnassa 1 putoavat vain sanat
"2 paikalla", ja puhelimessa täysi rivi mahtui kokonaan.

## Suunnat

Akseli: **sirun paikka ja ulkoasu kentän yllä olevalla rivillä**.

- **1 · Kasvot**: rivin ensimmäinen. Kolme kasvoa paikalla-pisteineen
  (kutsuttu katkoviivalla) ja "2 paikalla". Kun rivi ei mahdu, sanat jäävät
  pois ja kasvot jäävät.
- **2 · Merkki**: rivin viimeinen, näkymien ja tiedostojen jälkeen,
  tuotannon stripin omassa `assets`-paikassa. Ihmiskuvake ja luku (kaikki
  mukana olevat, sinä mukaan lukien), luvun edessä vihreä piste, kun joku
  muu on paikalla. Näyttää aina samalta, rivi täynnä tai tyhjä.
- **3 · Nimet**: rivin ensimmäinen. Kasvot ja muiden etunimet ("Ville,
  Eero, Maija"). Tilan vähetessä "Ville paikalla", sitten kaksi kasvoa ja
  "+1". Puhelimessa täydellä rivillä jäivät kasvot.
- **Rinnakkain**: suunnat 1–3 puhelimessa.

Yhteistä kaikille:

- Valikko on kierroksen 1 valikko: omistajalle ihmiset paikalla-tiloineen,
  rivin `…`-toiminnot, Kutsu lisää, malli palvelimen mallina ja muistetut
  luvat; osallistujalle *Sinun oikeutesi*, *Pysäyttäminen*, ihmiset ja malli.
- Valikko aukeaa sirusta ylös, työpöydällä sirun vasemmasta reunasta,
  puhelimessa koko leveydeltä.
- Yksi kelluva paneeli kerrallaan: kun stripin paneeli (workerit,
  prosessit) aukeaa, ihmisten valikko sulkeutuu, ja siru sulkee stripin
  paneelin. Kokeiltu kehyksen sisällä kaikissa kolmessa suunnassa.
- Otsakkeessa on kierroksen 1 suunnan 2 tapaan vain Moninpeli-merkki.

## Host-tiedot: mitä on nyt ja mitä tuotanto tarvitsisi

On nyt:

- Kentän yllä oleva rivi on `BackgroundStrip` Composerin `beforeField`
  -paikassa: workerit, avustajat ja prosessit merkkeinä, sen jälkeen
  `assets`-paikka (näkymät ja tiedostot, herätykset). Strip piirretään vain
  omistajan avaamassa keskustelussa, eikä sitä piirretä lainkaan, kun
  taustatyötä ja `assets`-sisältöä ei ole.
- Osallistujan näkymässä (`SharedConversation`) `beforeField` on
  osallistujan laatikko `ah-mp-strip`, eikä taustatyön riviä ole.
- Rivillä ei ole erillistä pääte-sirua: prosessien merkin kuvake on pääte,
  ja päätepaneeli avataan otsakkeesta. Kierros tulkitsi briefin pääte-sirun
  prosessien merkiksi.

Tuotanto tarvitsisi:

- **Suunta 2** mahtuu nykyiseen `assets`-paikkaan sellaisenaan. **Suunnat 1
  ja 3** tarvitsevat stripiin paikan rivin alkuun (esim. `lead`-propsi) tai
  rivin kokoamisen keskustelussa; kierros kokosi rivin itse.
- Strip piirretään moninpelissä myös silloin, kun rivillä on vain ihmisten
  siru.
- Osallistujan `beforeField` saa saman rivin sirulla. `ah-mp-strip` poistuu
  kierroksen 1 mukaisesti; odottavat viestit (`ah-mp-held`, Peru) jäävät
  kentän ylle sirurivin alle.
- Stripin paneelin ja ihmisten valikon vuorottelu: joko `ProcessView.panel`
  saa ihmisille oman lajin, tai valikko seuraa sitä kuten kierroksessa.
- Suuntien 1 ja 3 sanojen karsinta rivin leveyden mukaan on uusi
  (kierroksen `useFit`).
- Kierroksen 1 host-tarpeet pysyvät: omistajan läsnäolo osallistujalle,
  muistetut luvat ja palvelimen malli.

## Myöhemmin tarkistettavat päätökset

- **Osallistujan rivillä on vain ihmisten siru**, ei omistajan workereita
  tai prosesseja. Vaihtoehto: niiden lukumerkit myös osallistujalle.
  Valittiin näin, koska prosessit ja workerit ovat omistajan ja tuotannossa
  osallistuja ei niitä lue; niiden näyttäminen olisi uusi lukuoikeus.
- **Pääte-siru tulkittiin prosessien merkiksi** (pääte-kuvake ja luku),
  koska rivillä ei ole muuta pääte-sirua.
- **Suunnan 2 luku on kaikki mukana olevat sinä mukaan lukien** (4: Aino,
  Ville, Eero ja kutsuttu Maija), kuten muiden merkkien luku kertoo
  lukumäärän. Paikalla olo on pisteenä ja nimessä ("Keskustelun ihmiset: 4,
  paikalla 2"). Vaihtoehto: paikalla olevien luku, joka vaihtelisi koko ajan.
- **Suunnissa 1 ja 3 kasvot ovat muiden kasvot**, ei omia: oma läsnäolo ei
  kerro mitään. "2 paikalla" laskee itsen, kuten kierroksessa 1.
- **Karsintajärjestys**: suunnassa 1 sanat ensin, kasvot jäävät; suunnassa 3
  nimet → "X paikalla" → kaksi kasvoa ja "+N". Siru ei koskaan karsi muita
  merkkejä.
- **Yksi kelluva paneeli kerrallaan** stripin paneelin ja valikon välillä.
  Näkymien ja tiedostojen sirun oma lista on tuotannossa erillinen, eikä
  kierros kytkenyt sitä.
- **Puhelimissa agentti työskentelee aina ja valikot ovat kiinni**, jotta
  täysi rivi ja Pysäytä näkyvät. Avoin valikko puhelimessa on *Rinnakkain*
  -sivulla.

## Kysymyksiä Jarille

1. Mikä suunnista: kasvot ensin (suositus), merkki viimeisenä vai nimet?
2. Näkeekö osallistuja rivillään omistajan taustatyön (workerit,
   prosessit) lukumerkkeinä, vai pelkän ihmisten sirun kuten nyt?
3. Suunnassa 1 täysi rivi pudottaa sanat "2 paikalla". Käykö se, vai
   pitäisikö sanojen jäädä ja jonkin muun merkin lyhentyä?

## Mitä seuraavaksi

Ehdotus: **osallistujan näkymä** (järjestyksen kohta 4), koska ihmisten
käsittelyn paikka on nyt tiedossa ja kierros 1 jätti sen auki: oikeudet ja
vuoron tila erillään, Pysäytä ja mitä se pysäyttää, odottavan pyynnön rivi
keskustelussa sekä odottavat viestit (`ah-mp-held`) sirurivin alla. Yksi
kierros, omistaja ja osallistuja rinnakkain samassa vuorossa.

---

# Kierros: ihmisten käsittely (9.12.)

## Lyhyesti Jarille

Keskustelun päällä ei ole enää *Vain sinä / Kutsu* -palkkia eikä
osallistujan laatikkoa kentän yllä. Ihmiset ovat yhdessä painikkeessa
(kasvopino ja "2 paikalla"), josta aukeaa valikko: ketkä ovat mukana ja
paikalla, kutsu lisää, täydet oikeudet, muistetut luvat, poisto ja
moninpelin malli. Valikon sisältö on sama molemmissa suunnissa; vain paikka
vaihtelee. Valikot ovat auki valmiiksi, Villen rivin toiminnot myös.

- Lähde: `design-system/prototypes/rounds/2026-12-09-moninpeli-ihmiset-1/`
- Rakennettu näkymä (ei versionhallinnassa):
  `design-system/prototypes/dist/2026-12-09-moninpeli-ihmiset-1/offline.html`
  (kopio: `/var/tmp/agent-keep/proto-multiplayer-views/ihmiset-1/offline.html`)
- Kuvat: `/var/tmp/agent-keep/proto-multiplayer-views/ihmiset-1/`
  (`check/` on kierroksen tarkistuksen kaikki suunnat ja teemat 1440 ja
  390 px leveinä)

Sivulla on kolme osaa: omistaja (Aino) työpöydällä, osallistuja (Ville)
työpöydällä ja molemmat puhelimessa. Jokainen ruutu on oikea tuotannon
näkymä sivupalkkeineen oikeassa leveydessä. Yläpalkista vaihdetaan Villen
oikeudet (Osallistuja / Täydet oikeudet) ja agentin tila (Vapaa /
Työskentelee). Ruutujen sisällä kaikki toimii: rivin `…`, Muista luvat,
Anna täydet oikeudet (tuotannon vahvistusikkuna), Ota oikeudet pois,
Poista, Peru kutsu, Kutsu lisää ja Unohda; jokainen muutos jättää
keskusteluun rivin.

Suositus: **1 · Otsakkeessa**. Ihmiset ovat siellä, missä keskustelun
nimi ja omistaja ovat, valikolla on tilaa aueta alas, ja kirjoituskentän
rivi pysyy ennallaan. Siruna kentän rivi täyttyy: kun agentti työskentelee,
puhelimessa siru, mallisiru, Ohjaa/Jälkeen ja Pysäytä eivät mahdu, ja
mallisiru kutistuu tyhjäksi. Otsakkeen hinta on puhelimessa: kun agentti
työskentelee, otsikosta näkyy vain alku. Se on pienempi haitta, koska
otsikko näkyy myös sivupalkissa.

## Suunnat

Akseli: **missä keskustelun ihmiset ovat**.

- **1 · Otsakkeessa**: kasvopino ja "N paikalla" otsakkeen oikeassa reunassa
  erottimen jälkeen, valikko aukeaa alas. Otsake ei kasva rivillä.
  Puhelimessa kaksi kasvoa ilman sanaa.
- **2 · Siruna**: sama siruna kirjoituskentän työkalurivillä mallisirun
  vieressä, valikko aukeaa ylös. Otsakkeessa on vain kierroksen 5 pieni
  Moninpeli-merkki, jotta keskustelun laji näkyy.
- **Rinnakkain**: 1 ja 2 vierekkäin samassa tilassa, omistaja ja
  osallistuja, työpöytä ja puhelin.

Valikko on molemmissa sama:

- **Omistaja**: ihmiset paikalla-tiloineen (Paikalla, Kirjoittaa…, Mukana,
  ei nyt paikalla, Kutsuttu, ei vielä liittynyt), rivin `…`-toiminnot
  (Muista luvat…, Anna täydet oikeudet / Ota oikeudet pois, Poista
  keskustelusta, kutsutulle Peru kutsu), Kutsu lisää ja osio *Tämä
  moninpeli*: malli palvelimen mallina ("Ylläpitäjä on valinnut mallin
  moninpeliä varten. Omia AI-tunnuksiasi tai kiintiötäsi ei käytetä.") ja
  muistetut luvat henkilöittäin nimettyinä toimina (`make test`,
  `make site`) Unohda-painikkeella. Täydet oikeudet näkyvät samassa
  luettelossa, koska ne ovat laajempi lupa.
- **Osallistuja**: *Sinun oikeutesi* selkokielellä ("Agentti vastaa
  viesteihisi tekstillä. Jos pyyntösi tarvitsee työkaluja, kuten
  tiedostojen muuttamista tai komentojen ajamista, omistaja päättää…"),
  omistajan antamat muistetut luvat, *Pysäyttäminen* ("voit pysäyttää sen
  vastauksen, kenen tahansa viestistä se alkoi. Ohjelmia, jotka agentti on
  jo käynnistänyt, et voi pysäyttää; ne ovat omistajan."), ihmiset ja
  malli. Ei muutostoimintoja.
- **Vuoron tila on erillään oikeuksista**: otsakkeen tila (Työskentelee),
  kirjoituskentän Pysäytä ja keskustelun rivi ("Pyyntösi tarvitsee
  työkaluja. Agentti vastasi tekstillä ja odottaa omistajan päätöstä.").
  Osallistujan puhelimessa valikko on alussa kiinni, jotta tämä näkyy.

## Host-tiedot: mitä on nyt ja mitä tuotanto tarvitsisi

On nyt:

- Jäsenyys ja roolit (`participant`, `full_rights`), kutsu, poisto (myös
  kutsutun, eli Peru kutsu), täydet oikeudet ja niiden pois ottaminen
  omistajan jäsenyysohjauksen kautta (`MultiplayerOwner.tsx`).
- Osallistujien läsnäolo ja kirjoittaminen omistajan jaetuissa tiedoissa
  (luetaan 4 s välein) ja osallistujan näkymässä `presence.changed`.
- Osallistujan Pysäytä: kuka tahansa keskustelussa voi pysäyttää käynnissä
  olevan vuoron, kenen tahansa aloittamana; prosessien pysäyttäminen on
  omistajan (`guestAbort`). Odottavat pyynnöt ovat osallistujan tilassa
  (`waiting_requests`).
- Composerin Pysäytä (`onInterrupt`) ja AgentHeaderin tila.

Tuotanto tarvitsisi:

- `OwnerPeopleBand` ja osallistujan `ah-mp-strip` poistuvat. Nauhan ja
  laatikon osat siirtyvät: oikeudet valikkoon, Työskentelee ja Pysäytä
  otsakkeeseen ja kirjoituskenttään, odottava pyyntö riviksi keskusteluun.
  Odottavat viestit (`ah-mp-held`, Peru) jäävät kentän ylle, koska ne
  koskevat juuri kirjoitettua viestiä.
- AgentHeader saa ihmisille oman paikan (suunta 1; kierros käytti
  `guideControl`-paikkaa) tai Composer oman paikan sirulle (suunta 2;
  kierros käytti `modelPicker`-paikkaa).
- Osallistujan näkymä käyttää samaa AgentHeaderia kuin omistaja. Työtilan
  linkin tilalla on "Omistaja: Aino", joka ei vie omistajan työtilaan.
- **Uusi host-tieto**: omistajan läsnäolo osallistujalle (valikon "Aino ·
  Paikalla"). Nyt omistajan selain ei julkaise läsnäoloa.
- **Muistetut luvat** ovat erillinen käyttöoikeustyö
  (`multiplayer-remember-tool-approval`): rajattu, peruttava lupa
  jäsenyystietueessa, tarkistetaan suoritushetkellä. Kierros näyttää vain
  käyttöliittymän. Kun omistaja antaa täydet oikeudet, kierros tyhjentää
  muistetut luvat, kuten tutkimus ehdottaa.
- **Palvelimen malli** (7.12. päätös) ei ole vielä toteutettu.
- Habitatin rivit kutsusta, perutusta kutsusta, muistetuista luvista ja
  odottavasta pyynnöstä ovat uusia; liittyminen, täydet oikeudet, pois
  ottaminen ja poisto ovat tuotannon `ConversationLine`-rivejä.

## Myöhemmin tarkistettavat päätökset

- **Sama valikko molemmissa suunnissa.** Vaihtoehto: otsakkeessa kaksi
  painiketta (ihmiset ja asetukset), sirussa yksi. Valittiin sama sisältö,
  jotta suunnat eroavat vain paikaltaan.
- **Ihmiset ja asetukset yhdessä valikossa.** Vaihtoehto: asetuksille oma
  painike tai Moninpeli-merkki valikkona. Asetuksia on vain kaksi (malli ja
  muistetut luvat), ja muistetut luvat koskevat ihmisiä, joten ne ovat
  samassa paikassa.
- **Rivin toiminnot avautuvat rivin alle `…`-painikkeesta**, eivät
  alivalikkoon. Alivalikko valikon sisällä on puhelimessa hankala.
- **Täydet oikeudet vahvistetaan tuotannon ikkunassa**, joka luettelee,
  mitä lainataan. Valikko sulkeutuu ikkunan ajaksi ja aukeaa sen jälkeen.
- **Osallistujan laatikko poistuu kokonaan.** Vaihtoehto: ohut rivi kentän
  yllä vain silloin, kun pyyntö odottaa. Valittiin rivi keskusteluun, koska
  se kertoo, mitä viestille tapahtui, siinä missä viestikin on.
- **Osallistuja näkee muiden roolit mutta ei heidän muistettuja lupiaan.**
  Muiden luvat ovat omistajan ja kyseisen henkilön välinen asia.
- **"N paikalla" laskee myös omistajan.** Osallistujalle sama luku kertoo,
  onko omistaja paikalla; se vaatii uuden host-tiedon.
- **Nimiä ei taivuteta** ("Pyytäjä: Ville", "Omistaja: Aino"), kuten
  tuotannon sanastossa, koska selain ei osaa taivuttaa mielivaltaista nimeä.
- **Kirjoituskentän mallisiru jää lukemaksi**, ei valitsimeksi; mallin
  vaihto ei kuulu moninpeliin, koska palvelin valitsee mallin.
- **Osallistujan puhelimessa valikko on alussa kiinni**, jotta vuoron tila ja
  Pysäytä näkyvät; muualla valikot ovat auki, kuten brief pyysi.

## Kysymyksiä Jarille

1. Otsakkeessa vai siruna? Suositus on otsake.
2. Riittääkö yksi valikko ihmisille ja asetuksille, vai haluatko mallin ja
   muistetut luvat omaan valikkoonsa?
3. Saako osallistuja nähdä, kenellä muulla on täydet oikeudet? Nyt hän näkee
   roolin ihmisluettelossa.
4. Puhelimessa otsikosta näkyy vain alku, kun agentti työskentelee ja ihmiset
   ovat otsakkeessa. Käykö se, vai siirtyvätkö ihmiset puhelimessa siruksi?

---

# Moninpeli kokonaisuutena, kierros 1

## Lyhyesti Jarille

Sivu näyttää koko moninpelin polun yhdeksänä ruutuna. Vasemmalla on
ruutulista. Kunkin ruudun sarakkeet ovat rinnakkain: ensin tuotanto tänään
(**Nyt**), sitten suunnitelmien suunnat. Valitsin vaihtaa kahden koko polun
suunnan välillä ja korostaa valitun sarakkeen jokaisessa ruudussa. Ruuduissa
2, 3 ja 6 on myös puhelinrivi, ja Suurenna-painike näyttää yhden sarakkeen
leveänä sivupalkin kanssa.

- Lähde: `design-system/prototypes/rounds/2026-12-08-moninpeli-kokonaisuus-1/`
- Rakennettu näkymä (ei versionhallinnassa):
  `design-system/prototypes/dist/2026-12-08-moninpeli-kokonaisuus-1/offline.html`
- Kuvat: `/var/tmp/agent-keep/proto-multiplayer-views/` (yksi kuva kustakin
  ruudusta, joista yksi puhelinleveydellä)

Suositus: **1 · Paikat** useimmissa ruuduissa. Kaksi kohtaa suunnasta 2
kannattaa ottaa mukaan: kutsu Sinun vuorosi -osiossa (ruutu 1) ja tieto
siitä, kenelle agentti vastasi (ruutu 3, joko rivinä tai parina). Ruudun 6
avoin kohta on ainoa, joka vaatii uuden hostin tiedon.

## Suunnat

Akseli: **tuodaanko moninpelin hallinta keskustelussa yhteen paikkaan vai
pidetäänkö nykyiset osat ja korjataan aukot niiden kohdalla.**

- **1 · Paikat**: ihmisrivi, Kutsu, odotuskortti ja Täydet oikeudet pysyvät
  ennallaan. Kunkin suunnitelman aukko korjataan siinä, missä se on.
- **2 · Ihmiset yhdessä**: keskustelun oikeassa reunassa on Ihmiset-paneeli,
  jossa ovat kutsu (haku), ihmiset ja kolmiportainen oikeusvalinta (Vain
  teksti / Muistetut toimet / Täydet oikeudet). Osallistujan pyyntö ja
  agentin vastaus näkyvät parina.

| Ruutu | Nyt (tuotanto) | 1 · Paikat | 2 · Ihmiset yhdessä |
|---|---|---|---|
| 1 Kutsu | Kutsu ihmisriviltä missä tahansa keskustelussa. Kutsuttu näkee Jaettu kanssasi -osiossa omistajan nimen. Kutsusivun mukaan agentti käyttää omistajan mallia, kiintiötä ja yhteyksiä. | Kutsu on ennallaan, mutta vain moninpelissä, ja tekstin mukaan malli on palvelimen. Kutsusivu näyttää, ketkä ovat jo mukana, ja kutsun rivillä on keskustelun nimi. | Kutsu tehdään paneelista hakemalla. Kutsu on kutsutulle tehtävä, joten se näkyy Sinun vuorosi -osiossa, ja Jaettu kanssasi -osio poistuu. |
| 2 Liittyminen | Rivi jää Jaettu kanssasi -osioon, ja nauhassa lukee ”Vain teksti”. | Rivi siirtyy Hiljaiset- tai Käynnissä-osioon nimellä ja `users`-merkillä. Liittymisestä tulee rivi keskusteluun, ja nauha kertoo, ketkä näkevät viestit. | Otsakkeessa ovat ihmiset nimeltä ja omistaja merkittynä. Nauhan tilalla on kysymys ”Mitä agentti voi tehdä pyynnöstäsi?”. |
| 3 Monen kesken | Muiden viestit näkyvät vasemmalla nimen ja roolin kanssa. Agentin vastauksesta ei näe, kenelle se on tai että se on vain tekstiä. | Vastauksen yllä on rivi ”Vastaus: Ville · vain teksti”. | Pyyntö ja vastaus ovat parina pyytäjän värisen reunan kanssa, ja alla kerrotaan, mikä odottaa omistajaa. |
| 4 Hyväksyntä | Kortissa ovat Salli kaikki, Hyväksy yksitellen ja Älä salli. Pysyvä vaihtoehto on vain Täydet oikeudet. | Painike on ”Salli kaikki tälle pyynnölle”. Linkki ”Muista hyväksyntä henkilölle Ville…” avaa vahvistuksen, jossa valitaan rajatut toimet; valmiiksi ei ole valittu mitään. Muistettu hyväksyntä näkyy ihmisrivillä, ja käyttökerta kirjataan riviksi. | Kortissa on ”Salli aina henkilölle Ville: npm test”, ja paneelissa on kolmiportainen valinta. |
| 5 Täydet oikeudet | Vahvistus luettelee lainattavat asiat. Takaisinotto tapahtuu heti, ja kortti tarjoaa prosessien pysäyttämistä. Suunta 1 on sama. | (ennallaan) | Sama vahvistus ja kortti, mutta oikeudet valitaan paneelin portaista. |
| 6 Sivupalkki | Jaettu kanssasi -osiossa on omistajan nimi ilman otsikkoa ja tilaa. Ainon rivistä ei näe, että mukana on muita. | Vain kutsut ovat Jaettu kanssasi -osiossa. Liitytty keskustelu on Käynnissä- tai Hiljaiset-osiossa, ja omistajan odotus näkyy merkinnällä ”odottaa omistajaa”. Se ei ole koskaan Villen vuoro. | Kuten 1, mutta host antaa katsojakohtaisen tiedon ”vastaus sinulle”. Kun agentti vastaa Villen omaan viestiin, keskustelu on Villen vuoro. |
| 7 Aloitus ja malli | Moninpeli-painiketta ei ole. Kutsu toimii kaikkialla, ja osallistujan vuorot käyttävät omistajan tunnusta. | Moninpeli-painike avaa ikkunan, jossa valitaan kutsuttavat ja malli. Mallit ovat ylläpitäjän sallimia, ja oletus on valmiiksi valittu. | Moninpeli-painike avaa ikkunan, jossa valitaan vain kutsuttavat. Malli on ylläpitäjän kiinnittämä, ja se näkyy lukon kanssa. |
| 8 Kuvakaappaus | Osallistujan kenttä on pelkkää tekstiä. | (1 ja 2) Kuvakaappaus-painike, liittäminen, esikatselu, jossa kerrotaan kenelle kuva näkyy, ja poisto ennen lähetystä. Jos malli ei ota kuvia vastaan, painike on pois käytöstä ja syy näkyy. | |
| 9 Poisto | Yksi yleinen ”Keskustelu ei ole saatavilla”, jossa syyksi annetaan kolme vaihtoehtoa. | (1 ja 2) Todellinen syy ja aika: poistettu, arkistoitu tai omistajan palvelu ei käynnissä. Rivi jää sivupalkkiin syyn kanssa, kunnes käyttäjä poistaa sen, ja katkoksessa näkyy ”Yritä uudelleen”. | |

## Host-tiedot: mitä on nyt ja mitä tuotanto tarvitsisi

On nyt (`web/src/app/MultiplayerOwner.tsx`, `SharedConversation.tsx`,
`components/Multiplayer.tsx`, `text/multiplayer.ts`, kokeilu `multiplayer`
tilassa `landed` tiedostossa `internal/experimental/catalog.json`): ihmisrivi
ja paneeli, Kutsu-ikkuna, täysien oikeuksien vahvistus, takaisinottokortti
prosesseineen, odotuskortti ja kutsukohtainen hyväksyntä, osallistujan nauha,
Jaettu kanssasi omistajan nimellä, muiden kuplat vasemmalla, Habitatin rivit
ja yleinen ”ei saatavilla”. Katalogin teksti kertoo yhä, että keskustelu
käyttää ”sinun malliasi, kiintiötäsi ja yhteyksiäsi”, mikä on ristiriidassa
7.12. päätöksen kanssa.

Tuotanto tarvitsisi:

- **Ruutu 1 / 6 suunta 1**: kevyen, vain liittyneet sisältävän rail-näkymän
  osuuksista (otsikko ja ajon tila; tutkimus
  `issues/multiplayer-conversations-in-rail/research.md`) sekä omistajan
  snapshotiin tiedon `has_joined_members`. Sopimusmuutos alkaa
  `contracts/v1/`:stä.
- **Ruutu 1 suunta 2** (kutsu Sinun vuorosi -osioon): ei uutta hostin tietoa,
  koska kutsun tila on jo osuuslistassa. Muutos koskee vain `railNow`-luokittelua.
- **Ruutu 3**: agentin vastaukselle tieto siitä, kenen vuoro sen aloitti.
  Daemon tuntee sen jo (`shared_facts_linux.go`, `turnModeBy`). Selain ei saa
  päätellä sitä viestien järjestyksestä.
- **Ruutu 4**: muistettu hyväksyntä tutkimuksen mukaan: jäsenyystietueen
  laajennus, tarkistettu ja rajattu toimilista, revisio sekä tarkistus
  jokaisen dispatchin kohdalla. Tämä on valtuutusraja ja tarvitsee oman
  katselmointinsa ennen koodia.
- **Ruutu 6 suunta 2**: uusi katsojakohtainen tieto osallistujan
  vastaushuomiosta. Nykyinen vierassopimus ei sisällä sitä.
- **Ruutu 7**: palvelimen avain ja palvelimen mallivalinnat moninpelille
  (päätös 7.12.). Suunta 1 tarvitsee lisäksi ylläpitäjän sallimien mallien
  listan, suunta 2 vain yhden mallin.
- **Ruutu 8**: `issues/multiplayer-participant-images/design.md`: rajattu
  kuvaosa samaan send-operaatioon ja kuvakyvyn tieto vierastilaan.
- **Ruutu 9**: poistetun jäsenen poistomerkintä syineen ja aikoineen (poisto
  tai arkistointi) sekä vierassivun erottelu vastauksista ”poistettu”,
  ”arkistoitu” ja ”ei tavoitettavissa”. Nyt kaikki kolme tuottavat saman
  vastauksen.

## Myöhemmin tarkistettavat päätökset

- **Valitsimen akseli on koko polku eikä ruutu.** Vaihtoehto olisi ollut
  yhdeksän erillistä valitsinta. Valitsin pidettiin, koska jaettu tarkistus
  vaatii sen ja koska kysymys oli kokonaisuudesta. Sarakkeet näkyvät silti
  kaikki rinnakkain.
- **Ruudussa 5 suunta 1 on tuotanto** (Heti ja Kortti on päätetty 21.11.).
  Uutta ehdotusta ei keksitty pelkän sarakkeen täyttämiseksi.
- **Ruuduissa 8 ja 9 on yksi suunta.** Kuvakaappauksella on yksi suunnitelma.
  Poistossa syyn kertominen on ainoa järkevä suunta, ja vaihtoehto ”pidä
  yleinen viesti” on Nyt-sarake.
- **Ruudun 3 työpöytä näytetään omistajan silmin ja puhelin osallistujan.**
  Näin samasta keskustelusta näkyvät molemmat puolet ilman lisävalintaa.
- **Muistetun hyväksynnän toimet ovat keksittyjä** (jaettujen tiedostojen
  luku, muokkaus kansiossa `sivut/`, `npm test`). Tutkimuksen mukaan oikea
  lista tarkistetaan ennen käyttöönottoa.
- **Suunnan 2 ”Salli aina” kortissa** on tutkimuksen varoituksen vastainen
  (pysyvä lupa piilossa Salli-painikkeen vieressä). Se näytetään, jotta näet
  hinnan, mutta sitä ei suositella.
- **Kuvakaappauksen teksti on ”lähetetään keskustelun malliin”** eikä
  suunnitelman ”omistajan malliin”, koska 7.12. jälkeen malli on palvelimen.
- **Työtilaotsake on yksinkertaistettu.** Päätetty C2a-ulkoasu on kierroksen 5
  suunnassa 1. Tässä näytetään vain painikkeet.

## Kysymyksiä Jarille

1. Kumpi kokonaisuus: **1 · Paikat** (nykyiset osat, aukot korjattuina) vai
   **2 · Ihmiset yhdessä** (yksi paneeli oikeuksille ja ihmisille)? Vai 1
   ja siihen ruutujen 1 ja 3 kohdat suunnasta 2?
2. Osallistujan oma vuoro (ruutu 6): riittääkö, ettei liitytty keskustelu ole
   koskaan osallistujan vuoro (suunta 1, ei uutta hostin tietoa)? Vai
   tehdäänkö katsojakohtainen ”vastaus sinulle” -tieto (suunta 2)?
3. Moninpelin malli (ruutu 7): saako omistaja valita ylläpitäjän sallimista
   malleista, vai kiinnittääkö ylläpitäjä yhden?
4. Mitkä aukot ovat tärkeimpiä? Ehdotettu järjestys: 7 (malli ja
   aloitus, koska omistajan tunnuksen käyttö on ehtojen vastaista), 6
   (sivupalkki), 3 (kenelle vastattiin), 8 (kuvakaappaus), 9 (syy), 4
   (muistettu hyväksyntä tarvitsee ensin valtuutuskatselmoinnin).

---

# Kierros 2: ryhmäkeskustelu ensimmäisen kokeilun jälkeen

## Lyhyesti Jarille

Kierros 2 käy läpi ensimmäisen kahden ihmisen kokeilun löydökset
(`multiplayer-live-test-findings`), jotka muuttavat käyttöliittymää.
Ruutuja on yksitoista, yksi kutakin löydöstä kohden. Jokaisessa ruudussa on
ensin tuotanto tänään (**Nyt**, main), sitten kierroksen 1 kaksi suuntaa.
Ne erosivat yhä jokaisessa ruudussa paitsi nimessä. Ruuduissa 2, 5, 7, 8 ja
10 on myös puhelinrivi.

- Lähde: `design-system/prototypes/rounds/2026-12-08-ryhmakeskustelu-2/`
- Rakennettu näkymä (ei versionhallinnassa):
  `design-system/prototypes/dist/2026-12-08-ryhmakeskustelu-2/offline.html`
- Kuvat: `/var/tmp/agent-keep/proto-multiplayer-views/round-2-check/`
  (jaetun tarkistuksen 228 kuvaa: molemmat suunnat, molemmat teemat,
  1440 ja 390 px) ja `round-2-mentions/` (@-lista ja lähetys kummassakin
  suunnassa)

**Nimi:** ehdotan nimeä **Ryhmäkeskustelu / Group conversation**, jonka
lyhyt muoto sivupalkissa on ”Ryhmä”. Sana on tuttu muista viestimistä,
eikä se sekoitu Jaa-linkkeihin eikä Jaettu kanssasi -osioon.
Englanninkielinen nimi on yhtä selvä. Muut ehdokkaat ovat Yhteiskeskustelu
(harvinaisempi, ja ”yhteinen” on lähellä ”jaettua”) ja Keskustelu yhdessä
(lämmin, mutta ei substantiivi, joten asetuksissa siitä tulee kömpelö).

**Suositus: 1 · Paikat.** Se korjaa jokaisen löydöksen siinä kohdassa,
jossa ongelma huomattiin, eikä vie keskustelulta leveyttä. Suunnasta 2
kannattaa ottaa yksi osa: avoimen keskustelun kiinnitys sivupalkin
yläreunaan (ruutu 3), koska väärään keskusteluun kirjoittaminen oli
kokeilun toistuvin virhe. Ehdotettu järjestys: nimi (1), kutsut ja
sivupalkki (2, 3), osoittaminen ja osallistujan tila (6, 8), sitten loput.

## Suunnat

Akseli on sama kuin kierroksessa 1. Kysymys on, korjataanko kukin
löydös paikallaan vai kootaanko ihmisiin liittyvä tieto yhteen paneeliin.

- **1 · Paikat**: kutsut omana osionaan sivupalkissa, tila yhtenä rivinä
  kentän yllä, osoite (@ ja Ihmisille/Agentille) kentässä ja oikeudet
  hyväksyntäkortissa.
- **2 · Ihmiset yhdessä**: keskustelun oikeassa reunassa on Ihmiset-paneeli,
  jossa ovat läsnäolo, kirjoittaminen, agentin työ, oikeudet ja kutsu.
  Agentti päättää itse, onko viesti sille, ja kertoo yhdellä rivillä, jos
  jättää viestin ihmisille.

| Ruutu | Nyt (main) | 1 · Paikat | 2 · Ihmiset yhdessä |
|---|---|---|---|
| 1 Nimi | Ei yhtä nimeä: kokeilu on ”Muut ihmiset keskustelussa”, ikkuna ”Kutsu keskusteluun” ja osio ”Jaettu kanssasi”. Puheessa nimi on moninpeli. | (1 ja 2) Ryhmäkeskustelu näkyy painikkeessa ”Uusi ryhmäkeskustelu”, kutsussa ja sivupalkin Kutsut-osiossa, otsakkeen merkissä ”Ryhmä” ja asetuksissa. Kolme ehdokasta voi vaihtaa ruudun yläreunasta. | |
| 2 Kutsut | Kahdella Ainon kutsulla on sama rivi (kasvot, nimi ja Kutsu). Vanhentunut kutsu avautuu ilmoitukseen ”ei saatavilla”. | Kutsut on oma osio ylimpänä. Rivillä on kirjekuori, ”Aino: keskustelun nimi” ja ”kutsui sinut · aika” sekä Liity ja Ei nyt. Vanhentunut kutsu näyttää syyn hetken ja poistuu. | Kutsu on Sinun vuorosi -osiossa korttina (nimi, kutsuja, mukana olevat, Liity). Vanhentunut kutsu ei näy, ja sen tilalla on yksi rivi syystä. |
| 3 Sivupalkki | Osiot vierivät erikseen ohuina siivuina. Avoin keskustelu erottuu vain taustavärillä. | Koko sivupalkki vierii yhtenä, ja osioiden otsikot jäävät yläreunaan. Avoimella rivillä on vahva reuna. Kentässä lukee ”Kirjoita keskusteluun …”, ja sen alla näkyy, ketkä viestin näkevät. | Koko sivupalkki vierii yhtenä. Yläreunaan on kiinnitetty osiolista määrineen (siirtää osioon) ja Avoinna-rivi. |
| 4 Kutsu | Kutsu on ihmisrivillä. Ikkuna merkitsee kutsutut, mutta ei kerro, kuka on paikalla, eikä sitä, että kutsuttu näkee vanhat viestit. | Kutsu on otsakkeen rivillä. Ikkunassa ovat ensin Mukana tiloineen, sitten haku ja Kutsu lisää. Kutsusta tulee keskusteluun rivi. | Paneelissa ovat mukana olevat tiloineen ja haku, josta kutsu lähtee suoraan. |
| 5 Viestit | Omat viestit oikealla ja muiden vasemmalla. Agentin vastaukset näkyvät kokonaan, eikä niistä näe, kenelle ne ovat. Myöhemmin liittyvä saa koko historian. | ”Vastaus: Ville” tai ”Vastaus sinulle”, ja pitkä vastaus on taitettu ensimmäiseen virkkeeseen. Liittyvä näkee ensin koosteen. | Pyyntö ja vastaus ovat parina, ja vastaus on yhden rivin tiivistelmä, jonka voi avata. Mitä on tapahtunut? tekee koosteen pyynnöstä. |
| 6 Osoittaminen | Agentti ottaa Maijan Villelle osoittaman kysymyksen tehtäväksi. | Kenttä näyttää ennen lähetystä, kenelle viesti menee (Ihmisille, Agentille tai @-nimen mukaan). Ryhmässä oletus on Ihmisille, ja viestin alla lukee esimerkiksi ”Villelle · Agentti ei vastaa”. | @ auttaa, mutta agentti päättää itse. Kun se jättää viestin ihmisille, siitä tulee yksi rivi. Kysymykseen ”onko tämä tehty?” se tarkistaa eikä rakenna. |
| 7 Tila | Omistaja näkee paikalla olevien määrän. Kirjoittaminen näkyy vain suljetussa paneelissa, ja nauhassa lukee ”Agentti työskentelee” kertomatta, kenen pyynnöstä. | Kentän yllä on yksi tilarivi: agentin työ (kenen pyynnöstä ja mitä) ja kuka kirjoittaa. | Paneelissa on jokaisella oma elävä rivi, ja puhelimessa samat tiedot ovat siruina. |
| 8 Osallistujan tila | Yksi laatikko sekoittaa oikeudet, työn ja Pysäytä vuoro -painikkeen. Pysäytys näkyy myös Ainon työn aikana. | Oikeudet ovat otsakkeen alla yhtenä lauseena (avattava lista). Kentän yllä on vuoro: Pysäytä vastaus vain omaan viestiin, ja Ainon työstä lukee ”Vain Aino voi pysäyttää tämän”. | Mitä voit tehdä on paneelissa, ja vuoro on agentin rivillä. |
| 9 Oikeudet | Hyväksyntä koskee yhtä pyyntöä, ja Salli kaikki päättyy osallistujan seuraavaan viestiin. | Kortissa on Salli kerran, Salli tässä keskustelussa (vahvistetaan) ja Älä salli. Lupa näkyy otsakkeessa merkkinä, josta sen voi perua, ja käytöstä tulee rivi. | Paneelissa on keskustelun taso (Vain teksti, Valitut toimet, Täydet oikeudet). Kortin painike lisää komennon valittuihin toimiin. |
| 10 Otsake | Omistajalla 72 px (yläpalkki ja ihmisrivi). Osallistujalla kolme riviä ja nauha. | Yksi rivi, omistajalla 45 px: merkki, otsikko, työtila tai omistaja, kasvot ja Kutsu. | Yksi rivi, 36 px: otsikko ja Ihmiset 3. |
| 11 Ilmoitus | Rivi siirtyy Käynnissä-osioon, koska agentti vastaa. Ääntä ei kuulu, eikä rivi kerro kirjoittajaa (ei tarkistettu livenä). | Rivi nousee Sinun vuorosi -osioon (”Ville kirjoitti · 1 uusi”), kuuluu lyhyt ääni enintään kerran kahdessa minuutissa, ja keskustelussa on Uudet viestit -viiva. | Ilmoitus tulee kelloon viestin alun kanssa, ja rivi jää Hiljaiset-osioon merkinnällä. Keskustelukohtaisesti voi valita, ilmoitetaanko kaikista viesteistä vai vain maininnoista. |

Otsakkeiden korkeudet on mitattu sivulla 1440 px leveydellä, ja jokaisen
kehyksen alla näkyy oma lukemansa.

## Host-tiedot: mitä on nyt ja mitä tuotanto tarvitsisi

On nyt: muiden viestien kuplat ja oma viesti oikealla (main), osallistujan
läsnäolo ja kirjoittaminen (`presenceGuest`, `presence.changed`;
kirjoittaminen näkyy vain omistajan ihmispaneelissa), osallistujan nauha
ja Pysäytä vuoro (`SharedConversation.tsx`, `abortGuest`), kutsukohtainen
hyväksyntä ja Jaettu kanssasi omistajan nimellä. Kokeilun käyttöliittymänimi
on katalogissa ”Muut ihmiset keskustelussa”.

Tuotanto tarvitsisi:

- **Nimi (1)**: tekstimuutos `web/src/text/multiplayer.ts`:ssä ja
  katalogissa. Ei hostin tietoa.
- **Kutsut (2)**: gatewayn `listShared` palauttaa keskustelun nimen ja
  kutsun ajan, ja indeksi suodattaa kutsut, joiden keskustelu on arkistoitu
  tai poistettu (nyt vain omistajan daemon kieltäytyy avattaessa).
  Suunnassa 1 tarvitaan lisäksi poistumisen syy lyhyeksi ajaksi
  (arkistoitu tai peruttu), suunnassa 2 vain tieto siitä, että kutsu
  poistui. Sopimusmuutos alkaa `contracts/v1/`:stä.
- **Sivupalkki (3)**: pelkkä selain (`WorkspaceRail`, `NowSections`):
  yksi vieritysalue ja sticky-otsikot tai kiinnitetty Avoinna-rivi.
  Safarin kosketuslevyvierityksen virhe tarkistetaan samalla. Kentän
  ”Näkyy: …” käyttää jo olemassa olevaa jäsenlistaa.
- **Kutsu (4)**: tila ”paikalla” on jo läsnäolotiedossa. Ei uutta hostin
  tietoa.
- **Viestit (5)**: tieto siitä, kenen vuoroon vastaus kuuluu (daemon tuntee
  sen, `turnModeBy`; kierroksen 1 kohta). Taittaminen on pelkkää selainta.
  Kooste on mallin vuoro, joka maksetaan palvelimen avaimella, joten
  tarvitaan erillinen ”kooste”-kutsu, joka ei kirjoitu keskustelun
  historiaan agentin viestinä, ja raja sille, kuinka usein sen saa ajaa.
- **Osoittaminen (6)**: viestin vastaanottaja tallennetaan viestin mukana
  (`to`: ihmiset, agentti tai henkilö). Suunnassa 1 daemon ei käynnistä
  agentin vuoroa, kun viesti on ihmisille. Suunnassa 2 agentti saa viestin
  aina, ja sen ohjeisiin (system prompt) tulee sääntö muille osoitetuista
  viesteistä sekä tapa kertoa ”jätin tämän ihmisille” ilman näkyvää
  vastausta. Suunta 2 maksaa jokaisesta ihmisten välisestä viestistä yhden
  mallikutsun.
- **Tila (7)**: agentin työn tekijä (kenen pyynnöstä) ja nykyinen toimi
  osallistujan näkymään. Omistajan kirjoittaminen osallistujalle
  (nyt kirjoittamista lähettää vain osallistuja).
- **Osallistujan tila (8)**: `abortGuest` sallitaan vain, kun käynnissä
  oleva vuoro alkoi osallistujan omasta viestistä. Tämä on valtuutusraja
  daemonissa, ei pelkkä painikkeen piilotus.
- **Oikeudet (9)**: sama kuin kierroksen 1 muistettu hyväksyntä, mutta
  keskustelukohtainen eikä henkilökohtainen: keskustelun tietueeseen
  tarkistettu ja rajattu toimilista, revisio ja tarkistus jokaisen
  dispatchin kohdalla. Valtuutusraja, joka tarvitsee oman katselmointinsa
  ennen koodia.
- **Otsake (10)**: pelkkä selain.
- **Ilmoitus (11)**: omistajan rail-näkymään merkintä ”osallistuja
  kirjoitti” (kuka ja montako lukematonta). Suunnassa 2 lisäksi
  StatusBell-kohde ja keskustelukohtainen ilmoitusasetus.

## Myöhemmin tarkistettavat päätökset

- **Johtava nimi on Ryhmäkeskustelu.** Vaihtoehtoina olivat
  Yhteiskeskustelu ja Keskustelu yhdessä. Valitsin sen tuttuuden ja
  törmäämättömyyden vuoksi, ja ruudussa 1 voi verrata kaikkia kolmea.
- **Kutsut on oma osio Jaettu kanssasi -osion tilalla** (suunta 1), ja
  liitytty keskustelu siirtyy tavallisiin osioihin kuten kierroksessa 1.
  Vaihtoehto olisi ollut pitää Jaettu kanssasi -otsikko. Se ei kuitenkaan
  kerro kutsusta, ja juuri se oli kokeilun sekaannus.
- **Vanhentunut kutsu näyttää syyn kahdeksan sekuntia** (suunta 1) ja
  poistuu sitten itsestään. Vaihtoehto oli poistaa se heti. Syy jätettiin,
  koska muuten kutsu katoaisi selittämättä.
- **Ryhmäkeskustelun oletusosoite on Ihmisille** (ruutu 6, suunta 1).
  Vaihtoehtona oli Agentille, kuten yksin keskusteltaessa. Valitsin
  Ihmisille, koska kokeilussa agentti tarttui ihmisten välisiin viesteihin.
  Valinta näkyy aina kentässä ennen lähetystä.
- **Osallistuja voi pysäyttää vain vastauksen omaan viestiinsä** (ruutu 8).
  Tuotanto sallii pysäytyksen mihin tahansa käynnissä olevaan vuoroon.
  Tämä on valtuutusmuutos daemonissa ja kuuluu samaan katselmointiin kuin
  muistettu hyväksyntä.
- **Keskustelukohtainen lupa koskee kaikkia keskustelun ihmisiä** (ruutu 9),
  ei yksittäistä henkilöä kuten kierroksen 1 suunnassa 1. Se on
  yksinkertaisempi selittää (”tässä keskustelussa”), mutta antaa luvan myös
  myöhemmin kutsutulle. Siksi vahvistusteksti sanoo sen.
- **Kooste on mallin tekemä ja merkitty sellaiseksi** (ruutu 5). Se voi
  erehtyä, joten alkuperäiset viestit pysyvät sen alla.
- **Ilmoitusääni soi enintään kerran kahdessa minuutissa** (ruutu 11,
  suunta 1). Arvo on keksitty. Safarin äänivirhe on erillinen asia, eikä
  sitä käsitellä tässä.
- **Puhelimen sivupalkki jäi pois ruudusta 3**, koska
  `phone-rail-nav-crowds-lists` käsittelee sen.
- **Arkkitehtuuri-idea (avaimet välityspalvelimen takana) ja käyttöehdot**
  eivät ole käyttöliittymää, joten niillä ei ole ruutua.

## Kysymyksiä Jarille (kierros 2)

1. **Nimi**: sopiiko Ryhmäkeskustelu / Group conversation, vai
   Yhteiskeskustelu tai jokin oma?
2. **Suunta**: 1 · Paikat ja siihen suunnan 2 kiinnitetty Avoinna-rivi
   sivupalkkiin? Vai Ihmiset-paneeli (2)?
3. **Osoittaminen (ruutu 6)**: kumpi tapa? Kentän valinta, jossa oletus on
   Ihmisille ja agentti vastaa vain pyydettäessä (1). Vai agentin oma
   harkinta, joka maksaa mallikutsun jokaisesta ihmisten välisestä
   viestistä (2)?
4. **Järjestys**: ensin 1, 2, 3, sitten 6 ja 8? Ruudut 8 (pysäytysraja) ja
   9 (keskustelun lupa) muuttavat valtuutusta, joten ne tarvitsevat ensin
   katselmoinnin.
