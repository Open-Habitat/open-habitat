// Invented content only: no real hosts, people or tokens.
export const TITLE = 'Kopioitava teksti agentilta · kierros 1';
export const DIRECTIONS = ['1 · Kortti', '2 · Lohkot', '3 · Tarjous', '4 · Ohimenevä'];
export const FULL = ['Kopiokortti', 'Jokainen lohko', 'Tarjouksen toiminto', 'Ohimenevä kopio'];

export const DECIDES = [
  'Akseli: missä teksti asuu. Agentti luo komennolla kortin, jolla on otsikko, esikatselu ja Kopioi-painike; teksti tallentuu keskusteluun kuten ilmoitus.',
  'Akseli: missä teksti asuu. Teksti on osa agentin vastausta; jokaisessa lohkossa ja koodinpätkässä on kopiointi, eikä uutta korttia tai komentoa tarvita.',
  'Akseli: missä teksti asuu. Teksti on tiedosto, jonka agentti tarjoaa; tarjouskortin ja paneelin kuvakkeisiin tulee Kopioi sisältö.',
  'Akseli: missä teksti asuu. Teksti pidetään vain hostin muistissa; historiaan jää kortti ilman tekstiä, ja salaisuus täytetään paikkamerkin tilalle vasta painalluksella.',
];

export const CLI = [
  `open-habitat agent copy offer --current \\
  --title "Käyttöönoton manifesti" --file deploy.json
# tai: ... --title "Komento" --text 'git pull --rebase'
# kuten agent file offer: --idempotency-key UUID, --dry-run, --output FILE.jsonl`,
  `# Ei omaa komentoa. Agentti kirjoittaa vastaukseen lohkon:
\`\`\`json
{ ... }
\`\`\`
# ja inline-koodin \`git pull --rebase\`; isäntä lisää kopioinnin.`,
  `open-habitat agent file offer --current deploy.json
# Ennallaan oleva komento; tarjouskortti saa Kopioi sisältö
# -toiminnon tekstimuotoisille tiedostoille (ei-binääri, alle 256 kt).`,
  `open-habitat agent copy offer --current --ephemeral \\
  --title "Yhteyskomento" --template-file curl.txt \\
  --secret token=@-        # arvo stdinistä, ei argv:iin eikä lokiin
# Ilman --secret: sama kuin 1, mutta teksti ei tallennu historiaan.`,
];

export const ONE_TAP = [
  'Yksi painallus: Kopioi kortin yläkulmassa. Pitkä teksti esikatsellaan, ja Näytä kaikki avaa sen kortin sisällä.',
  'Yksi painallus: lohkon Kopioi-kuvake; koodinpätkän napautus kopioi sen. Pitkä lohko kutistuu kymmeneen riviin kuten tuotannossa.',
  'Yksi painallus: kortin Kopioi-kuvake kopioi koko tiedoston tekstin. Esikatselu avautuu korttia painamalla.',
  'Yksi painallus: Kopioi. Salaisuus ei näy ruudulla eikä historiassa; kortti vanhenee 10 minuutissa tai kun sen poistaa.',
];

export const RECOMMEND =
  'Suositus: 1 Kopiokortti perustaksi ja 2:n lohkokopiointi mukaan sellaisenaan (se on halpa ja kattaa lyhyen komennon). 4:n ohimenevyys lisätään kortille valinnaisena --ephemeral-lippuna, kun salaisuudet tarvitaan. 3 jää pois: tiedosto on raskas kierros yhdelle rivillekään.';

export type Case = 'short' | 'long' | 'secret';
export const CASES: {id: Case; label: string}[] = [
  {id: 'short', label: 'Lyhyt komento'},
  {id: 'long', label: 'Pitkä manifesti'},
  {id: 'secret', label: 'Salaisuus'},
];

export const CONTENT: Record<Case, {title: string; file: string; lang: string; text: string; user: string; intro: string; outro: string}> = {
  short: {
    title: 'Päivitä raportti',
    file: 'komento.txt',
    lang: 'shell',
    text: 'git -C ~/src/raportti pull --rebase && npm run build',
    user: 'Miten saan raportin uusimman version omalle koneelleni?',
    intro: 'Aja tämä raportin kansiossa omalla koneellasi:',
    outro: 'Kerro, jos rakennus päättyy virheeseen.',
  },
  long: {
    title: 'Käyttöönoton manifesti',
    file: 'deploy.json',
    lang: 'json',
    text: JSON.stringify(
      {
        name: 'raportti',
        version: '2.4.1',
        replicas: 2,
        image: 'registry.example.test/raportti:2.4.1',
        ports: [{name: 'http', container: 8080, public: true}],
        env: {LOG_LEVEL: 'info', LOCALE: 'fi-FI', FEATURE_EXPORT: 'true'},
        resources: {cpu: '500m', memory: '512Mi'},
        probes: {
          liveness: {path: '/healthz', interval: 10, timeout: 2},
          readiness: {path: '/ready', interval: 5, timeout: 2},
        },
        volumes: [{name: 'data', mount: '/var/lib/raportti', size: '5Gi'}],
        schedule: {backup: '0 3 * * *', retain: 14},
      },
      null,
      2,
    ),
    user: 'Tee minulle käyttöönoton manifesti, jonka liitän palveluun.',
    intro: 'Tässä manifesti. Liitä se palvelun Tuo asetukset -kenttään sellaisenaan:',
    outro: 'Muuta replicas-arvoa, jos tarvitset enemmän kapasiteettia.',
  },
  secret: {
    title: 'Yhteyskomento',
    file: 'curl.txt',
    lang: 'shell',
    text: 'curl -H "Authorization: Bearer {{token}}" \\\n  https://api.example.test/v1/reports',
    user: 'Anna komento, jolla haen raportit rajapinnasta.',
    intro: 'Komento tarvitsee rajapinta-avaimesi. Avaimen kohdalla on paikkamerkki:',
    outro: 'Avain on Asetukset › Avaimet -sivulla.',
  },
};

export const T = {
  copy: 'Kopioi',
  copied: 'Kopioitu',
  showAll: (n: number) => `Näytä kaikki ${n} riviä`,
  fewer: 'Näytä vähemmän',
  cardLabel: 'Kopioitava teksti',
  saved: 'Tallennettu keskusteluun',
  placeholderNote: 'Paikkamerkki {{token}}: täytä oma avaimesi liittämisen jälkeen.',
  lines: (n: number) => (n === 1 ? '1 rivi' : `${n} riviä`),
  ephemeralLabel: 'Kopioitava, ei tallenneta',
  ephemeralNote: 'Teksti on vain hostin muistissa 10 minuuttia. Historiaan ei jää tekstiä eikä avainta.',
  secretNote: 'Avain täytetään kopioitaessa; se ei näy tässä.',
  discard: 'Poista nyt',
  spent: 'Kopioitu 10.12. 10:03 · teksti poistettu muistista',
  expired: 'Vanhentunut · tekstiä ei enää ole. Pyydä agenttia luomaan uusi.',
  notInReply: 'Salaisuutta ei kirjoiteta vastaukseen: lohkossa on paikkamerkki, jonka henkilö täyttää itse.',
  offerFacts: (c: Case) => (c === 'long' ? ['JSON', '45 riviä', '1,0 kt'] : c === 'short' ? ['Teksti', '1 rivi', '52 t'] : ['Teksti', '2 riviä', '88 t']),
  copyContents: 'Kopioi sisältö',
  download: 'Lataa',
  preview: 'Esikatselu',
  panelTitle: 'Tarjous',
  cases: 'Tapaus',
  state: 'Tila',
  now: 'Heti',
  reopened: 'Avattu uudelleen',
  theme: 'Teema',
  themes: {light: 'Päivä', dark: 'Yö'},
  scenes: {desktop: 'Työpöytä (760 px)', phone: 'Puhelin (390 px)'},
  cli: 'Agentin komento',
};
