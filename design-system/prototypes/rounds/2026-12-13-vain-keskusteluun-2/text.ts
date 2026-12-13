// The round's words. The interface is Finnish; service and model names stay
// as the services write them. Every person, schedule, workspace and model
// name is synthetic.

export const SCENARIOS = ['uusi', 'ei-sopivaa', 'keskeytynyt'] as const;
export type Scenario = (typeof SCENARIOS)[number];

export const NAMES = ['Ikkuna', 'Keskustelussa'];
export const LINES = [
  'Ajastuksilla on oma ikkuna (Uusi ajastus, Muokkaa): nimi, ohje, aika, työtila ja malli samassa lomakkeessa. Malli korjataan ja ajastus jatketaan ikkunasta.',
  'ajastukset syntyvät ja muuttuvat edelleen keskustelussa agentin kautta; Habitat näyttää kieltäytymisen agentin vastauksen alla ja tarjoaa mallit vastauksina. Ajastuksen sivulla voi muuttaa suoraan vain mallia.',
];

export const T = {
  title: 'Vain keskusteluihin · kierros 2',
  show: 'Tilanne',
  theme: 'Teema',
  themes: {light: 'Päivä', dark: 'Yö'},
  reset: 'Alusta',
  scenarios: {
    'uusi': 'Uusi ajastus, oletus vain keskusteluihin',
    'ei-sopivaa': 'Uusi, ei sopivaa mallia',
    'keskeytynyt': 'Keskeytynyt ajastus',
  } as Record<Scenario, string>,
  wouldOpen: 'Avaisi:',
  notInRound: 'Ei tässä kierroksessa.',
  settingsLink: 'Avaisi Asetukset › Tekoäly.',
  agentRound: 'Agentin viesti on seuraava kierros.',

  // Models and routes
  chatOnly: 'Vain keskusteluihin',
  chatOnlyLower: 'vain keskusteluihin',
  subscriptions: 'Tilaukset',
  apiKeys: 'API-avaimet',
  subName: (n: string) => `${n}-tilaus`,
  notForSchedules: 'Ei ajastettuihin ajoihin',

  // The place
  place: 'Ajastukset',
  lead: (active: number, attention: number) =>
    `Työ, jonka agentit tekevät puolestasi toistuvasti. ${active} käytössä${attention ? `, ${attention} vaatii huomiota` : ''}.`,
  leadAsk: 'Uuden ajastuksen saat pyytämällä agenttia missä tahansa keskustelussa.',
  newSchedule: 'Uusi ajastus',
  health: {ok: 'Käytössä', paused: 'Keskeytetty', model: 'Odottaa mallia'},
  runNow: 'Aja nyt',
  pause: 'Keskeytä',
  resume: 'Jatka',
  edit: 'Muokkaa',
  more: 'Toiminnot',
  changeInChat: 'Muuta ohjetta tai aikaa keskustelussa',
  nextRun: 'Seuraava ajo',
  inWorkspace: 'työtilassa',
  promptLabel: 'Jokainen ajo alkaa Ajastimen viestillä',
  scheduler: 'Ajastin',
  back: 'Ajastukset',
  modelLabel: 'Malli',
  modelOwn: (m: string) => `${m} · vain tälle ajastukselle`,
  modelDefault: (m: string) => `oletus → ${m}`,
  noRunsModel: (m: string) => `Ei ajoja: perii oletusmallin ${m}, joka käy vain keskusteluihin`,
  noRunsPerson: 'Ei ajoja: keskeytit su 13.12.',
  panes: {runs: 'Ajot', settings: 'Asetukset ja rajat'},
  runsSummary: (n: number, latest: string) => `${n} ajoa · viimeisin ${latest}`,
  runStates: {done: 'Valmis', refused: 'Ei aloitettu', running: 'Käynnissä'},
  refusedWhat: (m: string) => `${m} käy vain keskusteluihin`,
  runNowWhat: 'Aja nyt',
  runsNote: 'Jokainen ajo on oma keskustelunsa. Keskeytyksen aikana väliin jääneitä ajoja ei tehdä jälkikäteen.',
  facts: {model: 'Malli', notify: 'Kun ajo valmistuu', workspace: 'Työtila', zone: 'Aikavyöhyke'},
  notifyAttention: 'Hiljaiset, paitsi jos agentti kysyy tai ajo epäonnistuu',

  // The paused notice
  pausedTitle: 'Keskeytetty ennen ajoa: malli ei käy ajastettuihin ajoihin',
  pausedBody: (m: string, day: string) =>
    `Ajastus perii oletusmallin ${m}, ja sen tilaus käy vain keskusteluihin. Habitat ei aloittanut ajoa ${day} eikä siirtänyt sitä toiselle tilille. Ohje ja aika ovat ennallaan.`,
  pausedHow: 'Anna ajastukselle oma malli. Keskustelujen malli ja oletusmalli pysyvät ennallaan.',
  chooseModel: 'Valitse ajastukselle malli',
  fixedTitle: (m: string) => `Malli on nyt ${m}. Ajastus on yhä keskeytetty.`,
  fixedBody: (next: string) => `Jatka, kun haluat ajot takaisin: seuraava ajo ${next}. Väliin jääneitä ajoja ei tehdä.`,
  resumeAt: (next: string) => `Jatka · seuraava ${next}`,

  // Said once
  resumed: (name: string, next: string) => `${name} jatkuu. Seuraava ajo ${next}; väliin jääneitä ajoja ei tehdä.`,
  resumeBlocked: (m: string) => `Ei jatkettu: ajastus perisi mallin ${m}, joka käy vain keskusteluihin. Valitse ensin malli.`,
  runRefused: (m: string) => `Ajoa ei aloitettu: ${m} käy vain keskusteluihin. Valitse ajastukselle malli.`,
  runStarted: (m: string, paused: boolean) =>
    `Ajo aloitettu uutena keskusteluna mallilla ${m}.${paused ? ' Ajastus on yhä keskeytetty; Jatka palauttaa arkiajot.' : ''}`,
  modelSaved: (name: string, m: string) => `${name} käyttää nyt mallia ${m}. Muut mallit pysyvät ennallaan.`,
  created: (name: string, next: string) => `${name} luotu. Ensimmäinen ajo ${next}.`,
  paused: (name: string) => `${name} keskeytetty.`,

  // The model choice
  def: 'Oletus',
  defNow: (m: string, route: string) => `nyt ${m} · ${route}`,
  defFrom: 'Asetukset › Tekoäly › Oletusmalli; työtila kotisivu perii sen',
  defOff: (m: string) => `${m} käy vain keskusteluihin, joten oletus ei käy ajastukselle nyt.`,
  ownNote: 'Valinta koskee vain tätä ajastusta. Keskustelut ja oletusmalli jatkavat omillaan.',
  blocked: (m: string) => `Ei voi tallentaa: oletus on nyt ${m}, joka käy vain keskusteluihin. Valitse ajastukselle oma malli:`,
  blockedNone: (m: string) => `Ei voi tallentaa: oletus on nyt ${m}, joka käy vain keskusteluihin, eikä sinulla ole mallia, joka käy ajastettuihin ajoihin.`,
  connectOther: 'Kytke tilaus tai API-avain Asetukset › Tekoäly',
  use: (m: string) => `Käytä mallia ${m}`,
  cancel: 'Peru',
  choose: 'Valitse',
  save: 'Tallenna',
  create: 'Luo ajastus',
  saveResume: 'Tallenna ja jatka',
  stillPaused: (next: string) => `Ajastus on keskeytetty. Tallenna ja jatka palauttaa ajot; seuraava ${next}.`,

  // The dialog
  newTitle: 'Uusi ajastus',
  editTitle: (n: string) => `Muokkaa ajastusta ${n}`,
  fName: 'Nimi',
  fPrompt: 'Ohje agentille',
  fPromptHint: 'Jokainen ajo alkaa tällä viestillä uutena keskusteluna.',
  fWhen: 'Milloin',
  fTime: 'Kello',
  fWorkspace: 'Työtila',
  fModel: 'Malli',
  fNotify: 'Kun ajo valmistuu',
  every: {daily: 'Joka päivä', weekdays: 'Arkisin', weekly: 'Maanantaisin'},
  notify: {attention: 'Hiljaiset', always: 'Sinun vuorosi aina'},

  // The conversation
  convoTitle: 'Päiväraportti ajastukseksi',
  personAsk: 'Tee arkisin klo 16 päiväraportti: mitä työtilassa muuttui tänään, mitkä testit kaatuivat ja mikä jäi kesken. Lyhyesti.',
  agentTried: 'Yritin luoda ajastuksen Päiväraportti (arkisin klo 16.00, työtila kotisivu), mutta Habitat ei luonut sitä. Ajastus tarvitsee mallin, joka käy ajastettuihin ajoihin. Kumpaa käytetään?',
  agentNone: 'Yritin luoda ajastuksen Päiväraportti, mutta Habitat ei luonut sitä: ajastukselle ei ole mallia, joka käy ajastettuihin ajoihin. Kun olet kytkenyt sellaisen, pyydä uudelleen.',
  agentPlaceholder: 'Agentin viestin sanat ovat seuraavan kierroksen aihe.',
  habitat: 'Open Habitat',
  lineRefused: (m: string) => `ei luonut ajastusta Päiväraportti: se perisi oletusmallin ${m} (Asetukset › Tekoäly), joka käy vain keskusteluihin.`,
  lineOffer: 'Vastaa agentille:',
  lineNone: 'Ajastettuihin ajoihin käyvää mallia ei ole kytketty.',
  personPick: (m: string) => `Käytä ajastukselle mallia ${m}.`,
  agentDone: (m: string) => `Loin ajastuksen Päiväraportti mallilla ${m}. Ensimmäinen ajo on maanantaina klo 16.00.`,
  lineCreated: (m: string) => `Agentti loi ajastuksen Päiväraportti: arkisin klo 16.00 työtilassa kotisivu, malli ${m} vain tälle ajastukselle. Ensimmäinen ajo ma 14.12. klo 16.00.`,
  openSchedule: 'Avaa ajastus',
  composer: 'Kirjoita viesti…',
  chip: (m: string) => `${m} · vain keskusteluihin`,
};
