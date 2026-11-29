// The round's words. The interface is Finnish; service and model names stay
// as the services write them, and Pi's provider ids are shown as they are.

export const SCENARIOS = ['muutama', 'monta', 'tyhja', 'kiina', 'kiina-tyhja'] as const;
export type Scenario = (typeof SCENARIOS)[number];

export const NAMES = ['Reitti ensin', 'Yksi lista', 'Kaksi palstaa'];
export const LINES = [
  'ylhäällä yksi Palveluntarjoaja-kenttä (nykyisen painikerivin paikalla), joka avaa kytketyt reitit ryhmiteltyinä; alla vain valitun reitin mallit.',
  'ei reitin valintaa: kaikkien kytkettyjen reittien mallit yhdessä vieritettävässä listassa, otsikoina Tilaukset ja API-avaimet ja niiden alla reitit.',
  'leveämpi ikkuna: vasemmalla kytketyt reitit aina näkyvissä, oikealla valitun reitin mallit; puhelimessa reitit ja mallit ovat kaksi peräkkäistä näkymää.',
];

const regions = {global: 'Maailma', cn: 'Manner-Kiina'};
const regionsQwen = {global: 'Singapore', cn: 'Peking'};

export const T = {
  title: 'AI-palveluntarjoajat · kierros 3 · mallivalitsin',
  show: 'Tilanne',
  theme: 'Teema',
  themes: {light: 'Päivä', dark: 'Yö'},
  reset: 'Alusta',
  scenarios: {
    muutama: 'Muutama kytketty',
    monta: 'Monta kytketty',
    tyhja: 'Ei mitään kytketty',
    kiina: 'Palvelin Manner-Kiinassa',
    'kiina-tyhja': 'Manner-Kiina, ei mitään kytketty',
  } as Record<Scenario, string>,
  wouldOpen: 'Avaisi:',
  notInRound: 'Ei tässä kierroksessa.',
  workspace: 'verkkokauppa',
  newConversation: 'Uusi keskustelu',
  emptyLead: 'Mitä tehdään? Agentti työskentelee työtilassa verkkokauppa omana käyttäjänäsi.',
  placeholder: 'Kirjoita agentille…',
  send: 'Lähetä',
  sendNeedsModel: 'Valitse ensin malli.',
  pillLabel: 'Uuden keskustelun malli',
  noModel: 'Ei mallia',
  regions,
  regionsQwen,
  editions: {personal: 'Henkilö', team: 'Tiimi'},
  provider: 'Palveluntarjoaja',
  subscriptions: 'Tilaukset',
  apiKeys: 'API-avaimet',
  models: (n: number) => `${n} mallia`,
  chooseProvider: 'Valitse palveluntarjoaja',
  allProviders: 'Palveluntarjoajat',
  unavailableHere: 'Ei toimi tältä palvelimelta',
  unavailableLong: 'Ei toimi tältä palvelimelta: palvelu ei palvele Manner-Kiinaa. Poista se tai vaihda Tekoäly-asetuksissa.',
  thinking: 'Ajattelutaso',
  thinkingShort: 'Korkeampi: perusteellisempi, hitaampi ja kalliimpi.',
  supportedLevel: (level: string) => `Mallin tukema taso: ${level}`,
  changeDefault: 'Muuta oletusmallia',
  choose: 'Valitse',
  addMore: 'Lisää tilaus tai avain',
  chosen: (m: string, r: string) => `Uusi keskustelu alkaa mallilla ${m} (${r}).`,
  kimiNote: 'Vain omaan, vuorovaikutteiseen käyttöön (Kimin ehdot).',
  grokNote: 'Kiintiö on yhteinen Grok-chatin kanssa; xAI ei nimeä Pi:tä tuetuksi työkaluksi.',
  planNote: 'Tilaus avaimella',
  emptyTitle: 'Agentilla ei ole vielä malleja.',
  emptyText: 'Kytke tilaus tai API-avain, niin sen mallit tulevat tähän heti. Painike avaa Tekoäly-asetuksissa suoraan sen kytkennän.',
  emptyChina: 'Palvelin on Manner-Kiinassa, joten tässä toimivat palvelut ovat ensin.',
  foldLabelNames: (ns: string[]) => `Ei saatavilla Manner-Kiinassa: ${ns.join(', ')}`,
  allOptions: 'Kaikki vaihtoehdot: Tekoäly-asetukset',
  opensSettings: (r: string) => `Asetukset › Tekoäly › ${r}`,
};
