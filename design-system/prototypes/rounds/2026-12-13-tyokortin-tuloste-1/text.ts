// Invented content only: a flower-shop web app, example.invalid hosts, no
// real people, machines or installations.
export const TITLE = 'Työkortin viimeisin tuloste · kierros 1';
export const DIRECTIONS = ['Nykyinen', '1 · Rivi', '2 · Kun kestää', '3 · Kurkistus'];
export const FULL = [
  'Nykyinen (ajossa ja kulunut aika)',
  'Viimeisin rivi aina',
  'Rivi vasta kun kestää',
  'Tuloste pyydettäessä',
];

export const DECIDES = [
  'Tuotanto sellaisenaan ja kulunut aika, jonka toinen worker lisää nyt. Käynnissä oleva kortti aukeaa itsestään ja näyttää koko tulosteen, mutta vain kun työ on näkyvissä; oletuksena työ on piilossa ja näkyy pelkkä "Agentti työskentelee · Ajaa bash".',
  'Akseli: milloin ja missä tuloste näkyy. Käynnissä oleva kortti pysyy yhtenä rivinä, ja sen alla on himmeä viimeisin tulosterivi heti 1,5 sekunnin jälkeen. Kun työ on piilossa, sama rivi on tilarivin alla.',
  'Akseli: milloin ja missä tuloste näkyy. Mitään ei näy kymmeneen sekuntiin. Sen jälkeen kortin ja tilarivin alle tulee viimeisin rivi ja se, kauanko siitä on, tai hiljaisessa ajossa "Ei tulostetta 0:35".',
  'Akseli: milloin ja missä tuloste näkyy. Keskusteluun ei tule uutta riviä. Tilarivillä on Tuloste-painike, joka näyttää käynnissä olevan kutsun viisi viimeistä riviä, ja työpöydällä saman näkee viemällä osoittimen kortin päälle.',
];

export const ONE_TAP = [
  'Hidas ja jumissa erottuvat vain avaamalla työn: tulostava kutsu näkyy laatikossa, hiljainen ei mitenkään. Nopea kutsu avautuu ja sulkeutuu sekunnissa (Toista nähdäksesi).',
  'Tulostava kutsu näkyy ilman napautusta. Hiljainen kutsu näyttää edelleen samalta kuin jumissa oleva: rivillä ei ole mitään.',
  'Lyhyet kutsut eivät muuta keskustelua lainkaan. Pitkässä kutsussa näkyy, tuleeko tulostetta, myös silloin kun sitä ei tule.',
  'Keskustelu pysyy rauhallisena, mutta hidas ja jumissa erottuvat vasta kun henkilö kysyy, eli vasta kun hän jo epäilee.',
];

export const RECOMMEND =
  'Suositus: 2 · Kun kestää, tai ei mitään tämän lisäksi. Kulunut aika ja "Ei tulostetta 0:35" kertovat hiljaisesta kutsusta rehellisesti, mutta jumia ne eivät erota hitaasta; tallenteen kutsu oli ohjattu "| tail -1":een, joten mikään tulosterivi ei olisi auttanut siinä.';

export type Scenario = 'fast' | 'build' | 'silent' | 'progress' | 'many';
export const SCENARIOS: {id: Scenario; label: string}[] = [
  {id: 'fast', label: 'Nopea (1 s)'},
  {id: 'build', label: 'Käännös'},
  {id: 'silent', label: 'Hiljainen'},
  {id: 'progress', label: 'Edistymispalkki'},
  {id: 'many', label: 'Monta kutsua'},
];
export const JUMPS = [1, 5, 15, 45] as const;

export const T = {
  scenario: 'Tilanne',
  time: 'Aika',
  work: 'Työ',
  workHidden: 'Piilossa (oletus)',
  workVisible: 'Näkyvissä',
  theme: 'Teema',
  themes: {light: 'Päivä', dark: 'Yö'},
  play: 'Toista alusta',
  pause: 'Tauko',
  resume: 'Jatka',
  end: 'Loppu',
  jump: (s: number) => `${s} s`,
  scenes: {desktop: 'Työpöytä 760', phone: 'Puhelin 390'},
  activity: 'Ajaa bash',
  ago: (s: number) => (s < 1 ? 'juuri nyt' : `${Math.floor(s)} s sitten`),
  silent: (clock: string) => `Ei tulostetta ${clock}`,
  peek: 'Tuloste',
  peekTitle: (cmd: string) => `Viimeiset rivit · ${cmd}`,
  peekEmpty: 'Komento ei ole tulostanut mitään.',
  peekAgo: (s: number) => (s < 1 ? 'Viimeisin rivi juuri nyt' : `Viimeisin rivi ${Math.floor(s)} s sitten`),
  under1: 'alle 1 s',
  seconds: (s: number) => `${s} s`,
  minSec: (m: number, s: string) => `${m} min ${s} s`,
  user: 'Aja testit ja käännös ennen julkaisua, ja julkaise sitten kukkakaupan uusi versio peilipalvelimelle.',
  think: 'Ajan ensin tarkistukset, sitten käännöksen ja julkaisun.',
};

export type Call = {cmd: string; start: number; end: number; out: [number, string][]};

const pad = (n: number, w: number) => String(n).padStart(w, ' ');

function buildOutput(): [number, string][] {
  const dirs = ['kassa', 'kori', 'tuotteet', 'toimitus', 'asiakas', 'raportit', 'varasto'];
  const files = ['Kuitti', 'Rivi', 'Lista', 'Suodatin', 'Lomake', 'Kortti', 'Haku', 'Yhteenveto'];
  const out: [number, string][] = [[0.3, '> kukkakauppa@4.2.0 build\n> tsc -b && vite build\n\n'], [6.2, 'vite v6.1.0 building for production...\n']];
  let t = 7;
  let n = 40;
  for (let i = 0; t < 44; i++) {
    n += 37 + (i * 13) % 50;
    out.push([t, `transforming (${n}) src/${dirs[i % dirs.length]}/${files[(i * 3) % files.length]}${i % 4 === 0 ? '.test' : ''}.tsx\n`]);
    t += 0.6 + ((i * 7) % 5) * 0.15;
  }
  out.push([44.5, '✓ 1482 modules transformed.\n'], [46, 'rendering chunks (12)...\n'], [48.2, 'dist/index.html                    0.62 kB │ gzip:   0.38 kB\ndist/assets/index-7c1e0a94.css    48.11 kB │ gzip:   9.02 kB\ndist/assets/index-3f9c1a2b.js    812.40 kB │ gzip: 241.10 kB\n'], [51.8, '✓ built in 44.61s\n']);
  return out;
}

function progressOutput(): [number, string][] {
  const url = 'https://peili.example.invalid/aineisto/kartat/2026/joulukuu/kukkakauppa-toimitusalueet-pohjoinen-ja-itäinen-alue-taso-17-vektoritiilet-ja-osoitepisteet-yhdistetty-paketti-versio-2026-12-01-rev-3.tar.zst';
  const out: [number, string][] = [[0.4, `Ladataan ${url}\n`], [0.9, `Varoitus: palvelin ei ilmoittanut kokoa etukäteen, joten edistyminen arvioidaan otsakkeen Content-Range: bytes 0-2147483647/2147483648 perusteella ja voi heittää loppua kohden, jos peilipalvelin pakkaa siirron uudelleen matkalla.\n`]];
  for (let t = 1.5, p = 0; t <= 40; t += 0.5) {
    p = Math.min(100, Math.round(((t - 1.5) / 38.5) * 1000) / 10);
    const bar = '#'.repeat(Math.round(p * 0.6)).padEnd(60, ' ');
    out.push([t, `\r${bar} ${pad(Math.floor(p), 3)},${Math.round((p % 1) * 10)} %`]);
  }
  out.push([40.3, '\npuretaan kartat-2026.tar.zst …\n'], [45.6, 'valmis: 2 041 tiedostoa, 1,9 Gt\n']);
  return out;
}

function testOutput(): [number, string][] {
  const specs = ['kassa/kuitti', 'kassa/alennus', 'kori/yhteensa', 'kori/tyhjennys', 'tuotteet/haku', 'tuotteet/suodatin-kausikukat-ja-leikkokukat-yhdessa', 'toimitus/aikaikkuna', 'toimitus/postinumero', 'asiakas/kanta-asiakas', 'raportit/kuukausi', 'varasto/saldo', 'varasto/inventaario'];
  const out: [number, string][] = [[8.5, '\n RUN  v3.0.4 /srv/kukkakauppa\n\n']];
  let t = 10;
  specs.forEach((s, i) => {
    out.push([t, ` ✓ src/${s}.test.ts (${4 + (i * 5) % 17} tests) ${120 + (i * 97) % 900}ms\n`]);
    t += 3.6 + (i % 3) * 0.8;
  });
  out.push([t + 0.5, '\n Test Files  12 passed (12)\n      Tests  148 passed (148)\n'], [t + 0.6, `   Duration  ${(t - 8).toFixed(2)}s\n`]);
  return out;
}

export const CALLS: Record<Scenario, Call[]> = {
  fast: [{cmd: 'git status --short --branch', start: 0, end: 0.9, out: [[0.4, '## main...origin/main\n M src/kassa/Kuitti.tsx\n']]}],
  build: [{cmd: 'npm run build', start: 0, end: 52, out: buildOutput()}],
  silent: [{cmd: 'timeout 250 ./scripts/julkaise.sh 2>&1 | tail -1', start: 0, end: 78, out: [[77.8, 'julkaistu: 14 tiedostoa peili.example.invalid-palvelimelle\n']]}],
  progress: [{cmd: './scripts/lataa-kartat.sh --alue pohjoinen', start: 0, end: 46, out: progressOutput()}],
  many: [
    {cmd: 'git fetch --prune', start: 0, end: 0.8, out: []},
    {cmd: 'npm ci', start: 1.2, end: 7.5, out: [[6.9, '\nadded 812 packages, and audited 813 packages in 6s\n\nfound 0 vulnerabilities\n']]},
    {cmd: 'npm test', start: 8, end: 60, out: testOutput()},
  ],
};

export const END: Record<Scenario, number> = {fast: 3, build: 54, silent: 80, progress: 48, many: 62};
