# Keskustelun työntekijöiden siirto toiseen keskusteluun

## Kierros 1

Kierros: `design-system/prototypes/rounds/2026-11-29-tyontekijoiden-siirto-1/`
(rakennus- ja tarkistusohje sen `NOTES.md`:ssä). Tarina: keskustelu
*Yöjohtaja 28.11.* käynnisti kolme workeria ja avustajan ja arkistoitiin
aamulla; uusi keskustelu *Yöjohtaja 29.11.* jatkaa. Siirrettäviä on neljä:
työssä oleva worker, worker, jolla on avoin kysymys pääagentille, odottava
avustaja ja yhdistämättä päättynyt worker, jonka haara on tallessa.
*Tilanne* näyttää siirrettävät, vahvistuksen ja molemmat keskustelut
siirron jälkeen; jokainen vaihe on myös klikattavissa alusta loppuun.
`check.mjs`: 601 tarkistusta läpi (kaikki suunnat ja tilat vaaleana ja tummana 1440 px:ssä ja
vaaleana 390 px:ssä, kulut klikaten, konsoli puhdas).
Ruutukaappaukset: `/var/tmp/agent-keep/conversation-worker-takeover/kierros-1/`.

Akseli: **missä siirto tarjotaan ja siirtyykö joukko kerralla vai
työntekijä kerrallaan**.

- **1 Arkistosta**: arkistoidun keskustelun alaosa luettelee sen
  työntekijät ja tarjoaa *Siirrä työntekijät…*; ikkunassa valitaan
  kohdekeskustelu (oletuksena uusin saman työtilan keskustelu) ja
  siirrettävät.
- **2 Riveittäin**: uuden keskustelun nauhassa on katkoviivainen merkki
  edellisen keskustelun työntekijöistä; paneelissa jokaisella rivillä on
  *Ota tähän* ja vahvistus rivin alla, ryhmällä *Ota kaikki tähän*.
- **3 Tarjous**: uusi keskustelu tarjoaa arkistoidun keskustelun elävät
  työntekijät kortissa kentän yllä, koko joukko valintaruutuineen, ja
  vahvistus näkyy samassa kortissa.

Lopputulos on kaikissa sama. Uudessa keskustelussa työntekijät ovat sen
omia (nauhan merkit, paneeli, kysymysmerkki sivupalkin rivillä), avoin
kysymys näkyy kokonaan paneelin rivillä, ja aikajanalla on hostin merkintä,
jonka agentti lukee samana tekstinä; agentti tarttuu kysymykseen. Vanha
keskustelu kertoo alaosassaan ja aikajanallaan, mitkä työntekijät
siirrettiin, minne ja milloin, ja ettei se enää vastaa niiden kysymyksiin
eikä herää niiden valmistumiseen. Siinä on myös painike *Avaa Yöjohtaja
29.11.*. Vahvistus sanoo kaikissa saman: kysymykset ja valmistumiset
tulevat kohteeseen, avoin kysymys siirtyy vastaamatta, avustaja raportoi
kohteeseen ja vanha keskustelu lakkaa vastaamasta.

**Suositus: 3 Tarjous** ja sen *Ei nyt* -polun varaksi suunnan 1 toiminto
arkistoidun keskustelun alaosassa. Ongelma syntyy juuri silloin, kun uusi
keskustelu aloitetaan, ja tarjous on silloin siellä, missä ihminen jo on.
Hänen ei tarvitse muistaa, että vanhalla keskustelulla oli työntekijöitä,
eikä etsiä sitä arkistosta. Siirto on harvinainen ja kertaluonteinen, joten
se saa viedä hetkeksi tilaa kentän yltä, mutta ei pysyvää paikkaa nauhassa.
Suunta 2 jättää jokaiseen uuteen keskusteluun vieraan merkin, kunnes joku
ottaa työntekijät, ja jakaa vastuun riveittäin, vaikka tavallinen tapaus
on koko joukon siirto. Suunta 1 yksin vaatii käymään vanhassa
keskustelussa, mutta se on ainoa, joka toimii myös silloin, kun
kohdekeskustelua ei vielä ole tai se on toisessa työtilassa, ja siksi se
kannattaa pitää varapolkuna.

### Kysymykset Jarille

1. Tarjotaanko siirtoa myös keskustelusta, jota ei ole arkistoitu? Yön
   tapauksessa vanha keskustelu oli yhä käynnissä ja vastasi kysymykseen.
   Kierros olettaa, että tarjous (suunta 3) koskee vain arkistoituja
   keskusteluja ja että käynnissä olevan keskustelun työntekijät siirretään
   sen omasta työntekijäpaneelista suunnan 1 toiminnolla.
2. Kysytäänkö arkistoinnin yhteydessä, minne elävät työntekijät menevät
   (jäävät, siirretään uusimpaan keskusteluun tai uuteen keskusteluun), vai
   riittääkö tarjous jälkikäteen?
3. Siirtyvätkö myös päättyneet mutta yhdistämättömät työntekijät, joiden
   haara on tallessa? Kierros siirtää ne, koska niiden yhdistäminen tai
   hylkääminen kuuluu jollekin keskustelulle.

### Oletukset hostilta

- **Kenen työntekijä on**: Taskfleet tallentaa ajon luoneen istunnon
  (`created_by_session`), ja Habitat liittää ajot keskusteluun sen
  perusteella (`internal/daemon/spinoffs_linux.go`, avustajat
  `resident_linux.go`). Luoja on muuttumaton tosiasia, joten siirto
  tarvitsee Taskfleetiin erillisen, muuttuvan *vastuussa olevan istunnon*
  ja uuden operaation, esimerkiksi `taskfleet run adopt <run> --to
  pi:<uusi> --from pi:<vanha>`. Operaatio olisi vertaa ja vaihda
  -tyyppinen, kirjattu ja toistettava, `run show` ja `run list` näyttäisivät
  nykyisen vastuullisen ja siirtohistorian, ja daemon lukisi
  vastuullisen luojan sijaan. Taskfleetissä ei nyt ole tällaista
  operaatiota.
- **Avoimet kysymykset**: siirto ei vastaa kysymykseen eikä muuta sen
  määräaikaa; ihmiselle välitetty kysymys pysyy välitettynä. Tuplapäätös
  estyy vain, jos `run answer` ja `run escalate` hylkäävät vastauksen
  istunnolta, joka ei ole vastuussa ajosta (tai host hylkää sen ennen
  Taskfleetiä). Pelkkä näyttäminen ei riitä, koska vanha agentti voi
  ajaa komennon itse.
- **Valmistumisherätykset**: vanhan keskustelun `run wait` -prosessit,
  jotka odottavat siirrettyjä ajoja, pysäytetään tai ne palaavat tiedolla
  siirrosta, ja uuden keskustelun agentti aloittaa oman odotuksensa
  hostin merkinnän jälkeen. Daemonin taustaodotus liittää odotukset jo ajo-
  tunnisteisiin, joten nauha näyttää, odottaako uusi agentti.
- **Avustajat**: kierrosraportit ja `run message` kuuluvat vastuulliselle
  istunnolle; avustajan istunto ja haara eivät muutu.
- **Ajon omat lapsiajot** (esimerkiksi fan-out-ajuri) seuraavat
  vanhempaansa `created_by_run`-tiedon kautta, eikä niitä siirretä
  erikseen.
- **Agentille kerrotaan**: host kirjoittaa saman merkinnän kumpaankin
  keskusteluun. Uudessa se käynnistää vuoron, jos agentti on vapaana, kuten
  työntekijän pyyntö nyt; arkistoitu keskustelu lukee merkinnän, kun se
  palautetaan.
- **Valtuudet**: siirto tapahtuu yhden Unix-käyttäjän omien keskustelujen
  välillä daemonin kautta, eikä gateway tai provision tarvitse uutta
  valtaa. Taskfleetin uusi operaatio on kuitenkin muutos riippuvuuden
  rajapintaan, joten se sovitaan issuessa tai ADR:ssä ennen toteutusta.
- **Arkistoidun keskustelun työntekijälista** pysyy luettavana (nykyinen
  `ArchivedHelpers` lukee jo avustajat).

### Decisions for later review

- **Mitä tarjous tarkastelee** (suunta 3): saman työtilan arkistoidut
  keskustelut, joilla on eläviä tai yhdistämättömiä ajoja, ja tarjous
  näkyy vain uusimmassa avoimessa keskustelussa. Vaihtoehdot: kaikissa
  työtilan keskusteluissa tai vain keskustelussa, joka on luotu arkistoinnin
  jälkeen. Peruste: yksi paikka, ei kilpailevia tarjouksia.
- **Hostin merkintä näkyy ihmiselle ja agentille samana tekstinä**.
  Vaihtoehto: vain agentille tai vain ihmiselle. Peruste: kumpikin näkee
  saman tosiasian, eikä agentti toimi tiedolla, jota ihminen ei näe.
- **Siirron jälkeen avautuu kohdekeskustelu** (suunta 1). Vaihtoehto: jäädä
  vanhaan keskusteluun ilmoituksen kanssa. Peruste: työ jatkuu kohteessa.
- **Sivupalkin Arkistoitu-osio** on vain prototyypin navigointia; tuotannossa
  arkistoidut keskustelut ovat työtilan arkistossa.
- **Ei kumoamista**: siirtoa ei voi perua ilmoituksen kautta, koska kohde
  on jo voinut vastata kysymykseen; työntekijät voi siirtää takaisin samalla
  toiminnolla.
