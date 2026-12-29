# text/serverResources.ts

Generated from web/src/text/serverResources.ts; do not edit.

```tsx
import { catalog, formatNumber } from "../i18n";

// The server's state (ADR 0060, slice 1): the Palvelin place, the page's
// gauges and plain counsel, the advice beside the message field and the
// administrator's bell notice. Percentages belong to the gauges; every
// sentence of advice names what to do and no pressure figure or percentage.
const fi = {
  place: "Palvelin",
  placeSaid: (reason: string) => `Palvelin, varoitus: ${reason}`,
  warningOnly: "Varoitus",
  warningLabel: "Varoitus",
  warningReason: {
    memory_low: "Muisti on vähissä",
    disk_low: "Levytila on vähissä",
    cpu_wait: "Työt odottavat suoritinta",
  },
  pageLabel: "Palvelimen tila",
  title: "Palvelin",
  returnToConversation: "← Keskusteluun",
  loadingTitle: "Luetaan palvelimen tilaa",
  loadingBody: "Ensimmäinen lukema tulee hetken kuluttua.",
  experimentOffTitle: "Kokeilu ei ole käytössä",
  experimentOffBody:
    "Kytke Palvelimen tila päälle kokeellisista ominaisuuksista, niin alat nähdä lukemat.",
  openSettings: "Avaa kokeilujen asetukset",
  loginEndedTitle: "Istunto on päättynyt",
  loginEndedBody: "Kirjaudu uudelleen jatkaaksesi.",
  silentTitle: "Palvelin ei vastaa",
  silentBody: (reading: string) =>
    `Ei vastausta 15 sekuntiin. Viimeinen lukema klo ${reading}. Työn tila ei ole tiedossa. Luonnos säilyy.`,
  silentNoReading:
    "Ei vastausta 15 sekuntiin. Työn tila ei ole tiedossa. Luonnos säilyy.",
  unavailableTitle: "Palvelin vastaa, mutta lukemia ei saada nyt.",
  unreadableTitle: "Lukemaa ei saatu",
  unreadableBody:
    "Palvelu vastasi, mutta lukemaa ei voitu käyttää. Yritämme uudelleen.",
  normalTitle: "Palvelimella on tilaa",
  warning: {
    memory_low: {
      title: "Muisti on vähissä",
      advice: "Odota ennen uutta isoa työtä.",
    },
    disk_low: {
      title: "Palvelimen levyllä on vähän tilaa",
      advice: "Odota ennen uusien tiedostojen tallentamista.",
    },
    cpu_wait: {
      title: "Työt odottavat suoritinta",
      advice: "Odota ennen uutta isoa työtä.",
    },
    multiple: {
      title: "Palvelimella on vähän tilaa",
      advice: "Odota ennen uutta isoa työtä.",
    },
  },
  unconfirmed: "Lukema puuttuu, joten tieto on vahvistamaton.",
  missingTitle: "Osa lukemista puuttuu",
  missingValue: "Ei lukemaa",
  memory: "Muisti",
  disk: "Palvelimen levy",
  cpu: "Suoritin",
  cpuTitle: (percent: string) => `Suoritin · ${percent} %`,
  cpuThreads: (threads: string) => `${threads} säiettä`,
  cpuThreadsWindow: (threads: string) => `${threads} säiettä · 2 min`,
  cpuAria: (low: string, high: string) =>
    `Suoritin viimeiset kaksi minuuttia, ${low}–${high} %`,
  cpuAriaLoading: (threads: string) => `Suorittimen kuorma, ${threads} säiettä`,
  threadAria: (index: string, percent: string) =>
    `Säie ${index} · ${percent} %`,
  threadsMissing: "Säiekohtaiset lukemat puuttuvat.",
  free: (amount: string) => `${amount} vapaana`,
  ofLimit: (used: string, limit: string) => `${used} / ${limit}`,
  gib: (amount: string) => `${amount} Gt`,
  percent: (value: string) => `${value} %`,
  memoryAria: (percent: string, detail: string) =>
    `Muisti ${percent} %, ${detail}`,
  missingAria: (name: string, value: string) => `${name} ${value}`,
  diskAria: (percent: string, detail: string) =>
    `Palvelimen levy ${percent} %, ${detail}`,
  quotaTitle: "Oma tallennuskiintiö",
  quotaNote: "Oma kiintiösi on erillinen palvelimen levystä.",
  quotaAria: (percent: string, used: string, limit: string) =>
    `Oma tallennuskiintiö ${percent} %, ${used} / ${limit}`,
  headerLast: (time: string) => `Viimeksi ${time}`,
  retry: "Yritä uudelleen",
  composeAdvice: {
    memory_low: "Muisti on vähissä. Odota ennen uutta isoa työtä.",
    disk_low:
      "Palvelimen levyllä on vähän tilaa. Odota ennen uusien tiedostojen tallentamista.",
    cpu_wait: "Työt odottavat suoritinta. Odota ennen uutta isoa työtä.",
    multiple: "Palvelimella on vähän tilaa. Odota ennen uutta isoa työtä.",
    missing: "Osa palvelimen lukemista puuttuu.",
    silent: "Palvelin ei vastaa. Luonnos säilyy.",
    unavailable: "Palvelin vastaa, mutta lukemia ei saada nyt.",
    unreadable: "Palvelimen lukemaa ei saatu.",
  },
  composeOpen: "Katso palvelimen tila",
  admin: {
    short: "Palvelimen tila",
    title: (reasons: string) => `Palvelin varoittaa: ${reasons}`,
    body: "Palvelimen muisti, levytila tai suorittimen odotus on vähissä. Syyt ja ohjeet ovat Palvelin-sivulla.",
    open: "Avaa palvelin",
  },
  ownWork: {
    heading: "Omat työt",
    pageLabel: "Omat työt",
    grouping: "Ryhmittely",
    groupConversations: "Keskustelut",
    groupProcesses: "Prosessit",
    searchPlaceholder: "Hae nimeä tai numeroa",
    searchLabel: "Suodata omia töitä",
    columns: {
      conversation: "Keskustelu",
      program: "Ohjelma",
      pid: "Nro",
      age: "Ikä",
      processor: "Suoritin",
      memory: "Muisti",
      threads: "Ytimiä",
      disk: "Levy",
    },
    memoryUnit: "Gt",
    threadsUnit: "Ytimiä",
    diskUnit: "Mt/s",
    sort: (column: string) => `Järjestä: ${column}`,
    sortedAsc: "nouseva",
    sortedDesc: "laskeva",
    conversationUnknown: "Tuntematon keskustelu",
    noConversation: "Ilman keskustelua",
    worker: "Worker",
    otherUse: "Muu käyttö",
    otherUseNote:
      "Muu käyttö sisältää välimuistin, järjestelmän ja muiden työt.",
    unknown: "Ei tietoa",
    programUnknown: "Ei tiedossa",
    noMatches: "Ei osumia.",
    truncated: "Osa omista töistä jäi näyttämättä.",
    partial: "Kaikkia töitä ei saatu luettua. Puuttuvat luvut näkyvät viivana.",
    unavailable: "Omien töiden lukemista ei saatu nyt.",
    unreadable: "Omien töiden lukemaa ei voitu käyttää.",
    lastKnown: (time: string) => `Viimeisin lukema klo ${time}.`,
    openConversation: (title: string) => `Avaa keskustelu ${title}`,
    sparkAria: (low: string, high: string) =>
      `Suorittimen käyttö, ${low}–${high} %`,
    sparkNoReading: "Suorittimen käytölle ei ole lukemaa.",
    seconds: (value: string) => `${value} s`,
    minutes: (value: string) => `${value} min`,
    hours: (value: string) => `${value} t`,
    process: {
      identity: (program: string, pid: string) => `${program} · ${pid}`,
      open: (name: string) => `Avaa prosessi ${name}`,
      back: "Takaisin töihin",
      elapsed: (age: string) => `Käynnissä ${age}`,
      stop: "Pysäytä…",
      confirm: "Pysäytä",
      question: "Pysäytetäänkö työ?",
      programs: (names: readonly string[], more: number) =>
        more === 1
          ? `Työhön kuuluu ${names.join(", ")} ja yksi muu.`
          : more > 1
            ? `Työhön kuuluu ${names.join(", ")} ja ${formatNumber(more)} muuta.`
            : `Työn ohjelmat: ${names.join(", ")}.`,
      consequences:
        "Pyyntö koskee koko työtä. Työ voi jäädä kesken ja tallentamattomat muutokset kadota.",
      cancel: "Peruuta",
      readOnly:
        "Pysäytys ei ole mahdollinen, koska työn käynnistäjää ei voida varmistaa.",
      readOnlyConversation:
        "Tätä työtä ei voi pysäyttää tästä. Jos agentti tekee sitä osana vuoroaan, käytä keskustelun Pysäytä-painiketta.",
      spent: "Olet jo pyytänyt pysäyttämään tämän työn.",
      worker: "Pyydä workerin käynnistänyttä agenttia peruuttamaan se.",
      openWorker: "Avaa worker",
      waitForRead: "Pysäytä vasta, kun palvelimelta on saatu uusi lukema.",
      waitForStop: "Odota edellisen pysäytyksen tulosta.",
      result: {
        pending: "Odotetaan, pysähtyykö työ.",
        stopped: "Työ päättyi pysäytyspyynnön jälkeen.",
        already_ended: "Työ oli jo päättynyt.",
        refused: "Työtä ei saatu pysäytettyä.",
        remaining: (names: readonly string[]) =>
          `Osa työstä on yhä käynnissä: ${names.join(", ")}.`,
        unknown: "Työn pysäytyksen tulosta ei tiedetä.",
      },
    },
    btopOpen: "Avaa btop",
    btopClose: "‹ Sulje pääte",
    btopTitle: "Pääte · btop",
    btopMissing:
      "btop ei ole asennettuna. Voit tarkistaa työt palvelimen näkymässä.",
    btopConnecting: "Avataan päätettä…",
    btopFailed: "Päätettä ei saatu auki.",
    btopEnded: "btop päättyi.",
    btopLogin: "Istunto on päättynyt. Kirjaudu uudelleen jatkaaksesi.",
  },
};

export const serverResourcesText = catalog(fi, {
  place: "Server",
  placeSaid: (reason) => `Server, warning: ${reason}`,
  warningOnly: "Warning",
  warningLabel: "Warning",
  warningReason: {
    memory_low: "Memory is running low",
    disk_low: "Disk space is running low",
    cpu_wait: "Work is waiting for the processor",
  },
  pageLabel: "Server state",
  title: "Server",
  returnToConversation: "← Conversation",
  loadingTitle: "Reading the server's state",
  loadingBody: "The first reading arrives in a moment.",
  experimentOffTitle: "Experiment is off",
  experimentOffBody:
    "Turn Server state on in the experimental features to see the readings.",
  openSettings: "Open experiment settings",
  loginEndedTitle: "Your session has ended",
  loginEndedBody: "Sign in again to continue.",
  silentTitle: "The server is not answering",
  silentBody: (reading) =>
    `No answer for 15 seconds. Latest reading at ${reading}. The state of the work is unknown. Your draft stays.`,
  silentNoReading:
    "No answer for 15 seconds. The state of the work is unknown. Your draft stays.",
  unavailableTitle: "The server answered, but readings cannot be fetched now.",
  unreadableTitle: "No reading was received",
  unreadableBody:
    "The service answered, but the reading could not be used. We will try again.",
  normalTitle: "There is room on the server",
  warning: {
    memory_low: {
      title: "Memory is running low",
      advice: "Wait before starting new heavy work.",
    },
    disk_low: {
      title: "The server's disk is running low",
      advice: "Wait before saving new files.",
    },
    cpu_wait: {
      title: "Work is waiting for the processor",
      advice: "Wait before starting new heavy work.",
    },
    multiple: {
      title: "There is little room on the server",
      advice: "Wait before starting new heavy work.",
    },
  },
  unconfirmed: "The reading is missing, so this is unconfirmed.",
  missingTitle: "Some readings are missing",
  missingValue: "No reading",
  memory: "Memory",
  disk: "Server disk",
  cpu: "Processor",
  cpuTitle: (percent) => `Processor · ${percent}%`,
  cpuThreads: (threads) => `${threads} threads`,
  cpuThreadsWindow: (threads) => `${threads} threads · 2 min`,
  cpuAria: (low, high) => `Processor, last two minutes, ${low}–${high}%`,
  cpuAriaLoading: (threads) => `Processor load, ${threads} threads`,
  threadAria: (index, percent) => `Thread ${index} · ${percent}%`,
  threadsMissing: "Per-thread readings are missing.",
  free: (amount) => `${amount} free`,
  ofLimit: (used, limit) => `${used} / ${limit}`,
  gib: (amount) => `${amount} GiB`,
  percent: (value) => `${value}%`,
  memoryAria: (percent, detail) => `Memory ${percent}%, ${detail}`,
  missingAria: (name, value) => `${name} ${value}`,
  diskAria: (percent, detail) => `Server disk ${percent}%, ${detail}`,
  quotaTitle: "Your storage quota",
  quotaNote: "Your quota is separate from the server's disk.",
  quotaAria: (percent, used, limit) =>
    `Your storage quota ${percent}%, ${used} / ${limit}`,
  headerLast: (time) => `Last contact ${time}`,
  retry: "Try again",
  composeAdvice: {
    memory_low: "Memory is running low. Wait before new heavy work.",
    disk_low: "The server's disk is running low. Wait before saving new files.",
    cpu_wait: "Work is waiting for the processor. Wait before new heavy work.",
    multiple: "There is little room on the server. Wait before new heavy work.",
    missing: "Some server readings are missing.",
    silent: "The server is not answering. Your draft stays.",
    unavailable: "The server answered, but readings cannot be fetched now.",
    unreadable: "No server reading was received.",
  },
  composeOpen: "See the server's state",
  admin: {
    short: "Server state",
    title: (reasons) => `The server warns: ${reasons}`,
    body: "The server's memory, disk space or processor wait is running low. The reasons and advice are on the Server page.",
    open: "Open server",
  },
  ownWork: {
    heading: "Your work",
    pageLabel: "Your work",
    grouping: "Grouping",
    groupConversations: "Conversations",
    groupProcesses: "Processes",
    searchPlaceholder: "Search by name or number",
    searchLabel: "Filter your work",
    columns: {
      conversation: "Conversation",
      program: "Program",
      pid: "No.",
      age: "Age",
      processor: "Processor",
      memory: "Memory",
      threads: "Cores",
      disk: "Disk",
    },
    memoryUnit: "GiB",
    threadsUnit: "cores",
    diskUnit: "MB/s",
    sort: (column) => `Sort by: ${column}`,
    sortedAsc: "ascending",
    sortedDesc: "descending",
    conversationUnknown: "Unknown conversation",
    noConversation: "Without a conversation",
    worker: "Worker",
    otherUse: "Other use",
    otherUseNote: "Other use includes cache, system services and other work.",
    unknown: "No information",
    programUnknown: "Not known",
    noMatches: "No matches.",
    truncated: "Some of your work is not shown.",
    partial: "Not all work could be read. Missing figures are shown as a dash.",
    unavailable: "Your work could not be read now.",
    unreadable: "Your work could not be used.",
    lastKnown: (time) => `Latest reading at ${time}.`,
    openConversation: (title) => `Open conversation ${title}`,
    sparkAria: (low, high) => `Processor use, ${low}–${high}%`,
    sparkNoReading: "No processor-use reading.",
    seconds: (value) => `${value} s`,
    minutes: (value) => `${value} min`,
    hours: (value) => `${value} h`,
    process: {
      identity: (program, pid) => `${program} · ${pid}`,
      open: (name) => `Open process ${name}`,
      back: "Back to work list",
      elapsed: (age) => `Running for ${age}`,
      stop: "Stop…",
      confirm: "Stop",
      question: "Stop this job?",
      programs: (names, more) =>
        more > 0
          ? `This job includes ${names.join(", ")} and ${formatNumber(more)} more.`
          : `Programs in this job: ${names.join(", ")}.`,
      consequences:
        "This asks the whole job to stop. Work may be left unfinished and unsaved changes may be lost.",
      cancel: "Cancel",
      readOnly:
        "Stop is unavailable because the process that started this job cannot be verified.",
      readOnlyConversation:
        "You can't stop this work here. If the agent is doing it during its turn, use Stop in the conversation.",
      spent: "You have already requested a stop for this job.",
      worker: "Ask the agent that started this worker to cancel it.",
      openWorker: "Open worker",
      waitForRead:
        "Wait for a fresh reading from the server before stopping the job.",
      waitForStop: "Wait for the result of the previous stop request.",
      result: {
        pending: "Waiting for the job to stop.",
        stopped: "The job ended after you requested Stop.",
        already_ended: "The job had already ended.",
        refused: "The job could not be stopped.",
        remaining: (names) =>
          `Part of the job is still running: ${names.join(", ")}.`,
        unknown: "The job's stop result is unknown.",
      },
    },
    btopOpen: "Open btop",
    btopClose: "‹ Close terminal",
    btopTitle: "Terminal · btop",
    btopMissing:
      "btop is not installed. You can check your work on the server page.",
    btopConnecting: "Opening the terminal…",
    btopFailed: "The terminal could not be opened.",
    btopEnded: "btop ended.",
    btopLogin: "Your session has ended. Sign in again to continue.",
  },
});

```
