// Synthetic content for mail round 3, carried over from rounds 1–2. Every
// person, address and message is invented; addresses use reserved domains
// (example.com/.org, .test).

export type AccountId = 'tyo' | 'oma';
/** What the agent does with a message when it goes through the night's mail. */
export type Plan = 'archive' | 'draft' | 'leave';

export const OWNER = 'Aino Laine';
export const DAY = 'keskiviikko 9.12.2026 klo 7.40';

export const ACCOUNTS: Record<AccountId, {name: string; address: string}> = {
  tyo: {name: 'Työ', address: 'aino.laine@tyo.example.com'},
  oma: {name: 'Oma', address: 'aino@example.org'},
};

export type Msg = {
  id: string;
  account: AccountId;
  from: string;
  /** Allative of the first name: Vastaus Tuomakselle. */
  to: string;
  address: string;
  subject: string;
  at: string;
  /** The agent's one-line core of the message. */
  core: string;
  body: string;
  /** Arrived in the last 12 hours and still unhandled when the round opens. */
  night?: boolean;
  plan?: Plan;
  /** Why the agent archived it or left it to the person, in a few words. */
  why?: string;
  /** The draft the agent writes when it goes through the mail or is asked. */
  draft?: string;
  /** Instruction chips this draft offers. */
  chips?: string[];
  /** Older messages: where they are now (search results show it). */
  was?: 'archived' | 'sent';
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

/** Newest first: the order the list shows and the agent goes through. */
export const MESSAGES: Msg[] = [
  {
    id: 'leena', account: 'tyo', from: 'Leena Aho', to: 'Leenalle', address: 'leena.aho@tyo.example.com',
    subject: 'Q4-raportin luvut', at: '7.12', night: true, plan: 'draft',
    core: 'Kysyy, mistä Q4-raportin uusimmat luvut löytyvät ja onko lokakuun luku korjattu.',
    body: `Moi,

kokoan johtoryhmälle Q4-katsausta. Mistä löydän uusimmat luvut, ja onko lokakuun myyntiluku jo korjattu?

Leena`,
    draft: LEENA, chips: ['Lyhyemmin'],
  },
  {
    id: 'pilvi', account: 'tyo', from: 'Pilvipalvelu', to: 'Pilvipalvelulle', address: 'uutiset@pilvipalvelu.example.com',
    subject: 'Joulukuun tuotepäivitykset', at: '6.40', night: true, plan: 'archive', why: 'uutiskirje',
    core: 'Kuukausikirje: uusi varmuuskopiointi ja hinnaston muutos tammikuussa.',
    body: 'Joulukuussa julkaisimme automaattisen varmuuskopioinnin kaikille tileille. Hinnasto päivittyy 1.1.2027.',
  },
  {
    id: 'hanna', account: 'oma', from: 'Hanna Mäkelä', to: 'Hannalle', address: 'hanna.makela@koulu.example.org',
    subject: '3B:n retkipäivä 15.12.', at: '6.05', night: true, plan: 'leave', why: 'tarvitsee päätöksesi eväistä',
    core: 'Luokan retki tiedekeskukseen 15.12. Pyytää luvan ja tiedon eväistä perjantaihin mennessä.',
    body: `Hei 3B:n huoltajat,

luokka tekee retken tiedekeskukseen tiistaina 15.12. Lähdemme koululta klo 9 ja palaamme klo 13. Vastatkaa tähän viestiin perjantaihin mennessä: saako lapsi osallistua, ja tarvitseeko hän erityisruokavalion eväät.

Ystävällisin terveisin
Hanna Mäkelä, luokanopettaja`,
    draft: `Hei Hanna,

Eeli saa osallistua retkeen 15.12. Erityisruokavaliota ei tarvita.

Terveisin
Aino Laine`,
    chips: ['Lyhyemmin'],
  },
  {
    id: 'juna', account: 'tyo', from: 'Raidematkat', to: 'Raidematkoille', address: 'kuitit@raidematkat.test',
    subject: 'Kuitti: Tampere 17.12.', at: '5.30', night: true, plan: 'archive', why: 'kuitti, tallessa arkistossa',
    core: 'Junalippu Helsinki–Tampere 17.12. klo 7.32, 34,90 €.',
    body: 'Kiitos ostoksestasi. Helsinki–Tampere 17.12.2026 klo 7.32, vaunu 4 paikka 52. Hinta 34,90 € (alv 10 %).',
  },
  {
    id: 'sali', account: 'oma', from: 'Kuntokeskus Liike', to: 'Liikkeelle', address: 'info@liike.test',
    subject: 'Joulun aukioloajat', at: '4.00', night: true, plan: 'archive', why: 'tiedote',
    core: 'Kuntokeskus on suljettu 24.–26.12., muuten normaalit ajat.',
    body: 'Joulun aikaan kuntokeskus on suljettu 24.–26.12. Muina päivinä olemme auki tavalliseen tapaan.',
  },
  {
    id: 'liisa', account: 'tyo', from: 'Liisa Esimerkki', to: 'Liisalle', address: 'liisa.esimerkki@tyo.example.com',
    subject: 'Kevään budjettikehys', at: '23.48', night: true, plan: 'leave', why: 'vaatii linjauksesi',
    core: 'Pyytää kantaasi siihen, siirretäänkö testiympäristön hankinta kevään budjetista syksyyn.',
    body: `Hei Aino,

kevään budjettikehys on 8 % alkuperäistä pienempi. Siirretäänkö testiympäristön hankinta syksyyn, vai karsitaanko mieluummin koulutuksista? Tarvitsen kantasi perjantain johtoryhmään.

Liisa`,
  },
  {
    id: 'ketju', account: 'oma', from: 'Pyöräliike Ketju', to: 'Ketjulle', address: 'uutiskirje@ketju.test',
    subject: 'Nastarenkaat −20 %', at: '23.10', night: true, plan: 'archive', why: 'mainos',
    core: 'Mainos: nastarenkaat alennuksessa viikon loppuun.',
    body: 'Nastarenkaat −20 % sunnuntaihin asti myymälässä ja verkossa.',
  },
  {
    id: 'tuomas', account: 'tyo', from: 'Tuomas Rinne', to: 'Tuomakselle', address: 'tuomas.rinne@asiakas.example.org',
    subject: 'Tapaaminen ensi viikolla?', at: '22.35', night: true, plan: 'draft',
    core: 'Pyytää tapaamista ensi viikolla kevään aikataulusta. Tiistai tai torstai käy, mieluiten iltapäivä.',
    body: `Hei Aino,

olisiko sinulla ensi viikolla tunti aikaa käydä läpi kevään toteutusaikataulu? Meille sopisi tiistai tai torstai, mieluiten iltapäivä.

Terveisin
Tuomas Rinne
Asiakas Oy`,
    draft: TUOMAS, chips: ['Lyhyemmin', 'Ehdota torstaita'],
  },
  {
    id: 'tila', account: 'oma', from: 'Verkkokauppa Tila', to: 'Tilalle', address: 'tilaukset@tila.test',
    subject: 'Tilausvahvistus 48213', at: '21.50', night: true, plan: 'archive', why: 'kuitti, tallessa arkistossa',
    core: 'Tilaus 48213: villasukat ja lämpökerrasto, 62,80 €, toimitus to–pe.',
    body: 'Tilauksesi 48213 on vastaanotettu. Villasukat (2) ja lämpökerrasto, yhteensä 62,80 €. Arvioitu toimitus torstai–perjantai.',
  },
  {
    id: 'kirjasto', account: 'oma', from: 'Kaupunginkirjasto', to: 'kirjastolle', address: 'tiedote@kirjasto.example.org',
    subject: 'Joulukuun tapahtumat', at: '20.15', night: true, plan: 'archive', why: 'uutiskirje',
    core: 'Satutunnit lauantaisin ja kirjaston aukioloajat joulun aikaan.',
    body: 'Joulukuussa satutunnit ovat lauantaisin klo 11. Kirjasto on suljettu 24.–26.12.',
  },
  {
    id: 'marjut', account: 'oma', from: 'Marjut Koski', to: 'Marjutille', address: 'marjut@kuoro-savel.example.org',
    subject: 'Torstain lisäharjoitus', at: '19.40', night: true, plan: 'leave', why: 'kysyy, pääsetkö',
    core: 'Kuoron lisäharjoitus torstaina klo 18. Kysyy, pääsetkö ja voitko tuoda nuottitelineen.',
    body: `Hei kaikki,

joulukonsertin takia pidämme lisäharjoituksen torstaina klo 18 seurakuntatalolla. Kertokaa, pääsettekö, ja voisiko joku tuoda ylimääräisen nuottitelineen?

Marjut`,
    draft: `Hei Marjut,

pääsen torstaina, ja tuon nuottitelineen mukanani.

Aino`,
    chips: ['Lyhyemmin'],
  },
  // Liisa Esimerkki earlier this autumn: only a search finds these.
  {
    id: 'liisa-11', account: 'tyo', from: 'Liisa Esimerkki', to: 'Liisalle', address: 'liisa.esimerkki@tyo.example.com',
    subject: 'Johtoryhmän joulukuun esityslista', at: '19.11.', was: 'sent',
    core: 'Pyysi aiheita joulukuun johtoryhmään. Vastasit: kevään toteutusaikataulu.',
    body: 'Hei, kerää aiheet joulukuun johtoryhmään perjantaihin mennessä.\n\nLiisa',
  },
  {
    id: 'liisa-10b', account: 'tyo', from: 'Liisa Esimerkki', to: 'Liisalle', address: 'liisa.esimerkki@tyo.example.com',
    subject: 'Testiympäristön tarjoukset', at: '28.10.', was: 'archived',
    core: 'Kolme tarjousta testiympäristöstä liitteenä; halvin 18 400 €.',
    body: 'Liitteenä kolme tarjousta testiympäristöstä. Halvin on 18 400 €, ja toimitus kestää kuusi viikkoa.\n\nLiisa',
  },
  {
    id: 'liisa-10a', account: 'tyo', from: 'Liisa Esimerkki', to: 'Liisalle', address: 'liisa.esimerkki@tyo.example.com',
    subject: 'Kehityskeskustelun aika', at: '2.10.', was: 'sent',
    core: 'Ehdotti kehityskeskustelua 14.10. Vastasit, että aika sopii.',
    body: 'Sopisiko kehityskeskustelu tiistaina 14.10. klo 13?\n\nLiisa',
  },
  {
    id: 'liisa-9', account: 'tyo', from: 'Liisa Esimerkki', to: 'Liisalle', address: 'liisa.esimerkki@tyo.example.com',
    subject: 'Syksyn tavoitteet', at: '14.9.', was: 'archived',
    core: 'Jakoi tiimin syksyn tavoitteet ja pyysi kommentit kuun loppuun mennessä.',
    body: 'Hei kaikki, tässä syksyn tavoitteet. Kommentit kuun loppuun mennessä.\n\nLiisa',
  },
];

export const NIGHT = MESSAGES.filter((m) => m.night);
export const SEARCH = MESSAGES.filter((m) => m.from === 'Liisa Esimerkki');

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
    return {text: next, said: 'Lyhensin: jätin pois toissijaisen kappaleen ja kohteliaisuusfraasin. Muokkauksesi säilyivät.'};
  }
  return undefined;
}

export const NOT_KNOWN = 'Tämä prototyyppi osaa ohjeet "lyhyemmin" ja "ehdota torstaita", yön postien läpikäynnin ja haun Liisa Esimerkin viesteistä. Oikea agentti tekisi minkä tahansa näistä pyynnöstä.';
export const ASK_NIGHT = 'Käydään yön postit läpi';
export const ASK_SEARCH = 'Näytä kaikki viestit Liisa Esimerkiltä tänä syksynä';
