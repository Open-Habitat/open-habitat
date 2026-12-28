# text/serverResources.ts

Generated from web/src/text/serverResources.ts; do not edit.

```tsx
import { catalog } from "../i18n";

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
  silentNoContact: "Ei vastausta 15 sekuntiin. Luonnos säilyy.",
  silentContact: (contact: string) => `Viimeksi yhteys ${contact}.`,
  silentNoReading: (contact: string) =>
    `Viimeksi yhteys ${contact}. Ei aikaisempaa lukemaa.`,
  silentWithReading: (contact: string, reading: string) =>
    `Viimeksi yhteys ${contact}. Viimeisin lukema ${reading}.`,
  unavailableTitle: "Palvelu ei voi nyt vastata",
  unavailableBody: (reading?: string) =>
    reading
      ? `Palvelu vastasi, mutta lukemia ei saatu. Viimeisin lukema ${reading}.`
      : "Palvelu vastasi, mutta lukemia ei saatu.",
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
  missingBody:
    "Palvelin vastasi, mutta puuttuvat lukemat näytetään puuttuvina.",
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
  gib: (amount: string) => `${amount} GiB`,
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
  lastContact: (time: string) => `Viimeksi yhteys ${time}.`,
  lastReading: (time: string) => `Viimeisin lukema ${time}.`,
  draftKept: "Luonnos säilyy.",
  retry: "Yritä uudelleen",
  composeAdvice: {
    memory_low:
      "Muisti on vähissä. Odota ennen uutta isoa työtä. Katso palvelin.",
    disk_low:
      "Palvelimen levyllä on vähän tilaa. Odota ennen uusien tiedostojen tallentamista. Katso palvelin.",
    cpu_wait:
      "Työt odottavat suoritinta. Odota ennen uutta isoa työtä. Katso palvelin.",
    multiple:
      "Palvelimella on vähän tilaa. Odota ennen uutta isoa työtä. Katso palvelin.",
    missing: "Osa palvelimen lukemista puuttuu. Katso palvelin.",
    silent: "Palvelin ei vastaa. Luonnos säilyy. Katso palvelin.",
    unavailable: "Palvelu ei voi nyt vastata. Katso palvelin.",
    unreadable: "Palvelimen lukemaa ei saatu. Katso palvelin.",
  },
  admin: {
    short: "Palvelimen tila",
    title: (reasons: string) => `Palvelin varoittaa: ${reasons}`,
    body: "Palvelimen muisti, levytila tai suorittimen odotus on vähissä. Syyt ja ohjeet ovat Palvelin-sivulla.",
    open: "Avaa palvelin",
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
  silentNoContact: "No answer for 15 seconds. Your draft stays.",
  silentContact: (contact) => `Last contact at ${contact}.`,
  silentNoReading: (contact) =>
    `Last contact at ${contact}. No earlier reading.`,
  silentWithReading: (contact, reading) =>
    `Last contact at ${contact}. Latest reading at ${reading}.`,
  unavailableTitle: "The service cannot answer now",
  unavailableBody: (reading) =>
    reading
      ? `The service answered but gave no readings. Latest reading at ${reading}.`
      : "The service answered but gave no readings.",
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
  missingBody:
    "The server answered, but missing readings are shown as missing, not as zero.",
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
  lastContact: (time) => `Last contact ${time}.`,
  lastReading: (time) => `Latest reading ${time}.`,
  draftKept: "Your draft stays.",
  retry: "Try again",
  composeAdvice: {
    memory_low:
      "Memory is running low. Wait before new heavy work. See server.",
    disk_low:
      "The server's disk is running low. Wait before saving new files. See server.",
    cpu_wait:
      "Work is waiting for the processor. Wait before new heavy work. See server.",
    multiple:
      "There is little room on the server. Wait before new heavy work. See server.",
    missing: "Some server readings are missing. See server.",
    silent: "The server is not answering. Your draft stays. See server.",
    unavailable: "The service cannot answer now. See server.",
    unreadable: "No server reading was received. See server.",
  },
  admin: {
    short: "Server state",
    title: (reasons) => `The server warns: ${reasons}`,
    body: "The server's memory, disk space or processor wait is running low. The reasons and advice are on the Server page.",
    open: "Open server",
  },
});

```
