# Integrations unification: study and design result

## Delivered

[design.md](design.md): an inventory of the thirteen integrations (sign-in,
credentials and refresh, agent reach, levels, guarded calls, status and expiry,
card, agent text, tests) with twelve differences that have no good reason; a
unified model (sign-in method × agent reach, one catalog entry shape, one
lifecycle, one status vocabulary, one credential rule, one guarded-call
policy, one agent-instruction template, one card and dialog family); five UI
surfaces to prototype with their open questions; a ten-step migration plan;
Airtable on the model; and nine decisions for Jari with recommendations. It
starts with a Finnish summary. No product code changed and the issue stays
open.

The IPRally work in progress was read (one commit ahead of main) and treated
as step 0: this design builds on its generalised remote-MCP path and its
`sign_in` field and changes neither.

## Decisions for later review

| What | Alternatives | Why this |
| --- | --- | --- |
| The "kinds" are two axes (four sign-in methods, four reaches), not a flat list of kinds | Five named kinds as the brief's examples suggest | Google and Microsoft each use two reaches; a flat list would need a "mixed" kind that explains nothing |
| File sync is a reach of a service, not an integration kind | "Synced files" as a kind | The supervisor, first pass and quota belong to the service; Google has both a CLI and synced files under one sign-in |
| Status splits into connection sign-in and service reach, with sync nested under a files service | Extend today's single `state` enum; keep per-kind vocabularies | Today's enum answers two questions in one field, and the card derives sign-in need by scanning services |
| Listing never calls a provider; live check is a separate request | Probe everything on every list read; probe nothing automatically | Today's mix is accidental, Microsoft's probe can rotate a token, and Pi MCP connections cannot be probed safely |
| The guarded-call rule names send, delete and share; ordinary edits do not ask | Ask before every write (the Airtable design's first proposal) | It is the existing Microsoft set and matches the recorded decision that a single-record change does not ask |
| A write level that cannot ask is offered honestly as `request_only`, not withheld | Withhold write levels until a relay exists | Atlassian and Trello already ship such a level; withholding would remove a shipped capability |
| Disconnect ends the grant at the provider where it can | Never revoke on a single removal (today) | The revocation calls exist and are used on whole-person removal; the dialog's "not revoked" is then true only by omission |
| One skill, name `personal-data` kept, code hosts added | Rename; a second skill for code hosts | Agents select by the description sentence; a rename is a migration with no behavioural gain now |
| Code-host routes may stay separate while card, status and skill are shared | Fold them into the generic account routes | Their repository lists and helper repair serve cloning and have no equivalent elsewhere |
| Airtable starts read-only; most of its earlier adapter design moves to the remote-relay step | Build the guarded adapter first | Jari's recorded direction (read-only to start, no question for a single-record change) needs no relay for reading |
| Opaque connection `id` with a separate label | Keep `address` + `tenant_id` and widen the pattern per provider | The pattern is edited for every MCP provider and already means three different things |

No parent decision was asked for or received; none was taken by timeout.

## Review and validation

Documentation-only change. Chosen review: source-grounded self-review, each
inventory cell and each stated difference checked against the code it names
(`catalog_linux.go`, `handler_linux.go`, `relay_linux.go`, `pi_mcp_linux.go`,
`pi_oauth_linux.go`, `grant_linux.go`, `level_linux.go`, `skill_linux.go`,
the provider files, `disconnect_linux.go`, `internal/msmcp/areas.go`,
`internal/daemon/microsoft-permission.mjs`, `web/src/components/Integrations.tsx`,
`web/src/app/integrations.ts`, `contracts/v1/integrations.schema.json`,
`internal/cli/agent_integrations_linux.go`, `internal/cli/agent/SKILL.md`,
`internal/AGENTS.md`, ADR 0026) and against the IPRally commit's diff. No
independent model review: the diff changes no session, contract, daemon
state or authorization boundary. Migration steps 4, 6 and 9 need one when
they are built.

Checks run on the final tree:

- `python3 scripts/validate-project-view.py`: passed.
- `issuectl doctor --json`: no broken references or schema violations.
- `git diff --check`: passed.

Not run, and not required for a design-only change: Go or browser tests, any
provider sign-in, a prototype. Test counts in the inventory are `func Test`
counts per file prefix and are approximate. Provider facts about Airtable and
IPRally are taken from those issues' own designs, not re-verified here.

## Handoff

1. Prototype round for the five surfaces in design.md section 3.
2. Migration steps 2 and 3 (remote-MCP providers as data; the agent-instruction
   template) can start beside the prototype once IPRally has landed.
3. Decisions 1, 2, 4 and 5 shape steps 4–7; decision 8 is an authority change
   shared with the IPRally design.

## Kierros 1

Prototyyppikierros `2026-12-01-integraatiot-1` suunnitelman §3:n viidestä
pinnasta. Lähde on `design-system/prototypes/rounds/2026-12-01-integraatiot-1/`,
ja rakennettu sivu `design-system/prototypes/dist/2026-12-01-integraatiot-1/offline.html`
(ei versionhallinnassa; rakennuskomento on kierroksen `NOTES.md`:ssä).

Sivulla on kerralla: Asetukset › Integraatiot kahdeksalla synteettisellä
yhteydellä (Microsoft 365 organisaatioineen, Google synkronoivalla Drivellä,
Atlassian pyydetyllä tasolla, IPRally päättyneellä kirjautumisella, Gitea,
GitLab vanhenevalla tunnisteella, IMAP-postilaatikko, Apple iCloud), lisäksi
listan tilat "kolme yhdistetty", "ensimmäinen käynti" ja "käyttöönotossa";
jokainen kirjautumisen arvo kortilla; agentin vastaus, kun kirjautuminen on
päättynyt; yksi yhdistämisikkuna kolmella alkukohdalla (yhdistä, muuta
pääsyä, kirjaudu uudelleen) ja kolmella kirjautumisvaiheella (liitettävä
osoite, laitekoodi, lomake); ja katkaisuikkuna neljällä lopputuloksella.
Suomi ja englanti, vaalea ja tumma, työpöytä ja puhelin.

**Akseli:** kuinka paljon kortti näyttää levossa ja missä yhteyden
kirjautumisen tila on. Suunnitelma jätti tämän kortin ja listan avoimimmaksi
(tila otsikossa vai ensimmäisenä rivinä, napit vai valikko puhelimessa,
paljonko lisätietojen takana). Lista seuraa samaa akselia. Ikkunat,
tilasanasto ja keskustelu ovat kaikissa suunnissa samat.

1. **Otsikossa**: täysi kortti, kirjautumisen tila otsikossa nimen alla,
   palvelut aina näkyvissä, ⋯-valikko (Tarkista, Muuta pääsyä, Kirjaudu
   uudelleen, Katkaise) ja ensisijainen teko otsikossa vain kun sitä
   tarvitaan; lisättävät ryhmitelty tiedon lajin mukaan.
2. **Rivinä**: täysi kortti, kirjautuminen on kortin ensimmäinen rivi
   omine tekoineen, Muuta pääsyä · Tarkista · Katkaise näkyvinä painikkeina
   (puhelimessa valikossa); lisättävät aakkosjärjestyksessä haulla.
3. **Tiivis**: yksi rivi per yhteys (nimi, tilasiru, tarvittaessa yksi teko),
   avautuu palveluihin, lisätietoihin ja tekoihin; huomiota vaativat omana
   ryhmänään ensin; lisättävät pieninä riveinä ryhmittäin.

**Suositus: 1 (Otsikossa), ja siihen suunnasta 3 "Vaatii huomiota" -ryhmä
listan alkuun.** Yhtenäistämisen ydin on, että kortti kertoo rehellisesti,
mitä agentti kullakin palvelulla saa ja mikä kysyy ensin; suunta 3 piilottaa
juuri sen avauksen taakse. Suunta 2 tuplaa kortin rivit ja tuo jokaiseen
korttiin kolme painiketta, mikä kahdeksalla yhteydellä rikkoo "yksi
ensisijainen teko kerrallaan" -periaatetta. Suunnassa 1 hiljainen kortti on
hiljainen ja huomiota vaativassa on yksi vihreä painike. Huomio ensin
-ryhmittely on kuitenkin suunnan 3 paras osa, ja se sopii suuntaan 1
sellaisenaan.

Yhteiset ehdotukset, jotka ovat kaikissa suunnissa:

- Liitettävän osoitteen vaihe on kolme numeroitua askelta: avaa ja hyväksy;
  kuva sivusta, joka ei aukea, osoiterivi korostettuna; liitä. Kenttä
  tarkistaa liitetyn heti kolmella merkillä (paluuosoite, koodi mukana,
  kuuluu tähän yritykseen) ja nimeää virheen: palveluntarjoajan oma sivu,
  vanha yritys, palvelussa valittu Peruuta, vanhentunut yritys. Yhdistä on
  käytössä vasta, kun kaikki kolme täsmäävät. Puhelimelle oma ohjelause ja
  Liitä leikepöydältä -painike.
- Pyydetty, rajaamaton taso (Atlassian, Trello) on katkoviivapilleri
  "Täysi · pyydetty"; palveluntarjoajan rajaama on tuotannon kiinteä pilleri
  lukolla. Selitys on vihjeessä, ruudunlukijalle ja Lisätiedoissa, ei
  kortin tekstinä.
- Lista piirretään tallennetusta tilasta; turvallisesti tarkistettavat
  yhteydet näyttävät "Tarkistetaan…" ja sitten "Tarkistettu 12.00".
  Pi-MCP-yhteydet jäävät "Tallennettu tieto" -tilaan, ja vihje kertoo miksi
  (suunnitelman päätös 2).
- Huomiota vaativien määrä näkyy Asetusten sivupalkin Integraatiot-kohdassa
  numeromerkkinä.
- Katkaisu kertoo kahdessa sarakkeessa, mitä poistetaan täältä ja mitä jää
  palveluntarjoajalle; Googlella lupa päätetään myös siellä (ja kerrotaan,
  jos se ei onnistunut, ja mistä sen poistaa itse), Atlassianilla ohjataan
  poistamaan itse, IMAPilla kerrotaan, että sovellussalasana jää voimaan.
  Synkronoitu kansio säilytetään tai siirretään roskakoriin.

Näkymä olettaa hostilta suunnitelman §2:n tiedot, joita ei vielä ole:
yhteyskohtaisen `sign_in`-arvon (`ok`, `renews`, `expiring`,
`sign_in_required`, `blocked`, `unknown`) syineen ja päättymisaikoineen,
`observed: stored|live` -tiedon, palvelukohtaisen `reach`-arvon,
tason `enforced_by`-tiedon, läpinäkymättömän yhteystunnisteen ja sen, päättikö
katkaisu luvan palveluntarjoajalla.

### Kysymykset Jarille

1. Mikä suunta, ja otetaanko suunnan 3 huomio ensin -ryhmä mukaan? (Suositus
   yllä.)
2. Yhdistetäänkö Asetusten "Koodipalvelut" ja "Tiedot agenteille" yhdeksi
   "Integraatiot"-osioksi, kuten kierros piirtää? Suunnitelman päätös 7 tuo
   koodipalvelut samaan korttiin; kahdessa osiossa sama kortti olisi kahdessa
   paikassa.
3. Näkyykö vanheneva tai päättynyt kirjautuminen Asetusten ulkopuolella?
   Kierros näyttää vain numeron Asetusten sivupalkissa. Vaihtoehdot: piste
   tilivalikossa, tai etusivun varoitusnauha päättyneestä (ei vanhenevasta).
   Ja alkaako "vanhenee pian" 14 päivää ennen?
4. Riittääkö katkoviivapilleri "Täysi · pyydetty" erottamaan pyydetyn tason
   rajatusta, vai pitääkö kortilla olla lause?
5. Pääsyn muutos ei toista agenttivaroitusta (se näytetään yhdistäessä).
   Käykö?
6. Merkitäänkö kokeelliset palvelut (IPRally, Airtable) listaan
   "Kokeellinen"-merkillä, kuten kierros tekee, vai näkyvätkö ne vain
   kytkimen takana?

### Päätökset myöhempään tarkasteluun (kierros 1)

| Mitä | Vaihtoehdot | Miksi tämä |
| --- | --- | --- |
| Akseliksi kortin levossa näyttämä määrä ja tilan paikka | Listan ryhmittely; tason esitys | Suunnitelma kysyy kortista eniten juuri tätä, ja se ratkaisee myös puhelimen teot ja lisätietojen määrän |
| Ikkunat ja tilasanasto yhteisiä, ei suuntakohtaisia | Kullekin suunnalle oma ikkuna | Yksi akseli kerrallaan; ikkunoissa avoimet kysymykset on ratkaistu yhdellä ehdotuksella, jonka Jari voi hylätä |
| Agenttivaroitus ja tason valinta yhdessä vaiheessa | Kaksi vaihetta | Varoitus kertoo, mitä taso tarkoittaa; erillinen askel olisi pelkkä Jatka-painallus |
| Liitettävä osoite tarkistetaan heti, Yhdistä käytössä vasta kun kaikki täsmää, ei automaattista lähetystä | Lähetys liittämisestä | Ihminen näkee, mitä liitti; virheen nimeäminen on hyödyllisempää kuin hylätty lähetys |
| Pyydetty taso katkoviivapillerinä ilman lausetta | Lause kortilla; varoitusväri | Suunnitelma pyysi eroa ilman tekstikappaletta; selitys on Lisätiedoissa ja vihjeessä |
| Huomiomäärä vain Asetusten sivupalkissa | Tilivalikko, etusivun nauha | Pienin näkyvä muutos; laajempi on kysymys 3 |
| Palvelimen yhteydet (verkkohaku) erillisenä katkoviivaosiona sivun lopussa | Kortti muiden joukossa | Ne eivät ole henkilön yhteyksiä, eikä niitä voi katkaista täältä |
| Tunnistelomakkeessa luvataan varoitus 14 päivää ennen vanhenemista | 7 tai 30 päivää | GitLabin oletusvanheneminen on kuukausia; kaksi viikkoa riittää uusimiseen ilman jatkuvaa varoitusta |
| Puhelimessa suunnan 1 ensisijainen teko omalle rivilleen otsikon alle | Otsikossa | Otsikossa painike puristi nimen ja osoitteen kapeaksi |

### Tarkistukset

- `node design-system/prototypes/build-round.mjs rounds/2026-12-01-integraatiot-1`: rakentui.
- Kierroksen tiedostojen tyyppitarkistus `tsc --noEmit` web-hakemiston asetuksilla: ei virheitä.
- `check-round.mjs` (kolme suuntaa, vaalea ja tumma, 1440 ja 390, klikkauslistat kattavat yhdistämisen, pääsyn muutoksen, uudelleenkirjautumisen, liitetyn osoitteen virheet, laitekoodin, katkaisun ja listan tilat): 100 kuvaa, ei konsolivirheitä eikä vaakavieritystä.
- Englanti, käyttöönoton tiivis lista ja tumma teema katsottu erikseen kuvina.
- Katselmointi: oma tarkistus kuvista. Riippumatonta mallikatselmointia ei ajettu, koska muutos on vain prototyyppikierros eikä koske tuotantokoodia, sopimusta, istuntoja tai valtuusrajoja.
- Kuvat: `/var/tmp/agent-keep/integrations-unification/kierros-1/` (ei versionhallinnassa).

## Kierros 2

Prototyyppikierros `2026-12-01-integraatiot-2` rakentaa kierroksen 1 valitun
suunnan tuotannon tarkkuudella. Lähde on
`design-system/prototypes/rounds/2026-12-01-integraatiot-2/`, ja rakennettu sivu
`design-system/prototypes/dist/2026-12-01-integraatiot-2/offline.html` (ei
versionhallinnassa; rakennuskomento on kierroksen `NOTES.md`:ssä).

Sivulla on Jarin valinnat sellaisinaan: suunta Otsikossa (kirjautumisen tila
otsikossa nimen alla, palvelut aina näkyvissä, toiminnot ⋯-valikossa,
ensisijainen teko vain kun sitä tarvitaan), "Vaatii huomiota" -ryhmä listan
alussa (päättyneet ensin, sitten vanhenevat, sitten tuntematon ja estetty),
yksi Integraatiot-osio, piste tilivalikossa 14 päivää ennen vanhenemista,
pyydetyn tason katkoviivapilleri, ei toistettua agenttivaroitusta pääsyn
muutoksessa ja Kokeellinen-merkki listassa ja kortissa. Pinnat ovat samat
viisi samoilla kahdeksalla synteettisellä yhteydellä: kortti, yhdistämis- /
pääsyn muutos- / uudelleenkirjautumisikkuna kolmella kirjautumistavalla
(liitettävä osoite, laitekoodi, lomake), kortin jokainen kirjautumisen tila
sekä agentin vastaus keskustelussa ja tilivalikon piste, listan tilat
(kahdeksan, kolme, ensimmäinen käynti, käyttöönotto) ja katkaisu neljällä
lopputuloksella. Kortin toiminnot avaavat ikkunat oikeina modaaleina.
Tuotannon osat: `ControlButton`, `ControlMenuItem`, `Menu` (pudotus ja
alalaatikko), `TextField`, `AccountIdentity`, keskustelun komponentit,
Asetusten kehys ja nykyiset tokenit. Suomi ja englanti, vaalea ja tumma,
1440 ja 390.

**Valitsin vaihtaa vain yhden avoimen yksityiskohdan: miten kortin toiminnot
avautuvat puhelimessa.** Työpöytä on kaikissa sama; "Puhelimessa"-osio
näyttää 390 px:n kehyksessä valitun tavan auki, joten ero näkyy myös
työpöydällä.

1. **Valikko**: sama ⋯-pudotusvalikko kuin työpöydällä.
2. **Alalaatikko**: ⋯ avaa alalaatikon (tuotannon tilivalikon tapa
   puhelimessa), jonka otsikossa ovat yhteys ja sen tila ja jonka jokaisella
   toiminnolla on selite.
3. **Alarivi**: ei ⋯-valikkoa; Tarkista, Muuta pääsyä ja Katkaise ovat
   kortin alarivillä aina näkyvissä.

**Suositus: 2 (Alalaatikko).** Se on tuotannossa jo puhelimen tapa
tilivalikolle, joten käyttäjä tuntee sen, ja se on ainoa, joka kertoo
toiminnon seurauksen ennen painamista ("Näyttää tallennetun tilan;
tarkistus aloittaisi kirjautumisen", "Poistaa tunnisteen täältä") ja
näyttää, minkä yhteyden toimintoja ollaan tekemässä. Valikko on halvin ja
yhtenäisin, mutta pudotusvalikko peittää puhelimessa kortin, jota se
koskee. Alarivi lisää kahdeksaan korttiin kaksi riviä painikkeita ja tuo
Katkaise-painikkeen aina näkyviin, mikä rikkoo kierroksen 1 perustelun
(yksi ensisijainen teko kerrallaan).

Näkymä olettaa hostilta samat suunnitelman §2:n tiedot kuin kierros 1:
yhteyskohtainen `sign_in` syineen ja päättymisaikoineen, `observed:
stored|live`, palvelukohtainen `reach`, tason `enforced_by`,
läpinäkymätön yhteystunniste ja tieto siitä, päättikö katkaisu luvan
palveluntarjoajalla. Lisäksi tilivalikon piste tarvitsee kevyen yhteenvedon
huomiota vaativista yhteyksistä sovelluksen tasolla, ei vain Asetuksissa.

### Suuntien ero näkyviin (korjaus 2.12.2026)

Jari ei nähnyt eroa suuntien Valikko, Alalaatikko ja Alarivi välillä. Ne
eroavat vain alle 600 px:n leveydellä, oletusnäkymä on työpöytä, ja ainoa
puhelimen kehys oli sivulla vasta pitkän listan alla ja näytti vain
valitsimen suunnan.

Sivu alkaa nyt osiolla "Suuntien ero rinnakkain": kolme 390 px:n puhelimen
kehystä vierekkäin, yksi kutakin suuntaa kohti, samalla IPRally-kortilla
toiminnot auki, ja jokaisen yllä yksi rivi siitä, mikä eroaa. Valitsimen
suunta on korostettu kehyksellä ja merkinnällä "Valitsimessa nyt". Kapeassa
ikkunassa kehykset kapenevat 320 px:ään ja menevät sitten allekkain. Entinen
yhden suunnan "Puhelimessa"-osio on korvattu tällä; muu sivu on ennallaan,
ja valitsin vaihtaa edelleen listan elävän käytöksen puhelinleveydellä.

Kehykset ovat kuvia avoimesta tilasta, eivät käytettäviä. `check-round.mjs`
odottaa nyt, että kaikki kolme avointa pintaa (pudotusvalikko, alalaatikko,
alarivi) ovat sivulla jokaisessa suunnassa, teemassa ja leveydessä: 140
kuvaa, ei konsolivirheitä, verkkopyyntöjä eikä vaakavieritystä. Kuvat
oletusnäkymästä: `/var/tmp/agent-keep/integrations-unification/kierros-2-vertailu/`.

### Kysymykset Jarille

1. Mikä tapa puhelimeen: Valikko, Alalaatikko vai Alarivi? (Suositus 2.)
2. Tilivalikon piste: täytetty punainen kun kirjautuminen on päättynyt,
   ontto punainen rengas kun vain vanhenee, ja valikon ensimmäinen rivi
   "Integraatiot" kertoo mikä ja vie listalle. Riittääkö tämä ero, vai
   näkyykö vanheneva vain valikossa ilman pistettä?
3. Kun uudelleenkirjautuminen onnistuu, ikkuna sanoo, ettei odottamaan
   jäänyt keskustelu jatku itsestään. Jätetäänkö näin, vai pitäisikö
   agentin keskusteluun tulla rivi "IPRally on taas käytössä"? (Jälkimmäinen
   on uusi tapahtuma daemonilta keskusteluun, ei pelkkä käyttöliittymä.)
4. Puhelimessa taso näkyy omalla rivillään otsikon alla (kierros 1 piilotti
   sen). Käykö?

### Päätökset myöhempään tarkasteluun (kierros 2)

| Mitä | Vaihtoehdot | Miksi tämä |
| --- | --- | --- |
| Valitsimen yksityiskohdaksi puhelimen toiminnot | Tilivalikon pisteen ulkoasu; huomioryhmän järjestys | Kortin ja listan muut asiat Jari jo päätti; puhelimen ⋯ on kierroksen 1 jäljelle jättämä avoin kohta, ja tuotannossa on jo kaksi tapaa (pudotus ja alalaatikko) |
| Huomioryhmän järjestys: päättynyt, vanheneva, tuntematon, estetty | Yhdistämisjärjestys | Ensin se, mikä on jo rikki, sitten se, mikä rikkoutuu; estetty ei vaadi käyttäjältä tekoa |
| Muiden ryhmän otsikko "Muut yhteydet" kun huomioryhmä on, muuten "Yhdistetyt" | "Toimivat" | Atlassianin "Uusiutuu" ja tallennettu tieto eivät ole todistetusti toimivia |
| Tilivalikkoon oma "Integraatiot"-rivi vain kun jokin vaatii huomiota | Piste Asetukset-rivillä | Rivi kertoo syyn ja vie suoraan listalle; pelkkä piste Asetuksissa vaatisi vielä yhden haun |
| Pisteen kaksi muotoa (täytetty / rengas) | Kaksi väriä; yksi piste | Tokeneissa ei ole varoitusväriä, eikä tieto saa olla vain värissä; muoto erottaa myös värisokealle |
| Uusittu kirjautuminen ei jatka odottavaa keskustelua | Automaattinen jatko | Agentti lupasi keskustelussa, ettei aloita kirjautumista itse; jatko olisi uusi daemon-tapahtuma (kysymys 3) |
| Tunnisteen ja salasanan uusimislomake kysyy vain uuden salaisuuden | Koko lomake uudelleen | Palvelin, osoite ja Git-apuri eivät muutu; vähemmän kenttiä, vähemmän virheitä |
| Kortin toiminnot avaavat oikean modaalin, osioissa sama ikkuna sivulla | Vain sivulla kuten kierros 1 | Tuotannon tarkkuus vaatii oikean päällekkäisyyden ja sulkemisen; sivulla oleva versio pitää vaiheet läpikäytävinä |
| Suuntien vertailu sivun alussa kolmena puhelimen kehyksenä, entinen yhden suunnan puhelinosio pois (korjaus 2.12.) | Vertailu listan alle; valitsimen suunnan kehys erikseen; vain avoin kortti ilman muuta ruutua | Ero pitää nähdä oletusnäkymässä vierittämättä; kolme kehystä kattaa entisen osion, ja koko ruutu näyttää myös, että Alarivi toistuu jokaisella kortilla |
| Vertailun kehykset 620 px korkeita ja yli 1280 px:n ikkunassa näyttämöä leveämmällä (korjaus 2.12.) | Koko puhelimen korkeus; kehykset 345 px leveinä näyttämön sisällä | Avoin pinta mahtuu 900 px:n ikkunaan, ja kehys on luvatut 390 px |

### Tarkistukset

- `node design-system/prototypes/build-round.mjs rounds/2026-12-01-integraatiot-2`: rakentui.
- Kierroksen tiedostojen tyyppitarkistus `tsc --noEmit` web-hakemiston asetuksilla: ei virheitä kierroksen omissa tiedostoissa (vain jaetun `lib/view-theme.js`:n puuttuva tyyppimäärittely, kuten aiemmin).
- `check-round.mjs` (kolme suuntaa, vaalea ja tumma, 1440 ja 390; klikkauslistat kattavat ⋯-valikon ja alalaatikon, uudelleenkirjautumisen modaalina liitetyllä osoitteella ja tunnistelomakkeella, tilivalikon pisteen ja sen rivin, laitekoodin, pääsyn muutoksen, liitetyn osoitteen virheen, kaikki listan tilat ja katkaisun neljä lopputulosta): 140 kuvaa, ei konsolivirheitä, verkkopyyntöjä eikä vaakavieritystä.
- Englanti puhelinleveydellä, tumma alalaatikko ja osioiden kuvat katsottu erikseen.
- Katselmointi: oma tarkistus kuvista. Riippumatonta mallikatselmointia ei ajettu, koska muutos on vain prototyyppikierros eikä koske tuotantokoodia, sopimusta, istuntoja tai valtuusrajoja.
- Kuvat: `/var/tmp/agent-keep/integrations-unification/kierros-2/` (ei versionhallinnassa).

## Kierros 3

Prototyyppikierros `2026-12-21-integraatiot-3`. Lähde on
`design-system/prototypes/rounds/2026-12-21-integraatiot-3/`, ja rakennettu sivu
`design-system/prototypes/dist/2026-12-21-integraatiot-3/offline.html` (ei
versionhallinnassa; rakennuskomento on kierroksen `NOTES.md`:ssä, jossa on myös
suuntien taulukko hintoineen).

Kierrosten 1–2 valinnat pysyvät ennallaan, myös Valikko puhelimessa. Kierros
piirtää sen, mitä kierros 2 jätti auki: miten päättynyt kirjautuminen
kohdataan Asetusten ulkopuolella ja miten odottava keskustelu jatkuu
uusimisen jälkeen (kierroksen 2 kysymykset 2 ja 3). **Akseli: kuinka lähellä
keskustelua kirjautuminen uusitaan.** Sivu alkaa Polku-osiolla, jossa on
neljä kehystä valitsimen suunnassa: agentin vastaus, tilivalikko,
uusimisikkunan loppu ja keskustelu sen jälkeen. Ero näkyy siis heti
avattaessa. Alla ovat kierroksen 2 pinnat valitussa muodossa.

1. **Asetuksissa**: vastauksen linkki vie kortille, uusiminen tehdään siellä,
   eikä keskusteluun palaa mitään. Tilivalikossa on yksi täytetty piste sekä
   päättyneestä että vanhenevasta.
2. **Paluulinkki**: linkki muistaa keskustelun. Kortilla on rivi *Odottaa
   tätä yhteyttä*, ja ikkuna päättyy painikkeisiin *Jää tähän* ja *Palaa ja
   jatka*. Jälkimmäinen lähettää ihmisen nimissä tavallisen viestin.
   Tilivalikossa piste on täytetty päättyneestä ja rengas vanhenevasta.
   Toteutus olisi vain selaimessa.
3. **Keskustelussa**: Habitat merkitsee epäonnistuneen kutsun keskusteluun
   (`Callout`, *Kirjaudu uudelleen*), ja ikkuna avautuu keskustelun päälle.
   Uusimisen jälkeen merkinnän tilalle tulee *IPRally on taas käytössä* ja
   painike *Jatka hakua*. Piste näkyy vain päättyneestä. Tämä vaatii uuden
   keskustelutapahtuman daemonilta, eli se on sopimusmuutos.

**Suositus: 2 (Paluulinkki).** Se korjaa kierroksen 2 aukon, eli
odottavaa keskustelua ei voinut jatkaa painamalla, ilman uutta
host-tapahtumaa. Suunta 3 on paras silloin, kun kirjautuminen päättyy
kesken työn, mutta se tarvitsee tiedon epäonnistumisen syystä, ja
suunnitelman vaihe 4 vasta yleistää sen. Siihen kannattaa palata vaiheen 4
jälkeen. Suunnan 1 yhteinen piste ei erota rikkinäistä vanhenevasta.

### Kysymykset Jarille

1. Mikä suunta? (Suositus 2.)
2. Jos 2: riittääkö, että odottava keskustelu tunnetaan vain vastauksen
   linkistä tultaessa, vai pitäisikö se tuntea myös sivupalkin kautta
   tultaessa? Jälkimmäinen on host-tieto.
3. Lähettääkö *Palaa ja jatka* valmiin viestin, kuten kierros piirtää,
   vai viekö se viestin keskustelun kenttään lähetettäväksi?
4. Kierroksen 2 kysymys 4 on yhä auki: puhelimessa taso on omalla rivillään
   otsikon alla. Käykö?

### Päätökset myöhempään tarkasteluun (kierros 3)

| Mitä | Vaihtoehdot | Miksi tämä |
| --- | --- | --- |
| Kierros 3 rakentuu valitun suunnan päälle eikä piirrä viittä pintaa alusta | Uusi kierros 1 alusta, kuten workerin brief sanoi | Vanhempi päätti näin (taskfleet-kysymys): Jarin valinnat kierroksilta 1–2 pysyvät, ja piirretään vain auki jäänyt |
| Pisteen muoto ja keskustelun paluu samalla akselilla | Kaksi erillistä valitsinta | Molemmat vastaavat samaan kysymykseen, eli missä päättynyt kirjautuminen kohdataan. Erillisinä ne antaisivat yhdistelmiä, joissa piste ja keskustelu kertovat eri tarinaa |
| Polku-osio sivun alkuun neljänä kehyksenä valitsimen suunnassa | Kolme suuntaa rinnakkain kuten kierroksen 2 korjaus | Ero on nyt työpöydällä, joten valitsimen vaihto muuttaa näkyvän sivun; rinnakkain neljä kehystä × kolme suuntaa ei mahtuisi |
| Tason oma rivi puhelimessa pidetään ennallaan | Oma suunta sille | Se ei kuulu akseliin; kysymys siirtyy sellaisenaan |
| Organisaatio Example Studio Oy (kierroksilla 1–2 toinen synteettinen nimi) | Entinen nimi | Workerin brief pyysi Example Studio -dataa |

### Tarkistukset

- `node design-system/prototypes/build-round.mjs rounds/2026-12-21-integraatiot-3`: rakentui.
- Kierroksen tiedostojen tyyppitarkistus `tsc --noEmit` web-hakemiston asetuksilla (moduulipolut ohjattu `web/node_modules`iin): ei virheitä kierroksen omissa tiedostoissa. Ainoa virhe on jaetun `lib/view-theme.js`:n puuttuva tyyppimäärittely, kuten aiemmin.
- `check-round.mjs` (kolme suuntaa, vaalea ja tumma, 1440 ja 390). Klikkauslistat kattavat jokaisen suunnan polun: vastauksen linkin tai keskustelun painikkeen, uusimisen liitetyllä osoitteella modaalissa, ikkunan lopun, paluun tai *Jatka hakua* -painikkeen, odottavan keskustelun rivin, tilivalikon tilat, tunnistelomakkeen ja katkaisun. Tulos: 132 kuvaa, ei konsolivirheitä, verkkopyyntöjä eikä vaakavieritystä.
- Englanti työpöytäleveydellä katsottu erikseen kaikissa kolmessa suunnassa; konsoli puhdas.
- Katselmointi: oma tarkistus kuvista. Riippumatonta mallikatselmointia ei ajettu, koska muutos on vain prototyyppikierros eikä koske tuotantokoodia, sopimusta, istuntoja tai valtuusrajoja.
- Kuvat (laitteen skaalaus 2): `/var/tmp/agent-keep/integrations-unification/kierros-3/`, kustakin suunnasta, teemasta ja leveydestä avausnäkymä ja Polku-osio (ei versionhallinnassa).

## Vaihe 2

Toteutus on valmis worker-haarassa, mutta **ei yhdistetty**: laajempi daemonin
race-tarkistus epäonnistui jäljempänä nimetyissä, muuttamattomissa testeissä.
Issue jää avoimeksi ja `preparation` ennalleen.

Atlassian, Trello ja IPRally ovat yhden `remoteMCP`-tyypin kuvauksia.
Yksi järjestetty taulukko tuottaa katalogin tuotantorekisteröinnin,
palvelukorttien järjestyksen, Pi-MCP-haun (ja sen kautta nimitarkistuksen)
sekä taidon tietolajit ja niiden kuvausfraasit. Palvelukohtaiset kopiot ja
myönnettyjen oikeuksien tulkinta säilyvät. Uusi etä-MCP tarvitsee tässä
kerroksessa yhden taulukkoalkion ja oman kopionsa, ei uusia rekisteröintilistoja.
Sopimuksen enumit ja selaintekstit kuuluvat edelleen myöhempiin vaiheisiin.

Ei muutoksia sopimukseen, istuntoihin, natiiveihin tunnistetiedostoihin,
kirjautumiskuljetukseen, käyttöliittymään tai agenttitekstin sanamuotoihin.
Vaiheen 3 lyhyttä indeksiä ja yhteyskohtaisia viitetiedostoja ei tehty.

### Todisteet ja katselmointi

- `8c6a20af0` tallensi vertailut **ennen** tuotantokoodin muutosta:
  katalogin tyhjä lista, kytkettyjen palvelujen vastaukset kullakin tasolla,
  palvelu- ja tuotantojärjestys, Pi:n kirjoitetut MCP-asetukset sekä kunkin
  etäpalvelun ja koko personal-data-taidon teksti. Katalogin testikello on
  kiinteä. Vertailut luotiin alkuperäisellä koodilla ja ajettiin uudelleen
  ilman päivityslippua ennen refaktorointia.
- `b4aba5a9e` on tarkistettu toteutus. Vertailutiedostoja ei muutettu.
  Rekisteröintitesti tarkistaa myös valinnaiset rajapinnat ja nimialueet;
  synteettisen uuden alkion testi osoittaa, että tuotantorekisteröinti,
  järjestys, nimitarkistus ja taidon kuvaus johdetaan siitä.
- `umask 077; timeout 240 ./scripts/test-focused.sh --area go --go-package ./internal/daemon/integrations`:
  läpi race-tarkistuksella (59.330 s). Hakemistossa ei ole muita Go-paketteja;
  runner ei hyväksy `...`-päätettä, joten käytettiin paketin tarkkaa nimeä.
- `timeout 120 ./scripts/test-focused.sh --area contracts`: läpi,
  generoidut sopimukset ennallaan; 115 skeemaa, 192 fixtureä, 45 skenaariota.
- Daemonin koko paketti samalla runnerilla: ensimmäinen ajo katkesi
  asetettuun 360 sekunnin ulkoiseen aikarajaan. Kaksi 1000 sekunnin rajalla
  loppuun ajettua yritystä epäonnistuivat (444.037 s ja 545.423 s).
  Molemmat havaitsivat aiemmin kirjatun @schedule-gate-test-race-ongelman
  (`TestScheduleAgentCommandsGateAndLimits`); jälkimmäinen myös sen jo
  kirjatun vaikutuksen `TestAgentSiteUntrustedFileIsUnavailable`-testiin.
  Jälkimmäisessä `TestArchiveCancelsWakesUndoRestoresLaterRestoreTells`
  aikakatkaisi odotuksen `archived Pi stopped`. Tämä erillinen havainto on
  kirjattu ilman kaistaa issueen @archive-wake-stop-test-timeout.
- Arkistointitesti erikseen:
  `GOFLAGS='-run=^TestArchiveCancelsWakesUndoRestoresLaterRestoreTells$' timeout 180 ./scripts/test-focused.sh --area go --go-package ./internal/daemon`:
  läpi (1.185 s). Tämä ei muuta koko paketin epäonnistumista onnistumiseksi.
  Erillistä main-checkoutin toistoa ei ajettu.
- Oma lähdekoodiin perustuva katselmointi: siirretyt kuvaukset, metodien
  delegointi, valinnaiset rajapinnat, nimitarkistus, järjestys ja tekstien
  tavut tarkistettu. Riippumatonta mallikatselmointia ei ajettu: muutos ei
  koske istuntoja, sopimusta, daemonin tilan omistusta tai valtuusrajaa;
  ennakkolukitut vertailut ja vanhat elinkaaritestit kattavat johdetut listat.
- Selainspesifikaatioita ei muutettu eikä ajettu; käyttöliittymä ei muutu.
  Oikean palveluntarjoajan kirjautumista, asennusta tai koko clean gatea ei
  ajettu eikä väitetä todennetuksi.

Dokumentaatiotarkistukset `python3 scripts/validate-project-view.py`,
`issuectl doctor --json` ja `git diff --check`: läpi.

Ajolokit: `/var/tmp/agent-keep/integrations-unification-step2/` (ei gitissä).

### Decisions for later review

| What | Alternatives | Why this |
| --- | --- | --- |
| Yksi järjestetty remote-MCP-taulukko; muut palvelut jäävät nykyisille paikoilleen | Koko katalogin yleistäminen samalla | Rajattu vaihe säilyttää sekä korttien että tuotantokatalogin erilaiset nykyjärjestykset ilman muiden integraatioiden muutosta |
| Yhteinen valinnainen `remoteMCPLevels`-sovitin vain kirjoitustason kuvaaville alkioille | Kaikki toteuttaisivat `LevelEntry`-rajapinnan ja palauttaisivat tarvittaessa tyhjän listan | Rajapinnan olemassaolo vaikuttaa pyyntöjen hylkäyskoodiin; IPRallyn sopimusvastauksia ei saa muuttaa |
| Nykyiset oikeustulkinnat ja kopion muodostimet säilyvät kuvauksen funktioina | Uusi deklaratiivinen oikeussääntökieli tai agenttitekstipohja nyt | Niiden muuttaminen ei ole listojen yhdistämistä; teksti ja natiivilukujen ajoitus pysyvät samoina, vaihe 3 omistaa tekstirakenteen |
| Taidon tietolajien järjestys ja kuvausfraasit johdetaan, mutta kiinteä käyttötilanteiden lause säilyy | Uudistaa koko kuvauslause samalla | Toimeksianto vaatii tavuntarkan tekstin; lauseen uudistaminen kuuluu vaiheeseen 3 |
| Työ säilytetään ilman mergeä daemon-paketin epäonnistuttua | Ohittaa tunnetut testiviat tai korjata istuntokoodia tässä työssä | Epäonnistunutta vaadittua tarkistusta ei ilmoiteta onnistumiseksi; istuntotestien korjaus ei kuulu tähän refaktorointiin |

Vanhemman päätöstä ei kysytty eikä saatu; aikarajalla otettuja päätöksiä ei ollut.

Kapellimestari yhdisti työn 1.12.2026 (`run salvage`): daemon-paketin epäonnistumiset ovat koskemattomassa koodissa ja jo seurannassa (`schedule-gate-test-race`, `archive-wake-stop-test-timeout`), mikä ei projektin käytännön mukaan estä yhdistämistä.
