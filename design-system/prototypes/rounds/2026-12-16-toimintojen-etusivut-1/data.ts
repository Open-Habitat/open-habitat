/* Example Studio, 26 people. Every name, customer, number and time is invented.
 * The moment is Wednesday 16.12.2026 at 9.40. */

export type FuncId = "talous" | "myynti" | "projektit";
export type StateId = "fresh" | "stale" | "missing" | "new" | "building";

export const funcs: readonly [FuncId, string][] = [
  ["talous", "Talous"],
  ["myynti", "Myynti"],
  ["projektit", "Projektit"],
];
export const states: readonly [StateId, string][] = [
  ["fresh", "Tuore tieto"],
  ["stale", "Vanhentunut lähde"],
  ["missing", "Yhteys puuttuu"],
  ["new", "Uusi käyttäjä"],
  ["building", "Agentti kokoaa"],
];

export type Source = { id: string; name: string; via: string };
export type Kind = "Raportti" | "Työkalu" | "Ohjattu tehtävä";
export type Tool = {
  id: string;
  kind: Kind;
  title: string;
  purpose: string;
  owner: string;
  /** Last run as the function sees it (a shared scheduled run or anyone's). */
  last: string;
  /** Last run by the person reading; absent for a new person. */
  mine?: string;
  schedule?: string;
  source: string;
  /** What the run shows when it is running now (the building state). */
  running?: string;
};
export type Item = { id: string; text: string; detail: string; tone: "ok" | "warn" | "err" | "info"; go: string };
export type Section = { source: string; observed: string; covers: string; items: Item[]; unchanged?: string };
export type Wait = { id: string; kind: "Päätös" | "Kysymys" | "Hyväksyntä" | "Tarkista"; text: string; from: string; age: string; source: string };
export type Work = { id: string; title: string; state: "working" | "waiting" | "paused"; detail: string };
export type Step = { id: string; title: string; what: string; example: string; source?: string; minutes: number };

export type Func = {
  id: FuncId;
  label: string;
  /** Finnish forms: genitive, inessive, illative. */
  gen: string; ine: string; ill: string;
  person: { name: string; role: string; gen: string };
  owner: { name: string; role: string };
  workspace: string;
  sources: Source[];
  /** The source that failed this morning (stale) and the one never connected (missing). */
  staleSource: string;
  missingSource: string;
  tools: Tool[];
  snapshot: Section[];
  waits: Wait[];
  work: Work[];
  routines: { id: string; title: string; when: string }[];
  steps: Step[];
  rules: { may: string[]; asks: string[]; never: string[] };
};

const talous: Func = {
  id: "talous",
  label: "Talous",
  gen: "talouden", ine: "taloudessa", ill: "talouteen",
  person: { name: "Kirsi", role: "kirjanpitäjä", gen: "Kirsin" },
  owner: { name: "Dave", role: "talouspäällikkö" },
  workspace: "talous",
  sources: [
    { id: "kirjanpito", name: "Kirjanpito", via: "kirjanpito-ohjelman rajapinta" },
    { id: "pankki", name: "Pankkitapahtumat", via: "pankin tiliote" },
    { id: "kuitit", name: "Kuittikansio", via: "Microsoft 365, OneDrive" },
  ],
  staleSource: "pankki",
  missingSource: "kuitit",
  tools: [
    { id: "tasmays", kind: "Työkalu", title: "Pankin täsmäytys", purpose: "Vertaa tiliotteen tapahtumat kirjanpitoon ja listaa erot selityksineen.", owner: "Dave", last: "tänään 7.30, ajastettu", mine: "ma 14.12.", schedule: "arkisin 7.30", source: "pankki", running: "Täsmätty 212/340 tapahtumaa" },
    { id: "kuitit", kind: "Ohjattu tehtävä", title: "Puuttuvat kuitit", purpose: "Etsii korttiostoille kuitit postista ja kansiosta ja kysyy loput ostajalta.", owner: "Kirsi", last: "eilen 15.10, Kirsi", mine: "eilen 15.10", source: "kuitit" },
    { id: "alv", kind: "Ohjattu tehtävä", title: "ALV-ilmoituksen valmistelu", purpose: "Kokoaa kauden luvut ja poikkeamat tarkistettavaksi ennen ilmoitusta.", owner: "Dave", last: "12.11., Dave", source: "kirjanpito" },
    { id: "kassavirta", kind: "Raportti", title: "Kassavirta 13 viikkoa", purpose: "Ennuste avoimista myynti- ja ostolaskuista sekä palkoista.", owner: "Dave", last: "ma 14.12., ajastettu", mine: "ma 14.12.", schedule: "maanantaisin", source: "kirjanpito" },
    { id: "kululasku", kind: "Työkalu", title: "Kululaskun tarkistus", purpose: "Tarkistaa kululaskun liitteet, tilit ja ALV-kannat ennen hyväksyntää.", owner: "Kirsi", last: "eilen 10.02, Erin", source: "kuitit" },
    { id: "kk", kind: "Raportti", title: "Kuukauden tulos johdolle", purpose: "Tuloslaskelma ja tase budjettia vasten, selitykset suurimmille poikkeamille.", owner: "Dave", last: "4.12., Dave", source: "kirjanpito" },
  ],
  snapshot: [
    { source: "pankki", observed: "7.31", covers: "täsmäämättömät tapahtumat ja kirjatut suoritukset", items: [
      { id: "t1", text: "3 pankkitapahtumaa ilman vastinetta", detail: "Suurin 1 240,00 € Pine & Co, 14.12.", tone: "warn", go: "Selvitä täsmäytyksen erot" },
      { id: "t2", text: "Myyntisaamisia kirjattu 18 kpl", detail: "Northside maksoi kaksi laskua kerralla", tone: "ok", go: "Näytä kirjaukset" },
    ] },
    { source: "kuitit", observed: "7.33", covers: "korttiostot ilman kuittia", items: [
      { id: "t3", text: "7 korttiostoa ilman kuittia", detail: "Vanhin 30 päivää, ostajina Bob (4) ja Carol (3)", tone: "warn", go: "Pyydä kuitit ostajilta" },
    ] },
    { source: "kirjanpito", observed: "7.30", covers: "eräpäivät ja hyväksyntää odottavat laskut", items: [
      { id: "t4", text: "ALV-ilmoitus erääntyy 12.1.", detail: "Marraskuun kausi suljettu, joulukuu auki", tone: "info", go: "Aloita ALV-valmistelu" },
    ], unchanged: "Ostolaskujen jono ei muuttunut eilisestä: 4 laskua odottaa Daven hyväksyntää." },
  ],
  waits: [
    { id: "w1", kind: "Kysymys", text: "Pine & Co:n 1 240 € maksu: kirjataanko ennakoksi vai laskulle 1042?", from: "Agentti, Pankin täsmäytys", age: "7.34", source: "pankki" },
    { id: "w2", kind: "Hyväksyntä", text: "Erinin kululasku 312,40 € on tarkistettu ja odottaa hyväksyntääsi.", from: "Erin", age: "eilen", source: "kuitit" },
    { id: "w3", kind: "Tarkista", text: "Marraskuun jaksotukset: agentti teki luonnoksen, 6 riviä.", from: "Agentti", age: "ma", source: "kirjanpito" },
  ],
  work: [
    { id: "k1", title: "Puuttuvat kuitit, joulukuu", state: "waiting", detail: "Odottaa kolmea vastausta Bobilta ja Carolilta" },
    { id: "k2", title: "Kassavirtaennusteen kommentit", state: "paused", detail: "Kesken ma 14.12., luonnos 2/3 osiosta" },
  ],
  routines: [
    { id: "r1", title: "Aamun täsmäytys", when: "Arkisin" },
    { id: "r2", title: "Kuittien keruu", when: "Perjantaisin" },
    { id: "r3", title: "Kuukauden sulkeminen", when: "Kuun 3. arkipäivä" },
    { id: "r4", title: "ALV-ilmoitus", when: "Kuun 12. päivä" },
  ],
  steps: [
    { id: "s1", title: "Katso eilisen täsmäytys", what: "Näet, miten agentti selittää pankin ja kirjanpidon erot.", example: "”Miksi Pine & Co:n maksu ei täsmää?”", source: "pankki", minutes: 5 },
    { id: "s2", title: "Etsi yksi puuttuva kuitti", what: "Agentti etsii kuitin postista ja kansiosta ja näyttää, mistä löysi.", example: "”Etsi kuitti 14.12. korttiostolle 48,90 €.”", source: "kuitit", minutes: 5 },
    { id: "s3", title: "Tarkista yksi kululasku", what: "Opit, mitä agentti tarkistaa ja mitä se jättää sinulle.", example: "”Tarkista Erinin kululasku ennen kuin hyväksyn.”", source: "kuitit", minutes: 10 },
    { id: "s4", title: "Lue kassavirtaennuste", what: "Ymmärrät, mistä luvut tulevat ja miten kysyt lisää.", example: "”Mikä selittää viikon 52 notkahduksen?”", source: "kirjanpito", minutes: 10 },
  ],
  rules: {
    may: ["Lukea kirjanpitoa, tiliotteita ja kuittikansiota", "Tehdä kirjausluonnoksia ja selityksiä"],
    asks: ["Ennen kuin viesti lähtee kollegalle tai asiakkaalle", "Ennen kuin kirjaus viedään kirjanpitoon"],
    never: ["Maksaa, hyväksyä laskuja tai muuttaa pankkitietoja", "Viedä palkkatietoja yhteiseen kansioon"],
  },
};

const myynti: Func = {
  id: "myynti",
  label: "Myynti",
  gen: "myynnin", ine: "myynnissä", ill: "myyntiin",
  person: { name: "Bob", role: "myyjä", gen: "Bobin" },
  owner: { name: "Erin", role: "myyntijohtaja" },
  workspace: "myynti",
  sources: [
    { id: "crm", name: "Asiakasrekisteri", via: "CRM:n rajapinta" },
    { id: "kalenteri", name: "Kalenteri", via: "Microsoft 365" },
    { id: "posti", name: "Sähköposti", via: "Microsoft 365" },
  ],
  staleSource: "crm",
  missingSource: "kalenteri",
  tools: [
    { id: "valmistautuminen", kind: "Ohjattu tehtävä", title: "Tapaamiseen valmistautuminen", purpose: "Kokoaa asiakkaan historian, avoimet tarjoukset ja viimeiset viestit yhdelle sivulle.", owner: "Erin", last: "tänään 8.15, Bob", mine: "tänään 8.15", source: "kalenteri", running: "Luettu 3/4 tapaamista" },
    { id: "tarjous", kind: "Työkalu", title: "Tarjouspohja", purpose: "Tekee tarjouksen yrityksen hinnastosta ja ehdoista, luonnoksena tarkistettavaksi.", owner: "Erin", last: "eilen 16.40, Alice", mine: "pe 11.12.", source: "crm" },
    { id: "putki", kind: "Raportti", title: "Myyntiputki viikoittain", purpose: "Avoimet tarjoukset vaiheittain, todennäköisyydet ja muutokset viime viikosta.", owner: "Erin", last: "ma 14.12., ajastettu", schedule: "maanantaisin 7.00", source: "crm" },
    { id: "seuranta", kind: "Työkalu", title: "Seurantaviestit", purpose: "Ehdottaa viestin tarjouksille, joihin ei ole vastattu viikkoon.", owner: "Bob", last: "ti 15.12., Bob", mine: "ti 15.12.", source: "posti" },
    { id: "kirjaus", kind: "Ohjattu tehtävä", title: "Tapaamisen kirjaus", purpose: "Muistiinpanoista asiakasrekisteriin: seuraavat askeleet ja päivämäärät.", owner: "Erin", last: "eilen 14.05, Bob", mine: "eilen 14.05", source: "crm" },
  ],
  snapshot: [
    { source: "kalenteri", observed: "7.45", covers: "päivän asiakastapaamiset", items: [
      { id: "m1", text: "Tänään 2 asiakastapaamista", detail: "Northside klo 11.00, Fjord Fonts klo 14.30", tone: "info", go: "Valmistaudu tapaamisiin" },
    ] },
    { source: "crm", observed: "7.45", covers: "avoimet ja vanhenevat tarjoukset, vaiheiden muutokset", items: [
      { id: "m2", text: "5 avointa tarjousta, yhteensä 84 000 €", detail: "2 vanhenee tällä viikolla: Pine & Co pe, Lumo ma", tone: "warn", go: "Käy vanhenevat läpi" },
      { id: "m3", text: "Northside siirtyi neuvotteluvaiheeseen", detail: "Erin päivitti eilen 17.20", tone: "ok", go: "Näytä muutos" },
    ] },
    { source: "posti", observed: "7.46", covers: "vastaukset tarjouksiin", items: [], unchanged: "Ei uusia vastauksia tarjouksiin eilisen jälkeen." },
  ],
  waits: [
    { id: "w1", kind: "Päätös", text: "Pine & Co pyytää 8 % alennusta. Hinnasto sallii 5 %; isompi vaatii Erinin.", from: "Agentti, Seurantaviestit", age: "8.02", source: "posti" },
    { id: "w2", kind: "Tarkista", text: "Fjord Fontsin tarjousluonnos on valmis, 3 sivua.", from: "Agentti", age: "eilen", source: "crm" },
    { id: "w3", kind: "Kysymys", text: "Northsiden tapaamisen muistiinpanot: kirjataanko seuraavaksi askeleeksi demo vai tarjous?", from: "Agentti, Tapaamisen kirjaus", age: "ti", source: "crm" },
  ],
  work: [
    { id: "k1", title: "Valmistautuminen: Northside 11.00", state: "working", detail: "Lukee viimeisen kuukauden viestit" },
    { id: "k2", title: "Lumon tarjouksen päivitys", state: "paused", detail: "Kesken pe 11.12., hinnat päivitetty" },
  ],
  routines: [
    { id: "r1", title: "Päivän tapaamiset", when: "Arkiaamuisin" },
    { id: "r2", title: "Vanhenevat tarjoukset", when: "Maanantaisin" },
    { id: "r3", title: "Viikon putkikatsaus", when: "Maanantaisin" },
  ],
  steps: [
    { id: "s1", title: "Valmistaudu yhteen tapaamiseen", what: "Agentti kokoaa asiakkaan historian yhdelle sivulle.", example: "”Valmista minut Northsiden tapaamiseen klo 11.”", source: "kalenteri", minutes: 5 },
    { id: "s2", title: "Kirjaa tapaaminen", what: "Muistiinpanoista tulee asiakasrekisterin merkintä.", example: "”Kirjaa nämä muistiinpanot ja ehdota seuraavaa askelta.”", source: "crm", minutes: 5 },
    { id: "s3", title: "Tee tarjousluonnos", what: "Tarjous syntyy pohjasta ja hinnastosta, ja sinä tarkistat sen.", example: "”Tee Fjord Fontsille tarjous kahdesta työpajasta.”", source: "crm", minutes: 15 },
    { id: "s4", title: "Seuraa vastaamatonta tarjousta", what: "Agentti ehdottaa viestin, sinä päätät lähteekö se.", example: "”Mihin tarjouksiin ei ole vastattu viikkoon?”", source: "posti", minutes: 5 },
  ],
  rules: {
    may: ["Lukea asiakasrekisteriä, kalenteria ja omaa postiasi", "Tehdä tarjous- ja viestiluonnoksia"],
    asks: ["Ennen kuin viesti lähtee asiakkaalle", "Ennen kuin rekisterin vaihe muuttuu"],
    never: ["Antaa hinnastoa suurempaa alennusta", "Lähettää tarjousta ilman sinun tarkistustasi"],
  },
};

const projektit: Func = {
  id: "projektit",
  label: "Projektit",
  gen: "projektien", ine: "projekteissa", ill: "projekteihin",
  person: { name: "Carol", role: "projektipäällikkö", gen: "Carolin" },
  owner: { name: "Frank", role: "toimitusjohtaja" },
  workspace: "projektit",
  sources: [
    { id: "jira", name: "Jira", via: "Atlassian" },
    { id: "tunnit", name: "Tuntikirjaukset", via: "Jiran työaikakirjaukset" },
    { id: "kalenteri", name: "Kalenteri", via: "Microsoft 365" },
  ],
  staleSource: "tunnit",
  missingSource: "jira",
  tools: [
    { id: "tilanne", kind: "Raportti", title: "Asiakkaan tilanneraportti", purpose: "Viikon edistyminen, esteet ja seuraavat askeleet asiakkaalle lähetettävässä muodossa.", owner: "Frank", last: "pe 11.12., Carol", mine: "pe 11.12.", schedule: "perjantaisin", source: "jira" },
    { id: "esteet", kind: "Työkalu", title: "Esteiden haku", purpose: "Listaa tehtävät, jotka odottavat jotakuta yli kaksi päivää, ja kenet pitää herättää.", owner: "Carol", last: "tänään 8.00, ajastettu", mine: "ti 15.12.", schedule: "arkisin 8.00", source: "jira", running: "Käyty läpi 4/6 projektia" },
    { id: "budjetti", kind: "Raportti", title: "Tunnit budjettia vasten", purpose: "Toteutuneet tunnit projekteittain ja ennuste loppuun asti.", owner: "Frank", last: "ma 14.12., ajastettu", schedule: "maanantaisin", source: "tunnit" },
    { id: "aloitus", kind: "Ohjattu tehtävä", title: "Uuden projektin aloitus", purpose: "Luo Jira-projektin pohjasta, kutsuu tiimin ja kirjoittaa aloituspalaverin rungon.", owner: "Frank", last: "2.12., Carol", source: "jira" },
    { id: "muutos", kind: "Ohjattu tehtävä", title: "Muutospyynnön arvio", purpose: "Arvioi asiakkaan muutospyynnön vaikutuksen aikatauluun ja tunteihin.", owner: "Carol", last: "ti 15.12., Dave", source: "jira" },
  ],
  snapshot: [
    { source: "jira", observed: "8.01", covers: "esteet ja tällä viikolla erääntyvät tehtävät", items: [
      { id: "p1", text: "2 estettä yli 2 päivää", detail: "NS-114 odottaa asiakkaan logoja, FF-31 odottaa testilaitetta", tone: "err", go: "Herätä esteet" },
      { id: "p2", text: "4 tehtävää erääntyy tällä viikolla", detail: "Northside-sovellus 3, Fjord Fonts -laite 1", tone: "warn", go: "Näytä erääntyvät" },
    ] },
    { source: "tunnit", observed: "8.02", covers: "tunnit budjettia ja valmiusastetta vasten", items: [
      { id: "p3", text: "Fjord Fonts -laite: 82 % tunneista käytetty", detail: "Valmiusaste Jirassa 64 %", tone: "warn", go: "Arvioi loppuennuste" },
    ] },
    { source: "kalenteri", observed: "8.02", covers: "ohjausryhmät ja asiakaspalaverit", items: [
      { id: "p4", text: "Northside-ohjausryhmä to 17.12. klo 10", detail: "Tilanneraportti lähetetään sitä ennen", tone: "info", go: "Valmistele raportti" },
    ] },
  ],
  waits: [
    { id: "w1", kind: "Päätös", text: "FF-31: odotetaanko testilaitetta vai siirretäänkö testaus tammikuulle?", from: "Agentti, Esteiden haku", age: "8.03", source: "jira" },
    { id: "w2", kind: "Tarkista", text: "Northsiden viikkoraportti on luonnoksena, lähtee asiakkaalle to aamulla.", from: "Agentti", age: "eilen", source: "jira" },
    { id: "w3", kind: "Hyväksyntä", text: "Dave pyytää vahvistusta: laskutetaanko Fjord Fontsin lisätyöt joulukuussa?", from: "Dave", age: "ti", source: "tunnit" },
  ],
  work: [
    { id: "k1", title: "Muutospyynnön arvio: NS-120", state: "waiting", detail: "Odottaa kehittäjien arviota kahdesta tehtävästä" },
    { id: "k2", title: "Ohjausryhmän esitys", state: "paused", detail: "Kesken eilen, 4/7 kalvoa" },
  ],
  routines: [
    { id: "r1", title: "Aamun esteet", when: "Arkisin" },
    { id: "r2", title: "Viikkoraportit asiakkaille", when: "Perjantaisin" },
    { id: "r3", title: "Tunnit budjettia vasten", when: "Maanantaisin" },
  ],
  steps: [
    { id: "s1", title: "Katso yhden projektin tilanne", what: "Agentti lukee Jiran ja kertoo, missä projekti on.", example: "”Missä Northside-sovellus on nyt?”", source: "jira", minutes: 5 },
    { id: "s2", title: "Löydä esteet", what: "Näet, mitkä tehtävät odottavat ja ketä.", example: "”Mikä on ollut jumissa yli kaksi päivää?”", source: "jira", minutes: 5 },
    { id: "s3", title: "Tee viikkoraportti", what: "Raportti syntyy pohjasta, ja sinä päätät mitä asiakkaalle kerrotaan.", example: "”Tee Northsidelle tämän viikon raportti.”", source: "jira", minutes: 15 },
    { id: "s4", title: "Arvioi muutospyyntö", what: "Agentti laskee vaikutuksen aikatauluun ja tunteihin.", example: "”Mitä NS-120 tekee aikataululle?”", source: "tunnit", minutes: 10 },
    { id: "s5", title: "Aloita uusi projekti", what: "Jira-projekti, tiimi ja aloituspalaverin runko pohjasta.", example: "”Aloita projekti Pine & Co:n verkkokaupalle.”", source: "jira", minutes: 15 },
  ],
  rules: {
    may: ["Lukea Jiraa, tuntikirjauksia ja kalenteria", "Kommentoida tehtäviä sinun nimissäsi luonnoksena"],
    asks: ["Ennen kuin tehtävän tila tai vastuuhenkilö muuttuu", "Ennen kuin raportti lähtee asiakkaalle"],
    never: ["Muuttaa toisten tuntikirjauksia", "Jakaa asiakkaan aineistoa toisen asiakkaan projektiin"],
  },
};

export const data: Record<FuncId, Func> = { talous, myynti, projektit };
export const sourceOf = (f: Func, id: string) => f.sources.find((s) => s.id === id)!;

/** What the person sees about one source in one lab state. */
export type SourceState = "fresh" | "unchanged" | "failed" | "missing" | "building" | "pending";
export function sourceState(f: Func, st: StateId, id: string, unchanged = false): SourceState {
  if (st === "missing" && id === f.missingSource) return "missing";
  if (st === "stale" && id === f.staleSource) return "failed";
  if (st === "building") return id === f.sources[0].id ? "fresh" : id === f.sources[1].id ? "building" : "pending";
  return unchanged ? "unchanged" : "fresh";
}

/** Where the page is defined and where its parts live, per direction. */
export const COMPANY = "Example Studio";
export const REPO = "example-studio/toiminnot";
