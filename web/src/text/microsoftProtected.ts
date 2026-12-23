import { catalog } from "../i18n";

const fi = {
  title: "Suojattu Microsoft-yhteys",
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
  noApplication:
    "Ylläpitäjä ei ole vielä hyväksynyt yhtään organisaatiota tällä palvelimella.",
  connected: "Yhteys on valmis. Agentti ei saa vielä tehdä mitään.",
  signIn: {
    declined: "Kirjautuminen peruttiin Microsoftin sivulla.",
    expired: "Kirjautuminen jäi kesken tai vanheni.",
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
  service: { files: "Tiedostot" },
  serviceDetail: {
    files:
      "Agentti voi etsiä SharePoint-sivustoja ja nähdä kirjaston tiedostojen ja kansioiden nimet. Tiedostojen sisältöä se ei voi avata.",
  },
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
      detail:
        "Sivustojen haku sekä kirjastojen tiedostojen ja kansioiden nimet. Ei tiedostojen sisältöä.",
    },
  },
  bundleServices: (bundle: string) => `${bundle}: palvelut`,
  allowed: "Sallittu",
  blocked: "Estetty",
  partial: (on: number, all: number) => `Osittain: ${on}/${all} palvelua`,
  notGranted: "Microsoft ei myönnä",
  notGrantedReason:
    "Organisaatiosi ei ole myöntänyt tätä oikeutta. Ylläpitäjä voi lisätä sen Microsoftissa.",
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
    noApplication:
      "Your administrator has not approved any organization on this server yet.",
    connected: "The connection is ready. The agent may not do anything yet.",
    signIn: {
      declined: "The sign-in was canceled on Microsoft's page.",
      expired: "The sign-in was left unfinished or timed out.",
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
    service: { files: "Files" },
    serviceDetail: {
      files:
        "The agent can find SharePoint sites and see the names of the files and folders in a library. It cannot open a file's contents.",
    },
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
        detail:
          "Finding sites, and the names of files and folders in libraries. Not file contents.",
      },
    },
    bundleServices: (bundle) => `${bundle}: services`,
    allowed: "Allowed",
    blocked: "Blocked",
    partial: (on, all) => `Partly: ${on} of ${all} services`,
    notGranted: "Not granted by Microsoft",
    notGrantedReason:
      "Your organization has not granted this permission. Your administrator can add it in Microsoft.",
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
      "Your organisation has not granted this permission. Your administrator can add it in Microsoft.",
    organisation: "Organisation",
  },
);
