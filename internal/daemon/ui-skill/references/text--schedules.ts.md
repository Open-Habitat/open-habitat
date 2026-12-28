# text/schedules.ts

Generated from web/src/text/schedules.ts; do not edit.

```tsx
import type { RunState, ScheduleRun } from "../app/schedules";
import { catalog, plural } from "../i18n";

// Scheduled agent runs: the Ajastukset place (app/SchedulesPage.tsx), the
// first line and the Ajastin's message in a run's conversation, and
// Habitat's line where an agent made or changed a schedule
// (app/ScheduleLines.tsx).
type Reason = NonNullable<ScheduleRun["reason"]>;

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
      "Ylläpitäjä on poistanut ajastetut ajot käytöstä tällä palvelimella. Voit silti tarkastella, keskeyttää ja poistaa ajastuksiasi.",
    site_rules_unavailable:
      "Ajastettujen ajojen käyttörajaa ei voitu tarkistaa. Ajastukset näkyvät yhä. Yritä uudelleen tai pyydä ylläpitäjältä apua.",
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
    pausedModel: "Odottaa mallia",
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
  /** The weekday and date of a run, without its time. */
  day: (weekday: string, date: string) => `${weekday} ${date}`,
  // The hero.
  nextRun: "Seuraava ajo",
  noRuns: {
    person: (day: string) => `Ei ajoja: keskeytit ${day}`,
    agent: (day: string) => `Ei ajoja: agentti keskeytti ${day}`,
    failures: "Ei ajoja: keskeytyi kolmeen peräkkäiseen epäonnistumiseen",
    workspace: "Ei ajoja: työtilaa ei löytynyt",
    model: "Ei ajoja ennen kuin jatkat ajastusta",
    off: "Ei ajoja: ajastetut ajot ovat pois päältä",
  },
  inWorkspace: "työtilassa",
  promptLabel: "Jokainen ajo alkaa Ajastimen viestillä",
  scheduler: "Ajastin",
  changePrompt: "Muuta ohjetta tai aikaa keskustelussa",
  // The disclosures.
  panes: { runs: "Ajot", origin: "Alkuperä", settings: "Asetukset ja rajat" },
  conversation: {
    label: "Keskustelu",
    change: "Vaihda",
    question: "Missä seuraava ajo alkaa?",
    fresh: {
      name: "Uusi keskustelu joka kerta",
      description: "Jokainen ajo alkaa ilman edellisten ajojen viestejä.",
    },
    continue: {
      name: "Jatka samassa keskustelussa",
      description:
        "Seuraava ajo palaa edelliseen avoimeen, yksityiseen keskusteluun. Arkistointi tai jakaminen aloittaa uuden.",
    },
    saved: "Muutettu. Koskee seuraavaa ajoa.",
    queued: "Ajo on jonossa. Jos keskustelu on varattu, se odottaa.",
    waiting: "Ajo odottaa, että keskustelu vapautuu.",
    noStart: "Ajon alkukohtaa ei voi avata.",
    group: "Keskustelu",
    groupNote: "Rivi avaa keskustelun ajon alkukohdasta.",
    noteFailed: "Muistiinpanoa ei voitu päivittää. Edellinen muisti säilyi.",
    shortTail: "Agentin muistissa säilyi alle kolme päivää sanasta sanaan.",
    noRoom: (model?: string) =>
      model
        ? `Mallin ${model} muistiin ei saatu riittävästi tilaa tavalliselle ajolle.`
        : "Tavalliselle ajolle ei saatu riittävästi tilaa.",
  },
  runsNone: (first?: string) =>
    first ? `Ei vielä ajoja; ensimmäinen ${first}` : "Ei vielä ajoja",
  runsCount: (n: number) => (n === 1 ? "1 ajo" : `${n} ajoa`),
  runsRunning: (head: string, previous?: string) =>
    `${head} · nyt käynnissä${previous ? `, edellinen ${previous}` : ""}`,
  runsLatest: (head: string, latest: string) => `${head} · viimeisin ${latest}`,
  state: {
    waiting: "Odottaa",
    running: "Käynnissä",
    done: "Valmis",
    asks: "Kysyi sinulta",
    failed: "Epäonnistui",
    skipped: "Jäi väliin",
  } satisfies Record<RunState, string>,
  late: ", myöhässä",
  notStarted: "Ei aloitettu",
  reason: {
    missed:
      "Habitat ei voinut aloittaa ajoa ajallaan: palvelin ei ollut käynnissä tai ajot olivat pois päältä",
    previous_running: "Edellinen ajo oli vielä käynnissä",
    conversation_busy: "Keskustelu ei vapautunut ajoissa",
    schedule_paused: "Ajastus keskeytettiin ennen aloitusta",
    continuation_paused: "Jatkaminen poistettiin käytöstä ennen aloitusta",
    smaller_loadout_or_larger_window:
      "Ajo ei mahdu mallin muistiin. Vähennä ajon työkaluja tai valitse malli, johon mahtuu enemmän.",
    start_failed: "Agentti ei käynnistynyt",
    turn_error: "Epäonnistumisen syy ei ole tiedossa",
    interrupted: "Ajo jäi kesken",
    workspace_missing: "Työtilaa ei löytynyt",
    model_unavailable: "Ajastuksen mallia tai sen tunnusta ei voi käyttää",
    schedule_model_required:
      "Valitse ajastukselle oma malli, koska oletusmallia ei saatu selville",
    model_interactive_only: "Ajastuksen malli käy vain keskusteluihin",
    capacity: "Liian monta keskustelua oli jo käynnissä",
    capability_off: "Sivuston sääntö on asettanut mallin tauolle",
    site_disabled: "Ylläpitäjä keskeytti ajastetut ajot ennen tämän ajon alkua",
    site_rules_unavailable:
      "Ajastettujen ajojen käyttörajaa ei voitu tarkistaa",
    start_unavailable: "Keskustelua ei voitu aloittaa",
  } satisfies Record<Reason, string>,
  noConversation: "ei keskustelua",
  catchUp: (n: number) => `tilalle tehtiin ${n}. ajo`,
  minutes: (m: number) => (m < 1 ? "alle minuutin" : `${m} min`),
  failure: {
    provider_usage_limit: "Mallipalvelun käyttökiintiö on käytetty loppuun",
    provider_rate_limit: "Mallipalvelu rajoitti pyyntöjä",
    provider_access_denied: "Mallipalvelu ei sallinut mallin käyttöä",
    window: {
      five_hour: "Mallipalvelun viiden tunnin kiintiö on käytetty loppuun",
      seven_day: "Mallipalvelun viikkokiintiö on käytetty loppuun",
    },
    event: {
      failed: "Ajo epäonnistui",
      next: "Seuraava ajo",
      reset: "Kiintiön uusiutuminen",
    },
    resetFor: (model: string) => `${model}: kiintiön uusiutuminen`,
    timeUnknown: "Epäonnistumisen aika ei ole tiedossa.",
    beforeReset:
      "Seuraava ajo on ennen kiintiön uusiutumista. Jos tarvitset seuraavan ajon, valitse malli, jolla on kiintiötä jäljellä.",
    afterReset:
      "Kiintiö uusiutuu ennen seuraavaa ajoa. Voit odottaa seuraavaa ajoa.",
    usageAdvice:
      "Voit odottaa kiintiön uusiutumista tai valita ajastukselle toisen mallin.",
    rateAdvice:
      "Jos rajoitus jatkuu, tarkista mallipalvelun käyttörajat tai valitse ajastukselle toinen malli.",
    accessAdvice:
      "Tarkista mallipalvelun kirjautuminen ja se, että tililläsi on oikeus käyttää mallia.",
    runAdvice:
      "Katso Ajot-kohdasta ajon keskustelu ja tarkista, mitä agentti ehti tehdä.",
    noRunAdvice: "Tarkista ajastuksen asetukset ennen seuraavaa ajoa.",
    bothAdvice:
      "Tarkista molempien mallien käytettävyys tai valitse ajastukselle toinen malli tai varamalli.",
    advice: {
      workspace_missing: "Tarkista, että ajastuksen työtila on käytettävissä.",
      model_unavailable:
        "Tarkista mallipalvelun kirjautuminen tai valitse ajastukselle toinen malli.",
      schedule_model_required: "Valitse ajastukselle oma malli.",
      model_interactive_only:
        "Valitse ajastukselle malli, joka käy ajastettuihin ajoihin.",
      capacity: "Odota, että tilaa vapautuu käynnissä olevilta keskusteluilta.",
    },
    acknowledge: "Kuittaa",
    note: "Kuittaus vain poistaa huomautuksen. Ajo jää historiaan.",
    acknowledged:
      "Epäonnistunut ajo kuitattu. Ajo näkyy edelleen Ajot-kohdassa.",
    gone: "Tätä ajoa ei enää löydy ajohistoriasta.",
    saveFailed: "Kuittausta ei voitu varmistaa.",
  },
  runsNote:
    "Jokainen ajo on oma keskustelunsa. Ajastuksen poistaminen ei poista niitä.",
  runName: (n: number) => `${n}. ajo`,
  openRun: (name: string, when: string, state: string) =>
    `${name} ${when}, ${state}: avaa keskustelu`,
  madeIn: (at: string) => `Agentti loi tämän ${at} keskustelussa`,
  madeOutside: (at: string) => `Ajastus luotiin ${at}.`,
  changedIn: (at: string, what: string) =>
    `Viimeksi ${what} ${at} keskustelussa`,
  changedOutside: (at: string, what: string) => `Viimeksi ${what} ${at}.`,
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
    fallback: "Varamalli",
    notify: "Kun ajo valmistuu",
    workspace: "Työtila",
    zone: "Aikavyöhyke",
    limits: "Rajat",
    id: "Tunniste",
  },
  defaultModel: "oletusmalli",
  chooseModel: "Valitse ajastukselle malli",
  changeModel: "Vaihda ajastuksen malli",
  changeValue: "Vaihda",
  chooseValue: "Valitse",
  rowAction: (action: string, label: string) =>
    `${action}: ${label.toLowerCase()}`,
  chooseFallback: "Valitse ajastukselle varamalli",
  fallbackIntro: (model: string) =>
    `Varamalli tekee ajon, kun ${model} ei ole käytettävissä.`,
  fallbackSaved: "Varamalli tallennettu.",
  fallbackRemoved: "Varamalli poistettu.",
  noFallback: "Ei varamallia",
  noFallbackDetail: "Ajo epäonnistuu, jos mallia ei voi käyttää.",
  fallbackUnusable: "Mallia ei voitu käyttää",
  ownModelConflict: "Ajastuksen oma malli",
  fallbackConflict: "Ajastuksen varamalli",
  meteredFull: (name: string, route: string) =>
    `${name}, ${route}, maksu käytön mukaan`,
  meteredRoute: (route: string) => `${route} · maksu käytön mukaan`,
  meteredNote: (route: string) => `${route}: maksu käytön mukaan.`,
  meteredOwn: "Ajastuksen ajot laskutetaan sinulta.",
  meteredFallback: "Varamallin ajot laskutetaan sinulta.",
  sameSubscription: (route: string) =>
    `Sama ${route} kuin ajastuksen omalla mallilla. Jos tilauksen kiintiö loppuu, varamallikaan ei ehkä toimi.`,
  fallbackOnRow: (fallback: string) => `varalla ${fallback}`,
  latestFallback: (fallback: string) =>
    `Viimeisin ajo varamallilla ${fallback}`,
  fallbackUsedTitle: (fallback: string) =>
    `Viimeisimmän ajon teki varamalli ${fallback}`,
  fallbackUsedBody: (primary: string, cause: string) =>
    `${primary}: ${cause}. Seuraava ajo alkaa taas omalla mallilla, jos se on käytettävissä.`,
  openRunAction: "Avaa ajo",
  runFallback: (fallback: string) => `Varamalli ${fallback}`,
  runFallbackReason: (primary: string, cause: string) => `${primary}: ${cause}`,
  runNeither: "Kumpikin malli epäonnistui",
  runNeitherFallback: (fallback: string, cause: string) =>
    `Varamalli ${fallback}: ${cause}`,
  failureNeither: "Ajo epäonnistui kummallakin mallilla",
  failureNeitherPrimary: (primary: string, cause: string) =>
    `${primary}: ${cause}`,
  failureNeitherFallback: (fallback: string, cause: string) =>
    `Varamalli ${fallback}: ${cause}`,
  modelOnlyHere:
    "Valinta koskee vain tätä ajastusta. Keskustelujen malli ei vaihdu.",
  modelPaused: "Jatka ajastusta erikseen. Väliin jääneitä ajoja ei tehdä.",
  interactiveModel: (model: string) =>
    `${model} käy vain keskusteluihin; valitse malli, joka tukee ajastettuja ajoja.`,
  modelSaved: "Ajastuksen malli tallennettu.",
  closeModel: "Sulje mallivalinta",
  modelLoading: "Luetaan malleja…",
  noEligibleModel:
    "Kytke ajastettuihin ajoihin sopiva malli Tekoäly-asetuksissa.",
  aiSettings: "Avaa Tekoäly-asetukset",
  chatOnly: "Vain keskusteluihin",
  defaultUnknown: "Oletusmallia ei saatu selville",
  defaultUnavailable: "Mallia ei voi käyttää",
  defaultOption: "Oletus",
  defaultWith: (model: string, source: string) =>
    `Oletus: ${model} (${source})`,
  workspaceModel: "työtilan oletus",
  piModel: "Pi:n oletus",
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
    site_disabled: "Ylläpitäjä on poistanut ajastetut ajot käytöstä.",
    schedule_model_required:
      "Oletusmallia ei saatu selville. Valitse ajastukselle oma malli.",
    model_unavailable: "Ajastuksen mallia tai sen tunnusta ei voi käyttää.",
    model_interactive_only: "Ajastuksen malli käy vain keskusteluihin.",
    fallback_model_conflict:
      "Varamalli ei voi olla sama kuin ajastuksen oma malli.",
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
        "The administrator has turned scheduled runs off on this server. You can still view, pause or remove your schedules.",
      site_rules_unavailable:
        "The scheduled-run limit could not be checked. Your schedules are still listed. Try again or ask the administrator for help.",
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
      pausedModel: "Waiting for a model",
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
    day: (weekday, date) => `${weekday} ${date}`,
    nextRun: "Next run",
    noRuns: {
      person: (day) => `No runs: you paused it ${day}`,
      agent: (day) => `No runs: an agent paused it ${day}`,
      failures: "No runs: paused after three failed runs in a row",
      workspace: "No runs: the workspace was not found",
      model: "No runs until you resume the schedule",
      off: "No runs: scheduled runs are off",
    },
    inWorkspace: "in workspace",
    promptLabel: "Every run starts with the Scheduler's message",
    scheduler: "Scheduler",
    changePrompt: "Change the prompt or time in a conversation",
    panes: { runs: "Runs", origin: "Origin", settings: "Settings and limits" },
    runsNone: (first) =>
      first ? `No runs yet; the first ${first}` : "No runs yet",
    conversation: {
      label: "Conversation",
      change: "Change",
      question: "Where should the next run start?",
      fresh: {
        name: "New conversation every time",
        description: "Each run starts without messages from earlier runs.",
      },
      continue: {
        name: "Continue in the same conversation",
        description:
          "The next run returns to the last open, private conversation. Archiving or sharing it starts a new one.",
      },
      saved: "Changed for the next run.",
      queued: "The run is queued. It will wait if the conversation is busy.",
      waiting: "Waiting for the conversation to become available.",
      noStart: "The start of this run isn't available.",
      group: "Conversation",
      groupNote: "Open a row to go to the start of that run.",
      noteFailed:
        "The note couldn't be updated. The previous memory is unchanged.",
      shortTail:
        "Less than three days were kept word for word in the agent's memory.",
      noRoom: (model) =>
        model
          ? `There wasn't enough room in ${model} for a typical run.`
          : "There wasn't enough room for a typical run.",
    },
    runsCount: (n) => `${n} ${plural("en", n, { one: "run", other: "runs" })}`,
    runsRunning: (head, previous) =>
      `${head} · running now${previous ? `, previous ${previous}` : ""}`,
    runsLatest: (head, latest) => `${head} · latest ${latest}`,
    state: {
      waiting: "Waiting",
      running: "Running",
      done: "Done",
      asks: "Asked you",
      failed: "Failed",
      skipped: "Skipped",
    },
    late: ", late",
    notStarted: "Did not start",
    reason: {
      missed:
        "Habitat could not start the run on time: the server was not running or runs were off",
      previous_running: "The previous run was still going",
      conversation_busy: "The conversation stayed busy past the deadline",
      schedule_paused: "The schedule was paused before this run started",
      continuation_paused:
        "Continuation was turned off before this run started",
      smaller_loadout_or_larger_window:
        "The run won't fit in this model's memory. Use fewer tools or choose a model with a larger window.",
      start_failed: "The agent did not start",
      turn_error: "The reason for the failure is unknown",
      interrupted: "The run was interrupted",
      workspace_missing: "The workspace was not found",
      model_unavailable: "The schedule's model or credential is unavailable",
      schedule_model_required:
        "Choose a model for this schedule because its default could not be determined",
      model_interactive_only:
        "The schedule's model is for interactive chat only",
      capacity: "Too many conversations were already working",
      capability_off: "A site rule has paused the model",
      site_disabled:
        "The administrator paused scheduled runs before this run started",
      site_rules_unavailable: "The scheduled-run limit could not be checked",
      start_unavailable: "The conversation could not be started",
    },
    noConversation: "no conversation",
    catchUp: (n) => `run ${n} was made instead`,
    minutes: (m) => (m < 1 ? "under a minute" : `${m} min`),
    failure: {
      provider_usage_limit: "The model provider’s usage quota was exhausted",
      provider_rate_limit: "The model provider limited requests",
      provider_access_denied: "The model provider denied access to the model",
      window: {
        five_hour: "The model provider’s five-hour quota was exhausted",
        seven_day: "The model provider’s weekly quota was exhausted",
      },
      event: {
        failed: "Run failed",
        next: "Next run",
        reset: "Quota reset",
      },
      resetFor: (model) => `${model}: quota reset`,
      timeUnknown: "The time of the failure is unknown.",
      beforeReset:
        "The next run is before the quota resets. If you need that run, choose a model with quota left.",
      afterReset:
        "The quota resets before the next run. You can wait for that run.",
      usageAdvice:
        "You can wait for the quota to reset or choose another model for the schedule.",
      rateAdvice:
        "If the limit persists, check the provider’s usage limits or choose another model for the schedule.",
      accessAdvice:
        "Check that you’re signed in to the model provider and your account has access to the model.",
      runAdvice:
        "Open the run’s conversation under Runs to see what the agent did before the error.",
      noRunAdvice: "Check the schedule settings before the next run.",
      bothAdvice:
        "Check that both models are available, or choose another model or fallback for the schedule.",
      advice: {
        workspace_missing: "Check that the schedule’s workspace is available.",
        model_unavailable:
          "Check your sign-in with the provider or choose another model for the schedule.",
        schedule_model_required: "Choose a model for the schedule.",
        model_interactive_only: "Choose a model that supports scheduled runs.",
        capacity: "Wait for some of the running conversations to finish.",
      },
      acknowledge: "Acknowledge",
      note: "Acknowledging only removes this notice. The run stays in history.",
      acknowledged:
        "Failed run acknowledged. The run is still listed under Runs.",
      gone: "This run is no longer in the run history.",
      saveFailed: "Could not confirm acknowledgment.",
    },
    runsNote:
      "Every run is a conversation of its own. Deleting the schedule does not delete them.",
    runName: (n) => `Run ${n}`,
    openRun: (name, when, state) =>
      `${name} ${when}, ${state}: open the conversation`,
    madeIn: (at) => `An agent made this ${at} in the conversation`,
    madeOutside: (at) => `The schedule was made ${at}.`,
    changedIn: (at, what) => `Last ${what} ${at} in the conversation`,
    changedOutside: (at, what) => `Last ${what} ${at}.`,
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
      fallback: "Fallback",
      notify: "When a run finishes",
      workspace: "Workspace",
      zone: "Time zone",
      limits: "Limits",
      id: "Id",
    },
    defaultModel: "default model",
    chooseModel: "Choose a model for this schedule",
    changeModel: "Change this schedule’s model",
    changeValue: "Change",
    chooseValue: "Choose",
    rowAction: (action, label) => `${action}: ${label.toLowerCase()}`,
    chooseFallback: "Choose a fallback model for this schedule",
    fallbackIntro: (model) => `The fallback runs when ${model} is unavailable.`,
    fallbackSaved: "Fallback model saved.",
    fallbackRemoved: "Fallback model removed.",
    noFallback: "No fallback",
    noFallbackDetail: "The run fails if its model cannot be used.",
    fallbackUnusable: "The model could not be used",
    ownModelConflict: "This schedule’s own model",
    fallbackConflict: "This schedule’s fallback",
    meteredFull: (name, route) => `${name}, ${route}, pay per use`,
    meteredRoute: (route) => `${route} · pay per use`,
    meteredNote: (route) => `${route}: pay per use.`,
    meteredOwn: "The schedule’s runs are billed to you.",
    meteredFallback: "Fallback runs are billed to you.",
    sameSubscription: (route) =>
      `The same ${route} as the schedule’s own model. If the subscription’s quota runs out, the fallback may not work either.`,
    fallbackOnRow: (fallback) => `fallback ${fallback}`,
    latestFallback: (fallback) => `Latest run used the fallback ${fallback}`,
    fallbackUsedTitle: (fallback) =>
      `The latest run used the fallback ${fallback}`,
    fallbackUsedBody: (primary, cause) =>
      `${primary}: ${cause}. The next run uses the schedule’s own model again if it is available.`,
    openRunAction: "Open run",
    runFallback: (fallback) => `Fallback ${fallback}`,
    runFallbackReason: (primary, cause) => `${primary}: ${cause}`,
    runNeither: "Both models failed",
    runNeitherFallback: (fallback, cause) => `Fallback ${fallback}: ${cause}`,
    failureNeither: "The run failed on both models",
    failureNeitherPrimary: (primary, cause) => `${primary}: ${cause}`,
    failureNeitherFallback: (fallback, cause) =>
      `Fallback ${fallback}: ${cause}`,
    modelOnlyHere:
      "This choice is only for this schedule. It does not change your chat model.",
    modelPaused:
      "Resume the schedule separately. Missed runs will not be replayed.",
    modelSaved: "Schedule model saved.",
    closeModel: "Close model picker",
    modelLoading: "Loading models…",
    noEligibleModel:
      "Connect a model that supports scheduled runs in AI Settings.",
    aiSettings: "Open AI Settings",
    chatOnly: "Interactive chat only",
    defaultUnknown: "Default model could not be determined",
    defaultUnavailable: "Model unavailable",
    defaultOption: "Default",
    defaultWith: (model, source) => `Default: ${model} (${source})`,
    workspaceModel: "workspace default",
    piModel: "Pi default",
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
    interactiveModel: (model) =>
      `${model} is for interactive chat only; choose a model that supports scheduled runs.`,
    runFailed: (reason) => `The run could not start: ${reason}.`,
    deleted: (name) => `${name} deleted. Its runs stay as conversations.`,
    copied: (id) => `Id ${id} copied.`,
    failed: {
      schedule_limit_reached:
        "The maximum number of schedules is already active. Pause or delete one first.",
      run_in_progress: "The previous run is still going.",
      site_disabled: "The administrator has turned scheduled runs off.",
      schedule_model_required:
        "The default model could not be determined. Choose a model for this schedule.",
      model_unavailable: "The schedule's model or credential is unavailable.",
      model_interactive_only:
        "The schedule's model is for interactive chat only.",
      fallback_model_conflict:
        "The fallback cannot be the schedule's own model.",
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
