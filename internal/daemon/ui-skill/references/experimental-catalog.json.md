# Experimental feature catalog

Generated from internal/experimental/catalog.json; do not edit.

```json
{
  "features": [
    { "id": "multiplayer", "landed": true },
    { "id": "workspace-header-c2a", "landed": true },
    { "id": "iprally-connect", "landed": true },
    { "id": "agent-titles", "landed": true },
    { "id": "conversation-handoff", "landed": true },
    { "id": "server-update-bell", "landed": true },
    { "id": "microsoft-folder-pin", "landed": true },
    { "id": "reply-display-hint", "landed": true },
    { "id": "subscription-usage", "landed": true },
    { "id": "internal-sharing", "landed": true }
  ],
  "fi": {
    "features": {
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
      "iprally-connect": {
        "name": "IPRally",
        "desc": "Yhdistä IPRally-patenttihaku agenttien käyttöön omalla IPRally-tililläsi. Agentti hakee samankaltaisia patentteja kuvauksesta tai julkaisunumerosta, tekee Boolean-hakuja ja lukee patenttien vaatimukset ja perheet sekä tallentamasi IPRally-työt.",
        "where": "Asetukset › Integraatiot.",
        "shows": "IPRally-yhteyden tilan ja sen, mihin asti kirjautuminen on voimassa ja uusiutuuko se itsestään.",
        "needs": "IPRallyn Professional- tai Lite-lisenssi ja yrityksesi myöntämä MCP-käyttöoikeus. Tulokset ovat tutkimusaineistoa, eivät oikeudellinen arvio.",
        "caption": "IPRally"
      },
      "agent-titles": {
        "name": "Agentti nimeää keskustelun",
        "desc": "Keskustelun oma agentti antaa sille otsikon. Erillistä otsikkoa tekevää mallikutsua ei tehdä.",
        "where": "Keskustelun yläosassa ja sivupalkissa.",
        "shows": "Ennen otsikkoa näkyy ensimmäisen viestin alku. Itse antamasi nimi säilyy, ja voit vaihtaa sen kuten ennenkin.",
        "needs": "Ohje tulee agentille, kun aloitat uuden keskustelun tai pysäytät ja käynnistät nykyisen uudelleen. Valinnan vaihtaminen ei nimeä vanhoja keskusteluja uudelleen.",
        "caption": "Viikkoraportti"
      },
      "conversation-handoff": {
        "name": "Jatkumo",
        "desc": "Agentti voi ehdottaa seuraavaa työvaihetta uudessa keskustelussa samassa työtilassa. Sinä päätät, avaatko jatkon.",
        "where": "Agentin ehdotus näkyy kirjoituskentän yläpuolella.",
        "shows": "Voit lukea aloitusviestin ennen vaihtoa. Aiemmat keskustelut ja niiden aineisto jäävät löydettäviksi.",
        "needs": "Ohje tulee henkilökohtaisen keskustelun agentille sen käynnistyessä.",
        "caption": "Jatka uudessa keskustelussa"
      },
      "server-update-bell": {
        "name": "Palvelimen uudet julkaisut",
        "desc": "Ilmoitus, kun palvelimella käytössä olevaa versiota uudempi Open Habitat -julkaisu löytyy.",
        "where": "Ilmoituskellossa ja Palvelimen ylläpidon Yleiset-sivulla.",
        "shows": "Julkaisun, ei tietoa siitä, voiko palvelimen päivittää siihen suoraan.",
        "needs": "Ylläpitäjäroolin ja palvelimelta yhteyden GitHubiin. Mitään ei asenneta.",
        "caption": "Uusi julkaisu kellossa"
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
      "iprally-connect": {
        "name": "IPRally",
        "desc": "Connect IPRally patent search for your agents with your own IPRally account. The agent finds similar patents from a description or a publication number, runs Boolean searches, and reads patents' claims and families as well as your saved IPRally work.",
        "where": "Settings › Integrations.",
        "shows": "The IPRally connection's state, until when its sign-in lasts and whether it renews by itself.",
        "needs": "An IPRally Professional or Lite licence and MCP access granted by your company. Results are research material, not a legal opinion.",
        "caption": "IPRally"
      },
      "agent-titles": {
        "name": "Let the agent title the conversation",
        "desc": "The agent in the conversation gives it a title. No separate model call generates it.",
        "where": "In the conversation header and sidebar.",
        "shows": "Until there is a title, you see the start of the first message. Names you give stay in place, and you can still rename a conversation yourself.",
        "needs": "The agent gets the instruction when you start a new conversation or stop and resume the current one. Changing the setting doesn't rename past conversations.",
        "caption": "Weekly report"
      },
      "conversation-handoff": {
        "name": "Conversation handoff",
        "desc": "Your agent can prepare the next phase in a fresh conversation in the same workspace. You decide whether to open it.",
        "where": "The agent's offer appears above the message field.",
        "shows": "Read the opening prompt before switching. Earlier conversations and their material remain accessible.",
        "needs": "Your personal conversation's agent gets the instructions when it starts.",
        "caption": "Continue in a new conversation"
      },
      "server-update-bell": {
        "name": "New server releases",
        "desc": "Get a notice when a newer Open Habitat release is found.",
        "where": "In the notification bell and under Server administration › General.",
        "shows": "The published release, not whether the server can upgrade straight to it.",
        "needs": "An administrator role and a server connection to GitHub. Nothing is installed.",
        "caption": "New release in the bell"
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
