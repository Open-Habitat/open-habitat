# Experimental feature catalog

Generated from internal/experimental/catalog.json; do not edit.

Entries with `landed: false` are not available in this release and cannot be turned on.

```json
{
  "features": [
    { "id": "quick-model-choice", "landed": true },
    { "id": "multiplayer", "landed": true },
    { "id": "workspace-header-c2a", "landed": true },
    { "id": "conversation-handoff", "landed": true },
    { "id": "microsoft-folder-pin", "landed": true },
    { "id": "microsoft-protected", "landed": true },
    { "id": "reply-display-hint", "landed": true },
    { "id": "open-question-pages", "landed": true },
    { "id": "subscription-usage", "landed": true },
    { "id": "internal-sharing", "landed": true },
    { "id": "following-shares", "landed": true },
    { "id": "antigravity-conversations", "landed": true },
    { "id": "site-text", "landed": true },
    { "id": "site-rules", "landed": true },
    { "id": "site-api-keys", "landed": true },
    { "id": "taskfleet-owner-pi", "landed": true },
    { "id": "line-review", "landed": true },
    { "id": "worktree-cleanup-rule", "landed": true },
    { "id": "explain-in-ordinary-use", "landed": true },
    { "id": "new-shell", "landed": true },
    { "id": "side-answer", "landed": false },
    { "id": "agent-show", "landed": true }
  ],
  "fi": {
    "features": {
      "quick-model-choice": {
        "name": "Mallin pikavalinta",
        "desc": "Valitse malli ja sen ajattelutaso nopeasti ilman pitkää listaa.",
        "where": "Viestikentässä, uuden keskustelun mallissa, työtilan oletuksessa, ajastuksissa ja Asetukset › Tekoäly › Mallit -sivulla.",
        "shows": "Oma lista tasoineen, kaikki mallit yhdellä painalluksella ja uuden version vaihto Kumoa-painikkeella.",
        "needs": "Ei muuta. Pois kytkeminen palauttaa entiset mallivalitsimet eikä muuta Pi:n asetuksia.",
        "caption": "Pikavalinta"
      },
      "line-review": {
        "name": "Muutosten katselmointi",
        "desc": "Kommentoi muuttuneiden tiedostojen rivejä ja lähetä kaikki kohdat agentille yhdessä viestissä.",
        "where": "Oman keskustelun Muutokset-kortissa, kun rivinumerot ovat tiedossa.",
        "shows": "Muutokset ja kommentit keskustelun vieressä. Puhelimella näkymä avautuu koko ruudulle.",
        "needs": "Kommentit voi lähettää, kun agentti odottaa viestiäsi.",
        "caption": "Katselmoi"
      },
      "worktree-cleanup-rule": {
        "name": "Worktreiden siivoussääntö",
        "desc": "Katso worktreiden tarkistuspäivät ja syyt, joiden vuoksi työkopio jää paikalleen.",
        "where": "Asetukset › Tallennustila ja työtilan sivu. Tarkistuksen tulos näkyy etusivulla.",
        "shows": "Tarkistuspäivät, Pidä-valinnat ja syyt jättää worktree paikalleen.",
        "needs": "Ota sääntö erikseen käyttöön Tallennustilassa. Kokeilu ei poista worktreitä automaattisesti.",
        "caption": "Siivoussääntö"
      },
      "taskfleet-owner-pi": {
        "name": "Oma Pi-kokeilu",
        "desc": "Kokeile Pi:tä erillisessä keskustelussa, jonka vain sinä voit avata.",
        "where": "Oman työtilan sivulla, kun kokeilu on saatavilla.",
        "shows": "Viestit ja kertaluonteiset lupapyynnöt. Keskusteluun ei voi kutsua muita.",
        "needs": "Palvelimen pitää tukea kokeilua. Tavalliset Pi-keskustelusi eivät muutu.",
        "caption": "Oma Pi-kokeilu"
      },
      "site-api-keys": {
        "name": "Palveluavaimet",
        "desc": "Jaa palvelimen agenteille pääsy yhteisiin rajapintoihin näyttämättä niille avainta.",
        "where": "Asetukset › Palvelin ja Asetukset › Käyttö.",
        "shows": "Ylläpitäjälle avaimet, niiden sallitut osoitteet, päivärajat ja käyttöraportti. Jokaiselle oma käyttö ja päiväraja sekä ilmoitus keskustelussa, kun raja on täynnä.",
        "needs": "Avainten ja rajojen hallintaan ylläpitäjän oikeudet. Kokeilun sammuttaminen piilottaa näkymät, mutta ei poista tallennettuja avaimia tai rajoja käytöstä.",
        "caption": "Palveluavaimet"
      },
      "site-rules": {
        "name": "Säännöt-asetussivu",
        "desc": "Katso, mitä Habitat sallii kaikille, ja muuta yksittäistä sääntöä.",
        "where": "Asetukset › Palvelimen ylläpito › Säännöt.",
        "shows": "Voimassa olevat arvot ja niiden lähteet. Asetustiedoston arvoja ei voi muuttaa selaimessa.",
        "needs": "Ylläpitäjän oikeudet. Kokeilun sammuttaminen piilottaa sivun, mutta tallennetut rajat pysyvät voimassa.",
        "caption": "Säännöt"
      },
      "site-text": {
        "name": "Palvelimen säännöt",
        "desc": "Kirjoita yhteinen teksti palvelimen ihmisille ja agenttien ohjeisiin.",
        "where": "Asetukset › Käyttöönotto, juuri ennen Ohjeet agentille -vaihetta.",
        "shows": "Uusi henkilö kuittaa tekstin. Julkaistu teksti näkyy myös Tili-sivulla.",
        "needs": "Ylläpitäjän oikeudet. Kokeilun sammuttaminen piilottaa editorin mutta ei poista julkaistua tekstiä.",
        "caption": "Palvelimen säännöt"
      },
      "antigravity-conversations": {
        "name": "Antigravity-keskustelut",
        "desc": "Kokeile Googlen Antigravity-agenttia oman työtilasi keskustelussa. Pi säilyy oletuksena.",
        "where": "Uuden keskustelun mallin valinnassa.",
        "shows": "Vastaukset, työkalut ja lupapyynnöt. Keskusteluun ei voi kutsua muita.",
        "needs": "Vain omalla asennuksellasi ja omalla tililläsi. Asenna Antigravityn komentorivityökalu ja kirjaudu sillä, ei Habitatissa. Kokeilun sammuttaminen pysäyttää Antigravity-keskustelut.",
        "caption": "Antigravity"
      },
      "subscription-usage": {
        "name": "Tilauksen käyttö",
        "desc": "Katso ennen työn aloittamista, paljonko Claude-tilausta on käytetty.",
        "where": "Tilivalikko ja Asetukset › Käyttö.",
        "shows": "Käyttörajat, uusiutumisajat ja arvio siitä, riittääkö kiintiö tällä tahdilla.",
        "needs": "Oma Claude-tilaus ja kirjautuminen Claudeen.",
        "caption": "Käyttö"
      },
      "reply-display-hint": {
        "name": "Vihje agentille näytetyistä vastauksista",
        "desc": "Kun lähetät viestin, agentti voi saada vihjeen siitä, montako viime vastausten loppua tässä välilehdessä näkyi vähintään sekunnin.",
        "where": "Oma Pi-keskustelu, kun agentti odottaa viestiäsi. Ei jaetuissa keskusteluissa.",
        "shows": "Vihje auttaa agenttia aloittamaan tuloksesta, joka voi olla sinulle uusi. Näkyminen ei tarkoita, että luit vastauksen tai hyväksyit jotain.",
        "needs": "Vihje välittyy mallipalvelulle viestisi yhteydessä. Claude-tilausyhteydessä vihjettä ei käytetä. Pelkkä lukeminen ei lähetä vihjettä eikä käynnistä agenttia.",
        "caption": "Vihje seuraavan viestin mukana"
      },
      "open-question-pages": {
        "name": "Avoimen kysymyksen sivu",
        "desc": "Lue, miksi agentti kysyy ja mitä vaihtoehdoista seuraa.",
        "where": "Viestikentän yläpuolella: Avoimet kysymykset.",
        "shows": "Agentin selitys ja vastausnapit. Voit vastata myös omin sanoin.",
        "needs": "Agentti saa uudet kentät seuraavan kerran, kun sen Pi käynnistyy.",
        "caption": "Lisätietoa"
      },
      "following-shares": {
        "name": "Jako seuraa uusia versioita",
        "desc": "Jaa tuotos kerran. Kun agenttisi tekee siitä uuden version samassa keskustelussa, valitut henkilöt näkevät sen heti.",
        "where": "Tuotoksen kortissa ja jakovalikossa, kun jaat palvelimen sisällä.",
        "shows": "Kortti kertoo, mikä versio muilla näkyy, ja yksi painallus palauttaa aiemman ja pysäyttää päivitykset. Vastaanottaja näkee päivityksen ajan ja agentin yhden rivin muutoksesta.",
        "needs": "Kytke päälle myös Jakaminen palvelimen sisällä. Agentti voi näin vaihtaa sisällön, jonka muut jo näkevät, mutta se ei voi muuttaa saajia. Julkinen linkki ja aiemmat jaot eivät ala päivittyä itsestään. Sammuttaminen ei pysäytä jo seuraavia jakoja: pysäytä ne kortista.",
        "caption": "Palauta aiempi versio"
      },
      "internal-sharing": {
        "name": "Jakaminen palvelimen sisällä",
        "desc": "Jaa näkymä tai tiedostot valitsemillesi palvelimen käyttäjille ilman julkista linkkiä.",
        "where": "Tuotoksen jakovalikossa. Vastaanottaja avaa sen kohdasta Tuotokset › Jaettu sinulle.",
        "shows": "Vastaanottaja näkee vain jaetun version. Voit perua jaon samasta valikosta.",
        "needs": "Ylläpitäjän pitää sallia sisäinen jakaminen. Vastaanottajan ei tarvitse kytkeä kokeilua päälle. Kokeilun sammuttaminen ei peru jakoja.",
        "caption": "Valitut henkilöt"
      },
      "microsoft-protected": {
        "name": "Suojattu Microsoft-yhteys",
        "desc": "Kirjaudu Microsoftiin niin, ettei agentti näe kirjautumista, ja päätä itse, mitä se saa tehdä.",
        "where": "Asetukset › Tiedot agenteille › Suojattu Microsoft-yhteys.",
        "shows": "Tässä versiossa agentti voi etsiä SharePoint-tiedostoja ja ladata niitä, lukea sähköpostia ja kirjoittaa luonnoksia. Se ei voi lähettää viestejä. Sallit jokaisen erikseen, ja aluksi kaikki on estetty.",
        "needs": "Ylläpitäjän hyväksymä organisaatio. Nykyiset Microsoft-yhteydet eivät muutu. Kokeilun sammuttaminen piilottaa yhteyden mutta ei katkaise sitä.",
        "caption": "Mitä agentti saa"
      },
      "microsoft-folder-pin": {
        "name": "Microsoft-kansio palvelimella",
        "desc": "Pidä yksi OneDrive- tai SharePoint-kansio palvelimella Microsoft-yhteyttä kohden.",
        "where": "Asetukset › Tiedot agenteille › Microsoft-tilin kortti.",
        "shows": "Valitse kansio, tarkista tilantarve ja seuraa kopiointia. Voit lopettaa ja jättää kopion palvelimelle.",
        "needs": "Microsoft-työtilin tiedostojen käyttöoikeus ja tilaa palvelimella. Kokeilun piilottaminen ei lopeta jo käynnissä olevaa synkronointia.",
        "caption": "Kansio palvelimella"
      },
      "multiplayer": {
        "name": "Muut ihmiset keskustelussa",
        "desc": "Keskustele agentin kanssa yhdessä muiden palvelimen käyttäjien kanssa. Agentti toimii omistajan työtilassa, mutta vastaukset käyttävät palvelimen mallia ja kiintiötä.",
        "where": "Keskustelun ihmisrivillä Kutsu, ja kutsutulla Jaettu kanssasi -osiossa.",
        "shows": "Osallistujan viestit tulevat keskusteluun hänen nimellään. Hänen viesteihinsä agentti vastaa ilman työkaluja, kunnes päästät sen jatkamaan tai annat hänelle Täydet oikeudet.",
        "needs": "Kutsuttavan pitää olla kirjautunut tälle palvelimelle.",
        "caption": "Muut mukana"
      },
      "workspace-header-c2a": {
        "name": "Työtilan yläosa: laatat ja painikkeet",
        "desc": "Työtilan kuvake, nimi ja ääni muodostavat yhden yläosan. Toiminnot ovat pieninä painikkeina laattojen vieressä.",
        "where": "Työtilan etusivun yläosassa. Puhelimessa painikkeet ovat laattojen alla.",
        "shows": "Uusi keskustelu näkyy sanoin. Uusi worktree säilyttää sanansa työpöydällä; puhelimessa sen kuvakkeen selittää ?-tila. Painikkeiden vihjeet kertovat teon.",
        "needs": "Ei muita kokeiluja. Pois kytkeminen palauttaa nykyisen yläosan muuttamatta työtilan asetuksia.",
        "caption": "Laatat ja toiminnot"
      },
      "conversation-handoff": {
        "name": "Jatkumo",
        "desc": "Agentti voi ehdottaa seuraavaa työvaihetta uudessa keskustelussa samassa työtilassa. Sinä päätät, avaatko jatkon.",
        "where": "Agentin ehdotus näkyy kirjoituskentän yläpuolella.",
        "shows": "Voit lukea aloitusviestin ennen vaihtoa. Aiemmat keskustelut ja niiden aineisto jäävät löydettäviksi.",
        "needs": "Ohje tulee henkilökohtaisen keskustelun agentille sen käynnistyessä.",
        "caption": "Jatka uudessa keskustelussa"
      },
      "explain-in-ordinary-use": {
        "name": "Selitys tavallisessa käytössä",
        "desc": "Kohdan nimi kasvaa selitykseksi, kun osoitin viipyy sen päällä, ja selityksen voi kiinnittää kohtaansa.",
        "where": "Kaikkialla, missä kohteella on selitys.",
        "shows": "Nimi 250 ms:n ja selitys 1,1 sekunnin kuluttua. Kiinnitetty selitys piirtyy kohdan ympärille ja viereen.",
        "needs": "Ei muita kokeiluja. Pois kytkeminen piilottaa laatikon ja kiinnitetyt selitykset.",
        "caption": "Selitys kohdallaan"
      },
      "new-shell": {
        "name": "Uusi kuori",
        "desc": "Paikat kapeassa reunassa ja Työtilat-sivu, jolla näkyvät odottavat keskustelut, työtilat ja yhteinen arkisto.",
        "where": "Paikkojen reunassa sivupalkin vieressä sekä Työtilat-sivulla.",
        "shows": "Työtilat, Tuotokset, Ajastukset, Selain, Käytössä ja Haku reunassa. Työtilat-sivulla odottavat keskustelut, työtilat ja kaikkien työtilojen arkisto päivittäin, viikoittain ja kuukausittain.",
        "needs": "Ei muita kokeiluja. Päälle kytkettynä uusi kuori näkyy heti; pois kytkettynä mikään ei muutu.",
        "caption": "Paikat ja Työtilat"
      },
      "side-answer": {
        "name": "Sivuvastaus",
        "desc": "Kysy yksi kysymys sivussa kesken työn. Vastaus tulee viestikentän ylle eikä keskeytä agentin työtä.",
        "where": "Viestikentän yllä oleva Kysy sivussa -painike, kun agentti työskentelee, ja /sivu-komento kentässä.",
        "shows": "Kysymys, odotus ja vastaus kortissa kentän yllä. Vie vastauksen viestikenttään tai sulje kortti; avaa suljettu vastaus uudelleen ennen seuraavaa viestiä.",
        "needs": "Käyttää keskustelun mallia ja tasoa sekä henkilön omaa kiintiötä alkuperäisen työn rinnalla. Lukee tiedostoja eikä muuta niitä, eikä alkuperäinen agentti näe kysymystä tai vastausta.",
        "caption": "Sivuvastaus"
      },
      "agent-show": {
        "name": "Agentti näyttää",
        "desc": "Pyydä agenttia näyttämään Selain tai selittämään painike.",
        "where": "Omassa keskustelussasi.",
        "shows": "Näytä-painike jää vastaukseen. Jos katsot juuri tätä keskustelua, kohta voi myös avautua heti.",
        "needs": "Ei muita kokeiluja. Agentti ei paina painikkeita puolestasi.",
        "caption": "Näytä"
      }
    },
    "picture": {
      "waiting": "3 odottaa sinua",
      "waitingWhy": "Kuvien pakkaus, …",
      "goThrough": "Avaa seuraava",
      "composer": "Kirjoita agentille…",
      "iconRows": "Ikoniprototyypin suunnat",
      "railIcons": "Rail-ikonit",
      "pilot": "pilot.16 testipalvelimelle",
      "now": "nyt",
      "browser": "Selain",
      "browserWaits": "Netvisor odottaa sinua"
    },
    "reload": "Lue tallennettu valinta",
    "intro": "Keskeneräisiä ominaisuuksia, joita voit kokeilla jo nyt. Ne voivat vielä muuttua tai poistua. Valinnat tallentuvat tilillesi ja koskevat kaikkia laitteitasi.",
    "readError": "Valintoja ei voitu lukea. Lue tallennettu valinta uudelleen.",
    "off": "Pois",
    "on": "Päällä",
    "writeError": "Valintaa ei voitu tallentaa. Lue tallennettu valinta ennen uutta yritystä.",
    "where": "Missä",
    "shows": "Mitä näkyy",
    "needs": "Edellyttää",
    "coming": "Ei käytettävissä tässä versiossa.",
    "pausedByRule": "Ylläpitäjä on jättänyt tämän kokeilun pois tältä palvelimelta, joten se on tauolla. Valintasi on tallessa ja tulee taas voimaan, kun kokeilu sallitaan."
  },
  "en": {
    "features": {
      "quick-model-choice": {
        "name": "Quick model choice",
        "desc": "Choose a model and its thinking level quickly, without a long list.",
        "where": "In the message field, a new conversation's model, a workspace's default, schedules and the Settings › AI › Models page.",
        "shows": "Your own list with its levels, all models in one press, and a new version with one press and Undo.",
        "needs": "Nothing else. Turning it off restores the previous model choices and does not change Pi's settings.",
        "caption": "Quick choice"
      },
      "line-review": {
        "name": "Review changes",
        "desc": "Comment on lines in changed files and send all the comments to the agent in one message.",
        "where": "In the Changes card in your own conversation when line numbers are available.",
        "shows": "Changes and comments beside the conversation. On a phone the review takes up the whole screen.",
        "needs": "You can send comments when the agent is waiting for your message.",
        "caption": "Review"
      },
      "worktree-cleanup-rule": {
        "name": "Worktree cleanup rule",
        "desc": "See worktree review dates and why checkouts stay.",
        "where": "Settings › Storage and the workspace page. The start page shows the check result.",
        "shows": "Review dates, Keep exceptions and reasons worktrees stayed.",
        "needs": "Opt in separately in Storage. This experiment does not remove any worktrees automatically.",
        "caption": "Cleanup rule"
      },
      "taskfleet-owner-pi": {
        "name": "Private Pi trial",
        "desc": "Try Pi in a separate conversation that only you can open.",
        "where": "On your workspace page when the trial is available.",
        "shows": "Messages and one-time permission requests. You can't invite others.",
        "needs": "Your server must support the trial. Your regular Pi conversations are unchanged.",
        "caption": "Private Pi trial"
      },
      "site-api-keys": {
        "name": "Site API keys",
        "desc": "Give the site's agents access to shared APIs without showing them the keys.",
        "where": "Settings › Server and Settings › Usage.",
        "shows": "For administrators, the keys, their allowed hosts, daily limits and a usage report. For everyone, their own use and daily limit, and a notice in the conversation when the limit is reached.",
        "needs": "Administrator rights to manage keys and limits. Turning off the experiment hides these views, but saved keys and limits still apply.",
        "caption": "Site API keys"
      },
      "site-rules": {
        "name": "Rules settings page",
        "desc": "See what Habitat allows for everyone and change one rule at a time.",
        "where": "Settings › Server administration › Rules.",
        "shows": "Effective values and where they come from. Values set in the configuration file cannot be changed in the browser.",
        "needs": "Administrator access. Turning off the experiment hides the page but leaves saved limits in effect.",
        "caption": "Rules"
      },
      "site-text": {
        "name": "Site rules",
        "desc": "Write one text for everyone on the site and for the agents’ instructions.",
        "where": "Settings › Onboarding, just before Agent instructions.",
        "shows": "New people acknowledge the text. The published text also appears on the Account page.",
        "needs": "Administrator access. Turning the experiment off hides the editor but does not remove published text.",
        "caption": "Site rules"
      },
      "antigravity-conversations": {
        "name": "Antigravity conversations",
        "desc": "Try Google's Antigravity agent in a conversation in your workspace. Pi stays the default.",
        "where": "Where you pick a model for a new conversation.",
        "shows": "Replies, tools, and permission requests. You can't invite other people to the conversation.",
        "needs": "Use only on your own installation with your own account. Install the Antigravity CLI and sign in there, not in Habitat. Turning off the experiment stops Antigravity conversations.",
        "caption": "Antigravity"
      },
      "subscription-usage": {
        "name": "Subscription usage",
        "desc": "See how much of your Claude subscription you’ve used before starting work.",
        "where": "Account menu and Settings › Usage.",
        "shows": "Usage limits, renewal times and an estimate of whether your quota will last at the current pace.",
        "needs": "Your own Claude subscription and an active Claude sign-in.",
        "caption": "Usage"
      },
      "reply-display-hint": {
        "name": "Show the agent which reply endings appeared",
        "desc": "When you send a message, the agent can get a count of recent reply endings that were visible for at least one second in this tab.",
        "where": "Your private Pi conversation, when the agent is waiting for your message. Not in shared conversations.",
        "shows": "The hint helps the agent lead with a result that may be new to you. Display doesn't imply that you read or approved anything.",
        "needs": "The hint goes to the model provider with your message. It isn't used with a Claude subscription connection. Reading alone doesn't send a hint or start the agent.",
        "caption": "Hint with your next message"
      },
      "open-question-pages": {
        "name": "Open question pages",
        "desc": "Read why the agent is asking and what each choice would mean.",
        "where": "Above the message field: Open questions.",
        "shows": "The agent’s explanation and answer buttons. You can also answer in your own words.",
        "needs": "The agent gets the new fields the next time its Pi starts.",
        "caption": "More details"
      },
      "following-shares": {
        "name": "Shares that follow new versions",
        "desc": "Share an output once. When your agent makes a new version in the same conversation, the people you selected see it right away.",
        "where": "On the output’s card and in its sharing menu when you share within the server.",
        "shows": "The card says which version others see, and one press goes back to an earlier one and pauses updates. Recipients see when it was updated and your agent’s one-line note on what changed.",
        "needs": "Also turn on Sharing within the server. Your agent can then replace content others already see, but can’t change who sees it. Public links and existing shares don’t start updating by themselves. Turning this off doesn’t pause shares that already follow: pause them from the card.",
        "caption": "Go back to a version"
      },
      "internal-sharing": {
        "name": "Sharing within the server",
        "desc": "Share a view or files with selected people on this server without making a public link.",
        "where": "In the output’s sharing menu. Recipients open it from Outputs › Shared with you.",
        "shows": "Recipients see only the version you shared. You can withdraw access from the same menu.",
        "needs": "Your administrator must allow internal sharing. Recipients don’t need to turn on the experiment. Turning it off doesn’t withdraw existing shares.",
        "caption": "Selected people"
      },
      "microsoft-protected": {
        "name": "Protected Microsoft connection",
        "desc": "Sign in to Microsoft without the agent ever seeing the sign-in, and decide what it may do.",
        "where": "Settings › Data for agents › Protected Microsoft connection.",
        "shows": "In this version the agent can find and download SharePoint files, read mail and write drafts. It cannot send messages. You allow each one separately, and at first everything is blocked.",
        "needs": "Your administrator must have approved your workplace. Your current Microsoft connections don't change. Turning the experiment off hides the connection but does not disconnect it.",
        "caption": "What the agent may do"
      },
      "microsoft-folder-pin": {
        "name": "Microsoft folder on the server",
        "desc": "Keep one OneDrive or SharePoint folder on the server per Microsoft connection.",
        "where": "Settings › Data for agents › Microsoft account card.",
        "shows": "Choose a folder, check the space it needs, and follow the copy. You can stop syncing and keep the server copy.",
        "needs": "File access for a Microsoft work account and room on the server. Hiding the experiment does not stop a folder already syncing.",
        "caption": "Folder on the server"
      },
      "multiplayer": {
        "name": "Other people in a conversation",
        "desc": "Talk with the agent together with other users of this server. The agent works in the owner's workspace, but its replies use the server's model and quota.",
        "where": "Invite on the conversation's people row, and Shared with you for the invited person.",
        "shows": "A participant's messages appear under their name. The agent answers them without tools until you let it continue or give them full rights.",
        "needs": "The invited person must have signed in to this server.",
        "caption": "Others in"
      },
      "workspace-header-c2a": {
        "name": "Workspace header: tiles and buttons",
        "desc": "The workspace icon, name and sound form one header. Small action buttons sit beside the tiles.",
        "where": "At the top of the workspace page. On a phone the buttons sit below the tiles.",
        "shows": "New conversation has a visible label. New worktree keeps its label on desktop; on a phone, ? mode explains its icon. Button tooltips name each action.",
        "needs": "No other experiments. Switching it off restores the current header without changing workspace settings.",
        "caption": "Tiles and actions"
      },
      "conversation-handoff": {
        "name": "Conversation handoff",
        "desc": "Your agent can prepare the next phase in a fresh conversation in the same workspace. You decide whether to open it.",
        "where": "The agent's offer appears above the message field.",
        "shows": "Read the opening prompt before switching. Earlier conversations and their material remain accessible.",
        "needs": "Your personal conversation's agent gets the instructions when it starts.",
        "caption": "Continue in a new conversation"
      },
      "explain-in-ordinary-use": {
        "name": "Explanations in ordinary use",
        "desc": "A control's name grows into its explanation when the pointer rests on it, and an explanation can be held to its control.",
        "where": "Everywhere a control has an explanation.",
        "shows": "The name after 250 ms and the explanation after 1.1 seconds. A held explanation is drawn around and beside its control.",
        "needs": "No other experiments. Turning it off hides the box and held explanations.",
        "caption": "Explanation in place"
      },
      "new-shell": {
        "name": "New shell",
        "desc": "Places in a narrow edge beside the sidebar and a Workspaces page with what waits, the workspaces and one shared archive.",
        "where": "The edge of places beside the sidebar and the Workspaces page.",
        "shows": "Workspaces, Outputs, Schedules, Browser, Resources and Search in the edge. On the Workspaces page, waiting conversations, workspaces and one archive for every workspace by day, week and month.",
        "needs": "No other experiments. With it on the new shell appears at once; with it off nothing changes.",
        "caption": "Places and Workspaces"
      },
      "side-answer": {
        "name": "Side answer",
        "desc": "Ask one question beside running work. The answer appears above the message field without interrupting the agent.",
        "where": "The Ask aside button above the message field while the agent works, and the /aside command in the field.",
        "shows": "The question, waiting and answer in a card above the field. Carry the answer into the field or close the card; reopen a closed answer until the next message.",
        "needs": "Uses the conversation's model and level and your own allowance beside the original work. Reads files and changes nothing; the original agent never sees the question or the answer.",
        "caption": "Side answer"
      },
      "agent-show": {
        "name": "Agent can show places",
        "desc": "Ask the agent to show the Browser or explain a button.",
        "where": "In your own conversation.",
        "shows": "A Show button stays with the reply. If you're still looking at that conversation, the agent can bring the place into view right away.",
        "needs": "No other experiments. The agent doesn't press buttons for you.",
        "caption": "Show"
      }
    },
    "picture": {
      "waiting": "3 waiting for you",
      "waitingWhy": "Image compression, …",
      "goThrough": "Open next",
      "composer": "Write to the agent…",
      "iconRows": "Directions for the icon prototype",
      "railIcons": "Rail icons",
      "pilot": "pilot.16 to the test server",
      "now": "now",
      "browser": "Browser",
      "browserWaits": "Netvisor is waiting for you"
    },
    "reload": "Read the saved choice",
    "intro": "Unfinished features you can already try. They may still change or go away. The choices are saved to your account and apply to all your devices.",
    "readError": "The choices could not be read. Read the saved choice again.",
    "off": "Off",
    "on": "On",
    "writeError": "The choice could not be saved. Read the saved choice before trying again.",
    "where": "Where",
    "shows": "What shows",
    "needs": "Needs",
    "coming": "Not available in this version.",
    "pausedByRule": "Your administrator has left this experiment out on this server, so it is paused. Your choice is kept and applies again once the experiment is allowed."
  }
}
```
