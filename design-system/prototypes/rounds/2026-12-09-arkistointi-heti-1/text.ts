// Every person, workspace, conversation and helper here is invented.

export const T = {
  title: 'Arkistointi ja Kumoa heti · kierros 1',
  intro:
    'Palkin arkistointipainike odottaa tänään avustajakyselyn vastausta ennen kuin mikään rivillä muuttuu. Valitse tilanne: sivu soittaa sen omalla kellollaan työpöydällä ja puhelimessa. Voit myös arkistoida rivejä itse; host vastaa viimeksi valitun tilanteen mukaan.',
  names: ['0 Nyt', '1 Heti', '2 Kuittaa', '3 Todistettu'],
  lines: [
    'Tuotanto tänään: rivi ei muutu, sivun yläreunaan tulee muotoilematon "Luetaan avustajien tilaa…", ja rivi lähtee vasta vastauksen (ja mahdollisen kysymyksen) jälkeen. Toinen arkistointi kyselyn aikana jää huomiotta.',
    'Rivi lähtee aina heti ja Kumoa on heti käytössä. Avustajat ja herätykset kerrotaan jälkikäteen ilmoituksessa, joka jää silloin näkyviin, kunnes suljet sen. Kysymysikkunaa ei ole.',
    'Rivi himmenee heti ja sanoo "tarkistetaan" omalla paikallaan; se lähtee, kun host vastaa tyhjää, tai kysymys aukeaa sen kohdalle. Useampi rivi voi tarkistua yhtä aikaa.',
    'Kun tilannekuva todistaa juuri nyt, ettei avustajia tai herätyksiä ole, rivi lähtee heti kuten 1:ssä. Herätys kysytään heti ilman kyselyä. Muuten rivi kuittaa kuten 2:ssa.',
  ],
  scenarioHead: 'Tilanne',
  scenarios: {
    slow: 'Hidas tyhjä vastaus (1,5 s)',
    helpers: 'Nimetyt avustajat',
    wake: 'Tunnettu herätys',
    refuse: 'Host kieltäytyy',
    lost: 'Vastaus katoaa',
    undo: 'Kumoa ennen kuittausta',
    rapid: 'Kolme nopeasti',
    elsewhere: 'Toinen välilehti palauttaa',
  },
  speed: 'Kello',
  speeds: {1: '1×', 4: '¼× hidastus'},
  phone: 'Puhelin',
  theme: 'Teema',
  themes: {light: 'Päivä', dark: 'Yö'},
  reset: 'Alusta',
  log: 'Tapahtumat sivun omalla kellolla',
  logEmpty: 'Valitse tilanne tai paina rivin arkistointipainiketta (työpöydällä se näkyy, kun osoitin on rivin päällä).',
  hostNow: (read: string, post: string, outcome: string) => `Host nyt: avustajakysely ${read} · arkistointi ${post} · ${outcome}`,
  outcomes: {ok: 'vahvistaa', refuse: 'kieltäytyy', lost: 'vastaus katoaa', elsewhere: 'toinen välilehti palauttaa'},
  desktop: 'Työpöytä',
  phoneHead: 'Puhelin (390 px)',
  main: 'Valitse keskustelu vasemmalta.',
  mainHead: 'Etusivu',
  checking: 'tarkistetaan…',
  checkingLabel: 'Tarkistetaan avustajia ennen arkistointia',
  readingDetail: 'luetaan avustajia…',
  elsewhereNote: 'Palautettiin toisessa välilehdessä',
  checkingNote: 'Yhteys katkesi ennen vastausta. Tarkistetaan…',
  refusal: 'Agentti kirjoittaa juuri vastausta.',
  notHere: 'Tässä kierroksessa vain arkistointi toimii.',
  ws: {kotisivu: 'Kotisivu', pyora: 'Pyöräseura'},
};

export type RowFact = {
  id: string;
  title: string;
  ws: string;
  section: 'yours' | 'running' | 'quiet';
  ago: number;
  /** What this conversation's snapshot proves about helpers right now:
   * fresh = observed none just now, runs = it counts runs, stale = no fresh observation. */
  proof: 'fresh' | 'runs' | 'stale';
  helpers?: boolean;
  wake?: boolean;
};

export const ROWS: RowFact[] = [
  {id: 'hinnasto', title: 'Hinnaston päivitys', ws: T.ws.kotisivu, section: 'yours', ago: 6, proof: 'fresh'},
  {id: 'galleria', title: 'Kuvagallerian koko', ws: T.ws.kotisivu, section: 'yours', ago: 14, proof: 'runs', helpers: true},
  {id: 'uutiskirje', title: 'Uutiskirjeen ajastus', ws: T.ws.pyora, section: 'quiet', ago: 50, proof: 'fresh', wake: true},
  {id: 'favicon', title: 'Favicon ja otsikot', ws: T.ws.kotisivu, section: 'quiet', ago: 190, proof: 'fresh'},
  {id: 'juliste', title: 'Kerhoillan juliste', ws: T.ws.pyora, section: 'quiet', ago: 1500, proof: 'fresh'},
  {id: 'reitti', title: 'Reittikartan päivitys', ws: T.ws.pyora, section: 'quiet', ago: 3100, proof: 'stale'},
  {id: 'tapahtumat', title: 'Tapahtumakalenterin haku', ws: T.ws.kotisivu, section: 'running', ago: 1, proof: 'fresh'},
];

export const L = {
  click: (t: string) => `Klikkaus: arkistoi ${t}`,
  ignored: (t: string) => `${t}: klikkaus ei tehnyt mitään (toisen keskustelun tarkistus on kesken)`,
  reading: 'Sivun yläreunaan: "Luetaan avustajien tilaa…" (rivi ei muutu)',
  dim: (t: string) => `${t}: rivi himmeni ja sanoo "tarkistetaan…"`,
  readStart: 'Avustajakysely lähti hostille',
  readEmpty: 'Avustajakysely: ei avustajia',
  readRuns: 'Avustajakysely: Ahti ja Saara',
  skipRead: (t: string) => `${t}: tilannekuva todisti, ettei avustajia ole, joten kyselyä ei tarvita`,
  question: (t: string) => `Kysymys: Arkistoi keskustelu ${t}?`,
  answerYes: 'Vastasit: Arkistoi',
  answerNo: 'Vastasit: Peruuta · rivi palasi ennalleen',
  leave: (t: string, ms: number) => `${t}: rivi poistui · ${ms} ms klikkauksesta`,
  leaveAfterYes: (t: string, ms: number) => `${t}: rivi poistui · ${ms} ms Arkistoi-vastauksesta`,
  feedback: (ms: number) => `Ensimmäinen näkyvä palaute · ${ms} ms klikkauksesta`,
  notice: 'Ilmoitus: Arkistoitu … · Palauta',
  noticeDetail: (d: string) => `Ilmoitus täydentyi: ${d}`,
  postStart: (t: string, archived: boolean) => `${archived ? 'Arkistointi' : 'Palautus'} lähti hostille: ${t}`,
  queued: (t: string) => `Palautus jonossa arkistoinnin perässä: ${t}`,
  confirmed: (t: string, archived: boolean) => `Host vahvisti ${archived ? 'arkistoinnin' : 'palautuksen'}: ${t}`,
  refused: (t: string) => `Host kieltäytyi: ${t} palasi listaan, ilmoitus kertoo syyn`,
  lost: 'Yhteys katkesi ennen vastausta (lopputulos ei tiedossa)',
  reread: (t: string) => `Uusi tilannekuva: ${t} on arkistoitu`,
  undo: (t: string) => `Palauta: ${t} palasi listaan heti; ilmoitus odottaa vahvistusta`,
  elsewhere: (t: string) => `Toinen välilehti palautti keskustelun ${t}; tilannekuva toi rivin takaisin`,
};
