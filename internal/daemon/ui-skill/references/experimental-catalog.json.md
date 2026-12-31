# Experimental feature catalog

Generated from internal/experimental/catalog.json; do not edit.

Entries with `landed: false` are not available in this release and cannot be turned on.

```json
{
  "features": [
    {
      "id": "microsoft-folder-pin",
      "landed": true
    },
    {
      "id": "microsoft-protected",
      "landed": true
    },
    {
      "id": "antigravity-conversations",
      "landed": true
    },
    {
      "id": "taskfleet-owner-pi",
      "landed": true
    },
    {
      "id": "side-answer",
      "landed": true
    },
    {
      "id": "schedule-continuation",
      "landed": true
    },
    {
      "id": "workspace-subscriptions",
      "landed": false
    }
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
      "schedule-continuation": {
        "name": "Jatkuvat ajastukset",
        "desc": "Anna ajastuksen jatkaa samassa keskustelussa.",
        "where": "Ajastuksen sivulla kohdassa Keskustelu.",
        "shows": "Ajot keskusteluittain ja vanhoista viesteistä koottu muistiinpano, jota voit korjata.",
        "needs": "Jatkaminen pitää valita erikseen kullekin ajastukselle. Jaettu tai arkistoitu keskustelu ei saa uusia ajoja.",
        "caption": "Jatka samassa keskustelussa"
      },
      "side-answer": {
        "name": "Sivuvastaus",
        "desc": "Kysy yksi kysymys sivussa kesken työn. Vastaus tulee viestikentän ylle eikä keskeytä agentin työtä.",
        "where": "Viestikentän yllä oleva Kysy sivussa -painike, kun agentti työskentelee, ja /sivu-komento kentässä.",
        "shows": "Kysymys, odotus ja vastaus kortissa kentän yllä. Vie vastauksen viestikenttään tai sulje kortti; avaa suljettu vastaus uudelleen ennen seuraavaa viestiä.",
        "needs": "Käyttää keskustelun mallia ja tasoa sekä omaa kiintiötäsi. Ei muuta tiedostoja. Claude-tilauksella sivuvastaus ei lue tiedostoja.",
        "caption": "Sivuvastaus"
      },
      "workspace-subscriptions": {
        "name": "Työtilojen tilaukset",
        "desc": "Valitse, millä ChatGPT-tilauksella työtilan keskustelut käydään.",
        "where": "Asetukset › Tekoäly › Tilaukset.",
        "shows": "Tilausten työtilat rinnakkain ja valittu tilaus viestikentän vieressä.",
        "needs": "Toinen ChatGPT-kirjautuminen. Jos kytket kokeilun pois, erillistä kirjautumista käyttävien työtilojen valinta säilyy, mutta niissä ei voi lähettää uusia viestejä. Jos haluat jatkaa omalla kirjautumisellasi, siirrä työtila takaisin ennen kuin kytket kokeilun pois.",
        "caption": "Työtilojen tilaukset"
      }
    },
    "picture": {
      "folder": "Kuupuutarhan luonnokset",
      "scheduleConversation": "Kasvihuoneen viikkokatsaus",
      "trialMessage": "Laske pussien siemenet.",
      "trialAction": "Lue siemenet.csv",
      "sideQuestion": "Mihin raportti tallennettiin?",
      "sideReply": "Docs-kansioon.",
      "subscriptionName": "Kuupuutarhan tilaus",
      "personalWorkspace": "Oma muistikirja",
      "assignedWorkspace": "Kuupuutarha"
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
      "schedule-continuation": {
        "name": "Continuing schedules",
        "desc": "Let a schedule return to the same conversation.",
        "where": "Under Conversation on the schedule's page.",
        "shows": "Runs grouped by conversation, and a note from older messages that you can correct.",
        "needs": "Choose continuation for each schedule separately. New runs don't enter shared or archived conversations.",
        "caption": "Continue in the same conversation"
      },
      "side-answer": {
        "name": "Side answer",
        "desc": "Ask one question beside running work. The answer appears above the message field without interrupting the agent.",
        "where": "The Ask aside button above the message field while the agent works, and the /aside command in the field.",
        "shows": "The question, waiting and answer in a card above the field. Carry the answer into the field or close the card; reopen a closed answer until the next message.",
        "needs": "Uses the conversation's model and level and your allowance. Changes no files. With a Claude subscription it cannot read files.",
        "caption": "Side answer"
      },
      "workspace-subscriptions": {
        "name": "Workspace subscriptions",
        "desc": "Choose which ChatGPT subscription a workspace's conversations use.",
        "where": "Settings › AI › Subscriptions.",
        "shows": "Workspace lists side by side and the selected subscription beside the message field.",
        "needs": "A second ChatGPT sign-in. Turning the experiment off keeps each workspace’s sign-in, but workspaces on a separate sign-in cannot send new messages. To continue on your personal sign-in, move the workspace back before turning the experiment off.",
        "caption": "Workspace subscriptions"
      }
    },
    "picture": {
      "folder": "Moon Garden sketches",
      "scheduleConversation": "Weekly greenhouse check",
      "trialMessage": "Count the seeds in each packet.",
      "trialAction": "Read seeds.csv",
      "sideQuestion": "Where was the report saved?",
      "sideReply": "In the docs folder.",
      "subscriptionName": "Moon Garden plan",
      "personalWorkspace": "Personal notebook",
      "assignedWorkspace": "Moon Garden"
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
