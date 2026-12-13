// The round's words. The interface is Finnish; service, model, profile and
// helper names stay as the services and Taskfleet write them. Every person,
// workspace, worker, helper, profile and model name is synthetic.

export const SCENARIOS = ['worker', 'avustaja', 'kooste'] as const;
export type Scenario = (typeof SCENARIOS)[number];

export const NAMES = ['Viestissä', 'Merkissä'];
export const LINES = [
  'kieltäytyminen sanotaan kerran keskustelussa: agentin viesti ja Habitatin rivi, jonka vastauksilla valitaan malli. Workerit-merkki näyttää vain sen, mikä todella on olemassa; estetty avustajan kierros näkyy avustajan omalla rivillä.',
  'sama viesti ja rivi, ja lisäksi pyyntö, joka ei käynnistänyt workeria, jää Workerit-merkkiin omaksi "Ei käynnistynyt" -rivikseen, kunnes valitset mallin tai ohitat sen. Merkissä on samat vastaukset kuin rivillä.',
];

export const T = {
  title: 'Vain keskusteluihin · kierros 3',
  show: 'Tilanne',
  theme: 'Teema',
  themes: {light: 'Päivä', dark: 'Yö'},
  reset: 'Alusta',
  scenarios: {
    worker: 'Worker ei käynnisty',
    avustaja: 'Avustajan kierros estetty',
    kooste: 'Mitä vaihto pysäytti (ajastus)',
  } as Record<Scenario, string>,

  convoTitle: 'Hakusivun uudistus',
  workspace: 'kotisivu',
  chatOnly: 'Vain keskusteluihin',
  chip: (m: string) => `${m} · vain keskusteluihin`,
  composer: 'Kirjoita viesti…',
  habitat: 'Open Habitat',
  replyTo: 'Vastaa agentille:',

  // The model change earlier in the conversation (round 1's Myös oletus).
  lineDefault: (m: string) =>
    `Keskustelun malli ja työtilan kotisivu oletusmalli on nyt ${m} (Kimi Code), joka käy vain keskusteluihin. Käynnissä oleva työ jatkaa omilla malleillaan.`,

  // Worker refused before start
  askWorker: 'Korjaa hakusuodatin erillisellä workerilla, niin jatketaan tätä sillä välin.',
  refusedTitle: 'Hakusuodattimen korjaus',
  lineWorker: (m: string) =>
    `ei käynnistänyt workeria Hakusuodattimen korjaus: profiili nopea käyttää työtilan oletusmallia ${m}, joka käy vain keskusteluihin. Mitään ei käynnistetty eikä siirretty toiselle tilille.`,
  startWith: (m: string) => `Käynnistä mallilla ${m}`,
  personStart: (m: string, prof: string) => `Käynnistä Hakusuodattimen korjaus mallilla ${m} (profiili ${prof}).`,
  agentStarted: (m: string, prof: string) =>
    `Käynnistin workerin **Hakusuodattimen korjaus** profiililla \`${prof}\` (${m}). Malli koskee vain tätä workeria; keskustelu ja oletusmalli pysyvät ennallaan. Odotan sitä ja jatketaan sillä välin.`,

  // Helper's next round refused
  askHelper: 'Pyydä katselmoijaa käymään hakusivun muutokset vielä kerran läpi.',
  lineHelper: (m: string) =>
    `ei aloittanut avustajan katselmoija kierrosta 4: se käyttää työtilan oletusmallia ${m}, joka käy vain keskusteluihin. Kierroksen 3 raportti ja haara ovat tallessa.`,
  continueWith: (m: string) => `Jatka mallilla ${m}`,
  personHelper: (m: string) => `Jatka katselmoijaa mallilla ${m}.`,
  agentHelperOn: (m: string) =>
    `Katselmoija aloitti kierroksen 4 mallilla **${m}**. Malli koskee vain katselmoijaa; keskustelu jatkaa Kimi K3.1 Codella. Kierroksen 3 löydökset ovat yhä haarassa \`katselmoija/kierros-3\`.`,

  // Summary
  askSummary: 'Mitä tuo mallin vaihto pysäytti?',
  lineSchedule: (m: string) =>
    `keskeytti ajastuksen Päiväraportti ennen ajoa: se perii oletusmallin ${m}, joka käy vain keskusteluihin. Ohje ja aika ovat ennallaan.`,
  openSchedule: 'Avaa ajastus',
  wouldOpenSchedule: 'Avaisi Ajastukset › Päiväraportti: kierroksen 2 rivi "Odottaa mallia" ja huomautus, jossa ajastukselle valitaan oma malli.',

  // The pill and its panel
  workers: 'Workerit',
  helpers: 'Avustajat',
  close: 'Sulje',
  notStarted: 'Ei käynnistynyt',
  notStartedN: (n: number) => `${n} ei käynnistynyt`,
  pillLabel: (working: number, refused: number) =>
    `Workerit: ${working} työskentelee${refused ? `, ${refused} ei käynnistynyt` : ''}`,
  helperPill: (name: string, word: string) => `Avustaja ${name}: ${word}`,
  refusedRow: (m: string) => `ei käynnistynyt · profiili nopea → ${m}, vain keskusteluihin`,
  refusedWhen: 'pyydetty 13.52',
  skip: 'Ohita',
  skipped: 'Pyyntö ohitettu. Agentti ei saa tästä viestiä; se tietää jo, ettei worker käynnistynyt.',
  sent: 'Vastaus lähti agentille keskusteluun.',
  inChat: 'Valitse malli keskustelussa',
  openHelper: 'Avaa avustajan keskustelu',
  wouldOpenHelper: 'Avaisi avustajan keskustelun ja kierroksen 3 raportin.',
  runWord: {
    waited: (m: string) => `agentti odottaa · ${m}`,
    working: (m: string) => `työn alla · ${m}`,
  },
  help: {
    blocked: 'kierros 4 estetty',
    blockedWhy: (m: string) => `${m} käy vain keskusteluihin`,
    reported: 'kierros 3 raportoitu',
    unlanded: 'keskeneräinen työ haarassa',
    working: (m: string) => `kierros 4 työn alla · ${m}`,
    lost: 'tila ei tiedossa · Taskfleet ei tavoita',
    stopped: 'lopetettu · haara poistettu',
    task: {
      katselmoija: 'Katselmoi muutokset ennen mergeä',
      kaantaja: 'Pidä englanninkieliset tekstit ajan tasalla',
      siivooja: 'Siivoa vanhat haarat',
    } as Record<string, string>,
  },
  modelOf: 'malli',
  ownModel: 'oma malli',
};
