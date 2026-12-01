# Airtable design result

## Delivered

[design.md](design.md) proposes the connection, native credential ownership,
agent transport, permission levels, guarded calls, failure handling and six
prototype surfaces. It begins with a Finnish summary and ends with five
explicit decisions for Jari. The issue remains open; no implementation,
provider login, installation configuration or authority change was made.

The main finding is that Airtable already provides an official remote MCP
server with dynamic OAuth client registration. The proposed transport still
needs new adapter work: the existing direct Atlassian connection does not
provide Microsoft's guarded-worker refusal, and the Microsoft multiplexer
is not already a remote Airtable client. Native Pi OAuth/transport reuse is
an explicit qualification prerequisite rather than a claimed capability.

## Decisions for later review

These are recommendations in a design artifact, not accepted architecture:

| Question | Recommendation | Alternative and reason |
| --- | --- | --- |
| Server and agent route | Official MCP through a narrow own-UID, area-filtered adapter | Our Web API MCP/CLI would duplicate provider functions and authentication; direct remote access alone does not satisfy the requested worker guard |
| Authentication/operator setup | OAuth/DCR first; no PAT form or mandatory operator app | PAT needs manual secret management and cannot expose scopes through whoami; static public-client registration is useful when an organization actually requires one |
| Default permissions/base choice | Read only; separate record/schema write opt-ins; choose bases in Airtable | Edit by default is faster but grants more; a local checkbox cannot constrain the native token |
| Approval frequency | Ask before every first-slice mutation, including a single record | Only guarding bulk updates needs a fragile threshold and can be bypassed by splitting calls; ordinary edits may also have workflow side effects |
| First-slice extent | Records and optional table/field schema work; defer base creation, comment writes, interfaces, automations, webhooks and sync | Broad support adds permissions and operational state; comment tools need qualification because the overview and tool reference differ |

No parent decision was requested or received, and no timed-out decision was
taken by default. Security/authority changes remain proposals for approval;
this run only records the requested design.

## Review and validation

Documentation-only change based on source revision
`93f2c79fb2ec9b4368cd1bc06ebb8325ff8b22e5`. Chosen review: source-grounded
self-review of the design, checking native-store ownership, shared-UID guard
limits, scope claims, remote-tool drift, worker denial, token rotation and
partial writes against repository code and Airtable primary sources. No
independent model review was run: this diff changes no session, contract,
daemon state or implemented authorization boundary. Such review is required
for the later transport/permission implementation.

Checks for the final documentation tree:

- `python3 scripts/validate-project-view.py` — passed.
- `issuectl doctor --json` — passed, no broken references/schema violations.
- `git diff --check` — passed.

An earlier validation correctly caught the item link to this result before
the file was written; the final checks above were rerun with both artifacts
present. The installed issuectl is 0.23.1 while the repository skill describes
0.21.0; mutation syntax was read from the installed CLI's JSON help. No skill
installation or unrelated generated files were changed.

No Go/browser suite, live OAuth, real credential refresh, native MCP adapter,
remote tool invocation, distinct-UID test or prototype was run. Those are
future implementation evidence, not required checks of a design-only change;
the design names them explicitly. No test-server change or screenshot was
produced. Primary-source URLs and qualifications are retained in the design;
no private installation data, credentials or provider records were collected.

## Handoff

Prototype: integration tile/card; connect and level-change dialog; accessible
bases detail; recovery/disconnect and organizational approval; owner-only
conversation permission question including worker refusal and unknown outcome;
agent-information/Explain cards. Use synthetic data, not a live account.

Approve the five decisions before building the transport. If native Pi
OAuth/transport reuse cannot satisfy single-owner refresh without duplicating
credentials, return with the demonstrated limitation rather than silently
choosing a new token store or unguarded write path.

## Kierros 1

Kierros `2026-12-01-airtable-1`
(`design-system/prototypes/rounds/2026-12-01-airtable-1/`). Yksi sivu näyttää
kaikki kuusi [design.md](design.md):n §8 pintaa suunnitelman suositusten
mukaan: virallinen MCP ja OAuth, Vain luku oletuksena ja erilliset tietue- ja
rakennetasot, tietokannat valitaan Airtablessa, jokainen kirjoitus kysyy
luvan ja taustatyöntekijä palauttaa ehdotuksen. Pinnat ovat Integraatiot-sivu
korteineen, lupakysymys keskustelussa, yhdistämis- ja tasoikkuna,
tietokantalista, ongelmatilat ja poisto sekä agentin taito ja
Explain-kortit. Kunkin pinnan tilat vaihdetaan sen otsikon alta. Sivu on
suomeksi ja englanniksi (Kieli), vaaleana ja tummana, työpöydällä ja
puhelimessa. Tuotannon osat ovat mukana sellaisinaan (`GrantLimits`,
`AgentWarning`, `ig-*`-kortit ja -ikkunat, `PermissionQuestion`,
`PermissionLine`, keskustelun viestit, Explain-kortin tyyli).

Valitsimen akseli on, kuinka paljon totuudesta kirjoitetaan auki. Akseli
koskee kahta suunnitelman auki jättämää elementtiä: kuinka kortti näyttää
pyydetyn ja myönnetyn eron ja kuinka kysymys näyttää usean tietueen muutoksen.
Elementit ovat toisistaan riippumattomia, joten niistä voi valita eri
suunnat.

1. **Rinnakkain**: kortti näyttää kaikki kuusi Airtable-oikeutta pyydettynä ja myönnettynä rinnakkain; usean tietueen kysymys on taulukko tietueista ja muuttuvista kentistä.
2. **Poikkeus**: kortti näyttää vain agentin tason ja varoittaa vain, kun Airtablen myöntö poikkeaa pyydetystä; oikeudet ovat avattavan takana. Kysymys on yhteenvetolause, kolme esimerkkiä ja Näytä kaikki.
3. **Kyvyt**: kortti listaa kolme kykyä (lukea, muokata tietueita, muuttaa rakennetta) ja kunkin tilan (Käytössä, Ei pyydetty, Myönnetty mutta ei käytössä, Pyydetty mutta ei myönnetty, Ei tiedossa); kysymys ryhmittelee tietueet sen mukaan, minkä muutoksen ne saavat.

**Suositus:** kortille *Kyvyt* ja kysymykselle *Poikkeus*. Kyvyt kertoo
saman kuin Rinnakkain kolmella rivillä kuuden sijaan ja ihmisen sanoin, ja
se näyttää eron myös silloin, kun kaikki on kunnossa. Poikkeus-kortti
piilottaa yhtäläisyyden niin hyvin, että Laajempi kuin pyydetty -tilan
näkee vain varoituksesta. Kysymyksessä Poikkeus sopii keskustelun kapeaan
kenttään ja puhelimen alapaneeliin, ja koko lista aukeaa yhdellä
painalluksella. Taulukko vie puhelimessa näkymän, ja ryhmittely auttaa vain,
kun muutoksia on useampaa lajia.

Kysymykset Jarille:

1. Kumpi korttiesitys: Rinnakkain, Poikkeus vai Kyvyt?
2. Kumpi usean tietueen kysymys: taulukko, yhteenveto vai ryhmittely?
3. Kun Airtable myöntää enemmän kuin pyydettiin, riittääkö varoitus ja
   Muuta Airtablessa, vai pitäisikö yhteys jättää kokonaan tallentamatta?
   Prototyyppi tallentaa yhteyden ja antaa agentille vain pyydetyt työkalut.
4. Saako kysymyksen tuotantokomponentti tyypitetyn kohdelistan (tietueet,
   kentät, vanha ja uusi arvo)? Tämä on muutos `contracts/v1/`:n
   kysymysskeemaan (`question_kind` permission). Ilman sitä esikatselu
   jää teknisen kutsun JSONiin.

### Mitä näkymä olettaa hostilta

- Havaitut oikeudet luetaan natiivista OAuth-vastauksesta (tai `whoami`sta).
  Kun niitä ei saada, kortti näyttää *Ei tiedossa*, ei Vain luku.
- Airtable-käyttäjätunniste (`usr…`) näytetään vain, jos se saatiin natiivin
  kuljetuksen kautta. Sähköpostia ei pyydetä.
- Tietokantalista haetaan pyydettäessä ja sivuittain, ja jokaisella rivillä
  on oma rooli (`permissionLevel`). Interface-only-tietokanta tunnistetaan.
- Lupakysymys saa kohteet valmiiksi selvitettyinä. Usean tietueen esikatselu
  vaatii skeemaan tyypitetyn kohdelistan (kysymys 4).
- Kirjoituksen tulos erottelee vahvistetut, epäonnistuneet ja tuntemattomat
  tietueet.

### Päätökset myöhempää tarkistusta varten

| Mitä | Vaihtoehdot | Miksi näin |
| --- | --- | --- |
| Airtablen merkki on kirjaintiili `At` sävyllä 3 | Airtablen oma logo; `A` kuten Atlassian | Tuotteen kaikki palvelut ovat kirjaintiiliä, ja `A` on jo Atlassianilla |
| Yhteyden nimi `air1`, alla Airtable-käyttäjätunniste | Sähköposti; vapaa nimi | Suunnitelma kieltää arvatun identiteetin ja sähköpostin pyytämisen pelkän näytön vuoksi |
| Kortissa erilliset rivit Tietueet (`air1-records`), Rakenne (`air1-schema`) ja Tietokannat | Yksi palvelurivi | Suunnitelman kaksi nimiavaruutta näkyvät samoin kuin Microsoftin palvelurivit |
| Tietokantalista on oma kortti, johon kortin Näytä vie | Avautuu kortin sisään; oma ikkuna | Lista on havainto eikä asetus. Erillisenä se ei näytä valintaruuduilta |
| Ikkunassa näkyy tuotannon `AgentWarning`, jonka teksti puhuu postista ja kalentereista | Airtable-kohtainen teksti | Tuotannon komponenttia ei muutettu. Toteutuksessa tarvitaan palvelukohtainen lause tietueista ja automaatioista |
| Lupakysymyksen tilirivi on `Airtable-tilillä air1 · Projektit`, ja kuvake on tuotannon postikuvake | Palvelukohtainen kuvake | Tuotannon komponentti sellaisenaan. Kuvake palvelun mukaan on pieni toteutusmuutos |
| Organisaation hyväksynnässä näytetään julkinen asiakastunnus ja kopiointi | Ohjelinkki ylläpitäjälle | Suunnitelma §2 |
| Tuntematon tulos raportoi määrät (10 varmasti, 2 tuntematon) eikä tarjoa Yritä uudelleen -painiketta | Uudelleenyritys | Suunnitelma kieltää automaattisen uusinnan; agentti tarkistaa ensin |
| Katsoja näkee kysymyksen estettynä tuotannon `available=false`-tilassa | Kysymys piilotettuna | Tuotannon nykyinen käytös; vain omistaja vastaa |

### Tarkistus ja evidenssi

- `node design-system/prototypes/build-round.mjs rounds/2026-12-01-airtable-1`
  rakentaa `design-system/prototypes/dist/2026-12-01-airtable-1/offline.html`:n
  (ei versionhallinnassa).
- `check-round.mjs` meni läpi: 48 kuvaa, kolme suuntaa, vaalea ja tumma,
  1440 ja 390 pikseliä, konsoli puhdas, ei vaakavieritystä. Kuvat ovat
  hakemistossa `/var/tmp/agent-keep/airtable-integration/round-1-checks/`.
- Tuotantokoodia ei muutettu. Oikeaa Airtable-tiliä tai kirjautumista ei
  käytetty; kaikki tieto on synteettistä.
