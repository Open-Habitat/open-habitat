# text/status.ts

Generated from web/src/text/status.ts; do not edit.

```tsx
import { catalog, formatNumber, plural } from "../i18n";

// The frame's status words: the connection banner (components/Status.tsx),
// the bell's items (app/statusItems.tsx, app/StoragePressure.tsx), the rail's
// conversation and workspace states (components/agentPresentation.ts,
// app/railNow.ts, app/WorkspaceRailView.tsx).
const fi = {
  connection: {
    loading: {
      title: "Ladataan palvelimen tilaa",
      detail: "Haetaan tuoreita tietoja…",
    },
    "resnapshot-required": {
      title: "Tiedot on tarkistettava uudelleen",
      detail:
        "Yhteys oli poikki liian pitkään, jotta päivityksiä voisi jatkaa suoraan.",
    },
    "version-changed": {
      title: "Palvelin päivitettiin",
      detail: "Lataa sivu uudelleen; luonnokset säilyvät.",
    },
    "part-failed": {
      title: "Osa sivusta ei latautunut",
      detail: "Lataa sivu uudelleen; luonnokset säilyvät.",
    },
    "authentication-required": {
      title: "Istunto puuttuu tai on vanhentunut",
      detail: "Kirjaudu uudelleen jatkaaksesi.",
    },
    "daemon-unavailable": {
      title: "Yhteyttä ei saatu",
      detail:
        "Tietoja ei voitu tarkistaa. Tämä ei tarkoita, että työsi olisi kadonnut.",
    },
    "host-read-only": {
      title: "Työtiloja ei voi nyt muuttaa",
      detail: "Yhteys toimii, mutta työtilojen muokkaus ei ole käytettävissä.",
    },
  } as Record<string, { title: string; detail: string }>,
  // One steady notice for a connection that is down, reconnecting or
  // retrying: the words do not change between attempts, so a flaky network
  // does not make the banner flicker (components/Status.tsx).
  interrupted: "Yhteys palvelimeen on poikki",
  interruptedDetail: (at?: string) =>
    `Yhdistetään uudelleen itsestään. ${at ? `Näet klo ${at} vahvistetut tiedot.` : "Näet viimeksi vahvistetut tiedot."} Luonnos ja lukukohta säilyvät, ja lähettäminen odottaa yhteyttä.`,
  alsoReadOnly: " Työtilojen muokkaus ei myöskään ole käytettävissä.",
  lastConfirmed: "Näet viimeksi vahvistetut tiedot.",
  connect: "Yhdistä",
  retry: "Yritä uudelleen",
  quotasShort: "Kiintiöt yli levyn",
  quotasTitle: "Kiintiöt ylittävät palvelimen levyn",
  quotasMeta: (limits: string, disk: string) =>
    `${limits} kiintiöitä · ${disk} levyä`,
  quotasBody:
    "Jos kaikki käyttävät kiintiönsä, levy täyttyy ennen kiintiöitä. Silloin kenenkään tallennus ei onnistu.",
  diskPlace: "Palvelin › Levytila",
  githubDown: "GitHub poikki",
  versionShort: "Uusi versio",
  versionTitle: "Uusi versio on saatavilla",
  versionMeta: "Luonnokset säilyvät",
  versionBody:
    "Lataa sivu uudelleen, niin saat uusimmat korjaukset. Luonnokset säilyvät.",
  reload: "Lataa uudelleen",
  later: "Myöhemmin",
  serverDisk: "Palvelimen levy",
  yourStorage: "Tallennustilasi",
  full: "Tila täynnä",
  critical: "Tila melkein täynnä",
  near: "Tila lähes täynnä",
  fullTitle: (what: string) => `${what} on täynnä`,
  nearTitle: (what: string, critical: boolean, percent: number) =>
    `${what} on ${critical ? "melkein" : "lähes"} täynnä (${percent} %)`,
  storageBody: (
    shared: boolean,
    critical: boolean,
    full: boolean,
    unavailable: boolean,
  ) =>
    `${shared ? "Levy on kaikkien käyttäjien yhteinen; myös muiden tiedostot täyttävät sitä. " : ""}${critical ? "Kun tila loppuu, tallennukset katkeavat kesken, myös agenttien kirjoittamat keskusteluhistoriat. " : ""}${full ? "Agentti ei pysty työskentelemään täydellä tallennustilalla, koska se ei voi tallentaa keskustelua. Vapauta tilaa itse kohdassa Tallennustila ja roskakori: tyhjennä roskakori tai poista työtila ja sitten roskakorista. Sen jälkeen agentti voi siivota loput. Tallennus on voinut epäonnistua. Viestejä ei lähetetä uudelleen automaattisesti." : "Vapauta tilaa roskakorista tai pyydä agenttia siivoamaan tarpeettomia tiedostoja, esimerkiksi käännösvälimuistit ja vanhat worktreet. Roskakoriin siirtäminen ei vapauta tilaa ennen sen tyhjentämistä."}${unavailable ? " Tallennustilaa ei voitu tarkistaa; tämä on viimeisin tieto." : ""}`,
  storageOpen: "Tallennustila ja roskakori",
  recheckStorage: "Tarkista vapautettu tila",
  allGood: "Kaikki kunnossa. Kello katoaa, kun suljet tämän.",
  activity: {
    done: "Valmis",
    working: "Työskentelee",
    background: "Odottaa taustatyötä",
    waiting: "Odottaa sinua",
    unknown: "Tila ei tiedossa",
    doneShort: "valmis",
    workingShort: "työssä",
    waitingShort: "odottaa",
  },
  wait: {
    for: (what: string) => `Odottaa: ${what}`,
    since: (at: string) => `alkaen ${at}`,
    workers: (n: number) => `${formatNumber(n)} workeria`,
    processes: (n: number) => `${formatNumber(n)} prosessia`,
    worker: "workeria",
  },
  operation: {
    disconnected: "Yhteys poikki",
    uncertain: "Lähetys epävarma",
    rejected: "Viesti hylättiin",
    pending: "Odottaa kuittausta",
    stopping: "Pysäytetään",
  },
  control: {
    readOnly: "Vain luku",
    unavailable: "Ohjaus ei saatavilla",
    unknown: "Ohjaus ei tiedossa",
  },
  newAttention: "Uusi",
  rail: {
    turnError: "Vuoro päättyi virheeseen",
    workerFailed: "Worker epäonnistui",
    undelivered: "Viesti jäi toimittamatta",
    newReply: "Uusi vastaus",
    readReply: "Luettu · odottaa vastaustasi",
    raised: "Nostit Sinun vuoroosi",
    asks: "Kysyy sinulta",
    crashed: "Pi kaatui",
    turnCut: "Työ katkesi kesken",
    working: "Työskentelee",
    background: "Odottaa taustatyötä",
    backgroundService: (names: string) => `Taustalla käynnissä: ${names}`,
    workerWorking: "Worker työskentelee",
    workerWaiting: "Worker pysähtyi · odottaa agenttia",
    waitingWake: "Odottaa herätystä",
    closing: "Suljetaan…",
    historyUnreadable: "Historia ei luettavissa",
    historyUnknown: "Historiaa ei voitu tarkistaa",
    hintYours: (n: number) => `${n} odottaa sinua`,
    hintWorking: (n: number) => `${n} käynnissä`,
    hintBackground: (n: number) => `${n} odottaa taustatyötä`,
    hintWaiting: (n: number) => `${n} odottaa viestiä`,
  },
  sources: {
    confirmed: "Vahvistettu",
    absent: "Lähde puuttuu",
    unavailable: "Lähde ei ole saatavilla",
    unknown: "Tieto ei ole tiedossa",
    conflicting: "Ristiriitainen tieto",
  } as Record<string, string>,
  server: "Palvelin",
  connected: "Yhdistetty",
  incomplete: "Tietoja puuttuu",
  found: (n: number) => `${n} löydettyä`,
  disconnectedReason: "Yhteys poikki.",
  readOnlyReason: "Vain luku.",
  directory: "Hakemisto",
  readOnly: "Vain luku",
  newConversation: "Uusi keskustelu",
  workspaceIcon: (name: string) => `Työtila ${name}`,
  openWorkspacePage: "Avaa työtilasivu",
  refresh: "Päivitä",
  clearSearch: "Tyhjennä haku",
  unavailableAction: "Toiminto ei ole käytettävissä.",
  bellLabel: (n: number, danger?: string) =>
    `Ilmoitukset: ${n ? `${n} voimassa` : "ei voimassa olevia"}${danger ? `, ${danger}` : ""}`,
  notices: "Ilmoitukset",
  ownGroup: "Sinun",
  serverGroup: "Palvelin",
};

export const statusText = catalog(fi, {
  connection: {
    loading: {
      title: "Loading the server's state",
      detail: "Fetching fresh information…",
    },
    "resnapshot-required": {
      title: "The information must be checked again",
      detail:
        "The connection was down too long for the updates to continue directly.",
    },
    "version-changed": {
      title: "The server was updated",
      detail: "Reload the page; drafts are kept.",
    },
    "part-failed": {
      title: "Part of the page did not load",
      detail: "Reload the page; drafts are kept.",
    },
    "authentication-required": {
      title: "The session is missing or has expired",
      detail: "Sign in again to continue.",
    },
    "daemon-unavailable": {
      title: "No connection",
      detail:
        "The information could not be checked. This does not mean your work is lost.",
    },
    "host-read-only": {
      title: "Workspaces cannot be changed now",
      detail: "The connection works, but editing workspaces is not available.",
    },
  },
  interrupted: "The connection to the server is interrupted",
  interruptedDetail: (at) =>
    `Reconnecting by itself. ${at ? `You see the information confirmed at ${at}.` : "You see the information last confirmed."} Your draft and reading place stay, and sending waits for the connection.`,
  alsoReadOnly: " Editing workspaces is not available either.",
  lastConfirmed: "You see the information last confirmed.",
  connect: "Connect",
  retry: "Try again",
  quotasShort: "Quotas exceed the disk",
  quotasTitle: "The quotas exceed the server's disk",
  quotasMeta: (limits, disk) => `${limits} of quotas · ${disk} of disk`,
  quotasBody:
    "If everyone uses their quota, the disk fills before the quotas do. Then nobody's saves succeed.",
  diskPlace: "Server › Disk space",
  githubDown: "GitHub down",
  versionShort: "New version",
  versionTitle: "A new version is available",
  versionMeta: "Drafts stay",
  versionBody: "Reload the page to get the latest fixes. Drafts stay.",
  reload: "Reload",
  later: "Later",
  serverDisk: "The server's disk",
  yourStorage: "Your storage",
  full: "Storage full",
  critical: "Storage almost full",
  near: "Storage nearly full",
  fullTitle: (what) => `${what} is full`,
  nearTitle: (what, critical, percent) =>
    `${what} is ${critical ? "almost" : "nearly"} full (${percent} %)`,
  storageBody: (shared, critical, full, unavailable) =>
    `${shared ? "The disk is shared by all users; others' files fill it too. " : ""}${critical ? "When space runs out, saves break off midway, including the conversation histories agents write. " : ""}${full ? "An agent cannot work while storage is full, because it cannot save the conversation. Free space yourself under Storage and Trash: empty the Trash, or delete a workspace and then delete it from the Trash. After that an agent can clean up the rest. A save may have failed. Messages are not sent again automatically." : "Free space from the Trash or ask an agent to clean up unneeded files, for example build caches and old worktrees. Moving to the Trash does not free space until it is emptied."}${unavailable ? " The storage could not be checked; this is the latest information." : ""}`,
  storageOpen: "Storage and Trash",
  recheckStorage: "Check the freed space",
  allGood: "All is well. The bell disappears when you close this.",
  activity: {
    done: "Done",
    working: "Working",
    background: "Waiting for background work",
    waiting: "Waiting for you",
    unknown: "State unknown",
    doneShort: "done",
    workingShort: "working",
    waitingShort: "waiting",
  },
  wait: {
    for: (what) => `Waiting for: ${what}`,
    since: (at) => `since ${at}`,
    workers: (n) =>
      `${formatNumber(n)} ${plural("en", n, { one: "worker", other: "workers" })}`,
    processes: (n) =>
      `${formatNumber(n)} ${plural("en", n, { one: "process", other: "processes" })}`,
    worker: "a worker",
  },
  operation: {
    disconnected: "Disconnected",
    uncertain: "Sending uncertain",
    rejected: "Message rejected",
    pending: "Waiting for acknowledgement",
    stopping: "Stopping",
  },
  control: {
    readOnly: "Read only",
    unavailable: "Control unavailable",
    unknown: "Control unknown",
  },
  newAttention: "New",
  rail: {
    turnError: "The turn ended in an error",
    workerFailed: "Worker failed",
    undelivered: "Message not delivered",
    newReply: "New reply",
    readReply: "Read · waiting for your reply",
    raised: "You raised it to Your turn",
    asks: "Asking you",
    crashed: "Pi crashed",
    turnCut: "Work cut off mid-turn",
    working: "Working",
    background: "Waiting for background work",
    backgroundService: (names: string) => `Running in the background: ${names}`,
    workerWorking: "Worker working",
    workerWaiting: "Worker stopped · waiting for the agent",
    waitingWake: "Waiting for a wake",
    closing: "Closing…",
    historyUnreadable: "History unreadable",
    historyUnknown: "History could not be checked",
    hintYours: (n) => `${n} waiting for you`,
    hintWorking: (n) => `${n} running`,
    hintBackground: (n) => `${n} waiting for background work`,
    hintWaiting: (n) => `${n} waiting for a message`,
  },
  sources: {
    confirmed: "Confirmed",
    absent: "Source missing",
    unavailable: "Source not available",
    unknown: "Not known",
    conflicting: "Conflicting information",
  },
  server: "Server",
  connected: "Connected",
  incomplete: "Information missing",
  found: (n) => `${n} found`,
  disconnectedReason: "Disconnected.",
  readOnlyReason: "Read only.",
  directory: "Directory",
  readOnly: "Read only",
  newConversation: "New conversation",
  workspaceIcon: (name) => `Workspace ${name}`,
  openWorkspacePage: "Open workspace page",
  refresh: "Refresh",
  clearSearch: "Clear search",
  unavailableAction: "The action is not available.",
  bellLabel: (n, danger) =>
    `Notices: ${n ? `${n} active` : "none active"}${danger ? `, ${danger}` : ""}`,
  notices: "Notices",
  ownGroup: "Yours",
  serverGroup: "Server",
});

```
