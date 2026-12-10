# Kierros 1: keskustelujen ja agenttien tilamerkit yhtenä joukkona (10.12.)

## Lyhyesti Jarille

Kaikki tilat, joissa keskustelurivi voi olla, yhdessä näkymässä: vasemmalla
jokainen tila omana rivinään (rivin nimi on tila), oikealla Ainon
tavallinen ilta, jossa tilat yhdistyvät (työskentelee ja joku paikalla,
lupa odottaa ja jaettu, kysymys, uudet viestit ihmisiltä hiljaisissa).
Merkin keltainen kulmakiekko ja lihava otsikko ovat mukana kaikissa
suunnissa sellaisinaan. Suunnat vertaavat, miten muut lisämerkit,
käytännössä moninpelin ihmiset, asettuvat sen rinnalle.

- Lähde: `design-system/prototypes/rounds/2026-12-10-tilamerkit-1/`
- Rakennettu näkymä (ei versionhallinnassa):
  `design-system/prototypes/dist/2026-12-10-tilamerkit-1/offline.html`
  (kopio: `/var/tmp/agent-keep/proto-status-marks/offline.html`).
  Yksi tiedosto, ei kehyksiä, ei navigointia, ei verkkopyyntöjä.
- Kuvat: `/var/tmp/agent-keep/proto-status-marks/check/` (kaikki suunnat
  vaaleana ja tummana, 1440 ja 390 px, jokaisen klikkauksen jälkeen).

Sivulla rinnakkain: kaikki tilat leveänä ja kapeana palkkina, ilta leveänä
(työtilarivit mukana) ja kapeana sekä puhelin valikko auki. Yläpalkin
tapahtumat: *Eero alkaa kirjoittaa*, *Galleria kysyy lupaa* (työskentelevä,
jaettu rivi, jossa Eero on paikalla, siirtyy Sinun vuorosi -osioon),
*Ville kirjoittaa retkelle*, *Alusta*. Jokaisen suunnan alla on selite.

Akseli: **miten lisämerkit jakavat tilan, kun useampi on voimassa.**

| # | Suunta | Mitä se päättää | Milloin se on oikea | Hinta |
| --- | --- | --- | --- | --- |
| 1 | Yksi kulma | Merkin kulmassa yksi kiekko, tärkein voittaa: avain › kysymys › kirjoittaa (vihreä …) › uudet viestit ihmisiltä (luku) › joku paikalla (vihreä piste). Ihmiskuvake otsikon edessä kertoo vain, että keskustelu on jaettu. | Kun palkin pitää pysyä rauhallisena ja yksi asia kerrallaan riittää. | Lupaa odottava rivi kätkee sen, että Ville on paikalla tai että hän kirjoitti; vihreä piste vihreän työmerkin kulmassa erottuu heikosti. |
| 2 | Kaksi paikkaa | Kaksi paikkaa, jotka eivät kilpaile: kulma = odottaako agentti sinua (avain, kysymys); otsikon edessä ihmiskuvake = ihmiset (vihreä piste paikalla, luku uusista viesteistä, vihreä … kirjoittaa). Kapeassa palkissa kysyminen alakulmassa, ihmiset yläkulmassa. | Kun ”pitääkö minun toimia” ja ”kuka on täällä” ovat eri kysymyksiä, kuten moninpelissä ovat. | Kaksi katsottavaa paikkaa riviä kohti; kapeassa renkaassa on nyt kolme pientä asiaa (tuotannon oma piste mukaan lukien). |
| 3 | Perheet | Kaikki voimassa olevat lisämerkit samanlaisina kiekkoina pinona kulmassa; väri kertoo perheen (keltainen = sinun siirtosi, vihreä = ihmiset paikalla, neutraali tumma = uudet viestit ihmisiltä). | Kun halutaan yksi opittava sääntö, joka kestää uudet tilat. | Kolmen kiekon pino ei mahdu 20 px merkin kulmaan: se valuu otsikkoa kohti ja kapeassa palkissa kirjainten päälle. |

Suositus: **2 Kaksi paikkaa.**

- Se vastaa kahteen eri kysymykseen kahdessa paikassa. Kulma on jo
  valittu agentin kysymiselle (Merkki), ja ihmiskuvake on jo valittu
  moninpelin merkiksi (palkin kierros 2, A: kuvake ja luku). Suunta 2 vain
  antaa ihmiskuvakkeelle ihmisten tilat (Merkki-sirun vihreä piste), joten
  mitään uutta paikkaa ei synny.
- Mikään ei kätke mitään: lupaa odottava jaettu rivi näyttää samaan aikaan
  avaimen ja sen, että Ville on paikalla. Suunnassa 1 jompikumpi katoaa
  juuri silloin, kun omistajan pitäisi tietää, odottaako joku häntä.
- Vihreä piste ihmiskuvakkeessa on sama kuin ihmisten sirussa kentän
  yllä, joten palkin ja keskustelun merkit ovat yhtä ja samaa kieltä.

Etusijasääntö suunnassa 2, kun useampi tila on voimassa:

1. **Rivin merkki** (tuotannon HabitatMark) kertoo aina agentin oman tilan
   ja sen omalla järjestyksellä (`agentMark`): epäonnistui › kysyy tai uusi
   vastaus › luettu › työskentelee › odottaa taustatyötä › workerit › valmis.
   Lisämerkit eivät muuta sitä.
2. **Kulma** näyttää yhden: avain (työkalun lupa tai osallistujan pyyntö) ›
   kysymysmerkki. Kumpikin on keltainen, koska se on sinun siirtosi. Jos
   keskustelu odottaa sekä lupaa että vastausta kysymykseen, avain voittaa,
   koska agentti ei pääse eteenpäin ennen sitä.
3. **Ihmiskuvake** näyttää: kirjoittaa (vihreä … kuvakkeen paikalla) ›
   paikalla (vihreä piste kuvakkeen kulmassa); luku uusista viesteistä
   näkyy niiden rinnalla, ei niiden sijasta.
4. **Lihava otsikko** = jotain lukematonta sinulle (uusi vastaus, kysyminen,
   avaamaton kutsu, lukematon vastaus hiljaisissa, uusi viesti toiselta
   ihmiseltä). Luettu vastaus ei ole lihava.
5. **Työtilarivi**: avain luvun perässä, jos jokin työtilan keskustelu
   kysyy; ihmiskuvake vihreällä pisteellä, jos joku on paikalla jossakin
   työtilan aktiivisessa keskustelussa.
6. **Puhelimen valikkomerkki**: Sinun vuorosi -luku ja avain, jos jokin
   kysyy (Merkki sellaisenaan). Ihmisten läsnäolo ei ole syy avata
   valikkoa, joten se ei näy merkissä.

## Tilaluettelo

Lähteet: `web/src/app/railNow.ts` (osio ja tila), `web/src/components/markState.ts`
(`agentMark`, `markDrifts`), `web/src/components/Navigation.tsx`
(`AgentNavItem`, `NowDot`, `ballOf`, työtilarivin vihje), `web/src/text/status.ts`
(sanat) sekä moninpelin päätetyt suunnitelmat (`multiplayer-conversations-in-rail`
kierros 2 A, `proto-multiplayer-views` ihmisten siru Merkki, Kentässä, vaihe 8
Palkissa). Moninpelin tilat eivät ole vielä tuotannon palkissa; ne ovat
sovittuja suunnitelmia.

| Tila | Mistä se tulee | Osio | Merkki nyt | Voi yhdistyä |
| --- | --- | --- | --- | --- |
| Työskentelee | `activity === "working"` (ajossa oleva vuoro) | Käynnissä | liikkuva rengas | workerit, taustaprosessi, palvelu, jaettu, joku paikalla, kirjoittaa, uudet viestit, komento kesken |
| Odottaa omaa prosessiaan | `waiting_background`, `waiting_on` (prosessi tai worker, jota agentti odottaa) | Käynnissä | taustatyön rengas | workerit, jaettu, paikalla |
| Workerit työskentelevät vuoron jälkeen | `spinoffs_working > 0` | Käynnissä | työmerkki ja alipisteet | mikä tahansa agentin tila; workerit eivät pyyhi kaatumista |
| Palvelu jäi käyntiin | `non_waking_processes`, `backgroundServices` → `backgroundRunning` | pysyy omassa osiossaan | ovi ajelehtii (`markDrifts`) | valmis, luettu, uusi vastaus |
| Odottaa vain herätystä | `wakes[0]` ilman muuta elävää työtä | Hiljaiset (`wake-only-goes-quiet`; tänään vielä Käynnissä) | valmis; ajan paikalla kello ja kellonaika | jaettu; agentin oma `section update` ja Nosta voittavat |
| Uusi vastaus | `attention === "new"` | Sinun vuorosi | koputtava keltainen | jaettu, paikalla, uudet viestit, palvelu |
| Luettu, ei vastattu | `attention === "seen"` ja vastaus yhä olemassa | Sinun vuorosi | luettu (keltainen, rauhallinen) | jaettu, uudet viestit |
| Nostit itse | `turn_mark.state === "raised"` | Sinun vuorosi, kärkeen | agentin oma tila (nosto ei muuta merkkiä) | mikä tahansa |
| Uusi keskustelu, ei kirjoitettu | `history === "missing"`, ei vastausta | Sinun vuorosi | valmis | ei muuta |
| Agentti kysyy | `pending_question` ja Pi elossa | Sinun vuorosi | keltainen + **kysymysmerkki** (Merkki) | jaettu, paikalla, workerit |
| Työkalun lupa | tänään sama `pending_question`; erillinen laji tarvitaan | Sinun vuorosi | keltainen + **avain** | jaettu, paikalla, kirjoittaa |
| Osallistujan pyyntö odottaa omistajaa (omistaja) | moninpelin odottava pyyntö (Kentässä) | Sinun vuorosi | keltainen + **avain** | aina jaettu; pyytäjä yleensä paikalla |
| Pyyntösi odottaa omistajaa (osallistuja) | sama pyyntö toiselta puolelta | Käynnissä | taustatyön rengas | jaettu, omistaja paikalla tai ei |
| Omistaja päätti pyyntösi (osallistuja) | päätös + agentin vastaus | Sinun vuorosi | uusi vastaus | jaettu |
| Worker odottaa sinua | `spinoffs_idle > 0`, ei työskentelevää | Sinun vuorosi | keltainen + keltainen alipiste | jaettu |
| Worker epäonnistui | `failure === "worker_failed"` | Sinun vuorosi | punainen | jaettu |
| Pi kaatui | `rest.cause === "crash"` | Käynnissä | punainen | jaettu, workerit |
| Työ katkesi kesken | `interrupted_turn`, lepo ei henkilön | Käynnissä | punainen | jaettu |
| Vuoro päättyi virheeseen | `failure === "turn_error"` | Hiljaiset | punainen | jaettu, palvelu |
| Pysäytit itse | `rest.cause === "person"` | Hiljaiset | valmis | jaettu |
| Valmis, odottaa viestiä | ei mitään yllä olevista | Hiljaiset | valmis (vihreä) | jaettu, uudet viestit, palvelu |
| Lukematon vastaus hiljaisissa | agentin `section: quiet` -valinta pitää vastauksen pois Sinun vuorosi -osiosta | Hiljaiset | valmis; **tänään ei mitään lukematonta kertovaa** | jaettu |
| Komento kesken | `pendingLabel` (esim. Suljetaan…) | ennallaan | himmennetty | mikä tahansa |
| Yhteys poikki | `phase === "stale"` | ennallaan (viimeinen havainto) | tuntematon, katkoviiva | kaikki |
| Historia ei luettavissa | `historyLabel` | ennallaan | vain sanoin kuvauksessa | kaikki |
| Worktree / yhdistetty | `worktree` | ennallaan | vain sanoin kuvauksessa | kaikki |
| Selain työskentelee keskustelulle | `BrowserRowMarks` | ennallaan | selaimen merkki ajan paikalla | kaikki |
| Arkistoitu | `archive === "archived"` | ei palkissa (Arkisto-näkymä) | — | — |
| Jaettu (moninpeli) | moninpelikeskustelu | ennallaan | ihmiskuvake otsikon edessä (A) | kaikki |
| Joku muu paikalla | läsnäolo (Merkki-sirun vihreä piste) | ennallaan | uusi: ks. suunnat | kaikki |
| Joku kirjoittaa | läsnäolo (Palkissa: kirjoittajan nimi sirurivillä) | ennallaan | uusi: ks. suunnat | kaikki |
| Kutsuttu, ei liittynyt (osallistuja) | avaamaton kutsu | Sinun vuorosi | lihava rivi, ei omaa merkkiä (A) | — |
| Kutsuttu, ei liittynyt (omistaja) | kutsu lähetetty | ennallaan | vain ihmisten valikossa (katkoviivakasvo) | kaikki |
| Uusi viesti toiselta ihmiseltä | moninpelin lukematon viesti | ei siirrä osiota | luku (A) | kaikki |

Mikä voi esiintyä yhtä aikaa: agentin oma tila on aina yksi (merkin
järjestys yllä). Sen rinnalla voi olla yksi kysymisen laji (lupa, pyyntö,
kysymys), palvelu taustalla, workerien alipisteet, ja moninpelissä
jaettu + läsnäolo tai kirjoittaminen + lukemattomien luku. Yhdistelmät,
jotka eivät voi esiintyä: kysyminen ja virhe (kysyminen vaatii elävän
Pin), kysyminen ja Hiljaiset, herätys ja työskentely (herätys ilman
elävää työtä).

## Mitä näkymä olettaa hostilta

- Työkalun lupa ja agentin kysymys erotetaan toisistaan. Tänään molemmat
  saapuvat palkkiin samana `pending_question`-tietona, joten avain vs.
  kysymysmerkki vaatii hostilta kysymyksen lajin.
- Moninpelin läsnäolo (paikalla, kirjoittaa) ja lukemattomien viestien
  luku ovat palkin rivimallissa. Ne ovat vaiheen 8 suunnitelmaa, eivät vielä
  snapshotia.
- Lukematon vastaus hiljaisissa: rivimalli tietää, onko agentin hiljaisiin
  jättämä vastaus luettu (`attention` on olemassa, mutta `railNow` ei
  vie sitä riville, kun agentti on pitänyt vastauksen poissa).

## Kysymykset Jarille

1. Kumpi: kaksi paikkaa (2) vai yksi kulma etusijalla (1)? Suositus on 2.
2. Pitääkö lukemattoman vastauksen hiljaisissa näkyä muuten kuin lihavana
   otsikkona? Tänään se ei näy mitenkään; kierros näyttää lihavan otsikon.
3. Näytetäänkö kirjoittaminen palkissa lainkaan, vai riittääkö läsnäolo
   (vihreä piste) ja kirjoittaja vain sirurivillä, kuten vaiheessa 8?
   Kirjoittaminen on lyhytikäinen ja liikkuva merkki joka rivillä voi olla
   levoton.

## Päätökset myöhempää tarkistusta varten

- **Lihava otsikko yleissäännöksi = jotain lukematonta sinulle.** Merkki
  lihavoi kysyvät rivit; kierros laajentaa sen uuteen vastaukseen,
  avaamattomaan kutsuun, lukemattomaan hiljaisissa ja uuteen viestiin
  ihmiseltä. Vaihtoehto: lihavoida vain kysyminen. Syy: yksi sääntö, ja
  kutsu oli jo päätetty lihavaksi riviksi.
- **Uusien viestien luku neutraalin tummana, ei korostusvärisenä.** Tämän
  paletin korostusväri on vihreä, ja se luettiin läsnäoloksi. Vaihtoehto:
  korostusväri kuten osion luku. Syy: vihreä on varattu ihmisten
  läsnäololle.
- **Läsnäolo vain aktiivisissa osioissa työtilarivillä.** Hiljaisten
  keskustelujen läsnäolo ei sytytä työtilan pistettä. Syy: työtilarivi
  kertoo, missä tapahtuu nyt.
- **Puhelimen valikkomerkki ei näytä läsnäoloa.** Syy: merkki kertoo,
  odottaako jokin sinua; ihmisten läsnäolo ei vaadi toimia.
- **Avain voittaa kysymyksen samassa kulmassa.** Syy: lupa estää agentin
  etenemisen, kysymykseen voi vastata myöhemmin. Käytännössä Pi kysyy
  yhtä kerrallaan.
- **Kirjoittaa korvaa paikalla-pisteen** (kirjoittava on paikalla).
- **Kapeassa palkissa ihmiset vasempaan yläkulmaan.** Oikeassa yläkulmassa
  on tuotannon renkaan oma piste.

## Seuraava kierros

Ehdotus: **riffaa valittu suunta tilasiirtymiin.** Sama luettelo, mutta
nyt liikkeessä: mitä rivi tekee, kun tila vaihtuu (lupa saapuu
työskentelevään jaettuun riviin, päätös vie sen takaisin Käynnissä-osioon,
joku liittyy tai lähtee, kirjoittaminen alkaa ja loppuu), kolmella
siirtymätavalla (heti, lyhyt korostus, rivin siirtyminen näkyvästi).
Tämä yhdistyy olemassa olevaan `rail-state-change-visual`-työhön. Jos
kirjoittaminen jätetään palkista pois (kysymys 3), kierros pienenee
läsnäoloon ja kysymiseen.
