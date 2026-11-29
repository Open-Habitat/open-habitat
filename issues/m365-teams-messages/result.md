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
