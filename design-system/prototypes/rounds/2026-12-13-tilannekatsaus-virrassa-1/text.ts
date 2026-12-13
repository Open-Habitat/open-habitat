// Invented content only: a fictional choir's concert programme, invented
// people (Saima Esimerkki, Veikko Kuvitelma), no real installation.
import type {Recap} from '../../../../web/src/app/conversations';

export const TITLE = 'Tilannekatsaus viestivirrassa · kierros 1';
export const DIRECTIONS = ['1 · Perässä', '2 · Lukukohdassa', '3 · Rivi'];
export const FULL = [
  'Kortti viimeisimmän viestin perässä',
  'Kortti siinä, mihin jäit',
  'Tiivis rivi, joka avautuu kortiksi',
];

// One line per direction: what differs, visible on the default view.
export const DIFFERS = [
  'Kortti tulee virtaan viimeisimmän viestin perään silloin, kun katsaus tehdään, ja keskustelu avautuu loppuun. Uusi viesti vie vanhentuneen kortin pois; uudempi katsaus tulee taas loppuun.',
  'Kortti on Uutta, kun olit poissa -erottimen kohdalla, sinun lukukohdassasi, ja keskustelu avautuu siihen: kortti kertoo, mitä tuli, ja sen alla ovat ne viestit. Suljettuna erotin jää ja kantaa Näytä katsaus -painikkeen.',
  'Virrassa on yhden rivin merkintä ("Tilannekatsaus · ensimmäinen virke"), joka avautuu painamalla koko kortiksi. Vanhat katsaukset jäävät riveinä historiaan siihen, missä ne tehtiin.',
];

export const RECOMMEND =
  'Suositus: 1 · Perässä. Kortti on siellä, mistä luet viimeisimmän viestin ja minne kirjoitat, ja se toimii nykyisillä säännöillä (vanhentunut poistuu, suljettu pysyy kiinni uudempaan asti). Hinta: palatessa kortti on uusien viestien alla, ja juuri sen 2 korjaa.';

export const WS = 'kuoro-ohjelma';
export const CONVO = 'Kevätkonsertin ohjelmalehti';

export type Work = {cmd: string; out: string; secs: number};
export type Item =
  | {k: 'me'; id: string; time: string; text: string}
  | {k: 'agent'; id: string; time: string; text: string; think?: string; work?: Work[]};

/** What was there before the person left at 09.46. */
export const BEFORE: Item[] = [
  {k: 'me', id: 'm1', time: '9.10', text: 'Tee kevätkonsertin ohjelmalehti taulukosta `ohjelma.csv`. A5, neljä sivua, kansi ja kappaleet järjestyksessä.'},
  {k: 'agent', id: 'a1', time: '9.14', think: 'Taulukossa on 14 kappaletta ja väliaika. Kokeillaan ensin, mahtuuko kaikki kahdelle sisäsivulle.',
    work: [{cmd: 'python3 tee_lehti.py ohjelma.csv --koko A5', out: 'Luettiin 14 riviä\nKirjoitettiin ohjelmalehti.pdf (4 sivua)', secs: 6}],
    text: 'Luonnos on valmis: **ohjelmalehti.pdf**, neljä sivua. Kannessa on konsertin nimi ja päivä, sisäsivuilla kappaleet esitysjärjestyksessä säveltäjineen ja takasivulla kuoron esittely.'},
  {k: 'me', id: 'm2', time: '9.22', text: 'Säveltäjät on kirjoitettu eri tavoin: osassa etunimi ensin, osassa sukunimi. Yhtenäistä etunimi ensin.'},
  {k: 'agent', id: 'a2', time: '9.25',
    work: [{cmd: 'python3 yhtenaista.py ohjelma.csv', out: 'Muutettiin 6 nimeä\nEi epäselviä nimiä', secs: 3}, {cmd: 'python3 tee_lehti.py ohjelma.csv --koko A5', out: 'Kirjoitettiin ohjelmalehti.pdf (4 sivua)', secs: 6}],
    text: 'Yhtenäistin kuusi nimeä muotoon etunimi ensin ja tein lehden uudelleen. Sovituksen tekijä on nyt omalla rivillään säveltäjän alla.'},
  {k: 'me', id: 'm3', time: '9.40', text: 'Lisää väliaika kahdeksannen kappaleen jälkeen ja Veikko Kuvitelman soolo Iltatuulessa. Tee sitten englanninkielinen versio ja tarkista kestot nuoteista. Lähden hetkeksi.'},
  {k: 'agent', id: 'a3', time: '9.43', text: 'Selvä. Lisään väliajan ja soolon ensin, sitten käännös ja kestojen tarkistus. Kerron, kun kaikki on valmista.'},
];

/** What arrived while the person was away. */
export const AWAY: Item[] = [
  {k: 'agent', id: 'a4', time: '10.02', think: 'Kestot nuottien metatiedoista. Kaksi kappaletta poikkeaa taulukosta yli puoli minuuttia: Kevätlaulu ja Iltatuuli.',
    work: [
      {cmd: 'python3 lisaa_valiaika.py ohjelma.csv --jalkeen 8', out: 'Väliaika lisätty riville 9', secs: 2},
      {cmd: 'python3 kestot.py nuotit/ --vertaa ohjelma.csv', out: 'Kevätlaulu: taulukko 3:10, nuotti 3:52\nIltatuuli: taulukko 4:05, nuotti 4:40\n12 muuta täsmää', secs: 11},
      {cmd: 'python3 tee_lehti.py ohjelma.csv --kieli en --ulos program-en.pdf', out: 'Kirjoitettiin program-en.pdf (4 sivua)', secs: 7},
    ],
    text: 'Valmista: väliaika ja soolo ovat lehdessä, ja englanninkielinen versio on **program-en.pdf**. Kahden kappaleen kesto on taulukossa eri kuin nuoteissa (Kevätlaulu 3:10 / 3:52, Iltatuuli 4:05 / 4:40). Käytin nuottien kestoja ja merkitsin ne lehteen tähdellä.'},
  {k: 'me', id: 'm4', time: '10.03', text: 'Tee sen jälkeen vielä A3-juliste samoilla tiedoilla.'},
  {k: 'agent', id: 'a5', time: '10.15',
    work: [{cmd: 'python3 tee_juliste.py ohjelma.csv --koko A3', out: 'Kirjoitettiin juliste-a3.pdf (1 sivu)', secs: 9}],
    text: 'Juliste on **juliste-a3.pdf**: konsertin nimi, aika ja paikka isolla, solistit ja kapellimestari Saima Esimerkki alareunassa.'},
];

/** The person answers after the first recap. */
export const LATER: Item[] = [
  {k: 'me', id: 'm5', time: '10.31', text: 'Nuottien kestot ovat oikein. Poista tähdet.'},
  {k: 'agent', id: 'a6', time: '10.33',
    work: [{cmd: 'python3 tee_lehti.py ohjelma.csv --ilman-merkintoja', out: 'Kirjoitettiin ohjelmalehti.pdf ja program-en.pdf', secs: 8}],
    text: 'Poistin tähdet ja päivitin taulukon kestot nuottien mukaisiksi. Molemmat lehdet on tehty uudelleen.'},
];

export const RECAP_1: Recap = {
  recap: 'Ohjelmalehti on valmis suomeksi (ohjelmalehti.pdf) ja englanniksi (program-en.pdf), ja A3-juliste on tehty. Väliaika ja Veikko Kuvitelman soolo ovat mukana. Kahden kappaleen kesto poikkeaa taulukosta; lehdessä on nuottien kestot tähdellä merkittyinä.',
  next: 'Kerro, ovatko Kevätlaulun ja Iltatuulen kestot nuottien mukaan oikein.',
  through: 'a5',
  generated_at: Date.UTC(2026, 11, 13, 8, 19),
  trigger: 'automatic',
};
export const RECAP_2: Recap = {
  recap: 'Ohjelmalehti (suomi ja englanti) ja A3-juliste ovat valmiit. Kestot ovat nyt nuottien mukaiset, eikä avoimia kysymyksiä ole.',
  next: 'Lähetä tiedostot painoon tai pyydä muutoksia.',
  through: 'a6',
  generated_at: Date.UTC(2026, 11, 13, 8, 37),
  trigger: 'automatic',
};

export type Phase = 'back' | 'moved' | 'newer';
export const PHASES: {id: Phase; label: string; note: string}[] = [
  {id: 'back', label: 'Palaat', note: 'Lähdit 9.46, palaat 10.25. Katsaus tehtiin 10.19.'},
  {id: 'moved', label: 'Keskustelu jatkui', note: 'Vastasit 10.31, agentti 10.33; uutta katsausta ei vielä ole.'},
  {id: 'newer', label: 'Uudempi katsaus', note: 'Kuten edellä, ja uusi katsaus tehtiin 10.37. Lähdit 10.32, palaat 10.40.'},
];
export type RState = 'ready' | 'pending' | 'failed';
export const RSTATES: {id: RState; label: string}[] = [
  {id: 'ready', label: 'Valmis'},
  {id: 'pending', label: 'Päivitetään'},
  {id: 'failed', label: 'Epäonnistui'},
];
export type Scroll = 'open' | 'end' | 'up';
export const SCROLLS: {id: Scroll; label: string}[] = [
  {id: 'open', label: 'Avautuu'},
  {id: 'end', label: 'Lopussa'},
  {id: 'up', label: 'Ylempänä'},
];

export const T = {
  phase: 'Vaihe',
  state: 'Katsaus',
  closed: 'Suljettu',
  scroll: 'Vieritys',
  theme: 'Teema',
  themes: {light: 'Päivä', dark: 'Yö'},
  scenes: {desktop: 'Työpöytä · leveä sarake 920', phone: 'Puhelin 390'},
  input: 'Kirjoita agentille',
  showRecap: 'Näytä katsaus',
  fold: 'Pienennä riviksi',
  older: 'aiempi',
  lineCreating: 'Tehdään katsausta…',
  lineFailed: 'Katsausta ei voitu tehdä.',
  retry: 'Yritä uudelleen',
  settingsTitle: 'Asetukset › Tilannekatsaus',
  settingsBody: 'Avautuisi tämän keskustelun päälle; sulkeminen palaa tähän.',
  settingsRows: [
    ['Automaattiset katsaukset', 'Tavallinen'],
    ['Ensimmäinen katsaus aikaisintaan', '3 vuoroa'],
    ['Katsauksen pituus', '60 sanaa'],
  ] as [string, string][],
  close: 'Sulje',
};
