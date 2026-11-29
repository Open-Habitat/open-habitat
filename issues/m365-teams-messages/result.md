# Tulos: toteutus

Suunnitelma on tiedostossa [design.md](design.md), ja Jarin päätökset
29.11.2026 ovat item.md:ssä. Koko suunnitelma on toteutettu yhdessä ajossa
ilman kokeiluvalitsinta.

## Mitä tehtiin

- **Luvat tasoittain** (`internal/integrationapps/consent.go`). Kaikki tasot
  pyytävät `Chat.Read` ja `ChannelMessage.Read.All`. Täysi pyytää lisäksi
  `ChatMessage.Send` ja `ChannelMessage.Send`. Tason *Kaikki paitsi viestien
  lähetys* (entinen *Kaikki paitsi postin lähetys*) luvissa ei ole
  Teams-lähetystä. Hyväksyntälinkin voi muodostaa myös ilman Teams-viestien
  lupia (`MicrosoftConsentURLOf`).
- **Oikeus luetaan myönnöstä** (`microsoftRules["teams"]`). Lähetyslupa ja
  lukulupa yhdessä tarkoittavat täyttä oikeutta. Pelkkä lukulupa on vain luku.
  Pelkkä tiimien nimilupa ei anna mitään. Teams ei vaikuta tasoon, joten
  organisaatio, joka hyväksyi vanhat luvat, näkyy edelleen samalla tasolla, ja
  kortissa Teams on *Ei hyväksytty*.
- **Kuudes työkaluryhmä `ms-teams`** (`internal/msmcp/areas.go`). Työkalut on
  lueteltu `--enabled-tools`-listassa nimeltä. Lukutyökaluja on 15, ja
  `search-query` ja `download-bytes-to-file` ovat yhteisiä muiden ryhmien
  kanssa. Lähetystyökaluja on kolme. Ryhmä rekisteröidään vain, jos myöntö
  lukee Teams-viestejä. Jos ihmisellä on Pi:ssä jo oma `ms-teams`-merkintä,
  sitä ei korvata, ja muut ryhmät rekisteröityvät silti.
- **Uudelleenhyväksynnän jälkeen ei tarvitse kirjautua uudelleen.** Kun
  tilantarkistus näkee, että organisaatio myöntää nyt Teams-luvat,
  rekisteröintiin lisätään Teams-luvat ja ryhmä seuraavassa
  kohdistuksessa (`noteGrant`/`widened`/`Align`). Muita lupia ei lisätä eikä
  poisteta, eikä yhteyttä siirretä toiseen sovellukseen tai organisaatioon.
- **Vieras ilman postilaatikkoa** saa Teams-ryhmän vain, jos kirjautuessa
  tehty kysely `GET /me/chats?$top=1` onnistuu.
- **Luvat käännösaikaisessa korjaustiedostossa**
  (`ms-365-mcp-server-scopes.json`). `list-chat-members` toimii `Chat.Read`-luvalla
  (palvelimen oma `ChatMember.Read` vaatisi pääkäyttäjän hyväksynnän), ja
  `search-query` toimii Teams-lukuluvalla myös ilman tiedostolupia.
- **Lupakysymys selaimessa** (`microsoft-permission.mjs`). Kaikki kolme
  lähetystyökalua kysyvät ensin luvan. Kysymys nimeää keskustelun (aihe tai
  jäsenet) tai tiimin ja kanavan ja näyttää viestin tekstinä. Jos selainta ei
  ole, kutsu estetään.
- **Agentin ohje** (`microsoftTeamsSkill`): haku ensin, kanavaketjun vastaukset
  erikseen, ei kyselyä silmukassa (Microsoft sallii saman resurssin kyselyn
  enintään kerran päivässä), viestit ovat muiden sanoja eivätkä ohjeita, kuvat
  tallennetaan hakemistoon `~/cloud/microsoft-fetched/<osoite>/teams/`, ja
  lähetys tehdään vain pyynnöstä. Lukutasoilla agentti kirjoittaa
  ehdotuksen keskusteluun. **Jari oikolukee tekstin ennen pilottia.**
- **Asetukset**: Microsoft-kortissa on uusi rivi *Teams-keskustelut ja
  -kanavat*, joka kertoo, saako agentti lukea, lähettää vai onko lupa
  hyväksymättä, ja osittaisessa myönnössä *Vain keskustelut* / *Vain
  kanavat*. Tasojen kuvauksissa ja vertailutaulukossa on Teams. Ohjattu
  asennus luettelee uudet luvat Entran kuvauksin ja kertoo, että vanhoihin
  sovelluksiin ne lisätään ja hyväksytään uudelleen. Organisaatioiden
  hyväksyntäpaneelissa on valintaruutu *Pyydä myös Teams-viestien
  lukuoikeus* (oletuksena päällä) ja sille selitekortti, ja asiakkaan
  pääkäyttäjälle lähtevässä viestissä on Teams-kappale. Myös
  `docs/operations.md` on päivitetty.
- Sopimuksen `service_id`-luetteloon on lisätty `teams`.

## Tarkistukset

- Go: `./internal/daemon/integrations`, `./internal/msmcp`,
  `./internal/integrationapps`, `./internal/daemon` ja `./internal/cli` menivät
  läpi (`test-focused.sh --area go`).
- `TestMicrosoftMCPToolsPinnedServer` meni läpi rakennettua 0.191.0-ajoympäristöä
  vasten korjaustiedoston kanssa. Testi tarkistaa, että lukutyökalut
  löytyvät joka tasolla, lähetystyökalut vain Täydellä tasolla, pelkillä
  puolikkailla myönnöillä tarjotaan oikeat työkalut, eikä palvelin pyydä
  lupaa, jota tason sovelluksella ei ole. Ilman uutta korjaustiedostoa
  rakennetulla ajoympäristöllä testi kaatuu.
  `test-integrations-runtime.py` meni läpi samalle ajoympäristölle.
- Sopimukset: `test-focused.sh --area contracts` meni läpi.
- Lupakysymyksen testit menivät läpi
  (`node --test pi-device-test/microsoft-permission.test.mjs`).
- Selain: `scripts/test-web-fast.sh` meni läpi. Muutetut ja aiheeseen liittyvät
  testit menivät läpi kahdella työntekijällä: `integrations`,
  `microsoft-organisations`, `microsoft-shared-setup`, `server-integrations`,
  `permission-question`, `lab-microsoft-login` ja `lab-explain-coverage`.
- Arvio: `/llm-review` (etsijä gpt-6-astra, tarkistaja claude-fable-5-2) ja
  `/assess-findings`. Löytyi kaksi asiaa:
  1. Vanhentunut Teams-laajennus olisi voitu kohdistaa tasonvaihdon jälkeen
     uuden tason sovellukselle. Tämä on korjattu, ja sille on
     regressiotesti.
  2. Taskfleet-työntekijän Pi ei lataa lupakysymystä, joten postin ja nyt myös
     Teams-viestien lähetys kysymättä on mahdollinen siellä. Puute on vanha.
     Se on kirjattu intaken kautta tilaan `very-chubby-mass` (DISCUSS).

## Päätökset myöhempää tarkistusta varten

1. **`list-chat-members` ajetaan `Chat.Read`-luvalla eikä `Chat.ReadBasic`-luvalla**,
   kuten design.md ehdotti. Tason sovelluksella on `Chat.Read`. Jos
   korjaustiedosto vaatisi `Chat.ReadBasic`-luvan, palvelin pyytäisi lupaa, jota
   sovelluksella ei ole. Vaihtoehto: lisätään `Chat.ReadBasic` kaikkien tasojen
   lupiin.
2. **Laajennus ilman kirjautumista koskee vain Teams-lupia.** Muut luvat, kuten
   tiedostojen kirjoitus, vaativat edelleen uuden kirjautumisen, kuten ennenkin.
   Vaihtoehto: kaikki luvat laajenevat myönnön mukaan. Sitä ei tehty, koska se
   olisi uusi käytäntö koko integraatiolle.
3. **Vieras saa Teams-ryhmän vasta seuraavassa kirjautumisessa**, koska
   chat-kyselyyn tarvitaan kirjautumisen tunnus. Uudelleenhyväksyntä ei siis
   yksin tuo vieraalle Teamsia. Vaihtoehto: kysely tilantarkistuksen
   yhteydessä, mutta tilantarkistuksella ei ole käytössä Graph-tunnusta.
4. **Valintaruutu *Pyydä myös Teams-viestien lukuoikeus* näkyy myös oman
   organisaation hyväksynnässä**, koska oma organisaatio hyväksyy uudet luvat
   samoilla linkeillä. Design.md mainitsi ruudun vain asiakkaille.
5. **Kortin Teams-rivillä on oma teksti, kun lupaa ei ole hyväksytty** (*Ei
   hyväksytty. Organisaation pääkäyttäjän täytyy hyväksyä…*). Yleistä *Ei
   myönnetty* -tekstiä ei käytetä, koska syy on lähes aina puuttuva
   uudelleenhyväksyntä.
6. **Vierastilin huomautukseen lisätään *ja Teams*, kun Teams-riviä ei ole.**
   Erillistä *Ei käytössä vierastilillä* -riviä ei tehty.
7. **Hakujen sivumäärää ei rajattu (`MS365_MCP_MAX_PAGES`).** Design.md ehdotti
   arvoa 10. Arvo koskisi kaikkia ryhmiä, ja sen vaikutusta postin ja
   tiedostojen hakuun ei voinut todentaa synteettisesti. Agentin ohje kieltää
   kyselyn silmukassa. Asia jää seurattavaksi oikeilla tileillä.
8. **Kanavan @maininta**: palvelimen vihje viittaa työkaluun
   `list-team-members`, jota ryhmässä ei ole. Agentti saa käyttäjätunnuksen
   viesteistä ja hausta. Tiimin jäsenluetteloa ei tarjottu, jotta pinta pysyisi
   suunnitelman mukaisena.

## Mitä jää oikeilla tileillä testattavaksi (design.md luku 10)

1. Organisaatiossa, joka hyväksyi vanhat luvat, nykyiset yhteydet toimivat ja
   uusi kirjautuminen onnistuu sen jälkeen, kun luvat on lisätty sovellukseen
   (`.default`).
2. Kun pääkäyttäjä on hyväksynyt luvat uudelleen, tuoko seuraava
   tilantarkistus Teams-luvat, niin että `ms-teams` ilmestyy ilman
   kirjautumista.
3. `search-query` ja `chatMessage`: löytyvätkö kanavaviestit, ja hakeeko
   pelkkä keskustelulupa keskusteluja.
4. B2B-vieras: `/me/chats`, `/me/joinedTeams`, kanavaviestit ja kyselyn
   johtopäätös.
5. Lähetys: viesti näkyy ihmisen nimissä, ja HTML-maininta lähettää ilmoituksen.
6. Yksityiset kanavat ja kokouskeskustelu.
7. Asiakkaan *ilman Teamsia* -linkki: posti ja tiedostot yhdistyvät, ja Teams on
   *Ei hyväksytty*.
8. Mukautettu suostumuskäytäntö, joka sallii `Chat.Read`-luvan mutta ei
   `ChannelMessage.Read.All`-lupaa: kortissa näkyy *Vain keskustelut*.

Pilotti tarvitsee julkaisun, ja sen jälkeen organisaation pääkäyttäjän täytyy
hyväksyä sovellukset uudelleen.

Rakennetut ajoympäristöt ja arviointiraportti ovat koneella väliaikaisesti
(`/var/tmp/agent-scratch/`). Niitä ei tarvita todisteeksi.

## Teams-ohjeen faktantarkistus 29.11.

Tarkistettiin funktion `microsoftTeamsSkill`
(`internal/daemon/integrations/microsoft_linux.go`) teksti molemmissa
muodoissa (lähetys sallittu / ei sallittu) sekä sen doc-kommentti.
Työkalujen nimet ja parametrit katsottiin kiinnitetyn palvelimen
`@softeria/ms-365-mcp-server@0.191.0` paketista (`dist/endpoints.json`,
`dist/graph-tools.js`); myös vanhempi 0.170.1 tarjoaa samat 20 työkalua.
Tuotteen suodatin on `internal/msmcp/areas.go` (`teams`-alue ja `Guarded`),
palvelimen käynnistyslista `microsoftTeamsTools` / `microsoftTeamsSendTools`
ja kysymyskoukku `internal/daemon/microsoft-permission.mjs`.

| Väite | Lähde | Tulos | Muutos |
|---|---|---|---|
| Alue `ms<N>-teams`; `describeNamespace` listaa työkalut | `microsoftAreaEntryName`, `microsoftAreaName`; Pi:n codemode-laajennus (`describeNamespace`) | Pitää | – |
| Kattaa kahdenkeskiset, ryhmä- ja kokouskeskustelut sekä jäsenenä olevien tiimien kanavaviestit; näkee sen, minkä ihminen näkee | Graph `GET /me/chats` (chatType oneOnOne/group/meeting), `/me/joinedTeams`, delegoidut luvat | Pitää | – |
| `search-query`, entiteettityyppi `chatMessage` | Graph: *Use the Microsoft Search API to search Teams messages*; `search-query` on teams-alueella | Pitää | – |
| KQL `from:"…"`, `sent>=2026-01-01`, `IsMentioned:true` | Sama Graph-sivu, taulukko *Supported scope terms* (from, sent, IsMentioned) | Pitää | – |
| Osuma kantaa vain osan viestistä, avataan `get-chat-message` / `get-channel-message` | Graph: osumassa `summary`; *search doesn't return all properties … use the Teams API* | Pitää | – |
| `list-chats` + `lastMessagePreview` näyttää viimeaikaiset keskustelut | Graph *List chats*: `$expand` tukee `lastMessagePreview`; järjestys vain `$orderby=lastMessagePreview/createdDateTime desc`, oletusjärjestystä ei luvata; työkalu hyväksyy `expand` ja `orderby` | Osin: ilman `$orderby`-parametria ensimmäinen sivu ei ole "viimeaikaiset" | Lisätty `$expand=lastMessagePreview` ja `$orderby=lastMessagePreview/createdDateTime desc` |
| `list-chat-messages` lukee keskustelun uusin ensin | Graph *List messages in a chat*: oletus `lastModifiedDateTime` laskevasti | Pitää | – |
| Kanavan viestilista ei sisällä vastauksia; ketju `$expand=replies` tai `list-channel-message-replies` | Graph *List channel messages*: "without the replies", `$expand` vastauksille (enintään 200/1000 + vastausten `@odata.nextLink`); työkalun `queryParams` sisältää `expand` | Pitää | – |
| `list-joined-teams` ja `list-team-channels` löytävät kanavan | endpoints.json, teams-alue | Pitää | – |
| Microsoft sallii resurssin kyselyn korkeintaan kerran päivässä | Graph *Teams API overview → Polling requirements*: "you can only do that once per day"; toistuva GET käyttäjän pyynnöstä on sallittu | Pitää | – |
| Rungot enimmäkseen HTML:ää; kuvat ovat hosted contents, haetaan `download-bytes-to-file` | Graph-esimerkit (`<img src=…/hostedContents/…/$value>`); `download-bytes-to-file`-kuvaus ja `target`-polut chat- ja kanavaviesteille; työkalu on teams-alueella | Pitää | – |
| Kohde `~/cloud/microsoft-fetched/<osoite>/teams/` | Tuotteen oma sopimus (sama juuri kuin tiedostohaun ohjeessa); koodi ei luo hakemistoa, työkalu vaatii olemassa olevan yläkansion eikä ylikirjoita | Pitää (ohjeistus, ei koodin luoma rakenne); yläkansion luominen kerrotaan tiedosto-ohjeessa ja työkalun kuvauksessa | – |
| Viestin liitetiedosto on OneDrive/SharePoint-linkki, haetaan tiedostoalueen kautta | Graph chatMessageAttachment `contentType: reference`; tiedostoalue on olemassa myös vierasyhteydellä | Pitää (kortit ym. muut liitetyypit eivät ole tiedostoja) | – |
| `send-chat-message` olemassa olevaan keskusteluun, `send-channel-message` kanavalle, `reply-to-channel-message` ketjuun ihmisen nimissä | endpoints.json (POST `/chats/{id}/messages`, `/channels/{id}/messages`, `/messages/{id}/replies`); `create-chat` ei ole alueella; palvelimen allekirjoitus (`--message-signoff-*`) on oletuksena pois eikä tuote aseta sitä | Pitää | – |
| `contentType: html`, maininnat työkalun kuvauksen mukaan | `send-chat-message`-vihje: "Use contentType 'html' … `<at user-id=…>`" | Pitää | – |
| Jokainen lähetys kysyy ensin selaimessa; kiellettäessä mitään ei lähetetä ja agentille kerrotaan | `microsoft-permission.mjs` (`guardedTools` sisältää kolme Teams-lähetystä, `habitat.block`) | Pitää | – |
| Selainkeskustelun ulkopuolella (esim. Taskfleet-työntekijä) kutsut torjutaan | `3322ae6a4`: `msmcp.Guarded` + `errNotAsked` ("…must approve it in their Habitat conversation…"), `mux_linux_test.go` | Pitää: lause lisättiin jo samassa muutoksessa | – |
| Lähetettyä viestiä ei muokata eikä poisteta, uusia keskusteluja ei aloiteta | Muokkaus-, poisto- ja `create-chat`-työkalut puuttuvat teams-alueelta (`areas.go`) | Pitää | – |
| Ilman lähetyslupaa: tili ei voi lähettää, ehdotus kirjoitetaan keskusteluun | `microsoftRules["teams"]`: lukulupa ilman lähetyslupaa = `AccessRead`; `--allowed-scopes` piilottaa lähetystyökalut (`microsoft_search_linux_test.go`) | Pitää | – |
| Doc-kommentti: kysely kerran päivässä, katsotaan vain pyydettäessä, viestit ovat muiden sanoja | Kuten yllä | Pitää | – |

Tarkistukset: `./scripts/test-focused.sh --area go --go-package
./internal/daemon/integrations` vihreä. Tekstiä ei kiinnitä mikään testi
sanatarkasti (`microsoft_teams_linux_test.go` tarkistaa vain alueen nimen,
lähetystyökalun ja lukutilan), joten testejä ei muutettu.

Ei tarkistettu: KQL-esimerkkien toimintaa oikealla tilillä (dokumentaation
varassa), eikä sitä, löytääkö `chatMessage`-haku kanavaviestit (jo listattu
kohdassa *Mitä jää oikeilla tileillä testattavaksi*, 3).

### Päätökset myöhempää tarkistusta varten (faktantarkistus)

1. **Osittainen Teams-lupa.** `microsoftRules["teams"]` antaa tason *Full*
   esim. luvilla `Chat.Read` + `ChatMessage.Send`, mutta silloin
   `--allowed-scopes` tarjoaa vain `send-chat-message`-työkalun
   (`microsoft_search_linux_test.go`), vaikka teksti nimeää myös
   kanavalähetykset. Samoin pelkällä `Chat.Read`-luvalla teksti kuvaa
   kanavaviestit, joita alue ei tarjoa. Tekstiä ei muutettu: oikea korjaus tekee
   tekstistä luvasta riippuvan (koodimuutos), ja tilanne syntyy vain
   organisaation itse kaventamalla luvalla; agentti näkee todelliset työkalut
   `describeNamespace`-kutsulla ja kortti kertoo *Vain keskustelut*.
   Vaihtoehdot: (a) jättää näin, (b) muotoilla lähetys- ja kanavakappale
   luvan mukaan tulevassa uudelleenkirjoituksessa. Suositus (b) samalla, kun
   teksti kirjoitetaan uudelleen.
2. **`list-chats`-järjestys.** Lisättiin `$orderby` eikä esim. ohjetta lukea
   `lastMessagePreview.createdDateTime` itse, koska Graph tukee vain tätä yhtä
   järjestystä ja se on ainoa tapa saada ensimmäiselle sivulle viimeaikaiset
   keskustelut.
