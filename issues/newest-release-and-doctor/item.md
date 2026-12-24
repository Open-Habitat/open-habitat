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

**Asennetaan uusin julkaisu kerralla.** Ihminen hyväksyy huoltokatkon ja työn keskeytykset. Ylläpito-oikeuksin toimiva agentti käynnistää uuden julkaisun `open-habitat host upgrade` -komennon. Se näyttää muutokset ennen hyväksyntää. Doctor korjaa käynnistymisen esteet saman huoltokatkon aikana, ennen kuin ihmiset pääsevät sisään. Sitä ei tarvitse muistaa ajaa jälkikäteen.

1. Palvelin on kaksi kuukautta jäljessä. Asennetaan vain uusin. Jos jonkun vanhat taustatyöt tarvitsevat oman kirjoittajaohjelmansa, se säilytetään. Töitä ei siirretä eikä kopioida.
2. Uusin julkaisu rikkoo keskustelujen aloituksen. Doctor ei korjaa ohjelmointivirhettä. Varoitetaan käyttäjiä ja julkaistaan korjattu uudempi versio. Siihen pääsee suoraan sekä viallisesta että sitä vanhemmasta versiosta.
3. Päivitys katkesi kesken. Komento näyttää, palveleeko kone vielä ja millä komennolla alkuperäistä työtä jatketaan. Jos keskeytyksen aiheutti itse päivitysohjelman virhe, kone voi jäädä suljetuksi käsin tehtävään tarkistukseen asti. Uusi julkaisu ei saa kuitata vanhaa työtä valmiiksi.
4. Ylläpitäjä on vaihtanut palvelun asetuksia käsin. Doctor näyttää eron, ei kirjoita sen päälle. Jos tilin ja kotihakemiston omistajasta on ristiriita, pysähdytään: arvaamalla voisi antaa yhden ihmisen tiedostot toiselle.
5. Kone ei pääse GitHubiin. Ylläpitäjä tuo tiedostot peilistä ja tarkistustiedot erikseen luotetulta koneelta. Uusin tarkoittaa uusinta tarkistushetkellä. Peili ei saa valita versiota.

Poistuvat vaatimus yhdestä tietystä lähtöversiosta ja julkaisujen väliset sallittujen siirtymien luettelot. Tekemättä jäävät päivitysreittien suunnittelija, erillinen loki välivaiheille ja julkaisujen tilahaara. Säilyvät tiedostojen aitouden, tilien, keskeneräisten töiden ja käynnistyneen ohjelman tarkistukset. Suurin lisätyö on todistaa, että myös pitkään käyttämättä olleen tilin taustatyöt säilyvät.

**Hyväksytyt linjaukset:**

- Viallisesta julkaisusta varoitetaan ja julkaistaan korjaus heti. Estolistaa ei ylläpidetä. Kesken jäänyt päivitys voi vaatia agentilta selvitystyötä.
- Muiden pääsy voidaan avata, jos yhden käyttäjän vanhat työt jatkuvat turvallisesti, uusien käynnistys on estetty ja esto näkyy sekä käyttäjälle että agentille. Siirto päätetään ennen seuraavaa päivitystä.
- Korjaukset säilytetään ilman aikarajaa, jotta pitkäkään tauko ei pakota asentamaan väliversioita.

## Delivery

[ADR 0053](../../docs/decisions/adr-0053-newest-release-and-doctor.md) is accepted. See [the state inventory and trials](evidence.md) and [the ordered slices and release boundary](result.md). Implementation and installed qualification remain open.

## Decisions

### 2026-12-24T04:30:45Z · @jari

(via conductor) Jari 24.12.2026: in practice an agent performs the upgrade and runs doctor; a person does not start it. So the primary reader of `host upgrade` and `doctor` is an agent with administrator rights: each finding says in structured form what was seen, what is safe to run next as an exact command, and how to verify it. What needs judgment is handed to that agent with evidence instead of being automated or ending at "manual inspection". The person approves the maintenance window and hears the outcome. Revise ADR 0053 for this before implementation, and use it to remove automation that only existed because nobody was assumed to be there.

### 2026-12-24T04:32:07Z · @jari

(via conductor) Jari 24.12.2026: accepted. "Kyllä. Tämä on se tapa toimia." Install the newest release directly over what is there; doctor, run by the upgrading agent, repairs observed legacy state; a bad release is answered by a fixed newer one. The recommendations on the three open points stand. Start: simplify ADR 0053 for an agent operator, then implement in slices.
