---
created: 2026-12-24
updated: 2026-12-24
type: improvement
reporter: jari
status: untriaged
priority: high
provenance: maintainer
source_ref: chat:2026-12-24/conversation-owns-what-runs
originating_run: 01mak01ememb35h38965nsf6r6
originating_run_kind: technical-decision
---

# Everything a conversation has running has exactly one owner: archive stops or refuses, handoff moves

## Description

## Jarille: mitä ehdotetaan

Keskustelulla voi olla käynnissä asioita: agentin käynnistämä taustaprosessi, workereita, herätyksiä. Tänään arkistointi pysäyttää keskustelun Pi:n vain, jos se on jouten, ja Pi, jolla on taustaprosessi, ei ole jouten. Keskustelu katoaa listalta, mutta Pi ja prosessi jäävät käymään näkymättömiin ja vievät yhden paikan. Jatkumossa on päinvastainen vika: se kieltäytyy niin kauan kuin jokin prosessi käy ja käskee odottamaan sen valmistumista, mutta esikatselupalvelin ei valmistu koskaan.

Ehdotus (ADR 0052, tila Proposed): jokaisella käynnissä olevalla asialla on tasan yksi omistaja, joko keskustelu, ihminen tai Habitat. Keskustelun omat asiat pysähtyvät arkistoinnissa tai siirtyvät Jatkumossa. Ihmisen omat (ajastukset, palvelinselain, pääte, jakolinkit) eivät muutu arkistoinnissa. Uutta rekisteriä ei tule: omistaja luetaan niistä paikoista, joissa se jo on.

Viisi tilannetta:

1. **Tavallinen keskustelu, ei mitään käynnissä.** Arkistoituu heti, kuten nyt. Ei kysymystä.
2. **Keskustelussa käy esikatselupalvelin.** Arkistointi kysyy kerran: "Esikatselupalvelin (npm run dev) pysäytetään." Peruuta / Arkistoi ja pysäytä. Sen jälkeen prosessi ja Pi on pysäytetty ennen kuin keskustelu siirtyy arkistoon. Ilmoitus kertoo, mitä pysäytettiin ja että Palauta ei käynnistä sitä uudelleen.
3. **Kapellimestarikeskustelu, jossa worker *Kuvien pakkaus* on kesken.** Arkistointi kysyy: "Worker *Kuvien pakkaus* pysäytetään. Sen työ jää haaraansa ja työpuuhunsa." Jos keskustelussa on vain herätys tai agentin `taskfleet run wait`, ei kysytä: herätys palaa Palauta-napista ja odotus ei ole työtä.
4. **Jatkumo, kun esikatselupalvelin käy.** Jatka ei enää kieltäydy. Se kysyy kerran: "Esikatselupalvelin (npm run dev) pysäytetään. Jatkokeskustelu saa tiedon ja voi käynnistää sen uudelleen." Workerit ja herätykset siirtyvät seuraajalle kysymättä, kuten workerit jo nyt. Vanha keskustelu arkistoituu sen jälkeen, eikä siinä ole enää mitään kysyttävää.
5. **Jokin ei pysähdy.** Arkistointi ei tapahdu, ja syy sanotaan: "Build pysäytettiin. Workeria Kuvien pakkaus ei saatu pysäytettyä. Keskustelua ei arkistoitu."

Prosessia ei voi siirtää toiselle Pi:lle, koska se on sen Pi:n lapsi. Vertasin kolmea tapaa. Valitsin pysäytyksen listan kanssa: seuraaja saa nimen, komennon ja hakemiston, ja sen agentti päättää, käynnistääkö. Hylkäsin sen, että Habitat käynnistäisi komennon itse uudelleen, koska migraatio tai julkaisu ajettaisiin kahdesti. Kaikkien prosessien ajaminen käyttäjän systemd-yksikköinä jäi pois, koska se olisi toinen prosessinhallinta pi-processesin rinnalle.

Toinen mielipide (GPT-6 Astra) piti mallia oikeana ja löysi kymmenen tarkennusta, jotka ovat mukana. Tärkein: Pi:n pysähtyminen ei vielä todista, että sen prosessit pysähtyivät, joten ensimmäinen vaihe lukee jokaisen prosessin pysähtymisen erikseen.

### Kysymykset sinulle

1. **Pysäyttääkö arkistointi keskeneräisen workerin?** Esimerkki: arkistoit kapellimestarin, jonka itsenäinen worker olisi valmis ja yhdistetty kymmenessä minuutissa. Suositus: pysäytetään nimeltä kysyen, kuten oma esimerkkilauseesi sanoo. Jos worker jatkaisi, sen raportti ei herättäisi ketään ja sen kysymykseen ei vastaisi kukaan. Vaihtoehto on antaa sen ajaa loppuun ilman omistajaa. Tämä on myös ensimmäinen kerta, kun Habitat muuttaa Taskfleetin ajoa (`taskfleet run cancel`), tähän asti se on vain lukenut.
2. **Jääkö julkinen jakolinkki auki, kun keskustelu arkistoidaan?** Esimerkki: jaoit raportin linkillä asiakkaalle ja siivoat keskustelun pois. Suositus: linkki jää auki, koska se on sinun eikä keskustelun, ja se näkyy jakojen listassa. Keskustelun osallistujien jäsenyys taas päättyy jo nyt arkistoinnissa eikä palaa; se nimetään samassa kysymyksessä.
3. **Jos workereiden tilaa ei saada luettua, arkistoidaanko silti?** Tänään arkistoidaan ja ilmoitus sanoo "avustajien tilaa ei saatu luettua". Suositus siitä vaiheesta alkaen, jossa arkistointi pysäyttää workereita: kieltäydytään ja pyydetään yrittämään hetken päästä, koska muuten worker voi jäädä käymään ilman omistajaa. Palvelimella, jossa Taskfleetiä ei ole, tätä ei koskaan näy.
4. **Tuleeko ensimmäinen vaihe kokeiluna vai suoraan?** Suositus: suoraan, kuten Arkistointi heti. Kokeilun ollessa pois päältä tuote pitäisi vian.

## Description

Archiving a conversation whose Pi has a background process leaves the Pi and the process running, hidden, with no notice (`internal/daemon/archive_linux.go` commits and then calls `stopIfIdle`, and `classify` in `pi_activity_linux.go` counts a Pi with a process as busy). A handoff refuses while any process runs (`handoff_process_active`). `docs/decisions/adr-0052-conversation-owns-what-runs.md` holds the inventory, the one-owner rule, what each kind does on each event, what the person sees and the rare cases.

## Order of work

Each slice is its own issue once ADR 0052 is accepted.

1. Archive names the running process-tool processes, needs agreement on those exact instances, stops them, reads that each ended, stops Pi and commits after Pi is reaped; an archived conversation's Pi is never kept for a background process; the agent's stop text says truthfully what does not end with Pi.
2. Handoff stops processes with a list instead of refusing, tells the successor what stopped, and moves wakes with the workers.
3. A shared conversation's archive names that sharing ends.
4. Taking over runs ends the old conversation's waits for them and tells its agent.
5. Archive names and stops working workers, once Taskfleet's cancel is known to end a worker and its children.
6. Containment of detached processes (a cgroup per Pi) only if people meet it; it needs its own decision.

## Acceptance Criteria

- [ ] Jari has accepted, changed or rejected ADR 0052 and answered the four questions.
- [ ] The slices are filed as issues in the accepted order.

## Decisions

### 2026-12-24T04:15:06Z · @jari

(via conductor) Jari 24.12.2026: the fix ships to everyone directly, not as an experiment (question 4). Question 3 is changed: refusing to archive because the workers' state cannot be read needs a way past it, some kind of force option. Idea to work out: an agent could archive its own conversation. Questions 1 and 2 are not answered yet.

### 2026-12-24T20:23:30Z · @jari

24.12.2026 (via conductor): archiving a conversation without a successor stops its unfinished worker. The person is told first what stops, and the work stays in its branch. In a handoff workers move, as before. This was the last open choice before implementation; it ships to everyone, not as an experiment.
