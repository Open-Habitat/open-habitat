# Research result

Delivered `research.md`: Finnish summary, source-grounded current behaviour,
credential locations and same-UID limits, two designs, Microsoft's consent
alternatives, recommendation and maintainer questions. No product code changed.
The issue remains open with `preparation: pending` for the next decision.

## Evidence and checks

Source inspected at `20cffcf22`; the deliverable changes only this issue's
metadata and Markdown. Microsoft Learn sources were opened for this research;
URLs are in the report. No live credentials, tenant, browser session or private
installation data were inspected.

Passed under `umask 077`:

- `timeout 60 python3 scripts/validate-project-view.py` — 13 pages valid.
- `timeout 60 issuectl --root . doctor --json` — no findings.
- `git diff --check` (also checked staged new documents before commit).

Review: source-grounded self-review of the documentation, including the
`.default` versus named-scope distinction, same-UID bypass, shared search calls,
and the already-tracked worker-hook gap. No executable authorization boundary,
session, contract or daemon-state change; independent LLM review and runtime
suites were not required or run. No live token-minimisation experiment was run;
the report explicitly leaves that as future implementation evidence.

The repository's issue skill copy names 0.21.0 while the installed binary is
0.23.0. Read the current bundled skill with `issuectl skill print --json` and
checked update flags through live help instead of changing unrelated skill
files. Doctor passed without migration.

## Decisions for later review

No architecture or security decision was enacted, and no parent answer or
timeout default was needed. Recommendations, not approvals:

- Keep level apps and add a per-connection normal-tool policy; one broad app
  would simplify administration but remove restricted-grant options.
- Start with operation groups, not individual chats/folders or raw call regexes:
  the latter increase filtering complexity without establishing a token boundary.
- Preserve existing selections and require opt-in for new groups rather than
  disabling existing connections on upgrade; the maintainer must choose.
- Cover ordinary worker MCP dispatch with the same policy, and resolve guarded
  worker calls with the existing `very-chubby-mass` issue rather than filing a
  duplicate. Whether those calls must ask or fail closed remains a decision.

## Tietoturvamalli (29.11.2026)

`design.md`: agentti ei koskaan näe Microsoft-tokeneita. Suositus on
henkilökohtainen tunnistepalvelu omalla järjestelmätunnuksellaan
(brokerin luoma `oh-ms-<uid>`, systemd-yksikkö, ei podmania): se omistaa
tokenit, ajaa natiivin MCP-palvelimen ja tarkistaa jokaisen kutsun ihmisen
sallintalistaa vasten. Sallintalistaa ja kirjautumista muutetaan vain
gatewayn kautta selainistunnosta, koska ihmisen daemon on samaa Unix-tunnusta
kuin agentin komentotulkki. Vertailu kevyempiin (avain kodin ulkopuolelle,
lyhytikäiset kavennetut tokenit, root-broker) on `research.md`:n kohdassa
"Making the bypass harder"; suositus: ensin design A (sallintalista), sitten
tunnistepalvelu. Arkkitehtuurimuutos, joten ei koodia ennen Jarin päätöstä
(`design.md`:n neljä kysymystä).

## Kierros 2

Prototyyppi Asetukset › Integraatiot -näkymästä: tuotannon Microsoft-kortti,
Microsoftin myöntämä (tason mukaan, vain luku) agentille sallitun vieressä,
rehellinen huomautus siitä, mitä rajaus ei estä, ja estetty kutsu
keskustelussa. Akseli: missä valinta on suhteessa korttiin.

- **Kortissa**: taulukko kortin sisällä, Microsoftin myöntämä ja agentin
  sallittu rinnakkain ryhmittäin.
- **Ikkunassa**: kortissa yksi yhteenvetorivi (*Agentti saa 7/10 … Estetty:
  …*) ja painike; sama taulukko tuotannon ikkunassa.
- **Palveluriveillä**: jokaisella kortin palvelurivillä omat toimintonsa
  valintoina; myöntämätön harmaana syineen.

Suositus: **Ikkunassa**. Kortti on jo pitkä (palvelurivit, myönnetyt
oikeudet), valinta tehdään harvoin, ja yhteenvetorivi kertoo silti
oletusnäkymässä, mitä on estetty. Taulukko vierekkäisine sarakkeineen
erottaa Microsoftin rajan ja oman rajauksen selvimmin; Palveluriveillä
sekoittaa ne palvelun kuvaustekstiin.

Kaikissa suunnissa estetty kutsu näkyy keskustelussa rivinä *Estetty
asetuksistasi · Tiedoston jakaminen*, syy ja tekninen kutsu, painike
asetuksiin ja agentin oma selitys. Jos ryhmä sallitaan, esimerkki muuttuu
tuotannon lupakysymysriviksi; jos taso ei myönnä, rivi sanoo *Microsoft ei
myönnä*.

Rakennettu sivu: `design-system/prototypes/dist/2026-11-29-microsoft-agentin-rajaus-2/offline.html`
(ei versionhallinnassa). Tarkistus: `check.mjs`, 174 tarkistusta, kaikki
suunnat 1440 ja 390, vaalea ja tumma, vuorovaikutukset klikattuina, konsoli
puhdas. Kuvat: `/var/tmp/agent-keep/m365-person-restricts-agent/round2/`.

Kysymykset Jarille:

1. Mikä suunta: Kortissa, Ikkunassa vai Palveluriveillä?
2. Kelpaavatko ryhmät (myös kalenterin ja yhteystietojen luku omina
   ryhminään, ks. alla)?
3. Riittääkö huomautuksen sävy ja sisältö niin kauan kuin tokenit ovat
   kotihakemistossa? Kun tunnistepalvelu (design.md) on käytössä, ensimmäinen
   kohta poistuu.
4. Hyväksytkö tunnistepalvelun suunnan (design.md:n kysymykset 1–4)?

## Decisions for later review (kierros 2 ja malli)

- **Ryhmät**: lisäsin briefin listaan kalenterin ja yhteystietojen luvun
  omiksi ryhmikseen (yhteensä 12), jotta jokaisella palvelulla on luku ja
  muutos. Vaihtoehto: luku aina sallittu. Syy: ihminen voi haluta estää
  esimerkiksi kalenterin kokonaan.
- **Oletustaso kierroksella**: *Kaikki paitsi viestien lähetys*, jotta sekä
  Microsoftin myöntämätön että oma esto näkyvät oletusnäkymässä; taso
  vaihdetaan yläpalkista.
- **Sivun yleisvaroitus**: tuotannon `GrantLimits` sanoo, että työkalujen
  turvatilat ovat ohjeita, eivät rajoja. Rajauksen kanssa teksti pitää
  toteutuksessa sovittaa (rajaus on tuotteen valvoma työkalutasolla, mutta
  ei Microsoftin raja). Kierros jättää tuotannon tekstin ennalleen.
- **Tunnistepalvelu podmanin sijaan**: kontti ei tuo vahvempaa rajaa kuin
  oma Unix-tunnus ja systemd-eristys, mutta tuo kuvien ylläpidon.
- **Yhteinen palvelu kaikille** hylätty: yksi prosessi kaikkien tokeneilla
  rikkoisi Unix-käyttäjät turvarajana.
- **rclone-synkronointi**: suositus lopettaa Microsoftin rclone-synkronointi
  siirrossa (design.md), vaihtoehtona merkitty poikkeus.
