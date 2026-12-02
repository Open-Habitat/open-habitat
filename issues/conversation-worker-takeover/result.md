# Keskustelun työntekijöiden siirto toiseen keskusteluun

## Acceptance check — 2026-12-02

**Outcome:** the CLI takeover is implemented and documented, but the original
old-conductor handoff requirement is not complete. The remaining native
wait/answer gap is now @worker-takeover-native-handoff, filed unlaned for a
separate design decision. This check is done; it does not certify full takeover.

Checked revision: `14b0ae471ff1defdd0f9a59528ade3df643b0292`.

| Requirement | Evidence and verdict |
| --- | --- |
| New conversation owns the worker list; old list loses it | Covered by `takeOverRuns` and `applyRunOwners` in `internal/daemon/run_owners_linux.go`, the common `belongsSpinoff` predicate, and `TestRunTakeoverMovesTheWorkerList`. Both conversations are invalidated; cache stamp coverage is `TestRunTakeoverInvalidatesTheListingCache`. |
| Creator session | Taskfleet's `created_by_session` remains unchanged. Habitat overlays the responsible conversation using `ownerSession`; this is display/catch-up ownership, not a native Taskfleet responsibility transfer. |
| Completion wakes | Habitat catch-up/rearm selection follows `ownRun` in `internal/daemon/process-extension.mjs`. The test “a run another conversation took over is its news, not its creator's” proves summary routing. Existing native wait tools are not transferred or cancelled by the takeover handler; B must start a new wait. |
| Open asks and the old conductor | Worker rows expose `ParentAsk` after `belongsSpinoff` filtering (`spinoffs_linux.go`). The ask itself is not changed. The handler neither fences A's Taskfleet answers nor stops its existing wait, so the double-conductor decision hazard remains. |
| Helpers | Resident helpers use the same adopted-owner predicate, `residentRow` and round-report catch-up (`resident_linux.go`, `process-extension.mjs`). Their Habitat rows/summaries follow the new owner; existing native waits do not. Full run-id wait operands remain valid independently of current owner (`resolveWaitOperands`). |
| Agent instructions | `internal/cli/agent/SKILL.md`, “Taking over another conversation's workers”, documents full ids, batch/dry-run behavior, a new wait, and the explicit warning that the old agent can still operate on the runs. No missing command documentation was found. |

### Verification

Under `umask 077`, both checks passed on the revision above (no runnable code
changed in this worker):

- `timeout 900 ./scripts/test-focused.sh --area go --go-package ./internal/daemon`
  — PASS, including takeover and `TestProcessCatchUpLogic` (which runs
  `pi-device-test/catch-up.test.mjs`); package test time 733.990s.
- `timeout 600 ./scripts/test-focused.sh --area go --go-package ./internal/cli`
  — PASS; package test time 48.880s.

Documentation checks: `issuectl doctor --json` and `git diff --check` passed.
`python3 scripts/validate-project-view.py` failed on two existing inline
Markdown examples in the unchanged `issues/cross-workspace-file-links/result.md`
(lines 95–96): `[profile](~/.profile)` and `[help](/help)` are treated as
missing local targets. No takeover artifact was named by the validator.
Per the worker's required-check rule, this failure blocks merge; the work is
committed and preserved for the conductor, not reported as landed.

These are synthetic package tests, not a live two-conductor handoff. No browser
suite, live installation experiment or distinct-UID test was required or run
for this issue/evidence-only change. The remaining gap is confirmed from the
handler's bounded effects and the guide's explicit limitation, not claimed as
a newly executed end-to-end reproduction. No screenshots were produced.

Review: focused self-review of source references, acceptance mapping and final
diff. No session, contract, daemon-state or authorization code changed, so an
independent model review was not required.

### Decisions for later review

- Close this check while tracking the larger gap separately, as the brief
  permits; alternative: leave the original broad UI-era issue open. The new
  issue isolates the unfinished native handoff without reviving the rejected UI.
- Preserve immutable creator provenance; the missing behavior is responsible
  session/delivery handoff, not rewriting history. Do not select or implement
  a cross-component authority design in this verification worker.
- Treat the earlier result's unnamed upstream tracker as unverified, not as
  proof that the gap is already scheduled or fixed. File a durable local
  acceptance gap instead. No external tracker or private installation was read.

The earlier implementation and rejected prototype record below are historical;
the check above is the current disposition.

## Toteutus (komentorivi, Jarin päätös 29.11.)

Uusi johtaja ottaa edellisen keskustelun ajot omikseen komennolla

    open-habitat agent run update --current --run <run-id> [--run <run-id>…] [--dry-run] --json

Nimi seuraa CLI-kaanonin §7:ää: siirto vaihtaa ajon vastuullisen keskustelun,
eli se on ajon `update`, ei oma verbi (`adopt`).

**Mitä tallennetaan ja minne.** Taskfleetin `created_by_session` on
muuttumaton tieto siitä, kuka ajon aloitti, eikä Taskfleetiin tarvita
muutosta. Vastuullinen keskustelu on Habitatin oma näkymätila: daemon
kirjoittaa sen henkilön tiedostoon `~/.config/open-habitat/run-owners.json`
(0600, käännösmerkintöjen vieressä) muodossa `run_id → {conversation,
previous, at}`. Jos ajo palautetaan keskustelulle, joka sen loi, merkintä
poistetaan, koska luoja kertoo saman. Tiedosto on rajattu (512 merkintää,
128 KiB). Kun raja tulee vastaan, väistyvät vain merkinnät ajoista, joita
henkilön Taskfleet-luettelossa ei enää ole; olemassa olevan ajon merkintää ei
pudoteta, vaan uusi siirto torjutaan (`run_owners_full`). Tulokset
päätetään ja tiedosto kirjoitetaan saman lukon alla, joten päällekkäiset
siirrot päättyvät kuin peräkkäin tehtyinä.

**Mihin se vaikuttaa.** `belongsSpinoff` on se yksi paikka, jossa Habitat
liittää ajon keskusteluun; se lukee nyt vastuullisen (siirron tekijä, muuten
Pi-luoja). Kaikki ajoluettelon lukijat (`listTaskfleetRuns`, workerlista,
työtilan worker-tiedot, prosessien ajorivit, `run show`) liittävät
merkinnät ajoihin (`applyRunOwners`). Siksi siirretty ajo näkyy uuden
keskustelun alalaidan worker-listassa, sen nauhan laskurissa,
lepo- ja herätyskoosteessa (`rest`), Käynnissä-osion päättelyssä ja
worktreen omistajana täsmälleen kuin sen itse aloittama. Myös keskustelun
Pi:ssä toimiva Habitatin laajennus (`process-extension.mjs`), joka lukee
Taskfleetiä itse herätyskoosteeseen ja odotusmuistutukseen, lukee saman
tiedoston: koosteen ja muistutuksen siirretystä ajosta saa uusi keskustelu,
ei vanha. Snapshotin
Taskfleet-välimuisti leimaa tiedoston, joten muutos näkyy heti.

**Mitä vanha keskustelu näyttää.** Ajo katoaa sen worker-listasta, laskurista
ja koosteista; selaimen molemmat keskustelut saavat invalidoinnin. Erillistä
"siirretty"-merkintää ei näytetä (Jari: ei UI-ominaisuus).

**Säännöt.** Vain nykyinen keskustelu voi ottaa ajoja itselleen (`--current`
todennetaan elävää käynnistystä vasten, kuten `section update`). Ajot haetaan
henkilön omasta Taskfleet-luettelosta hänen Unix-käyttäjänään, joten toisen
ihmisen ajo on yksinkertaisesti tuntematon. Kaikki tai ei mitään: tuntematon
(`run_not_found`) tai sellainen ajo, jota keskustelu ei voi omistaa
(`run_not_adoptable`: fan-out-yksikkö seuraa ajuriaan, caller-owned kutsujaansa),
ei muuta mitään, ja virhe nimeää ajot. Toisto antaa `unchanged` eikä kirjoita.
`--dry-run` kertoo tulokset tallentamatta. Vastaus: `contracts/v1/agent-runs.schema.json`.

**Mikä ei siirry.** Työntekijöille ei kerrota mitään, eikä Taskfleet muutu.
Vanhan keskustelun agentti voi yhä ajaa `taskfleet run answer`/`run wait`
näille ajoille, joten kaksi keskustelua voi edelleen vastata samalle
työntekijälle, jos vanha on käynnissä. Sen estäminen vaatii Taskfleetiin
vaihdettavan vastuullisen istunnon; tarve on kirjattu Taskfleetin
seurantaan (ks. ajon raportti). Agenttitaito ohjeistaa uuden johtajan
aloittamaan omat `run wait` -odotuksensa ja kertomaan vanhalle agentille.

Testit: `internal/daemon/run_owners_linux_test.go`,
`internal/cli/run_linux_test.go`, `web/tests/run-takeover.spec.ts`.

### Decisions for later review

- **Komennon muoto `agent run update`** eikä `agent run adopt`. Vaihtoehto:
  oma verbi `adopt`. Peruste: kaanonin §7 sallii oman verbin vain siirtymälle,
  jota `update` ei voi ilmaista; tämä on vastuukentän päivitys.
- **Kaikki tai ei mitään** useiden `--run`-arvojen kanssa. Vaihtoehto: siirtää
  kelvolliset ja raportoida loput. Peruste: virheen jälkeen korjattu sama
  komento on koko toipuminen, eikä puolittaista tilaa tarvitse tulkita.
- **Ajon, jota ei aloitettu Pi-keskustelusta** (luoja puuttuu tai on toinen
  harness), voi ottaa keskustelulle. Vaihtoehto: vain Pi-keskustelujen ajot.
  Peruste: henkilön oma ajo kuuluu jollekin, eikä luettelo muuten näytä sitä
  missään.
- **Päättyneet ajot, joilla on säilynyttä työtä**, voi ottaa (lista näyttää
  ne, kunnes haara ja worktree ovat poissa). Vaihtoehto: vain elävät ajot.
  Peruste: niiden yhdistäminen tai hylkääminen kuuluu jollekin keskustelulle.
- **Vanha keskustelu ei näytä siirtomerkintää.** Vaihtoehto: rivi "siirretty
  keskusteluun X". Peruste: Jarin linjaus ei UI-ominaisuutta; tieto on
  `previous`-kentässä, jos sitä myöhemmin tarvitaan.
- **Opas (selitystila V11)** kertoo nyt, että listassa ovat myös toisesta
  keskustelusta otetut workerit.

## Kierros 1 (hylätty suunta)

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
