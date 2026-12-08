// Synthetic content for the mail round. Every person, address and message is
// invented; addresses use reserved domains (example.com/.org, .test).

export type AccountId = 'tyo' | 'oma';
export type Kind = 'ihmiset' | 'uutiskirjeet' | 'kuitit';

export const OWNER = 'Aino Laine';
export const DAY = 'tiistai 8.12.2026';

export const ACCOUNTS: Record<AccountId, {name: string; address: string}> = {
  tyo: {name: 'Työ', address: 'aino.laine@tyo.example.com'},
  oma: {name: 'Oma', address: 'aino@example.org'},
};

export const KINDS: Record<Kind, string> = {
  ihmiset: 'Ihmisiltä',
  uutiskirjeet: 'Uutiskirjeet',
  kuitit: 'Kuitit',
};

export type Msg = {
  id: string;
  account: AccountId;
  kind: Kind;
  from: string;
  /** Allative of the first name: Vastaus Tuomakselle. */
  to: string;
  address: string;
  subject: string;
  at: string;
  /** The agent's one-line core of the message. */
  core: string;
  body: string;
  /** An agent draft waiting when the round opens. */
  draft?: string;
  /** What the agent writes when asked for a draft. */
  onAsk?: string;
  /** Instruction chips this draft offers. */
  chips?: string[];
};

const TUOMAS = `Hei Tuomas,

kiitos viestistä. Sopisiko tiistai 15.12. klo 10–11? Voin tulla teille, tai pidetään tapaaminen etänä, kumpi sinulle sopii paremmin.

Esityslistaksi ehdotan kevään toteutusaikataulua ja testiympäristön avaamista.

Terveisin
Aino`;

const LEENA = `Hei Leena,

Q4-raportin luvut ovat jaetussa kansiossa tiedostossa Q4-luvut.xlsx. Lokakuun myyntiluku korjattiin viime viikolla 412 000 euroon, joten käytä uusinta versiota.

Jos tarvitset luvut kuukausittain eriteltyinä, teen sen torstaihin mennessä.

Terveisin
Aino`;

export const MESSAGES: Msg[] = [
  {
    id: 'tuomas', account: 'tyo', kind: 'ihmiset', from: 'Tuomas Rinne', to: 'Tuomakselle', address: 'tuomas.rinne@asiakas.example.org',
    subject: 'Tapaaminen ensi viikolla?', at: '9.12',
    core: 'Pyytää tapaamista ensi viikolla kevään aikataulusta. Tiistai tai torstai käy.',
    body: `Hei Aino,

olisiko sinulla ensi viikolla tunti aikaa käydä läpi kevään toteutusaikataulu? Meille sopisi tiistai tai torstai, mieluiten iltapäivä.

Terveisin
Tuomas Rinne
Asiakas Oy`,
    draft: TUOMAS, chips: ['Lyhyemmin', 'Ehdota torstaita'],
  },
  {
    id: 'leena', account: 'tyo', kind: 'ihmiset', from: 'Leena Aho', to: 'Leenalle', address: 'leena.aho@tyo.example.com',
    subject: 'Q4-raportin luvut', at: '8.47',
    core: 'Kysyy, mistä Q4-raportin uusimmat luvut löytyvät ja onko lokakuun luku korjattu.',
    body: `Moi,

kokoan johtoryhmälle Q4-katsausta. Mistä löydän uusimmat luvut, ja onko lokakuun myyntiluku jo korjattu?

Leena`,
    draft: LEENA, chips: ['Lyhyemmin'],
  },
  {
    id: 'pilvi', account: 'tyo', kind: 'uutiskirjeet', from: 'Pilvipalvelu', to: 'Pilvipalvelulle', address: 'uutiset@pilvipalvelu.example.com',
    subject: 'Joulukuun tuotepäivitykset', at: 'eilen',
    core: 'Kuukausikirje: uusi varmuuskopiointi ja hinnaston muutos tammikuussa.',
    body: 'Joulukuussa julkaisimme automaattisen varmuuskopioinnin kaikille tileille. Hinnasto päivittyy 1.1.2027.',
  },
  {
    id: 'juna', account: 'tyo', kind: 'kuitit', from: 'Raidematkat', to: 'Raidematkoille', address: 'kuitit@raidematkat.test',
    subject: 'Kuitti: Tampere 17.12.', at: 'eilen',
    core: 'Junalippu Helsinki–Tampere 17.12. klo 7.32, 34,90 €.',
    body: 'Kiitos ostoksestasi. Helsinki–Tampere 17.12.2026 klo 7.32, vaunu 4 paikka 52. Hinta 34,90 € (alv 10 %).',
  },
  {
    id: 'hanna', account: 'oma', kind: 'ihmiset', from: 'Hanna Mäkelä', to: 'Hannalle', address: 'hanna.makela@koulu.example.org',
    subject: '3B:n retkipäivä 15.12.', at: '7.58',
    core: 'Luokan retki tiedekeskukseen 15.12. Pyytää luvan ja tiedon eväistä perjantaihin mennessä.',
    body: `Hei 3B:n huoltajat,

luokka tekee retken tiedekeskukseen tiistaina 15.12. Lähdemme koululta klo 9 ja palaamme klo 13. Vastatkaa tähän viestiin perjantaihin mennessä: saako lapsi osallistua, ja tarvitseeko hän erityisruokavalion eväät.

Ystävällisin terveisin
Hanna Mäkelä, luokanopettaja`,
    onAsk: `Hei Hanna,

Eeli saa osallistua retkeen 15.12. Erityisruokavaliota ei tarvita.

Terveisin
Aino Laine`,
    chips: ['Lyhyemmin'],
  },
  {
    id: 'marjut', account: 'oma', kind: 'ihmiset', from: 'Marjut Koski', to: 'Marjutille', address: 'marjut@kuoro-savel.example.org',
    subject: 'Torstain lisäharjoitus', at: 'eilen',
    core: 'Kuoron lisäharjoitus torstaina klo 18. Kysyy, pääsetkö ja voitko tuoda nuottitelineen.',
    body: `Hei kaikki,

joulukonsertin takia pidämme lisäharjoituksen torstaina klo 18 seurakuntatalolla. Kertokaa, pääsettekö, ja voisiko joku tuoda ylimääräisen nuottitelineen?

Marjut`,
    onAsk: `Hei Marjut,

pääsen torstaina, ja tuon nuottitelineen mukanani.

Aino`,
    chips: ['Lyhyemmin'],
  },
  {
    id: 'kirjasto', account: 'oma', kind: 'uutiskirjeet', from: 'Kaupunginkirjasto', to: 'kirjastolle', address: 'tiedote@kirjasto.example.org',
    subject: 'Joulukuun tapahtumat', at: 'eilen',
    core: 'Satutunnit lauantaisin ja kirjaston aukioloajat joulun aikaan.',
    body: 'Joulukuussa satutunnit ovat lauantaisin klo 11. Kirjasto on suljettu 24.–26.12.',
  },
  {
    id: 'ketju', account: 'oma', kind: 'uutiskirjeet', from: 'Pyöräliike Ketju', to: 'Ketjulle', address: 'uutiskirje@ketju.test',
    subject: 'Nastarenkaat −20 %', at: 'ma',
    core: 'Mainos: nastarenkaat alennuksessa viikon loppuun.',
    body: 'Nastarenkaat −20 % sunnuntaihin asti myymälässä ja verkossa.',
  },
  {
    id: 'tila', account: 'oma', kind: 'kuitit', from: 'Verkkokauppa Tila', to: 'Tilalle', address: 'tilaukset@tila.test',
    subject: 'Tilausvahvistus 48213', at: 'ma',
    core: 'Tilaus 48213: villasukat ja lämpökerrasto, 62,80 €, toimitus to–pe.',
    body: 'Tilauksesi 48213 on vastaanotettu. Villasukat (2) ja lämpökerrasto, yhteensä 62,80 €. Arvioitu toimitus torstai–perjantai.',
  },
];

/** Deterministic rewrites applied to the current text, so hand edits stay. */
export function rewrite(text: string, instruction: string): {text: string; said: string} | undefined {
  const i = instruction.toLowerCase();
  if (/torsta/.test(i)) {
    if (text.includes('tiistai 15.12. klo 10–11')) {
      return {text: text.replace('tiistai 15.12. klo 10–11', 'torstai 17.12. klo 13–14'), said: 'Vaihdoin ehdotukseksi torstain 17.12. klo 13–14, koska Tuomas toivoi iltapäivää.'};
    }
    return {text, said: 'Luonnos ehdottaa jo torstaita.'};
  }
  if (/lyhy/.test(i)) {
    const next = text
      .replace(/\n\nEsityslistaksi[^\n]*/, '')
      .replace(/\n\nJos tarvitset[^\n]*/, '')
      .replace('kiitos viestistä. ', '')
      .replace(', tai pidetään tapaaminen etänä, kumpi sinulle sopii paremmin.', ' tai etänä.')
      .replace(' Erityisruokavaliota ei tarvita.', ' Ei erityisruokavaliota.')
      .replace(', ja tuon nuottitelineen mukanani.', ' ja tuon telineen.');
    if (next === text) return {text, said: 'Luonnos on jo niin lyhyt kuin se voi olla menettämättä asiaa.'};
    return {text: next, said: 'Lyhensin: jätin pois toissijaisen kappaleen ja kohteliaisuusfraasit. Muokkauksesi säilyivät.'};
  }
  return undefined;
}

export const NOT_KNOWN = 'Tämä prototyyppi osaa ohjeet "lyhyemmin" ja "ehdota torstaita". Oikea agentti kirjoittaisi luonnoksen uudelleen minkä tahansa ohjeen mukaan.';
