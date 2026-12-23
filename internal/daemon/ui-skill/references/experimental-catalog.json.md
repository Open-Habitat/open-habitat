# Experimental feature catalog

Generated from internal/experimental/catalog.json; do not edit.

```json
{
  "features": [
    { "id": "multiplayer", "landed": true },
    { "id": "workspace-header-c2a", "landed": true },
    { "id": "conversation-handoff", "landed": true },
    { "id": "microsoft-folder-pin", "landed": true },
    { "id": "reply-display-hint", "landed": true },
    { "id": "subscription-usage", "landed": true },
    { "id": "internal-sharing", "landed": true },
    { "id": "antigravity-conversations", "landed": true },
    { "id": "site-text", "landed": true },
    { "id": "site-rules", "landed": true },
    { "id": "site-api-keys", "landed": true },
    { "id": "taskfleet-owner-pi", "landed": true },
    { "id": "line-review", "landed": true },
    { "id": "worktree-cleanup-rule", "landed": true }
  ],
  "fi": {
    "features": {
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
        "where": "Asetukset › Palvelin.",
        "shows": "Avaimet ja niiden sallitut osoitteet. Testaa yhteys ennen tallennusta.",
        "needs": "Ylläpitäjän oikeudet. Kokeilun sammuttaminen piilottaa asetukset, mutta ei poista tallennettuja avaimia käytöstä.",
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
      "internal-sharing": {
        "name": "Jakaminen palvelimen sisällä",
        "desc": "Jaa näkymä tai tiedostot valitsemillesi palvelimen käyttäjille ilman julkista linkkiä.",
        "where": "Tuotoksen jakovalikossa. Vastaanottaja avaa sen kohdasta Tuotokset › Jaettu sinulle.",
        "shows": "Vastaanottaja näkee vain jaetun version. Voit perua jaon samasta valikosta.",
        "needs": "Ylläpitäjän pitää sallia sisäinen jakaminen. Vastaanottajan ei tarvitse kytkeä kokeilua päälle. Kokeilun sammuttaminen ei peru jakoja.",
        "caption": "Valitut henkilöt"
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
    "coming": "Tulossa. Tämä versio ei vielä näytä ominaisuutta; valintasi tulee voimaan, kun se on valmis."
  },
  "en": {
    "features": {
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
        "where": "Settings › Server.",
        "shows": "Keys and their allowed hosts. Test the connection before saving.",
        "needs": "Administrator rights. Turning off the experiment hides the settings, but saved keys still work.",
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
      "internal-sharing": {
        "name": "Sharing within the server",
        "desc": "Share a view or files with selected people on this server without making a public link.",
        "where": "In the output’s sharing menu. Recipients open it from Outputs › Shared with you.",
        "shows": "Recipients see only the version you shared. You can withdraw access from the same menu.",
        "needs": "Your administrator must allow internal sharing. Recipients don’t need to turn on the experiment. Turning it off doesn’t withdraw existing shares.",
        "caption": "Selected people"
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
    "coming": "Coming. This version does not show the feature yet; your choice takes effect when it is ready."
  }
}
```
