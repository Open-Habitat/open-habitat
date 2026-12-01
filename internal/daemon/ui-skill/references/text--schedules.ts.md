# text/schedules.ts

Generated from web/src/text/schedules.ts; do not edit.

```tsx
import { catalog, plural } from "../i18n";

// Scheduled agent runs: the Ajastukset place (app/SchedulesPage.tsx), the
// first line and the Ajastin's message in a run's conversation, and
// Habitat's line where an agent made or changed a schedule
// (app/ScheduleLines.tsx).
type RunState = "running" | "done" | "asks" | "failed" | "skipped";
type Reason =
  | "missed"
  | "previous_running"
  | "start_failed"
  | "turn_error"
  | "interrupted"
  | "workspace_missing"
  | "model_unavailable"
  | "capacity"
  | "start_unavailable";

const fi = {
  title: "Ajastukset",
  place: "Ajastukset",
  placeSaid: (n: number) =>
    n === 1
      ? "Ajastukset, 1 vaatii huomiota"
      : `Ajastukset, ${n} vaatii huomiota`,
  lead: (active: number, attention: number) =>
    `Työ, jonka agentit tekevät puolestasi toistuvasti. ${active} käytössä${attention ? `, ${attention} vaatii huomiota` : ""}. Uuden ajastuksen saat pyytämällä agenttia missä tahansa keskustelussa.`,
  empty:
    "Ei vielä ajastuksia. Pyydä agenttia missä tahansa keskustelussa tekemään jotain toistuvasti, esimerkiksi ”tarkista joka maanantaiaamu, vastaavatko README ja kuvat sovellusta”.",
  disabled: {
    site_disabled:
      "Ylläpitäjä on poistanut ajastetut ajot käytöstä tällä palvelimella. Ajastukset ovat tallessa, mutta ajoja ei tehdä.",
    feature_disabled:
      "Ajastetut ajot ovat pois päältä Kokeellisissa ominaisuuksissa. Ajastukset ovat tallessa, mutta ajoja ei tehdä.",
  },
  loading: "Luetaan ajastuksia…",
  loadFailed: "Ajastuksia ei voitu lukea.",
  retry: "Yritä uudelleen",
  notFound: "Ajastusta ei löydy. Se on ehkä poistettu.",
  list: "Ajastukset",
  // State badges.
  isNew: "Uusi",
  runningBadge: "Ajo käynnissä",
  health: {
    ok: "Käytössä",
    paused: "Keskeytetty",
    failed: "Viimeisin ajo epäonnistui",
    pausedFailures: "Keskeytyi itsestään",
  },
  // Actions.
  runNow: "Aja nyt",
  runAlready: "Ajo on jo käynnissä",
  pause: "Keskeytä",
  resume: "Jatka",
  actions: (name: string) => `Ajastuksen ${name} toiminnot`,
  change: "Muuta keskustelussa",
  copyId: (id: string) => `Kopioi tunniste ${id}`,
  remove: "Poista…",
  back: "Ajastukset",
  draft: (name: string, id: string) => `Muutetaan ajastusta ${name} (${id}): `,
  // Cadence in words.
  weekdaysLong: [
    "sunnuntai",
    "maanantai",
    "tiistai",
    "keskiviikko",
    "torstai",
    "perjantai",
    "lauantai",
  ],
  weekdaysShort: ["su", "ma", "ti", "ke", "to", "pe", "la"],
  daily: (t: string) => `Joka päivä klo ${t}`,
  weekdays: (t: string) => `Arkisin klo ${t}`,
  weeklyOne: (d: string, t: string) => `Joka ${d} klo ${t}`,
  weeklyMany: (days: string, t: string) =>
    `${days.charAt(0).toUpperCase()}${days.slice(1)} klo ${t}`,
  monthly: (d: number, t: string) => `Kuukauden ${d}. päivä klo ${t}`,
  clock: (hh: number, mm: string) => `${hh}.${mm}`,
  full: (weekday: string, date: string, time: string) =>
    `${weekday} ${date} klo ${time}`,
  date: (d: number, m: number) => `${d}.${m}.`,
  // The hero.
  nextRun: "Seuraava ajo",
  noRuns: {
    person: (day: string) => `Ei ajoja: keskeytit ${day}`,
    agent: (day: string) => `Ei ajoja: agentti keskeytti ${day}`,
    failures: "Ei ajoja: keskeytyi kolmeen peräkkäiseen epäonnistumiseen",
    workspace: "Ei ajoja: työtilaa ei löytynyt",
    off: "Ei ajoja: ajastetut ajot ovat pois päältä",
  },
  inWorkspace: "työtilassa",
  promptLabel: "Jokainen ajo alkaa Ajastimen viestillä",
  scheduler: "Ajastin",
  changePrompt: "Muuta ohjetta tai aikaa keskustelussa",
  // The disclosures.
  panes: { runs: "Ajot", origin: "Alkuperä", settings: "Asetukset ja rajat" },
  runsNone: (first?: string) =>
    first ? `Ei vielä ajoja; ensimmäinen ${first}` : "Ei vielä ajoja",
  runsCount: (n: number) => (n === 1 ? "1 ajo" : `${n} ajoa`),
  runsRunning: (head: string, previous?: string) =>
    `${head} · nyt käynnissä${previous ? `, edellinen ${previous}` : ""}`,
  runsLatest: (head: string, latest: string) => `${head} · viimeisin ${latest}`,
  state: {
    running: "Käynnissä",
    done: "Valmis",
    asks: "Kysyi sinulta",
    failed: "Epäonnistui",
    skipped: "Jäi väliin",
  } satisfies Record<RunState, string>,
  late: ", myöhässä",
  reason: {
    missed:
      "Habitat ei voinut aloittaa ajoa ajallaan: palvelin ei ollut käynnissä tai ajot olivat pois päältä",
    previous_running: "Edellinen ajo oli vielä käynnissä",
    start_failed: "Agentti ei käynnistynyt",
    turn_error:
      "Malli tai sen palvelu palautti virheen, esimerkiksi täynnä olevan kiintiön",
    interrupted: "Ajo katkesi, kun palvelin tai agentti pysähtyi",
    workspace_missing: "Työtilaa ei löytynyt",
    model_unavailable: "Ajastuksen mallia ei voi käyttää",
    capacity: "Liian monta keskustelua oli jo käynnissä",
    start_unavailable: "Keskustelua ei voitu aloittaa",
  } satisfies Record<Reason, string>,
  noConversation: "ei keskustelua",
  catchUp: (n: number) => `tilalle tehtiin ${n}. ajo`,
  minutes: (m: number) => (m < 1 ? "alle minuutin" : `${m} min`),
  retryRun: "Aja nyt uudelleen",
  failedNote: (reason: string) => `${reason}. Ajoa ei yritetty uudelleen.`,
  runsNote:
    "Jokainen ajo on oma keskustelunsa. Ajastuksen poistaminen ei poista niitä.",
  runName: (n: number) => `${n}. ajo`,
  openRun: (name: string, when: string, state: string) =>
    `${name} ${when}, ${state}: avaa keskustelu`,
  madeIn: (at: string) => `Agentti loi tämän ${at} keskustelussa`,
  madeOutside: (at: string) => `Ajastus luotiin ${at}.`,
  changedIn: (at: string, what: string) =>
    `Viimeksi ${what} ${at} keskustelussa`,
  changedOutside: (at: string, what: string) =>
    `Viimeksi ${what} ${at} komentoriviltä.`,
  changedWhat: {
    updated: "muutettu",
    paused: "keskeytetty",
    resumed: "jatkettu",
    created: "luotu",
  },
  noChanges: "Ei muutoksia luonnin jälkeen.",
  conversationGone: "keskustelu, jota ei enää ole",
  originSummary: (made: string, changed?: string) =>
    `Agentti loi ${made}${changed ? `, muutettu ${changed}` : ""}`,
  settingsSummary: (model: string, quiet: boolean) =>
    `${model} · ${quiet ? "Hiljaiset" : "Sinun vuorosi"}`,
  facts: {
    model: "Malli",
    notify: "Kun ajo valmistuu",
    workspace: "Työtila",
    zone: "Aikavyöhyke",
    limits: "Rajat",
    id: "Tunniste",
  },
  defaultModel: "oletusmalli",
  notifyAlways: "Sinun vuorosi aina, kun ajo valmistuu",
  notifyAttention: "Hiljaiset, paitsi jos agentti kysyy tai ajo epäonnistuu",
  limits: (active: number, max: number) =>
    `Käytössä ${active}/${max} ajastusta. Tiheimmillään kerran päivässä; ylläpitäjä asettaa enimmäismäärän.`,
  // Delete.
  deleteTitle: (name: string) => `Poistetaanko ${name}?`,
  deleteBody: (runs: number, workspace: string) =>
    runs
      ? `Ajastus poistuu, eikä uusia ajoja tehdä. Aiemmat ${runs} ajoa jäävät tavallisiksi keskusteluiksi työtilaan ${workspace}. Agentti voi luoda sen uudelleen, jos pyydät.`
      : "Ajastus poistuu, eikä uusia ajoja tehdä. Sillä ei ole vielä ajoja. Agentti voi luoda sen uudelleen, jos pyydät.",
  keep: "Älä poista",
  confirmDelete: "Poista ajastus",
  // What happened, said once.
  paused: (name: string) =>
    `${name} keskeytetty. Ajoja ei tehdä ennen kuin jatkat.`,
  resumed: (name: string) => `${name} jatkuu.`,
  runStarted:
    "Ajo aloitettu uutena keskusteluna. Se näkyy Ajoissa ja Käynnissä-osiossa.",
  runFailed: (reason: string) => `Ajoa ei voitu aloittaa: ${reason}.`,
  deleted: (name: string) =>
    `${name} poistettu. Sen ajot jäävät keskusteluiksi.`,
  copied: (id: string) => `Tunniste ${id} kopioitu.`,
  failed: {
    schedule_limit_reached:
      "Käytössä on jo enimmäismäärä ajastuksia. Keskeytä tai poista jokin ensin.",
    run_in_progress: "Edellinen ajo on vielä käynnissä.",
    feature_disabled: "Ajastetut ajot ovat pois päältä.",
    site_disabled: "Ylläpitäjä on poistanut ajastetut ajot käytöstä.",
    other: "Toiminto ei onnistunut. Lue tilanne uudelleen.",
  },
  // Habitat's lines in conversations. Read after the bold "Open Habitat".
  habitat: "Open Habitat",
  runLine: (name: string, n: number, at: string) =>
    `aloitti ajastetun ajon ${name} (${n}. ajo) ${at}.`,
  runLineLate: (name: string, n: number, started: string, due: string) =>
    `aloitti ajastetun ajon ${name} (${n}. ajo) vasta ${started}, vaikka se oli ajastettu ${due}.`,
  runLinePerson: (name: string, n: number, at: string) =>
    `aloitti ajastetun ajon ${name} (${n}. ajo) ${at}, kun pyysit Aja nyt.`,
  runLineAgent: (name: string, n: number, at: string) =>
    `aloitti ajastetun ajon ${name} (${n}. ajo) ${at} agentin pyynnöstä.`,
  previous: "Edellinen ajo:",
  previousLink: (day: string, state: string) => `${day}, ${state}`,
  firstRun: "Tämä on ensimmäinen ajo.",
  openSchedule: "Avaa ajastus",
  scheduleGone: "Ajastus on poistettu.",
  changeLine: {
    created: (name: string, cadence: string, workspace: string) =>
      `Agentti loi ajastuksen ${name}: ${cadence} työtilassa ${workspace}.`,
    updated: (name: string, cadence: string, workspace: string) =>
      `Agentti muutti ajastusta ${name}: nyt ${cadence} työtilassa ${workspace}.`,
    paused: (name: string) => `Agentti keskeytti ajastuksen ${name}.`,
    resumed: (name: string) => `Agentti jatkoi ajastusta ${name}.`,
    deleted: (name: string) =>
      `Agentti poisti ajastuksen ${name}. Sen ajot jäävät keskusteluiksi.`,
  },
  firstAt: (at: string) => `Ensimmäinen ajo ${at}.`,
  nextAt: (at: string) => `Seuraava ajo ${at}.`,
};

export const schedulesText = catalog(
  fi,
  {
    title: "Schedules",
    place: "Schedules",
    placeSaid: (n) =>
      `Schedules, ${n} ${plural("en", n, { one: "needs", other: "need" })} attention`,
    lead: (active, attention) =>
      `Work agents do for you on a schedule. ${active} active${attention ? `, ${attention} ${plural("en", attention, { one: "needs", other: "need" })} attention` : ""}. To get a new schedule, ask an agent in any conversation.`,
    empty:
      "No schedules yet. Ask an agent in any conversation to do something on a schedule, for example “check every Monday morning whether the README and screenshots still match the app”.",
    disabled: {
      site_disabled:
        "The administrator has turned scheduled runs off on this server. Your schedules are kept, but no run starts.",
      feature_disabled:
        "Scheduled runs are off in Experimental features. Your schedules are kept, but no run starts.",
    },
    loading: "Reading schedules…",
    loadFailed: "Schedules could not be read.",
    retry: "Try again",
    notFound: "This schedule cannot be found. It may have been deleted.",
    list: "Schedules",
    isNew: "New",
    runningBadge: "Run in progress",
    health: {
      ok: "Active",
      paused: "Paused",
      failed: "Latest run failed",
      pausedFailures: "Paused itself",
    },
    runNow: "Run now",
    runAlready: "A run is already in progress",
    pause: "Pause",
    resume: "Resume",
    actions: (name) => `Actions for schedule ${name}`,
    change: "Change in a conversation",
    copyId: (id) => `Copy id ${id}`,
    remove: "Delete…",
    back: "Schedules",
    draft: (name, id) => `Let's change the schedule ${name} (${id}): `,
    weekdaysLong: [
      "Sunday",
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
    ],
    weekdaysShort: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
    daily: (t) => `Every day at ${t}`,
    weekdays: (t) => `Weekdays at ${t}`,
    weeklyOne: (d, t) => `Every ${d} at ${t}`,
    weeklyMany: (days, t) => `${days} at ${t}`,
    monthly: (d, t) => `Day ${d} of every month at ${t}`,
    clock: (hh, mm) => `${hh}:${mm}`,
    full: (weekday, date, time) => `${weekday} ${date} at ${time}`,
    date: (d, m) => `${m}/${d}`,
    nextRun: "Next run",
    noRuns: {
      person: (day) => `No runs: you paused it ${day}`,
      agent: (day) => `No runs: an agent paused it ${day}`,
      failures: "No runs: paused after three failed runs in a row",
      workspace: "No runs: the workspace was not found",
      off: "No runs: scheduled runs are off",
    },
    inWorkspace: "in workspace",
    promptLabel: "Every run starts with the Scheduler's message",
    scheduler: "Scheduler",
    changePrompt: "Change the prompt or time in a conversation",
    panes: { runs: "Runs", origin: "Origin", settings: "Settings and limits" },
    runsNone: (first) =>
      first ? `No runs yet; the first ${first}` : "No runs yet",
    runsCount: (n) => `${n} ${plural("en", n, { one: "run", other: "runs" })}`,
    runsRunning: (head, previous) =>
      `${head} · running now${previous ? `, previous ${previous}` : ""}`,
    runsLatest: (head, latest) => `${head} · latest ${latest}`,
    state: {
      running: "Running",
      done: "Done",
      asks: "Asked you",
      failed: "Failed",
      skipped: "Skipped",
    },
    late: ", late",
    reason: {
      missed:
        "Habitat could not start the run on time: the server was not running or runs were off",
      previous_running: "The previous run was still going",
      start_failed: "The agent did not start",
      turn_error:
        "The model or its service returned an error, such as a full quota",
      interrupted: "The run was cut off when the server or the agent stopped",
      workspace_missing: "The workspace was not found",
      model_unavailable: "The schedule's model cannot be used",
      capacity: "Too many conversations were already working",
      start_unavailable: "The conversation could not be started",
    },
    noConversation: "no conversation",
    catchUp: (n) => `run ${n} was made instead`,
    minutes: (m) => (m < 1 ? "under a minute" : `${m} min`),
    retryRun: "Run now again",
    failedNote: (reason) => `${reason}. The run was not retried.`,
    runsNote:
      "Every run is a conversation of its own. Deleting the schedule does not delete them.",
    runName: (n) => `Run ${n}`,
    openRun: (name, when, state) =>
      `${name} ${when}, ${state}: open the conversation`,
    madeIn: (at) => `An agent made this ${at} in the conversation`,
    madeOutside: (at) => `The schedule was made ${at}.`,
    changedIn: (at, what) => `Last ${what} ${at} in the conversation`,
    changedOutside: (at, what) => `Last ${what} ${at} from the command line.`,
    changedWhat: {
      updated: "changed",
      paused: "paused",
      resumed: "resumed",
      created: "made",
    },
    noChanges: "No changes since it was made.",
    conversationGone: "a conversation that no longer exists",
    originSummary: (made, changed) =>
      `Made by an agent ${made}${changed ? `, changed ${changed}` : ""}`,
    settingsSummary: (model, quiet) =>
      `${model} · ${quiet ? "Quiet" : "Your turn"}`,
    facts: {
      model: "Model",
      notify: "When a run finishes",
      workspace: "Workspace",
      zone: "Time zone",
      limits: "Limits",
      id: "Id",
    },
    defaultModel: "default model",
    notifyAlways: "Your turn every time a run finishes",
    notifyAttention: "Quiet, unless the agent asks or the run fails",
    limits: (active, max) =>
      `${active}/${max} schedules active. At most once a day; the administrator sets the maximum.`,
    deleteTitle: (name) => `Delete ${name}?`,
    deleteBody: (runs, workspace) =>
      runs
        ? `The schedule goes and no new runs start. Its ${runs} earlier ${plural("en", runs, { one: "run stays", other: "runs stay" })} as ordinary conversations in workspace ${workspace}. An agent can make it again if you ask.`
        : "The schedule goes and no new runs start. It has no runs yet. An agent can make it again if you ask.",
    keep: "Keep it",
    confirmDelete: "Delete schedule",
    paused: (name) => `${name} paused. No runs start until you resume it.`,
    resumed: (name) => `${name} resumed.`,
    runStarted:
      "Run started as a new conversation. It shows in Runs and in Running.",
    runFailed: (reason) => `The run could not start: ${reason}.`,
    deleted: (name) => `${name} deleted. Its runs stay as conversations.`,
    copied: (id) => `Id ${id} copied.`,
    failed: {
      schedule_limit_reached:
        "The maximum number of schedules is already active. Pause or delete one first.",
      run_in_progress: "The previous run is still going.",
      feature_disabled: "Scheduled runs are off.",
      site_disabled: "The administrator has turned scheduled runs off.",
      other: "That did not work. Read the situation again.",
    },
    habitat: "Open Habitat",
    runLine: (name, n, at) =>
      `started the scheduled run ${name} (run ${n}) ${at}.`,
    runLineLate: (name, n, started, due) =>
      `started the scheduled run ${name} (run ${n}) only ${started}, though it was due ${due}.`,
    runLinePerson: (name, n, at) =>
      `started the scheduled run ${name} (run ${n}) ${at} when you chose Run now.`,
    runLineAgent: (name, n, at) =>
      `started the scheduled run ${name} (run ${n}) ${at} at an agent's request.`,
    previous: "Previous run:",
    previousLink: (day, state) => `${day}, ${state}`,
    firstRun: "This is the first run.",
    openSchedule: "Open schedule",
    scheduleGone: "The schedule has been deleted.",
    changeLine: {
      created: (name, cadence, workspace) =>
        `The agent made the schedule ${name}: ${cadence} in workspace ${workspace}.`,
      updated: (name, cadence, workspace) =>
        `The agent changed the schedule ${name}: now ${cadence} in workspace ${workspace}.`,
      paused: (name) => `The agent paused the schedule ${name}.`,
      resumed: (name) => `The agent resumed the schedule ${name}.`,
      deleted: (name) =>
        `The agent deleted the schedule ${name}. Its runs stay as conversations.`,
    },
    firstAt: (at) => `First run ${at}.`,
    nextAt: (at) => `Next run ${at}.`,
  },
  {},
);

```
