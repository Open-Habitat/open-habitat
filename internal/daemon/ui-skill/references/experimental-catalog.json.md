# Experimental feature catalog

Generated from internal/experimental/catalog.json; do not edit.

Entries with `landed: false` are not available in this release and cannot be turned on.

```json
{
  "features": [
    { "id": "workspace-header-c2a", "landed": true },
    { "id": "microsoft-folder-pin", "landed": true },
    { "id": "microsoft-protected", "landed": true },
    { "id": "antigravity-conversations", "landed": true },
    { "id": "taskfleet-owner-pi", "landed": true },
    { "id": "new-shell", "landed": true },
    { "id": "side-answer", "landed": false },
    { "id": "agent-show", "landed": true }
  ],
  "fi": {
    "features": {
      "taskfleet-owner-pi": {
        "name": "Oma Pi-kokeilu",
        "desc": "Kokeile Pi:tä erillisessä keskustelussa, jonka vain sinä voit avata.",
        "where": "Oman työtilan sivulla, kun kokeilu on saatavilla.",
        "shows": "Viestit ja kertaluonteiset lupapyynnöt. Keskusteluun ei voi kutsua muita.",
        "needs": "Palvelimen pitää tukea kokeilua. Tavalliset Pi-keskustelusi eivät muutu.",
        "caption": "Oma Pi-kokeilu"
      },
      "antigravity-conversations": {
        "name": "Antigravity-keskustelut",
        "desc": "Kokeile Googlen Antigravity-agenttia oman työtilasi keskustelussa. Pi säilyy oletuksena.",
        "where": "Uuden keskustelun mallin valinnassa.",
        "shows": "Vastaukset, työkalut ja lupapyynnöt. Keskusteluun ei voi kutsua muita.",
        "needs": "Vain omalla asennuksellasi ja omalla tililläsi. Asenna Antigravityn komentorivityökalu ja kirjaudu sillä, ei Habitatissa. Kokeilun sammuttaminen pysäyttää Antigravity-keskustelut.",
        "caption": "Antigravity"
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
      "workspace-header-c2a": {
        "name": "Työtilan yläosa: laatat ja painikkeet",
        "desc": "Työtilan kuvake, nimi ja ääni muodostavat yhden yläosan. Toiminnot ovat pieninä painikkeina laattojen vieressä.",
        "where": "Työtilan etusivun yläosassa. Puhelimessa painikkeet ovat laattojen alla.",
        "shows": "Uusi keskustelu näkyy sanoin. Uusi worktree säilyttää sanansa työpöydällä; puhelimessa sen kuvakkeen selittää ?-tila. Painikkeiden vihjeet kertovat teon.",
        "needs": "Ei muita kokeiluja. Pois kytkeminen palauttaa nykyisen yläosan muuttamatta työtilan asetuksia.",
        "caption": "Laatat ja toiminnot"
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
      "taskfleet-owner-pi": {
        "name": "Private Pi trial",
        "desc": "Try Pi in a separate conversation that only you can open.",
        "where": "On your workspace page when the trial is available.",
        "shows": "Messages and one-time permission requests. You can't invite others.",
        "needs": "Your server must support the trial. Your regular Pi conversations are unchanged.",
        "caption": "Private Pi trial"
      },
      "antigravity-conversations": {
        "name": "Antigravity conversations",
        "desc": "Try Google's Antigravity agent in a conversation in your workspace. Pi stays the default.",
        "where": "Where you pick a model for a new conversation.",
        "shows": "Replies, tools, and permission requests. You can't invite other people to the conversation.",
        "needs": "Use only on your own installation with your own account. Install the Antigravity CLI and sign in there, not in Habitat. Turning off the experiment stops Antigravity conversations.",
        "caption": "Antigravity"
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
      "workspace-header-c2a": {
        "name": "Workspace header: tiles and buttons",
        "desc": "The workspace icon, name and sound form one header. Small action buttons sit beside the tiles.",
        "where": "At the top of the workspace page. On a phone the buttons sit below the tiles.",
        "shows": "New conversation has a visible label. New worktree keeps its label on desktop; on a phone, ? mode explains its icon. Button tooltips name each action.",
        "needs": "No other experiments. Switching it off restores the current header without changing workspace settings.",
        "caption": "Tiles and actions"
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
