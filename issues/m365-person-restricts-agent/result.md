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

## Kierros 3

Jari valitsi kierroksella 2 suunnan *Ikkunassa*, mutta näkymä oli raskas.
Akseli: miten ikkuna esittää toimintoryhmät. Kortin yhteenvetorivi, sääntö-
ja huomautusosat sekä keskusteluesimerkki ovat samat kaikissa; ikkuna on
oletusnäkymässä auki.

- **Palveluittain**: viisi suljettua palveluriviä, kullakin yksi rivi
  (*Saa lukea ja tallentaa · estetty: jakaa · lukko: lähettää*); rivi avautuu
  palvelun 2–3 valintaan.
- **Lyhyesti**: *Agentti saa* muutamana lauseena (*Lukea ja hakea: …*),
  *Olet estänyt* -lista Salli-painikkein ja *Microsoft ei myönnä* erikseen;
  kaikki valinnat avautuvat vain pyydettäessä.
- **Nipuittain**: kolme nippua (luku, muutokset, lähetys ja jako), kukin
  yksi valinta (sallittu / osittain / estetty); palvelut merkkeinä, joista
  yhden voi rajata erikseen.

Suositus: **Palveluittain**. Se on kevein suljettuna (viisi riviä) ja
yhteenvetorivit kertovat silti kaiken, mutta valinnat pysyvät palvelun
alla samassa järjestyksessä kuin kortin palvelurivit ja Microsoftin
myöntämät oikeudet, joten mikään ei siirry uuteen käsitteeseen.
*Lyhyesti* lukee parhaiten, mutta muuttaminen vaatii toisen tason ja estetyn
uudelleen estäminen kulkee aina *Kaikki valinnat* -listan kautta.
*Nipuittain* on tiivein ohjattava, mutta *Muutokset*-nippu sekoittaa
sähköpostiluonnokset, kalenterikutsut ja tiedostojen tallennuksen, ja
*Osittain*-tila on se rivi, jota joutuu tulkitsemaan.

Kaikissa suunnissa sama hyväksytty käytäntö: ryhmät yhteyskohtaisesti,
Microsoftin myöntämättä jättämä lukolla eikä valintana (ei sekoitu omaan
estoon), uusi ryhmä tulee estettynä merkillä *Uusi*, ja yksi sääntörivi
kertoo, että lähetys, poisto ja jako kysyvät luvan keskustelussa ja
estetään taustatyössä. Tokenien eristystä ei näytetä ominaisuutena.
Rehellinen huomautus on nyt yksi rivi, jonka kolme kohtaa avautuvat
linkistä *Mitä rajaus ei estä*.

Rakennettu sivu: `design-system/prototypes/dist/2026-11-29-microsoft-agentin-rajaus-3/offline.html`
(ei versionhallinnassa). Tarkistus: `check.mjs`, 270 tarkistusta, kaikki
suunnat 1440 ja 390, vaalea ja tumma, vuorovaikutukset klikattuina
(jakamisen salliminen kunkin suunnan omalla tavalla, taso *Luonnokset*,
ikkunan sulkeminen), konsoli puhdas. Kuvat:
`/var/tmp/agent-keep/m365-person-restricts-agent/round3/`.

Kysymykset Jarille:

1. Mikä suunta: Palveluittain, Lyhyesti vai Nipuittain?
2. Kelpaako sääntörivi (kysyy keskustelussa, estetty taustatyössä) yhtenä
   rivinä ikkunan alareunassa, vai pitääkö se näkyä jokaisen vartioidun
   valinnan kohdalla?
3. Riittääkö rehellisestä huomautuksesta yksi näkyvä lause, kolme kohtaa
   linkin takana?

## Decisions for later review (kierros 3)

- **Ikkuna auki oletuksena**: kierroksen sääntö vaatii suuntien eron
  oletusnäkymään; tuotannossa ikkuna avataan kortin painikkeesta.
- **Vartioidut toiminnot yhtenä sääntönä**: per rivi toistettu vihje teki
  kierroksesta 2 raskaan. Poisto on ryhmien sisällä (luonnokset, tallennus,
  yhteystiedot), joten sen vihje on ryhmän kuvauksessa (*poisto kysyy
  luvan*). Vaihtoehto: merkki jokaisella vartioidulla rivillä.
- **Opt-in-esimerkkinä yhteystietojen muutokset**: kierros merkitsee sen
  uudeksi ryhmäksi, joka tulee estettynä. Mikä ryhmä on oikeasti uusi,
  riippuu toteutuksen lähtötilasta.
- **Niput**: kalenterin muutokset ovat *Muutokset*-nipussa, vaikka
  osallistujien tapahtuma lähettää kutsut; vaihtoehto oli *Lähettäminen ja
  jakaminen*. Syy: tapahtuman luonti on ensisijaisesti muutos.

## Kierros 4

Jari valitsi rajausikkunan sisällöksi *Nipuittain*, ja se on tällä
kierroksella ikkunana sellaisenaan. Lyhennettävänä on itse Microsoft-tilin
kortti Asetukset › Integraatiot -näkymässä: otsikko tasomerkkeineen ja
kolmine painikkeineen, viisi palveluriviä, joista jokainen toistaa *Toimii*
ja *Tarkistettu klo* ja kolme saman taitolauseen, Agentin käyttö -rivi ja
myönnetyt oikeudet. Akseli: kuinka paljon kortista jää näkyviin, kun kaikki
toimii. Ongelma näkyy kaikissa palvelukohtaisesti; per-palvelun tila ei näy,
kun kaikki toimii.

- **Tilarivi**: nykyinen otsikko painikkeineen; alla yksi rivi *Kaikki 5
  palvelua toimivat · … · Tarkistettu klo 10.10* ja yksi rivi *Agentin käyttö
  · 7/10 sallittu · estetty …* [Muuta…]; palvelurivit (yksi lyhyt lause kukin,
  taitolause kerran) ja oikeudet *Palvelut*-linkistä. Korkeus 176 px
  (nykyinen 481 px) työpöydällä, 370 px (898 px) puhelimessa.
- **Merkit**: otsikko (Tarkista kuvakkeena); alla yksi merkkirivi
  *Tiedostot ✓ · Posti ✓ · Kalenteri ✓ · Yhteystiedot ✓ · Teams ✓ | Agentti 7/10
  · Oikeudet 9*; merkki avaa palvelun tiedot rivin alle, ongelmamerkki on
  punainen ja sen tiedot avautuvat itsestään. 157 px / 292 px.
- **Otsikkorivi**: koko kortti on yksi rivi: merkki, nimi ja osoite, taso,
  *✓ Toimii* palvelukuvakkein (avaa palvelut), *Agentti 7/10* ja …-valikko
  (Palvelut ja oikeudet, Vaihda taso…, Tarkista, Poista…). Ongelmassa
  tilapainike sanoo *Kalenteri: kirjautuminen vanhentunut* ja *Kirjaudu
  uudelleen* tulee riville. 62 px / 160 px.

Kaikissa Agentin käyttö avaa kierroksen 3 Nipuittain-ikkunan, ja ikkunassa
tehty muutos näkyy kortin yhteenvedossa (7/10 → 8/10).

Suositus: **Merkit**. Se näyttää jokaisen palvelun ja sen tilan yhdellä
silmäyksellä ilman toistoa, joten ongelmapalvelu erottuu paikallaan eikä
vaadi avaamista, ja agentin rajaus on samalla rivillä tasavertaisena
merkkinä. *Otsikkorivi* on lyhin, mutta piilottaa Vaihda taso- ja Poista-
toiminnot valikkoon ja kertoo palveluista vain kuvakkein; se sopii, jos
tilejä on monta. *Tilarivi* muuttaa vähiten nykyisestä, mutta on kahden
tekstirivin verran pidempi eikä näytä palveluita erikseen.

Rakennettu sivu: `design-system/prototypes/dist/2026-11-29-microsoft-agentin-rajaus-4/offline.html`
(ei versionhallinnassa). Tarkistus: `check.mjs`, 222 tarkistusta, kaikki
suunnat 1440 ja 390, vaalea ja tumma; vuorovaikutukset klikattuina
(tiedot pyydettäessä, rajausikkuna ja jakamisen salliminen, kalenterin
vanhentunut kirjautuminen), kortin korkeus alle puolet nykyisestä, konsoli
puhdas. Kuvat: `/var/tmp/agent-keep/m365-person-restricts-agent/round4/`.

Kysymykset Jarille:

1. Mikä suunta: Tilarivi, Merkit vai Otsikkorivi?
2. Kelpaavatko lyhennetyt palvelukuvaukset (*Hakee, noutaa ja tallentaa
   tiedostoja. Poisto ja jako kysyvät luvan.*) tuotannon pitkien kappaleiden
   tilalle, myös tiedot-näkymässä?
3. Saako kortin rehellinen lause (*Rajaus ei estä agenttia, joka lukee
   kirjautumistiedot…*) poistua kortista, kun sivun yläosan varoitus ja
   rajausikkuna sanovat sen jo?

## Decisions for later review (kierros 4)

- **Kortin rehellinen lause pois kortista**: kierroksen 3 yhteenvetorivin
  lause on nyt vain rajausikkunassa ja sivun varoituksessa. Vaihtoehto:
  pitää se kortissa. Syy: toisto oli juuri se, mitä pyydettiin karsimaan.
- **Taitolause kerran**: *personal-data*-taidon maininta on kerran kortin
  tiedoissa (Merkit: postin, kalenterin ja yhteystietojen tiedoissa), ei
  joka rivillä. Ylläpitäjän lisäämien oikeuksien ohje on samassa lauseessa.
- **Lyhennetyt kuvaukset**: palveluiden kuvaukset ovat tiivistettyjä
  ehdotuksia; tuotannon pitkä OneDrive-kappale (noudetun kopion muokkaus,
  kirjastojen synkronointi) jää pois. Vaihtoehto: pitkä teksti tiedoissa.
- **Tarkistusaika kerran**: yksi *Tarkistettu klo* koko tilille, koska
  tarkistus koskee tiliä kerralla. Synkronoitavien tiedostopalvelujen oma
  *Synkronoitu*-aika (tuotannossa) ei ole tällä kierroksella; se näkyisi
  palvelun tiedoissa ja ongelmana palvelukohtaisesti.
- **Vertailu**: tuotannon `AccountCard` samalla tilillä näkyy valinnalla
  *Nykyinen kortti alle*; oletusnäkymässä vain uusi kortti.
