---
created: 2026-12-24
updated: 2026-12-24
type: improvement
status: untriaged
priority: normal
provenance: chat
source_ref: taskfleet:01mak49dx0x0wsgdkhhm87nsct/decision:newest-release-and-doctor
originating_run: 01mak49dx0x0wsgdkhhm87nsct
originating_run_kind: technical-decision
---

# Install the newest release directly and repair observed state with doctor

**Asennetaan uusin julkaisu kerralla.** Ylläpitäjä käynnistää uuden julkaisun `open-habitat host upgrade` -komennon. Se näyttää muutokset ennen hyväksyntää. Doctor korjaa käynnistymisen esteet saman huoltokatkon aikana, ennen kuin ihmiset pääsevät sisään. Sitä ei tarvitse muistaa ajaa jälkikäteen.

1. Palvelin on kaksi kuukautta jäljessä. Asennetaan vain uusin. Jos jonkun vanhat taustatyöt tarvitsevat oman kirjoittajaohjelmansa, se säilytetään. Töitä ei siirretä eikä kopioida.
2. Uusin julkaisu rikkoo keskustelujen aloituksen. Doctor ei korjaa ohjelmointivirhettä. Varoitetaan käyttäjiä ja julkaistaan korjattu uudempi versio. Siihen pääsee suoraan sekä viallisesta että sitä vanhemmasta versiosta.
3. Päivitys katkesi kesken. Komento näyttää, palveleeko kone vielä ja millä komennolla alkuperäistä työtä jatketaan. Jos keskeytyksen aiheutti itse päivitysohjelman virhe, kone voi jäädä suljetuksi käsin tehtävään tarkistukseen asti. Uusi julkaisu ei saa kuitata vanhaa työtä valmiiksi.
4. Ylläpitäjä on vaihtanut palvelun asetuksia käsin. Doctor näyttää eron, ei kirjoita sen päälle. Jos tilin ja kotihakemiston omistajasta on ristiriita, pysähdytään: arvaamalla voisi antaa yhden ihmisen tiedostot toiselle.
5. Kone ei pääse GitHubiin. Ylläpitäjä tuo tiedostot peilistä ja tarkistustiedot erikseen luotetulta koneelta. Uusin tarkoittaa uusinta tarkistushetkellä. Peili ei saa valita versiota.

Poistuvat vaatimus yhdestä tietystä lähtöversiosta ja julkaisujen väliset sallittujen siirtymien luettelot. Tekemättä jäävät päivitysreittien suunnittelija, erillinen loki välivaiheille ja julkaisujen tilahaara. Säilyvät tiedostojen aitouden, tilien, keskeneräisten töiden ja käynnistyneen ohjelman tarkistukset. Suurin lisätyö on todistaa, että myös pitkään käyttämättä olleen tilin taustatyöt säilyvät.

**Päätettäväksi:**

- Riittävätkö varoitus ja nopea korjausjulkaisu, vaikka viallinen versio on yhä asennettavissa ja kesken jäänyt päivitys voi vaatia käsityötä? Suosittelen kyllä, jos korjaus julkaistaan heti. Erillinen estolista suojaisi uusia asennuksia, mutta ei avaisi jo sulkeutunutta palvelinta.
- Saako muu palvelin avautua, jos yhden ihmisen uusien taustatöiden käynnistys jää odottamaan? Suosittelen kyllä vain, jos vanhat työt voivat jatkua turvallisesti ja esto näkyy kyseiselle ihmiselle sekä ylläpitäjälle. Keskeneräinen siirto pitää saada valmiiksi ennen seuraavaa päivitystä.
- Säilytetäänkö korjaukset ilman aikarajaa? Suosittelen kyllä. Muuten harvoin päivittävä palvelin tai pitkän tauon pitänyt käyttäjä joutuu taas etsimään väliversiota.

## Delivery if approved

See [ADR 0053](../../docs/decisions/adr-0053-newest-release-and-doctor.md) and [the inventory and trials](evidence.md). Estimates are engineering days, not elapsed release time. Keep the existing release contract until the direct path passes; do not resume the paused chain work in parallel.

1. **0.5–1 day, next cut:** add a focused release-preparation check running the existing metadata-only browser, iron ownership and nullable Taskfleet reply fixtures. Report which regression failed separately from the source-pin check. No live home reads and no relaxation yet.
2. **2–3 days:** generate target-only inventory and independently verify observed source and writer pins. Resolve newest in delivery, preserve mirror separation and unrelated site settings. Bind source and release-only publication to the existing plan/journal; crash-test resume after selector change.
3. **2–4 days:** share host findings with doctor, explicit repair and upgrade. Exercise closed proof, recognised managed files, broker and gateway preservation, key moves, sharing effects, rules and exact repeat. Keep existing authorities.
4. **3–5 days:** package and qualify the compatibility writer, guarded admission by UID, old owner retry, retained links and interrupted mixed homes. Prove real continuations on both platforms. This is a release blocker, not a promise that a newer router understands every store.
5. **2–4 days:** run direct candidate trials, include pre-floor supervised instructions, update delivery, guide, CLI help and gates together. Remove source coupling and retire the proposed chain work only after approval and proof. Total **9½–17 days**, excluding infrastructure waits and any upstream writer changes.

## Decisions

### 2026-12-24T04:30:45Z · @jari

(via conductor) Jari 24.12.2026: in practice an agent performs the upgrade and runs doctor; a person does not start it. So the primary reader of `host upgrade` and `doctor` is an agent with administrator rights: each finding says in structured form what was seen, what is safe to run next as an exact command, and how to verify it. What needs judgment is handed to that agent with evidence instead of being automated or ending at "manual inspection". The person approves the maintenance window and hears the outcome. Revise ADR 0053 for this before implementation, and use it to remove automation that only existed because nobody was assumed to be there.

### 2026-12-24T04:32:07Z · @jari

(via conductor) Jari 24.12.2026: accepted. "Kyllä. Tämä on se tapa toimia." Install the newest release directly over what is there; doctor, run by the upgrading agent, repairs observed legacy state; a bad release is answered by a fixed newer one. The recommendations on the three open points stand. Start: simplify ADR 0053 for an agent operator, then implement in slices.
