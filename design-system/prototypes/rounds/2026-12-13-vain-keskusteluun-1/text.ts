// The round's words. The interface is Finnish; service and model names stay
// as the services write them, and Pi's provider ids are shown as they are.
// Every person, schedule, workspace, key and model name is synthetic.

export const SCENARIOS = ['ei', 'kytketty', 'oma', 'perii'] as const;
export type Scenario = (typeof SCENARIOS)[number];
export const VIEWS = ['tekoaly', 'valitsin'] as const;
export type View = (typeof VIEWS)[number];

export const NAMES = ['Merkki', 'Seuraukset', 'Taustaoletus'];
export const LINES = [
  'raja on merkki "Vain keskusteluihin" kaikkialla, missä tilaus näkyy, ja yksi lause siitä, mitä se sulkee pois; oletukseksi tekeminen ei kysy mitään, vaan rivi kertoo jälkikäteen, että oletusta perivät ajastukset keskeytyvät.',
  'ennen kytkentää näkyy luettelo, mihin tilaus käy ja mihin ei; ennen kuin siitä tulee oletus, näkymä luettelee henkilön omat ajastukset ja sen, mikä niistä jatkaa ja mikä keskeytyy, ja vasta sitten tallentaa.',
  'oletus jaetaan kahdeksi: keskustelujen oletus voi olla mikä tahansa malli, taustatyön oletus vain malli, joka käy taustatyöhön; kun keskustelujen oletus on vain keskusteluihin, näkymä pyytää valitsemaan taustatyölle mallin.',
];

export const T = {
  title: 'Vain keskusteluihin · kierros 1',
  show: 'Tilanne',
  who: 'Näkymä',
  theme: 'Teema',
  themes: {light: 'Päivä', dark: 'Yö'},
  reset: 'Alusta',
  scenarios: {
    ei: 'Ei kytketty',
    kytketty: 'Kytketty, ei oletus',
    oma: 'Oletus · ajastuksella oma malli',
    perii: 'Oletus · ajastus perii oletuksen',
  } as Record<Scenario, string>,
  views: {tekoaly: 'Asetukset › Tekoäly', valitsin: 'Mallivalitsin'} as Record<View, string>,
  wouldOpen: 'Avaisi:',
  notInRound: 'Ei tässä kierroksessa.',
  nextRound: 'Ajastusikkuna on seuraava kierros.',
  workerRound: 'Workerin merkki on myöhempi kierros.',

  // Shared words
  chatOnly: 'Vain keskusteluihin',
  chatOnlyLower: 'vain keskusteluihin',
  planBadge: 'Tilaus avaimella',
  subscriptions: 'Tilaukset',
  apiKeys: 'API-avaimet',
  signedIn: 'Kirjautunut',
  change: 'Vaihda avain',
  signInAgain: 'Kirjaudu uudelleen',
  remove: 'Poista',
  opens: 'Avaa mallit',
  subName: (n: string) => `${n}-tilaus`,
  connDescSignin: (b: string) => `Kirjautuminen tilaukseen · laskuttaa ${b}`,
  connDescPlan: (region: string, plan?: string) => `Tilaus avaimella · ${region}${plan ? ` · ${plan}` : ''}`,
  connDescKey: (b: string, suffix: string) => `API-avain · laskuttaa ${b} · …${suffix}`,
  quickSubs: 'Lisää tilaus:',
  quickKeys: 'Lisää avain:',
  notSubscriptions: 'Tilaus ei ole API-avain: se laskutetaan kuukausimaksuna palvelun omien rajojen mukaan.',
  removed: (n: string) => `${n} poistettu.`,
  connected: (n: string) => `${n} kytketty.`,

  // Settings shell
  settings: 'Asetukset',
  nav: [
    ['tili', 'Tili', 'user'], ['laitteet', 'Laitteet', 'devices'], ['avaimet', 'Avaimet', 'key'],
    ['tekoaly', 'Tekoäly', 'agent'], ['tilannekatsaus', 'Tilannekatsaus', 'recap'],
    ['koodipalvelut', 'Koodipalvelut', 'code'], ['ulkoasu', 'Ulkoasu', 'eye'],
  ] as [string, string, string][],
  ai: 'Tekoäly',
  aiIntro: 'Mallit, joita agentit käyttävät, ja tilaukset tai avaimet, joilla ne saadaan.',

  // What a chat-only plan rules out
  terms: (name: string) => `${name}n ehdot sallivat vain oman, vuorovaikutteisen käytön.`,
  rulesOut: 'Ei ajastettuihin ajoihin, workereihin eikä automaattisiin otsikoihin ja tilannekatsauksiin.',
  canList: [
    ['ok', 'Keskustelut, joissa itse kirjoitat'],
    ['no', 'Ajastetut ajot, myös Aja nyt'],
    ['no', 'Workerit ja apuagentit'],
    ['no', 'Automaattiset otsikot, kuvakkeet ja tilannekatsaukset'],
  ] as ['ok' | 'no', string][],
  canTitle: 'Mihin tilaus käy',
  canFold: 'Mihin käy',
  canDefault: 'Jos teet siitä oletusmallin, näet ennen tallennusta, mitkä ajastuksistasi keskeytyisivät.',
  bgNote: 'Taustatyö käyttää Taustatyön oletusta, joten ajastukset ja workerit eivät käytä tätä tilausta.',
  quickChatOnly: 'Kimi Code ja Qwen Token Plan käyvät vain keskusteluihin.',

  // Add dialog
  addTitle: (n: string) => `Lisää ${n}`,
  planLead: (b: string) => `Tilaus ostetaan palvelusta ${b}. Liitä tilauksen avain; Habitat ei näe hintoja eikä laskuta.`,
  region: 'Tilin alue',
  plan: 'Paketti',
  plans: {personal: 'Henkilö', team: 'Tiimi'},
  regions: {sg: 'Singapore', bj: 'Peking', cn: 'Manner-Kiina'},
  keyLabel: (n: string) => `${n}-avain`,
  keyOnce: 'Avain näkyy vain kerran. Habitat tallentaa sen agentin tunnuksiin.',
  piProvider: 'Pi:n tarjoaja:',
  simulateKey: 'Liitä esimerkkiavain',
  cancel: 'Peru',
  saveKey: 'Tallenna avain',

  // Default model rows
  defaultModel: 'Oletusmalli',
  forNew: 'Uusille keskusteluille ja kaikelle, mikä perii oletuksen',
  chatDefault: 'Keskustelujen oletus',
  chatDefaultDesc: 'Uusille keskusteluille',
  bgDefault: 'Taustatyön oletus',
  bgDefaultDesc: 'Ajastetuille ajoille, workereille, otsikoille ja tilannekatsauksille, jotka perivät oletuksen',
  sameAsChat: 'Sama kuin keskusteluissa',
  choose: 'Valitse',
  back: 'Takaisin',
  saved: (m: string) => `Oletusmalli on nyt ${m}.`,
  bgSaved: (m: string) => `Taustatyön oletus on nyt ${m}.`,
  inheritWarn: 'Ajastukset, jotka perivät oletuksen, keskeytyvät seuraavalla kerralla.',
  // Seuraukset
  ifDefault: (m: string) => `Jos ${m} on oletusmalli`,
  impactLead: 'Keskustelut, jotka aloitat, käyttävät sitä. Ajastuksesi:',
  continues: (m: string) => `oma malli ${m} · jatkaa`,
  pauses: (next: string) => `perii oletuksen · ei käynnisty ${next} vaan keskeytyy, kunnes valitset sille mallin`,
  noSchedules: 'Sinulla ei ole ajastuksia.',
  newWorkers: 'Uudet workerit eivät käynnisty, ellei niille valita mallia. Käynnissä oleva työ jatkaa omalla mallillaan.',
  giveOwn: (n: string) => `Anna ajastukselle ${n} oma malli`,
  makeDefault: 'Tee oletukseksi',
  pausedRow: (n: string, next: string) => `${n} keskeytyy ennen seuraavaa ajoa (${next}): se perii oletuksen.`,
  openSchedule: 'Avaa ajastus',
  // Kaksi oletusta
  bgNeeds: (m: string) => `${m} käy vain keskusteluihin. Valitse malli, jolla taustatyö jatkaa:`,
  bgPausedSchedules: (n: string) => `Ilman valintaa ${n} keskeytyy ennen seuraavaa ajoa.`,
  bgNoSchedules: 'Mikään ajastuksesi ei peri oletusta, mutta uudet workerit tarvitsevat mallin.',
  bgOff: 'Ei käy taustatyöhön',
  bgMissing: (m: string) => `${m} ei käy taustatyöhön · valitse malli Asetuksissa`,

  // Picker
  conversation: 'Etusivun kuvat',
  workspace: 'kotisivu',
  pickerTitle: 'Malli',
  composerPlaceholder: 'Kirjoita viesti…',
  workerChip: '1 worker käynnissä',
  workerOn: (m: string) => `Worker käyttää mallia ${m}`,
  changeDefault: 'Muuta oletusmallia',
  addMore: 'Lisää tilaus tai avain',
  chooseHere: 'Valitse tähän keskusteluun',
  chosen: (m: string) => `Tämä keskustelu jatkaa mallilla ${m}.`,
  chosenAndDefault: (m: string) => `Tämä keskustelu jatkaa mallilla ${m}, ja se on nyt oletusmalli.`,
  nextTurn: (m: string) => `${m} vastaa tämän keskustelun seuraavaan viestiin.`,
  stillRuns: 'Käynnissä oleva worker ja ajastukset jatkavat omilla malleillaan.',
  scope: 'Vaihda',
  scopeChat: 'Tämä keskustelu',
  scopeDefault: 'Myös oletus',
  chooseAndDefault: 'Valitse ja tee oletukseksi',
  defaultIs: 'Oletusmalli',
  bgIs: 'Taustatyö',
  bgLine: 'ajastukset ja workerit',
  defaultMark: 'oletus',
  thisChat: 'tässä keskustelussa',
  emptyKimi: 'Kimi Code ei ole vielä kytketty.',
};
