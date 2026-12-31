# text/microsoftProtected.ts

Generated from web/src/text/microsoftProtected.ts; do not edit.

```tsx
import { catalog } from "../i18n";

const fi = {
  title: "Suojattu Microsoft-yhteys",
  pausedByRule:
    "Ylläpitäjä on asettanut suojatut Microsoft-yhteydet tauolle tällä palvelimella. Agentit eivät voi käyttää niitä, eikä uusia voi yhdistää. Yhteydet ja valintasi ovat tallessa, ja voit katkaista yhteyden.",
  intro:
    "Agentti ei näe kirjautumistasi. Sinä päätät, mitä se saa tehdä Microsoft-tililläsi.",
  loading: "Luetaan yhteyksiä…",
  connect: "Yhdistä Microsoft 365",
  connectAnother: "Yhdistä toinen organisaatio",
  signInAgain: "Kirjaudu uudelleen",
  disconnect: "Katkaise yhteys",
  refresh: "Tarkista",
  retry: "Yritä uudelleen",
  choose: "Valitse, mitä agentti saa",
  cancel: "Peruuta",
  close: "Sulje",
  done: "Valmis",
  save: "Tallenna valinta",
  unknownAccount: "Tuntematon tili",

  statusFailed: "Yhteyksien tilaa ei saatu luettua.",
  unchanged: (time: string) => `Tarkistettu klo ${time}. Mikään ei muuttunut.`,
  noApplication:
    "Ylläpitäjä ei ole vielä hyväksynyt yhtään organisaatiota tällä palvelimella.",
  connected: "Yhteys on valmis. Agentti ei saa vielä tehdä mitään.",
  signIn: {
    declined: "Kirjautuminen peruttiin Microsoftin sivulla.",
    expired: "Kirjautuminen jäi kesken tai vanheni.",
    site_limit: "Sivuston Microsoft 365 -raja esti kirjautumisen.",
    application:
      "Microsoft ei hyväksynyt tämän palvelimen sovellusta. Pyydä ylläpitäjää tarkistamaan se.",
    account_mismatch:
      "Microsoft vastasi toisen tilin tiedoilla, joten yhteyttä ei luotu.",
    unavailable: "Kirjautumista ei saatu valmiiksi, koska yhteys katkesi.",
    failed: "Kirjautuminen ei onnistunut.",
  },
  problem: {
    sign_in:
      "Kirjautuminen on uusittava, ennen kuin agentti pääsee Microsoftiin. Valintasi säilyvät.",
    withdrawn:
      "Ylläpitäjä on poistanut tämän organisaation käytöstä, joten agentti ei pääse yhteyteen.",
    application:
      "Ylläpitäjä on vaihtanut organisaation sovelluksen. Kirjaudu uudelleen ja valitse sitten, mitä agentti saa.",
    unsaved:
      "Viime valintaa ei saatu tallennettua. Agentti ei pääse yhteyteen, ennen kuin valitset uudelleen.",
    unreadable:
      "Yhteyden tietoja ei saada luettua, joten agentti ei pääse siihen. Katkaise yhteys ja yhdistä uudelleen.",
  },

  services: "Yhteyden tila",
  service: { files: "Tiedostot", mail: "Sähköposti", calendar: "Kalenteri" },
  switch: {
    files_read: {
      name: "Tiedostojen nimet",
      detail:
        "Etsiä SharePoint-sivustoja ja nähdä kirjastojen tiedostojen ja kansioiden nimet.",
    },
    files_content: {
      name: "Tiedostojen sisältö",
      detail:
        "Hakea tiedostojen sisällöstä ja ladata tiedostoja tälle palvelimelle.",
    },
    mail_read: {
      name: "Sähköpostin luku",
      detail: "Lukea ja hakea viestejä ja ladata niiden liitteitä.",
    },
    mail_drafts: {
      name: "Luonnokset",
      detail:
        "Kirjoittaa luonnoksia ja muuttaa niitä, jotka se on itse tehnyt.",
    },
    calendar_read: {
      name: "Kalenterin luku",
      detail:
        "Näyttää oman kalenterisi tapahtumat, myös yksityiset, ja vapaat sekä varatut ajat.",
    },
  },
  newBadge: "Uusi",
  serviceState: {
    allowed: "Sallittu",
    blocked: "Estetty",
    notGranted: "Microsoft ei myönnä",
    problem: "Ei käytössä",
  },
  agent: "Agentti",
  agentCount: (on: number, all: number) =>
    `Agentin käyttö: ${on}/${all} sallittu`,

  windowTitle: "Agentin käyttö",
  windowLead:
    "Valitse, mitä agenttisi saa tehdä tällä yhteydellä. Muutos tulee voimaan heti, myös kesken olevassa työssä.",
  bundle: {
    read: {
      name: "Lukeminen ja haku",
      detail: "Mitä agentti saa nähdä ja tuoda keskusteluun.",
    },
    change: {
      name: "Muutokset",
      detail:
        "Luonnokset jäävät Outlookin Luonnokset-kansioon, ja sinä lähetät ne itse.",
    },
  },
  bundleServices: (bundle: string) => `${bundle}: palvelut`,
  allowed: "Sallittu",
  blocked: "Estetty",
  partial: (on: number, all: number) => `Osittain: ${on}/${all}`,
  notGranted: "Microsoft ei myönnä",
  notGrantedReason:
    "Lukolla merkittyihin organisaatiosi ei ole antanut lupaa. Kun ylläpitäjä on lisännyt luvan Microsoftissa, kirjaudu uudelleen.",
  calendarNotGranted:
    "Organisaatiosi ei ole myöntänyt kalenterin lukuoikeutta. Pyydä Microsoft-ylläpitäjää hyväksymään se. Jos oikeus ei sen jälkeen näy tässä, kirjaudu uudelleen.",
  changedElsewhere:
    "Valinta oli jo muuttunut toisaalla. Näet nyt ajantasaisen tilan.",
  changeFailed: "Valintaa ei saatu tallennettua.",

  connectTitle: "Yhdistä Microsoft 365",
  connectLead:
    "Kirjaudut Microsoftin omalla sivulla. Aluksi agentti ei saa tehdä mitään, ja sinä valitset sallitut toiminnot.",
  organisation: "Organisaatio",
  continue: "Jatka Microsoftiin",
  connectFailed: "Kirjautumista ei saatu aloitettua.",

  disconnectTitle: (address: string) => `Katkaistaanko yhteys: ${address}?`,
  disconnectLead:
    "Kirjautuminen ja valinnat poistetaan tältä palvelimelta, ja agentin pääsy loppuu heti. Microsoftissa mitään ei poisteta.",
  disconnectFailed: "Yhteyttä ei saatu katkaistua. Yritä uudelleen.",
};

export const microsoftProtectedText = catalog(
  fi,
  {
    title: "Protected Microsoft connection",
    pausedByRule:
      "Your administrator has paused protected Microsoft connections on this server. Agents can't use them and new ones can't be connected. Your connections and choices are kept, and you can disconnect.",
    intro:
      "The agent never sees your sign-in. You decide what it may do in your Microsoft account.",
    loading: "Reading connections…",
    connect: "Connect Microsoft 365",
    connectAnother: "Connect another organization",
    signInAgain: "Sign in again",
    disconnect: "Disconnect",
    refresh: "Check",
    retry: "Try again",
    choose: "Choose what the agent may do",
    cancel: "Cancel",
    close: "Close",
    done: "Done",
    save: "Save this choice",
    unknownAccount: "Unknown account",

    statusFailed: "The connections' status could not be read.",
    unchanged: (time) => `Checked at ${time}. Nothing has changed.`,
    noApplication:
      "Your administrator has not approved any organization on this server yet.",
    connected: "The connection is ready. The agent may not do anything yet.",
    signIn: {
      declined: "The sign-in was canceled on Microsoft's page.",
      expired: "The sign-in was left unfinished or timed out.",
      site_limit: "The site's Microsoft 365 limit stopped the sign-in.",
      application:
        "Microsoft did not accept this server's application. Ask your administrator to check it.",
      account_mismatch:
        "Microsoft answered for a different account, so no connection was made.",
      unavailable:
        "The sign-in could not be finished because the connection was lost.",
      failed: "The sign-in did not work.",
    },
    problem: {
      sign_in:
        "You need to sign in again before the agent can reach Microsoft. Your choices are kept.",
      withdrawn:
        "Your administrator has withdrawn this organization, so the agent cannot use the connection.",
      application:
        "Your administrator has replaced the organization's application. Sign in again, then choose what the agent may do.",
      unsaved:
        "Your last choice could not be saved. The agent cannot use the connection until you choose again.",
      unreadable:
        "The connection's details cannot be read, so the agent cannot use it. Disconnect it and connect again.",
    },

    services: "Connection status",
    service: { files: "Files", mail: "Mail", calendar: "Calendar" },
    switch: {
      files_read: {
        name: "File names",
        detail:
          "Find SharePoint sites and see the names of files and folders in libraries.",
      },
      files_content: {
        name: "File contents",
        detail: "Search inside files and download files to this server.",
      },
      mail_read: {
        name: "Read mail",
        detail: "Read and search messages and download their attachments.",
      },
      mail_drafts: {
        name: "Drafts",
        detail: "Write drafts, and change the ones it wrote itself.",
      },
      calendar_read: {
        name: "Calendar reading",
        detail:
          "Shows events on your own calendar, including private events, and when you are free or busy.",
      },
    },
    newBadge: "New",
    serviceState: {
      allowed: "Allowed",
      blocked: "Blocked",
      notGranted: "Not granted by Microsoft",
      problem: "Not in use",
    },
    agent: "Agent",
    agentCount: (on, all) => `Agent access: ${on} of ${all} allowed`,

    windowTitle: "Agent access",
    windowLead:
      "Choose what your agent may do with this connection. A change takes effect immediately, even in work already running.",
    bundle: {
      read: {
        name: "Reading and search",
        detail: "What the agent may see and bring into a conversation.",
      },
      change: {
        name: "Changes",
        detail:
          "Drafts stay in Outlook's Drafts folder, and you send them yourself.",
      },
    },
    bundleServices: (bundle) => `${bundle}: services`,
    allowed: "Allowed",
    blocked: "Blocked",
    partial: (on, all) => `Partly: ${on} of ${all}`,
    notGranted: "Not granted by Microsoft",
    notGrantedReason:
      "Your organization has not granted what is marked with a lock. When your administrator has added it in Microsoft, sign in again.",
    calendarNotGranted:
      "Your organization hasn’t granted calendar read access. Ask your Microsoft admin to grant it. If access still doesn’t show here after that, sign in again.",
    changedElsewhere:
      "The choice had already changed somewhere else. You now see the current state.",
    changeFailed: "Your choice could not be saved.",

    connectTitle: "Connect Microsoft 365",
    connectLead:
      "You sign in on Microsoft's own page. At first the agent may not do anything; you choose what to allow.",
    organisation: "Organization",
    continue: "Continue to Microsoft",
    connectFailed: "The sign-in could not be started.",

    disconnectTitle: (address) => `Disconnect ${address}?`,
    disconnectLead:
      "The sign-in and your choices are removed from this server, and the agent loses access immediately. Nothing is deleted in Microsoft.",
    disconnectFailed: "The connection could not be removed. Try again.",
  },
  {
    connectAnother: "Connect another organisation",
    noApplication:
      "Your administrator has not approved any organisation on this server yet.",
    signIn: { declined: "The sign-in was cancelled on Microsoft's page." },
    problem: {
      withdrawn:
        "Your administrator has withdrawn this organisation, so the agent cannot use the connection.",
      application:
        "Your administrator has replaced the organisation's application. Sign in again, then choose what the agent may do.",
    },
    notGrantedReason:
      "Your organisation has not granted what is marked with a lock. When your administrator has added it in Microsoft, sign in again.",
    calendarNotGranted:
      "Your organisation hasn’t granted calendar read access. Ask your Microsoft admin to grant it. If access still doesn’t show here after that, sign in again.",
    organisation: "Organisation",
  },
);

```
