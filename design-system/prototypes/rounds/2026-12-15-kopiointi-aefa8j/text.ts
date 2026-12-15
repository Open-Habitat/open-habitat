// Invented content only: no real hosts, people, accounts or tokens.
export const TITLE = 'Kopioitava teksti keskustelussa · kopiointi';
export const DIRECTIONS = ['1 · Auki', '2 · Kahva', '3 · Tarkista'];
export const AXIS = 'Akseli: kuinka paljon kopioitavasta näkyy ennen painallusta.';

// One short line per direction: what the default view visibly is.
export const LINE = [
  'Oletuksena koko teksti näkyy keskustelussa otsikoituna lohkona; kopiointikuvake on lohkon yläreunassa ja välilyönnit saa näkyviin.',
  'Oletuksena näkyy vain yksi rivi: otsikko, koko ja kopiointikuvake. Teksti avautuu vasta pyydettäessä tai jos kopiointi epäonnistuu.',
  'Oletuksena näkyy alku ja kopiointikuvake; painallus avaa tarkistuksen, jossa jokainen välilyönti ja rivinvaihto näkyy ennen kuin mitään kopioidaan.',
];

export const RECOMMEND =
  'Suositus: 1 · Auki. Lyhyt teksti ja pitkäkin asetus ovat silloin luettavissa siinä, missä agentti puhuu niistä, ja epäonnistuminen korjautuu valitsemalla näkyvä teksti. Kahva sopii, jos kortteja tulee monta; Tarkista vain, jos välilyöntivirheet ovat todellinen ongelma.';

export type Case = 'short' | 'long' | 'secret';
export const CASES: {id: Case; label: string}[] = [
  {id: 'short', label: 'Lyhyt'},
  {id: 'long', label: 'Pitkä asetus'},
  {id: 'secret', label: 'Salaisuus'},
];

export type Item = {
  title: string;
  kind: string;
  text: string;
  user: string;
  intro: string;
  outro: string;
  secret?: boolean;
};

const LONG = [
  '# raportti.yaml · ajastettu kooste',
  'versio: 2',
  'ajastus:',
  '  aikavyöhyke: Europe/Helsinki',
  '  ajot:',
  '    - nimi: aamukooste',
  '      klo: "07:30"',
  '      päivät: [ma, ti, ke, to, pe]',
  '    - nimi: viikkokooste',
  '      klo: "16:00"',
  '      päivät: [pe]',
  'lähteet:',
  '  - tyyppi: kansio',
  '    polku: ~/src/raportti/data',
  '    suodatin: "*.csv"',
  '  - tyyppi: kansio',
  '    polku: ~/src/raportti/liitteet',
  'viesti:',
  '  otsikko: "Kooste {pvm}"',
  '  # Kaksi välilyöntiä rivin lopussa = rivinvaihto Markdownissa.',
  '  runko: |',
  '    Hei,  ',
  '    tässä kooste.  ',
  '',
  '    Poikkeamat on merkitty tähdellä.',
  'vastaanottajat:',
  '  - tiimi@example.test',
  'säilytys:',
  '  päiviä: 30',
  '  poista_vanhat: true',
].join('\n');

export const CONTENT: Record<Case, Item> = {
  short: {
    title: 'Uusi haara',
    kind: 'Komento',
    text: 'git switch -c korjaus/raportin-paivays',
    user: 'Mistä aloitan päiväyskorjauksen omalla koneellani?',
    intro: 'Tee korjaukselle oma haara raportin kansiossa:',
    outro: 'Kun haara on tehty, kerro niin jatketaan.',
  },
  long: {
    title: 'raportti.yaml',
    kind: 'YAML',
    text: LONG,
    user: 'Voitko antaa koko asetuksen, niin liitän sen palvelimelle itse?',
    intro: 'Tässä koko tiedosto. Sisennykset ja kahden rivin lopun välilyönnit ovat merkitseviä, joten liitä se sellaisenaan:',
    outro: 'Tallenna se nimellä `raportti.yaml` ja aja sitten `raportti tarkista`.',
  },
  secret: {
    title: 'Aseta rajapinta-avain',
    kind: 'Komento',
    text: "read -rs -p 'Raportin API-avain: ' RAPORTTI_API_KEY && export RAPORTTI_API_KEY",
    user: 'Tarvitsetko raportin API-avaimen? Voin liittää sen tähän.',
    intro: 'Älä liitä avainta keskusteluun: se jäisi historiaan ja kulkisi mallin tarjoajalle. Aja tämä omassa päätteessäsi, niin se kysyy avaimen eikä näytä sitä:',
    outro: 'Avain jää vain siihen päätteeseen. Sen jälkeen `raportti tarkista` käyttää sitä.',
    secret: true,
  },
};

export const T = {
  copy: 'Kopioi',
  copyEllipsis: 'Kopioi…',
  copied: 'Kopioitu',
  copyName: (action: string, title: string) => `${action}: ${title}`,
  retry: 'Yritä uudelleen',
  close: 'Sulje',
  show: 'Näytä',
  hide: 'Piilota',
  whitespace: 'Näytä välilyönnit',
  fromAgent: 'Kopioitava',
  lines: (n: number) => (n === 1 ? '1 rivi' : `${n} riviä`),
  chars: (n: number) => `${n} merkkiä`,
  copiedFull: (n: number, c: number) => `Kopioitu leikepöydälle: ${n === 1 ? '1 rivi' : `${n} riviä`}, ${c} merkkiä.`,
  denied: 'Selain ei antanut kirjoittaa leikepöydälle.',
  manual: (mac: boolean) => `Teksti on valittuna. Kopioi se itse: ${mac ? '⌘C' : 'Ctrl+C'}.`,
  manualTouch: 'Teksti on valittuna. Napauta valintaa ja valitse Kopioi.',
  secretBadge: 'Ei salaisuutta',
  secretNote: 'Tämä komento kysyy avaimen päätteessäsi. Avain ei näy keskustelussa eikä tallennu historiaan.',
  reviewTitle: 'Tarkista ennen kopiointia',
  reviewLegend: '· välilyönti   → sarkain   ¶ rivin loppu',
  reviewTrailing: (n: number) => `${n} riviä päättyy välilyönteihin; ne kopioituvat mukana.`,
  reviewConfirm: 'Kopioi leikepöydälle',
  reviewSecret: 'Tarkistettu: tekstissä ei ole avainta eikä salasanaa.',
  firstLines: (n: number) => `+ ${n} riviä lisää`,
  cases: 'Tapaus',
  clip: 'Leikepöytä',
  clipOk: 'Toimii',
  clipDenied: 'Estetty',
  theme: 'Teema',
  themes: {light: 'Päivä', dark: 'Yö'},
  phone: 'Puhelin 390 px',
  desktop: 'Keskustelu',
};
