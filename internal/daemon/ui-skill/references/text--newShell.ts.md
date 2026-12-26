# text/newShell.ts

Generated from web/src/text/newShell.ts; do not edit.

```tsx
import { catalog, plural } from "../i18n";

// The new shell's strip of places (components/NewShellPlaces.tsx) and the
// page of workspaces with its shared archive (app/WorkspacesPage.tsx).
const fi = {
  places: {
    group: "Paikat",
    spaces: "Työtilat",
    shares: "Tuotokset",
    schedules: "Ajastukset",
    browser: "Selain",
    resources: "Käytössä",
    search: "Haku",
    searchSaid: "Hae keskusteluista",
  },
  first: {
    title: "Mitä haluat tehdä?",
    body: "Kirjoita se omin sanoin. Ensimmäiselle asiallesi syntyy työtila muistiinpanot.",
    failed: "Työtilan luonti ei onnistunut. Viesti jäi kenttään.",
  },
  page: {
    title: "Työtilat",
    summary: (waiting: number, running: number) =>
      `${waiting ? `${waiting} odottaa sinua` : "Mikään ei odota sinua"}${running ? ` · ${running} käynnissä` : ""}`,
    addWorkspace: "Uusi työtila",
    archive: "Arkisto",
    archiveJump: "Siirry arkistoon",
    waitingSection: "Odottaa sinua",
    newWaiting: (n: number) =>
      n === 1 ? "1 uusi odottaa" : `${n} uutta odottaa`,
    showNew: "Näytä",
    next: "Seuraavaksi",
    allWorkspaces: "Kaikki työtilat",
    workspaceWaiting: (n: number) =>
      `${n}\u00a0${plural("fi", n, { one: "odottaa", other: "odottaa" })}`,
    workspaceRunning: "käynnissä",
    workspaceNew: "uusi",
    usedMinutes: (n: number) => `${n} min`,
    usedHours: (n: number) => `${n} t`,
    usedDays: (n: number) => `${n} pv`,
    usedWeeks: (n: number) => `${n} vk`,
    usedMonths: (n: number) => `${n} kk`,
    startIn: (name: string) => `Uusi keskustelu työtilassa ${name}`,
    hidden: "Piilotetut",
    hiddenNote: "piilotettu",
    restore: "Palauta",
    restoreWorkspace: (name: string) => `Palauta ${name}`,
    archiveHeading: "Arkisto",
    over: (n: number) => `yli ${n}`,
    searchLabel: "Hae keskusteluista",
    searchPlaceholder: "Hae keskusteluista",
    clearSearch: "Tyhjennä haku",
    workspaceFilter: "Työtila",
    allWorkspaceOptions: "Kaikki työtilat",
    workspaceOption: (name: string, count: number, hidden: boolean) =>
      `${name} · ${count}${hidden ? " (piilotettu)" : ""}`,
    archivePartial:
      "Arkistoa ei saatu luettua kokonaan. Vanhempia keskusteluja voi puuttua tästä ja hausta.",
    readAgain: "Lue uudelleen",
    archiveEmpty:
      "Arkisto on tyhjä. Arkistoimasi keskustelut tulevat tähän, joka työtilasta.",
    archiveEmptyWorkspace: (name: string) =>
      `Työtilassa ${name} ei ole arkistoituja keskusteluja.`,
    foundOpen: "Avoimet",
    foundArchive: "Arkisto",
    noResults: (query: string, workspace?: string) =>
      workspace
        ? `Ei osumia: ”${query}” työtilassa ${workspace}. Kokeile lyhyempää sanaa tai kaikkia työtiloja.`
        : `Ei osumia: ”${query}”. Kokeile lyhyempää sanaa.`,
    showOlder: "Näytä vanhempia",
    showMore: "Näytä lisää",
    restored: "Palautettu, taas avoimissa",
    today: "Tänään",
    yesterday: "Eilen",
    thisWeek: "Tällä viikolla",
    lastWeek: "Viime viikolla",
    earlierInMonth: (month: string) => `Aiemmin ${month}ssa`,
    monthYear: (month: string, year?: string) =>
      year ? `${month} ${year}` : month,
    archivedSaid: "arkistoitu",
    restoredSaid: "palautettu",
    searchBuilding: "Haetaan…",
    searchFailed: "Haku ei onnistunut.",
    noWorkspaces: "Ei vielä työtiloja",
    noWorkspacesDetail:
      "Työtila on kansio, jossa agentti tekee yhtä asiaa: sen tiedostot ja keskustelut pysyvät yhdessä.",
    addFirst: "Lisää ensimmäinen työtila",
  },
};

export const newShellText = catalog(fi, {
  places: {
    group: "Places",
    spaces: "Workspaces",
    shares: "Outputs",
    schedules: "Schedules",
    browser: "Browser",
    resources: "Resources",
    search: "Search",
    searchSaid: "Search conversations",
  },
  first: {
    title: "What do you want to do?",
    body: "Write it in your own words. Your first thing creates the workspace muistiinpanot.",
    failed:
      "The workspace could not be created. The message stayed in the field.",
  },
  page: {
    title: "Workspaces",
    summary: (waiting, running) =>
      `${waiting ? `${waiting} waiting for you` : "Nothing waits for you"}${running ? ` · ${running} running` : ""}`,
    addWorkspace: "New workspace",
    archive: "Archive",
    archiveJump: "Go to the archive",
    waitingSection: "Waiting for you",
    newWaiting: (n) => (n === 1 ? "1 new waiting" : `${n} new waiting`),
    showNew: "Show",
    next: "Next",
    allWorkspaces: "All workspaces",
    workspaceWaiting: (n) => `${n}\u00a0waiting`,
    workspaceRunning: "running",
    workspaceNew: "new",
    usedMinutes: (n) => `${n} min`,
    usedHours: (n) => `${n} h`,
    usedDays: (n) => `${n} d`,
    usedWeeks: (n) => `${n} wk`,
    usedMonths: (n) => `${n} mo`,
    startIn: (name) => `New conversation in ${name}`,
    hidden: "Hidden",
    hiddenNote: "hidden",
    restore: "Restore",
    restoreWorkspace: (name) => `Restore ${name}`,
    archiveHeading: "Archive",
    over: (n) => `over ${n}`,
    searchLabel: "Search conversations",
    searchPlaceholder: "Search conversations",
    clearSearch: "Clear search",
    workspaceFilter: "Workspace",
    allWorkspaceOptions: "All workspaces",
    workspaceOption: (name, count, hidden) =>
      `${name} · ${count}${hidden ? " (hidden)" : ""}`,
    archivePartial:
      "The archive could not be read whole. Older conversations may be missing here and from search.",
    readAgain: "Read again",
    archiveEmpty:
      "The archive is empty. Conversations you archive appear here from every workspace.",
    archiveEmptyWorkspace: (name) =>
      `Workspace ${name} has no archived conversations.`,
    foundOpen: "Open",
    foundArchive: "Archive",
    noResults: (query, workspace) =>
      workspace
        ? `No matches: “${query}” in workspace ${workspace}. Try a shorter word or all workspaces.`
        : `No matches: “${query}”. Try a shorter word.`,
    showOlder: "Show older",
    showMore: "Show more",
    restored: "Restored, back among open",
    today: "Today",
    yesterday: "Yesterday",
    thisWeek: "This week",
    lastWeek: "Last week",
    earlierInMonth: (month) => `Earlier in ${month}`,
    monthYear: (month, year) => (year ? `${month} ${year}` : month),
    archivedSaid: "archived",
    restoredSaid: "restored",
    searchBuilding: "Searching…",
    searchFailed: "Search failed.",
    noWorkspaces: "No workspaces yet",
    noWorkspacesDetail:
      "A workspace is a folder where the agent does one thing: its files and conversations stay together.",
    addFirst: "Add the first workspace",
  },
});

```
