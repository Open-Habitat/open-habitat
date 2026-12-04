// The round's proposed copy, one content model per provider, shared by all
// three directions: the directions differ in where a piece appears, never in
// what it says. Production's own strings (integrationsText) stay where the
// round reuses a production piece unchanged (Peruuta, the device code).
// Every address, code, application ID and name is synthetic.

export type ProviderKey = 'iprally' | 'microsoft' | 'trello';
export type LevelKey = 'read' | 'drafts' | 'nosend' | 'full';

export type Level = {
  id: LevelKey;
  name: string;
  /** What agents can do, one line. */
  line: string;
  /** The one risk this level really carries. */
  risk: string;
  /** Read-only levels are said plainly in the pill. */
  readOnly: boolean;
};

export type Cause = {
  id: string;
  /** What the person saw, in their words. */
  saw: string;
  /** What it means and what to do. */
  body: string;
  action: 'retry' | 'request' | 'newcode';
};

export type ProviderText = {
  name: string;
  /** The dialog title. */
  title: string;
  /** What agents get, for a provider without levels. */
  gets?: string;
  readOnlyPill?: string;
  levels?: Level[];
  /** The default level: the narrowest. */
  defaultLevel?: LevelKey;
  /** Read-only risk for a provider without levels. */
  risk?: string;
  /** How the sign-in goes, one line. */
  how: string;
  /** What the provider asks next, where it asks something the person must
   * choose (Trello's Workspace). */
  next?: string;
  /** The precondition a person can check themselves, said only where it
   * matters (IPRally's licence). */
  needs?: string;
  primary: string;
  /** The waiting step. */
  waitTitle: string;
  waitBody: string;
  /** Pasted-redirect providers: the expected dead page, said once. */
  deadPage?: string;
  /** Things that go wrong, in the person's words. */
  causes: Cause[];
  /** The administrator, named as the person knows them. */
  admin: string;
  /** The copied request: plain first, technical details at the end. */
  request: string;
  /** What the host reports when the provider refuses. */
  refusedLead: string;
  refusedBody: string;
  /** The causes the host's refusal leaves open; the rest are not shown
   * after a refusal. */
  refusedCauses: string[];
  doneLead: string;
  doneBody: string;
  /** What the provider granted, for providers that may grant differently. */
  granted?: [string, boolean][];
  grantedNote?: string;
};

const commonRead =
  'Agentit voivat kertoa eteenpäin sen, mitä lukevat, esimerkiksi keskustelussa tai tiedostossa.';

export const T: Record<ProviderKey, ProviderText> = {
  iprally: {
    name: 'IPRally',
    title: 'Yhdistä IPRally',
    gets: 'Agentit voivat hakea patentteja ja lukea IPRallyyn tallentamiasi töitä.',
    readOnlyPill: 'Vain luku: IPRallyssa ei muuteta mitään',
    risk: 'Agentit voivat käyttää tallennettuja töitäsi muissa tehtävissä ja kertoa niistä eteenpäin.',
    how: 'IPRally avautuu uuteen välilehteen, ja kirjaudut siellä omalla tunnuksellasi.',
    needs:
      'Tarvitset IPRallyn Professional- tai Lite-lisenssin, ja yrityksesi IPRally-ylläpitäjän pitää sallia tilillesi agenttien käyttö.',
    primary: 'Kirjaudu IPRallyyn',
    waitTitle: 'Viimeistele IPRallyssa',
    waitBody: 'Kirjaudu avautuneessa välilehdessä ja hyväksy pyyntö.',
    deadPage:
      'Lopuksi selain näyttää sivun, joka ei aukea. Se kuuluu asiaan: kopioi sen osoite tähän.',
    causes: [
      {
        id: 'cancel',
        saw: 'Painoin IPRallyssa Peruuta tai suljin välilehden',
        body: 'Mitään ei yhdistetty. Voit aloittaa alusta.',
        action: 'retry',
      },
      {
        id: 'access',
        saw: 'IPRally sanoo, ettei minulla ole oikeutta',
        body: 'Tililtäsi puuttuu lisenssi tai agenttien käytön lupa. Ne antaa yrityksesi IPRally-ylläpitäjä.',
        action: 'request',
      },
      {
        id: 'sso',
        saw: 'Kirjautuminen ohjaa yrityksen kirjautumiseen, eikä se pääse läpi',
        body: 'Yrityksen kertakirjautuminen pitää ehkä ottaa käyttöön IPRallyssa. Sen tekee IPRally-ylläpitäjä.',
        action: 'request',
      },
    ],
    admin: 'yrityksesi IPRally-ylläpitäjä',
    request: [
      'Hei,',
      '',
      'haluaisin käyttää IPRallya Open Habitatin agenttien kautta omalla IPRally-tunnuksellani. Voisitko tarkistaa, että tililläni on Professional- tai Lite-lisenssi ja MCP-käyttöoikeus?',
      '',
      'Tekniset tiedot:',
      '- IPRallyn MCP-palvelin: https://mcp.iprally.com/mcp',
      '- MCP-oikeus: IPRally › Settings › Company › Users & Roles › Permissions',
      '- Kirjautuminen: OAuth, natiivi loopback-paluuosoite http://127.0.0.1:<vaihtuva portti>/callback/…',
      '- Asiakas tunnistautuu Pi-asiakkaana Client ID Metadata Documentilla (https://pi.dev/oauth/…/client.json)',
      '- Jos käytämme kertakirjautumista, verkkotunnuksemme pitää olla asetettu IPRallyssa.',
      '',
      'Kiitos!',
    ].join('\n'),
    refusedLead: 'IPRally ei hyväksynyt kirjautumista.',
    refusedBody:
      'Joko peruit sen itse, tai yrityksesi IPRally-asetukset estävät agenttien käytön.',
    refusedCauses: ['cancel', 'access'],
    doneLead: 'IPRally on yhdistetty.',
    doneBody: 'Agentit voivat nyt hakea patentteja ja lukea tallennettuja töitäsi.',
  },
  microsoft: {
    name: 'Microsoft 365',
    title: 'Yhdistä Microsoft 365',
    levels: [
      {
        id: 'read',
        name: 'Vain luku',
        line: 'Lukevat postia, kalenteria, tiedostoja ja Teams-viestejä. Eivät muuta mitään.',
        risk: commonRead,
        readOnly: true,
      },
      {
        id: 'drafts',
        name: 'Luonnokset, muu vain luku',
        line: 'Kirjoittavat myös postiluonnoksia. Tililtä ei lähde mitään.',
        risk: commonRead,
        readOnly: false,
      },
      {
        id: 'nosend',
        name: 'Kaikki paitsi viestien lähetys',
        line: 'Muokkaavat myös kalenteria ja tiedostoja. Eivät lähetä postia eivätkä Teams-viestejä.',
        risk: 'Kalenterin muutos lähettää kutsut osallistujille, ja agentit voivat jakaa tiedostoja.',
        readOnly: false,
      },
      {
        id: 'full',
        name: 'Täysi',
        line: 'Voivat myös lähettää postia ja Teams-viestejä. Jokainen lähetys kysyy ensin luvan.',
        risk: 'Agentit voivat lähettää postia ja Teams-viestejä sinun nimissäsi, kun hyväksyt lähetyksen.',
        readOnly: false,
      },
    ],
    defaultLevel: 'read',
    how: 'Kirjaudut Microsoftin sivulla lyhyellä koodilla.',
    primary: 'Jatka Microsoftiin',
    waitTitle: 'Kirjaudu Microsoftiin tällä koodilla',
    waitBody: 'Syötä koodi vain sivulle, jonka avasit tästä.',
    causes: [
      {
        id: 'consent',
        saw: 'Microsoft sanoo, että tarvitaan ylläpitäjän hyväksyntä',
        body: 'Työpaikkasi ei salli käyttäjien hyväksyä sovelluksia itse. Ylläpitäjä hyväksyy Open Habitatin kerran koko organisaatiolle.',
        action: 'request',
      },
      {
        id: 'expired',
        saw: 'Koodi ei kelpaa tai vanheni',
        body: 'Koodi on voimassa 15 minuuttia. Hae uusi koodi.',
        action: 'newcode',
      },
      {
        id: 'cancel',
        saw: 'Painoin Microsoftissa Peruuta',
        body: 'Mitään ei yhdistetty. Voit aloittaa alusta.',
        action: 'retry',
      },
    ],
    admin: 'työpaikkasi Microsoft 365 -ylläpitäjä',
    request: [
      'Hei,',
      '',
      'haluaisin yhdistää Microsoft 365 -tilini Open Habitatin agentteihin. Organisaatiomme vaatii siihen ylläpitäjän hyväksynnän. Voisitko hyväksyä sovelluksen tasolle {taso}?',
      '',
      'Hyväksyntälinkki (näyttää pyydetyt oikeudet ennen hyväksymistä):',
      'https://login.microsoftonline.com/organizations/adminconsent?client_id=3f6b2c1e-8a47-4d09-b5e2-71c9d0a4e863',
      '',
      'Tekniset tiedot:',
      '- Sovelluksen tunnus (client ID): 3f6b2c1e-8a47-4d09-b5e2-71c9d0a4e863',
      '- Delegoidut oikeudet tasolle {taso} näkyvät hyväksyntälinkissä (Microsoft Graph).',
      '- Kirjautuminen: laitekoodi (device code flow)',
      '',
      'Kiitos!',
    ].join('\n'),
    refusedLead: 'Organisaatiosi vaatii ylläpitäjän hyväksynnän.',
    refusedBody:
      'Microsoft ei anna sinun hyväksyä sovellusta itse. Ylläpitäjä hyväksyy sen kerran, ja sen jälkeen yhdistät uudelleen.',
    refusedCauses: ['consent'],
    doneLead: 'Microsoft 365 on yhdistetty.',
    doneBody: 'Agentit voivat nyt lukea postia, kalenteria, tiedostoja ja Teams-viestejä.',
  },
  trello: {
    name: 'Trello',
    title: 'Yhdistä Trello',
    levels: [
      {
        id: 'read',
        name: 'Vain luku',
        line: 'Lukevat ja hakevat tauluja, kortteja ja kommentteja. Eivät muuta mitään.',
        risk: commonRead,
        readOnly: true,
      },
      {
        id: 'full',
        name: 'Luku ja muokkaus',
        line: 'Voivat myös luoda, muokata ja siirtää kortteja. Eivät hallitse Workspacea.',
        risk: 'Agentit voivat muuttaa ja arkistoida kortteja tauluilla, joihin sinulla on oikeus.',
        readOnly: false,
      },
    ],
    defaultLevel: 'read',
    how: 'Trello avautuu uuteen välilehteen, ja kirjaudut siellä Atlassian-tunnuksellasi.',
    next: 'Trello kysyy, mihin Workspaceen yhteys pääsee. Yksi yhteys pääsee yhteen Workspaceen.',
    primary: 'Kirjaudu Trelloon',
    waitTitle: 'Viimeistele Trellossa',
    waitBody: 'Valitse Workspace, hyväksy oikeudet ja palaa tänne.',
    deadPage:
      'Lopuksi selain näyttää sivun, joka ei aukea. Se kuuluu asiaan: kopioi sen osoite tähän.',
    causes: [
      {
        id: 'cancel',
        saw: 'Painoin Trellossa Peruuta tai suljin välilehden',
        body: 'Mitään ei yhdistetty. Voit aloittaa alusta.',
        action: 'retry',
      },
      {
        id: 'admin',
        saw: 'Trello sanoo, että ylläpitäjän pitää hyväksyä',
        body: 'Organisaatiosi Atlassian-ylläpitäjä ei ole vielä sallinut Trellon käyttöä agenteille.',
        action: 'request',
      },
    ],
    admin: 'organisaatiosi Atlassian-ylläpitäjä',
    request: [
      'Hei,',
      '',
      'haluaisin käyttää Trelloa Open Habitatin agenttien kautta omalla Atlassian-tunnuksellani. Voisitko sallia sen organisaatiomme Atlassian-asetuksissa? Tarvitsen lukuoikeuden.',
      '',
      'Tekniset tiedot:',
      '- Trellon MCP-palvelin: https://mcp.trello.com/v1',
      '- Asetus: admin.atlassian.com › Connectors › Atlassian MCP server: Trello sallittu, Read (tarvittaessa Write)',
      '- Paluuosoite: natiivi loopback http://127.0.0.1:<vaihtuva portti>/callback/…; tarvittaessa Atlassianin dokumentoima sääntö http://127.0.0.1:*/** (sallii myös muut natiivit loopback-asiakkaat)',
      '- IP-sallintalistan pitää sallia Habitat-palvelimen ulospäin näkyvä osoite.',
      '- Habitat pyytää vain lukuoikeutta, mutta ei voi estää laajempaa lupaa. Jos agenttien pitää vain lukea, rajatkaa Trello lukuun näissä asetuksissa.',
      '',
      'Kiitos!',
    ].join('\n'),
    refusedLead: 'Trello ei hyväksynyt kirjautumista.',
    refusedBody:
      'Joko peruit sen itse, tai organisaatiosi Atlassian-asetukset estävät Trellon käytön agenteille.',
    refusedCauses: ['cancel', 'admin'],
    doneLead: 'Trello on yhdistetty: Workspace Kotiremontti.',
    doneBody: 'Trello päättää lopullisen luvan. Tämä yhteys sai:',
    granted: [
      ['Luku ja haku', true],
      ['Muokkaus', false],
    ],
    grantedNote: 'Pyysit vain lukua, ja Trello myönsi sen.',
  },
};

export const R = {
  title: 'Yhdistä tili · kierros 1',
  service: 'Palvelu',
  situation: 'Tilanne',
  theme: 'Teema',
  light: 'Päivä',
  dark: 'Yö',
  current: 'Nykyinen dialogi',
  currentNote: 'Tuotannon dialogi samassa tilanteessa vertailuksi.',
  states: {
    intro: 'Aloitus',
    wait: 'Kirjautuminen kesken',
    failed: 'IPRally kieltäytyi',
    done: 'Yhdistetty',
  },
  failedFor: (name: string) => `${name} kieltäytyi`,
  lines: [
    '1 · Avattava: kaikki olennainen ja yksi painike; tarpeet ja vianetsintä kahden suljetun avattavan rivin takana, joka avautuu itse, kun jokin menee pieleen.',
    '2 · Ongelmatila: aloitusruudussa ei ole vianetsintää lainkaan; Jos yhdistäminen ei onnistu -tila tulee vasta virheestä tai Eikö onnistu? -linkistä, ja jokainen syy tuo oman tekonsa.',
    '3 · Vaiheet: Valitse · Kirjaudu · Valmis; jokainen ohje on siinä vaiheessa, jossa sitä tarvitaan, ja vianetsintä avautuu kirjautumisvaiheen sisään.',
  ],
  // Dialog chrome
  gets: 'Agentit saavat',
  choose: 'Mitä agentit saavat tehdä?',
  open: (site: string) => `Avaa ${site}`,
  pasteLabel: 'Osoite, johon päädyit',
  pasteFirst: 'Liitä ensin osoite.',
  connect: 'Yhdistä',
  cancel: 'Peruuta',
  done: 'Valmis',
  retry: 'Aloita alusta',
  newCode: 'Hae uusi koodi',
  copyRequest: 'Kopioi pyyntö',
  copiedShort: 'Kopioitu',
  readOnlyShort: 'vain luku',
  simulateApprove: 'Kokeile: hyväksyin Microsoftissa',
  copied: 'Pyyntö kopioitu. Lähetä se itse; Habitat ei lähetä mitään.',
  showRequest: 'Näytä pyyntö',
  hideRequest: 'Piilota pyyntö',
  requestFor: (who: string) => `Pyyntö, jonka voit lähettää: ${who}`,
  needsTitle: 'Mitä tarvitset',
  troubleTitle: 'Jos yhdistäminen ei onnistu',
  notWorking: 'Eikö onnistu?',
  back: 'Takaisin',
  whatHappened: 'Mitä tapahtui?',
  expires: 'Koodi on voimassa',
  minutes: '14 min',
  waitingCode: 'Odotetaan, että hyväksyt Microsoftissa.',
  steps: ['Valitse', 'Kirjaudu', 'Valmis'],
  stepsIPRally: ['Tarkista', 'Kirjaudu', 'Valmis'],
  continue: 'Jatka',
  // The page behind the dialog
  pageTitle: 'Tiedot agenteille',
  pageLead: 'Tilit ja palvelut, joita agenttisi saavat käyttää.',
  addAccount: 'Yhdistä tili',
};
