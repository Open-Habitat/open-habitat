# text/serverHistory.ts

Generated from web/src/text/serverHistory.ts; do not edit.

```tsx
import { catalog } from "../i18n";

// The administrator's Historia on /server (ADR 0060, slice 5): the hour and
// day of readings, warnings and gaps, and this tab's own contact breaks.
const fi = {
  history: "Historia",
  now: "Nyt",
  rangeLabel: "Aikaväli",
  hour: "Tunti",
  day: "Vuorokausi",
  timeLabel: "Mittausaika",
  momentNow: (time: string) => `Nyt ${time}`,
  momentLast: (time: string) => `Viimeksi ${time}`,
  momentPast: (time: string) => `Klo ${time}`,
  previousDay: (time: string) => `Eilen ${time}`,
  loading: "Luetaan historiaa…",
  unavailableTitle: "Historiaa ei saada nyt",
  unavailableBody: "Viimeksi saatu historia säilyy näkyvillä.",
  unreadableTitle: "Historiaa ei voitu käyttää",
  unreadableBody:
    "Palvelu vastasi, mutta historiaa ei voitu lukea. Yritämme uudelleen.",
  retry: "Yritä uudelleen",
  emptyTitle: "Mittauksia ei ole vielä",
  emptyBody: "Palvelimen lukemia ei ole tallennettu tälle aikavälille.",
  collectionOffTitle: "Keruu on pois päältä",
  collectionOffBody:
    "Palvelin ei kerää historiaa, kunnes sivuston sääntö sallii sen.",
  storageNote:
    "Tallennettu historia sisältää koneen lukemia tunnin tarkkoina näytteinä ja vuorokauden minuuttikoosteina, ja se vanhenee vuorokaudessa.",
  openRule: "Avaa keruun sääntö",
  metrics: {
    memory: "Käytettävissä oleva muisti",
    cpu: "Suorittimen käyttö",
    disk: "Vapaa levytila",
    memoryPressure: "Muistia odotettu · 10 s",
  },
  noReading: "Ei lukemaa",
  memoryFigure: (available: string, total: string, percent: string) =>
    `${available} / ${total} · ${percent} %`,
  diskFigure: (free: string, total: string) => `${free} / ${total}`,
  percent: (value: string) => `${value} %`,
  gib: (value: string) => `${value} Gt`,
  dayRange: (min: string, max: string) => `Pienin ${min}, suurin ${max}`,
  plotAria: (label: string, low: string, high: string) =>
    `${label}, ${low}–${high}`,
  warningReason: {
    memory_low: "Muisti on vähissä",
    disk_low: "Levytila on vähissä",
    cpu_wait: "Työt odottavat suoritinta",
    multiple: "Palvelimella on vähän tilaa",
  },
  warningPastReason: {
    memory_low: "Muisti oli vähissä",
    disk_low: "Levytila oli vähissä",
    cpu_wait: "Työt odottivat suoritinta",
    multiple: "Palvelimella oli vähän tilaa",
  },
  warningLabel: (reason: string, time: string) => `${reason} · klo ${time}`,
  warningActive: (reason: string, time: string) =>
    `${reason} klo ${time} alkaen.`,
  warningEnded: (reason: string, start: string, end: string) =>
    `${reason} klo ${start}–${end}.`,
  gapLabel: (start: string, end: string) => `Katko ${start}–${end}`,
  gapPast: (start: string, end: string) =>
    `Tiedot puuttuivat klo ${start}–${end}.`,
  gapOngoing: (start: string, end: string) =>
    `Tiedot puuttuvat klo ${start}–${end}.`,
  sliderValue: (time: string, figures: string) => `${time}: ${figures}`,
  metricValue: (label: string, value: string) => `${label} ${value}`,
  footnote:
    "Muistin varoitusraja on 15 %. Muistipaine kertoo, kuinka suuren osan ajasta työ odotti muistia. Katkos viivassa tarkoittaa puuttuvaa tietoa.",
  events: {
    showEarlier: (count: string) => `Näytä aiemmat (${count})`,
    lastReading: "Viimeinen lukema ennen katkoa.",
    continued: "Lukemat jatkuvat.",
    memoryFact: (memory: string) => `Muistia ${memory}.`,
    pressureFact: (pressure: string) => `Odotusta ${pressure}.`,
    warningDisk: (free: string, total: string) =>
      `Vapaata levytilaa ${free} / ${total}.`,
    warningCpu: (percent: string) => `Suorittimen odotusta ${percent}.`,
  },
  contact: {
    warningFigures: (available: string, percent: string) =>
      `Käytettävissä ${available} (${percent} %).`,
    lastResponse: "Viimeinen vastaus ennen katkoa.",
    lastResponseFigures: (memory: string, pressure: string) =>
      `Muistia ${memory}, odotusta ${pressure}.`,
    noResponse: "Vastausta ei tullut 15 sekuntiin. Katkon syy ei ole tiedossa.",
    returned: "Yhteys palasi.",
  },
};

export const serverHistoryText = catalog(fi, {
  history: "History",
  now: "Now",
  rangeLabel: "Time range",
  hour: "Hour",
  day: "Day",
  timeLabel: "Reading time",
  momentNow: (time) => `Now ${time}`,
  momentLast: (time) => `Last ${time}`,
  momentPast: (time) => `At ${time}`,
  previousDay: (time) => `Yesterday ${time}`,
  loading: "Reading history…",
  unavailableTitle: "History cannot be read now",
  unavailableBody: "The latest history stays visible.",
  unreadableTitle: "History could not be used",
  unreadableBody:
    "The service answered, but the history could not be read. We will try again.",
  retry: "Try again",
  emptyTitle: "No measurements yet",
  emptyBody: "No server readings have been stored for this time range.",
  collectionOffTitle: "Collection is off",
  collectionOffBody:
    "The server does not collect history until the site rule allows it.",
  storageNote:
    "Stored history holds the machine's readings as exact samples for an hour and minute summaries for a day, and it expires after a day.",
  openRule: "Open the collection rule",
  metrics: {
    memory: "Available memory",
    cpu: "Processor use",
    disk: "Free disk space",
    memoryPressure: "Memory waited · 10 s",
  },
  noReading: "No reading",
  memoryFigure: (available, total, percent) =>
    `${available} / ${total} · ${percent}%`,
  diskFigure: (free, total) => `${free} / ${total}`,
  percent: (value) => `${value}%`,
  gib: (value) => `${value} GiB`,
  dayRange: (min, max) => `Low ${min}, high ${max}`,
  plotAria: (label, low, high) => `${label}, ${low}–${high}`,
  warningReason: {
    memory_low: "Memory is running low",
    disk_low: "Disk space is running low",
    cpu_wait: "Work is waiting for the processor",
    multiple: "There is little room on the server",
  },
  warningPastReason: {
    memory_low: "Memory was running low",
    disk_low: "Disk space was running low",
    cpu_wait: "Work was waiting for the processor",
    multiple: "There was little room on the server",
  },
  warningLabel: (reason, time) => `${reason} · at ${time}`,
  warningActive: (reason, time) => `${reason} since ${time}.`,
  warningEnded: (reason, start, end) => `${reason} from ${start} to ${end}.`,
  gapLabel: (start, end) => `Gap ${start}–${end}`,
  gapPast: (start, end) => `Data was missing at ${start}–${end}.`,
  gapOngoing: (start, end) => `Data is missing at ${start}–${end}.`,
  sliderValue: (time, figures) => `${time}: ${figures}`,
  metricValue: (label, value) => `${label} ${value}`,
  footnote:
    "The memory warning threshold is 15%. Memory pressure tells how much of the time work waited for memory. A break in the line means missing data.",
  events: {
    showEarlier: (count) => `Show earlier (${count})`,
    lastReading: "Last reading before the break.",
    continued: "Readings continued.",
    memoryFact: (memory) => `Memory ${memory}.`,
    pressureFact: (pressure) => `Wait ${pressure}.`,
    warningDisk: (free, total) => `Free disk space ${free} / ${total}.`,
    warningCpu: (percent) => `Processor wait ${percent}.`,
  },
  contact: {
    warningFigures: (available, percent) =>
      `${available} available (${percent}%).`,
    lastResponse: "Last answer before the break.",
    lastResponseFigures: (memory, pressure) =>
      `Memory ${memory}, wait ${pressure}.`,
    noResponse: "No answer for 15 seconds. The cause of the break is unknown.",
    returned: "The connection returned.",
  },
});

```
