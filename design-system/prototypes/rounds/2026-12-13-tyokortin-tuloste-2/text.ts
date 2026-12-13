// Invented content only: a flower-shop web app, example.invalid hosts, no
// real people, machines or installations.
export const TITLE = 'Työn rivi · tulosterivi, kierros 2';
export const DIRECTIONS = ['1 · Viimeisin', '2 · Tilarivi', '3 · Häntä', '4 · Polku'];
export const FULL = [
  'Viimeisin asia, tilarivin alla',
  'Rivi on tilarivi itse',
  'Uusin pää näkyy, ja syke',
  'Vuoron polku, joka jää',
];

export const DECIDES = [
  'Tilarivin ("Näytä työ · Agentti työskentelee") alla on aina yksi himmeä rivi, jossa on vuoron tuorein asia: ajattelun viimeisin lause, käynnistyvän kutsun komento tai sen viimeisin tulosterivi. Pitkä rivi katkeaa lopusta. Kun kutsu on ollut hiljaa 5 s, oikeaan reunaan tulee "ei tulostetta 0:35". Vuoron päättyessä rivi lähtee samalla hetkellä kuin tilarivi.',
  'Uutta riviä ei tule: tilarivi itse kertoo, mitä nyt tapahtuu. "Agentti työskentelee · 1:12" vaihtuu muotoon "Ajattelee 0:04 · <lause>" tai "npm run build 0:42 · <viimeisin rivi>". Kello on nykyisen vaiheen kello, ei koko vuoron. Puhelimessa sama rivi ei rivity, vaan tuloste lyhenee ensin.',
  'Sama paikka kuin 1:ssä, mutta rivi näyttää uusimman pään: pitkä rivi katkeaa alusta ("…ing (412) src/kassa/Kuitti.tsx"), joten edistymispalkin prosentti ja ajattelun uusin sana näkyvät aina. Vasemmalla oleva piste sykähtää jokaisesta uudesta tulosteesta; kun mitään ei ole tullut 3 s, pisteen tilalla lukee "hiljaa 0:12".',
  'Tilarivin alla rivi kertoo koko vuoron: valmiit kutsut lyhyinä merkintöinä ("✓ git fetch · ✓ npm ci"), sitten nykyinen asia ja sen viimeisin rivi. Vanhimmat merkinnät väistyvät vasemmalta. Vuoron päättyessä rivi jää valmiin vaiheen rivin alle tiivistelmäksi, joten mitään ei katoa.',
];

export const ONE_TAP = [
  'Kevyin: yksi uusi rivi, joka kertoo vain tuoreimman asian. Hiljaisuus näkyy vasta 5 s jälkeen.',
  'Ei lisää korkeutta lainkaan. Hinta: koko vuoron kello lähtee tilariviltä, ja puhelimessa tulosteelle jää vähän tilaa.',
  'Elävin: syke erottaa tulostavan kutsun hiljaisesta yhdellä silmäyksellä. Hinta: liikettä koko ajan, ja rivin alku (mikä komento) voi kadota.',
  'Kertoo eniten ja jättää jäljen. Hinta: rivillä on aina paljon tekstiä, ja valmis vuoro kasvaa yhdellä rivillä.',
];

export const RECOMMEND =
  'Suositus: 1 · Viimeisin, ja siihen 3:n loppupään katkaisu edistymispalkeille. Se täyttää ehdot pienimmällä muutoksella ja käyttää vain tietoa, jonka selain jo saa (kun 4 kt:n korjaus on tehty).';

export type Scenario = 'build' | 'silent' | 'fast' | 'progress' | 'many';
export const SCENARIOS: {id: Scenario; label: string}[] = [
  {id: 'build', label: 'Ajattelu ja käännös'},
  {id: 'silent', label: 'Hiljainen'},
  {id: 'fast', label: 'Nopea kutsu'},
  {id: 'progress', label: 'Edistymispalkki'},
  {id: 'many', label: 'Monta kutsua'},
];
export const JUMPS = [2, 8, 20, 45] as const;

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
  end: 'Vuoron loppu',
  jump: (s: number) => `${s} s`,
  scenes: {desktop: 'Työpöytä 760', phone: 'Puhelin 390'},
  runs: (tool: string) => `Ajaa ${tool}`,
  thinkingNow: 'Ajattelee',
  thinkingWait: 'Ajattelee…',
  silent: (clock: string) => `ei tulostetta ${clock}`,
  quiet: (clock: string) => `hiljaa ${clock}`,
  under1: 'alle 1 s',
  seconds: (s: number) => `${s} s`,
  minSec: (m: number, s: string) => `${m} min ${s} s`,
  user: 'Aja testit ja käännös ennen julkaisua, ja julkaise sitten kukkakaupan uusi versio peilipalvelimelle.',
};

export type Think = {kind: 'think'; start: number; end: number; text: string};
export type Call = {kind: 'call'; cmd: string; start: number; end: number; out: [number, string][]};
export type Seg = Think | Call;
export type Story = {segs: Seg[]; end: number; reply: string};

const pad = (n: number, w: number) => String(n).padStart(w, ' ');
const shift = (out: [number, string][], by: number): [number, string][] => out.map(([t, s]) => [t + by, s]);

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
  const url = 'https://peili.example.invalid/aineisto/kartat/2026/joulukuu/kukkakauppa-toimitusalueet-pohjoinen-ja-itäinen-alue-taso-17-vektoritiilet-rev-3.tar.zst';
  const out: [number, string][] = [[0.4, `Ladataan ${url}\n`]];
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
  const out: [number, string][] = [[0.5, '\n RUN  v3.0.4 /srv/kukkakauppa\n\n']];
  let t = 2;
  specs.forEach((s, i) => {
    out.push([t, ` ✓ src/${s}.test.ts (${4 + (i * 5) % 17} tests) ${120 + (i * 97) % 900}ms\n`]);
    t += 3.4 + (i % 3) * 0.8;
  });
  out.push([t + 0.5, '\n Test Files  12 passed (12)\n      Tests  148 passed (148)\n'], [t + 0.6, `   Duration  ${t.toFixed(2)}s\n`]);
  return out;
}

const think = (start: number, end: number, text: string): Think => ({kind: 'think', start, end, text});
const call = (cmd: string, start: number, end: number, out: [number, string][]): Call => ({kind: 'call', cmd, start, end, out: shift(out, start)});

const T_PLAN = 'Pyyntö on kolmivaiheinen: testit, käännös ja julkaisu. Katson ensin package.jsonista, mitä build-skripti tekee. Se ajaa tsc:n ja viten peräkkäin, joten käännös kestää todennäköisesti puolisen minuuttia. Ajan sen nyt ja katson tulosteesta, meneekö tyyppitarkistus läpi.';
const T_AFTER = 'Käännös meni läpi ilman varoituksia. Pääpaketti on 812 kt, mikä on hieman edellistä isompi, mutta ei syytä pysähtyä.';

export const STORIES: Record<Scenario, Story> = {
  build: {
    segs: [think(0, 6, T_PLAN), call('npm run build', 6, 58, buildOutput()), think(58, 62, T_AFTER)],
    end: 63,
    reply: 'Käännös on valmis (`dist/`, 44,6 s). Julkaisu odottaa vielä testejä.',
  },
  silent: {
    segs: [
      think(0, 4, 'Julkaisuskripti tulostaa paljon, joten ohjaan sen tail -1:een ja katson vain viimeisen rivin.'),
      call('timeout 250 ./scripts/julkaise.sh 2>&1 | tail -1', 4, 82, [[77.8, 'julkaistu: 14 tiedostoa peili.example.invalid-palvelimelle\n']]),
      think(82, 85, 'Julkaisu onnistui, 14 tiedostoa siirtyi.'),
    ],
    end: 86,
    reply: 'Julkaistu peilipalvelimelle: 14 tiedostoa.',
  },
  fast: {
    segs: [
      think(0, 3.5, 'Tarkistan ensin, onko työpuussa tallentamattomia muutoksia.'),
      call('git status --short --branch', 3.5, 4.2, [[0.4, '## main...origin/main\n M src/kassa/Kuitti.tsx\n']]),
      think(4.2, 9, 'Yksi muokattu tiedosto, Kuitti.tsx. Se on tämän tehtävän ulkopuolelta, joten jätän sen rauhaan ja kerron siitä.'),
    ],
    end: 10,
    reply: 'Työpuussa on yksi muutos, jota en tehnyt: `src/kassa/Kuitti.tsx`. Jätin sen ennalleen.',
  },
  progress: {
    segs: [
      think(0, 3, 'Kartta-aineisto puuttuu, joten lataan sen ensin peilistä.'),
      call('./scripts/lataa-kartat.sh --alue pohjoinen', 3, 49.5, progressOutput()),
      think(49.5, 50, 'Valmis.'),
    ],
    end: 51,
    reply: 'Kartat ladattu ja purettu: 2 041 tiedostoa, 1,9 Gt.',
  },
  many: {
    segs: [
      think(0, 3, 'Haen ensin uusimman tilan ja asennan riippuvuudet puhtaasti.'),
      call('git fetch --prune', 3, 3.7, []),
      call('npm ci', 4, 10.5, [[6.9, '\nadded 812 packages, and audited 813 packages in 6s\n\nfound 0 vulnerabilities\n']]),
      think(10.5, 14, 'Riippuvuudet asentuivat ilman haavoittuvuuksia. Seuraavaksi testit.'),
      call('npm test', 14, 66, testOutput()),
      think(66, 69, 'Kaikki 148 testiä menivät läpi.'),
    ],
    end: 70,
    reply: 'Testit menivät läpi: 148/148 kahdessatoista tiedostossa.',
  },
};
