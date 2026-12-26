// Finnish texts and invented content of the round. No real people or places.
// The archive and the search are in archive.ts.
export type Dir = 1 | 2 | 3 | 4; // 4 is round 5's Odottavat, unchanged
export const NAMES = ["1 Alla", "2 Oma puoli", "3 Aikajana", "4 Lähtökohta"];
export const LINES = [
  "Alla: odottavat, työtilat ja niiden alla kaikkien työtilojen yhteinen arkisto.",
  "Oma puoli: sivulla on kaksi puolta, Avoimet ja Arkisto. Arkisto saa koko sivun.",
  "Aikajana: odottavien alla on jokainen keskustelu siinä järjestyksessä, kun sitä viimeksi käytettiin.",
  "Lähtökohta: viime kierroksen Odottavat sellaisenaan. Arkisto on kunkin työtilan omalla sivulla.",
];
export const T0 = Date.now();

export type Moment = "day" | "find" | "week" | "back" | "ten" | "quiet" | "live" | "part" | "three" | "one" | "none" | "w900" | "phone";
export const MOMENTS: [Moment, string][] = [["day", "Aamu"], ["find", "Etsi vanha"], ["week", "Viikon valmiit"], ["back", "Ota takaisin"], ["ten", "10 odottaa"], ["quiet", "Hiljaista"], ["live", "Arkistoituu"], ["part", "Vajaa arkisto"], ["three", "Vähän"], ["one", "Tyhjä arkisto"], ["none", "Ei yhtään"], ["w900", "900 px"], ["phone", "Puhelin"]];
export const HINTS: Record<Moment, string> = {
  day: "Viisitoista työtilaa, kolme asiaa odottaa sinua, arkistossa noin 400 keskustelua.",
  find: "Viime viikolla selvitit, mitä pakettiauto maksaa. Et muista, missä työtilassa.",
  week: "Mitä tällä viikolla tuli valmiiksi?",
  back: "Nuohousaikaa pitää siirtää. Etsi viime viikon keskustelu ja ota se takaisin.",
  ten: "Kymmenen asiaa odottaa sinua kahdeksassa työtilassa.",
  quiet: "Mikään ei odota eikä mikään ole käynnissä.",
  live: "Katso sivua: ensin arkistoit laskun palstasta, sitten agentti arkistoi työnsä itse, ja lopuksi tulee uusi kysymys.",
  part: "Arkistoa ei saatu luettua kokonaan.",
  three: "Kolme työtilaa ja neljä arkistoitua.",
  one: "Yksi työtila. Mitään ei ole vielä arkistoitu.",
  none: "Ei vielä yhtään työtilaa.",
  w900: "Sama aamu 900 pikselin ikkunassa.",
  phone: "Sama aamu puhelimessa.",
};

const FIFTEEN = ["kotitalous", "yhdistys", "retket", "kotisivu", "puutarha", "kirjanpito", "remontti", "kielikurssi", "valokuvat", "sukututkimus", "mökki", "reseptit", "harrastukset", "polkupyörät", "kirjahylly"];
export const spacesOf = (m: Moment) => (m === "none" ? [] : m === "one" ? FIFTEEN.slice(0, 1) : m === "three" ? FIFTEEN.slice(0, 3) : FIFTEEN);
export const hiddenOf = (m: Moment) => (m === "none" || m === "one" || m === "three" ? [] : ["joulu-2024", "vanha-kotisivu"]);

export const MAIN = "sahko";
/** `min`: minutes since the last change. What a row says for itself is the
 * question, else the current recap's next step, else the last reply's first
 * line; a recap that is old or not written yet is left out, as today. */
export type Row = {
  id: string; title: string; ws: string; min: number; state: "yours" | "running" | "quiet"; said?: string;
  ask?: { text: string; options: string[] };
  recap?: string; next?: string;
  /** The recap is being written, or describes an older point. */
  recapIs?: "writing" | "old";
  reply?: string;
  /** What a running one does now. */
  doing?: string;
  /** What the person answered here, on the page. */
  answered?: string;
};
export const ROWS: Row[] = [
  { id: MAIN, title: "Syyskuun sähkölasku", ws: "kotitalous", min: 4, state: "yours", recapIs: "writing", reply: "Lisäsin syyskuun laskun, **84,20 €**, taulukkoon `sahko-2026.xlsx`.\n\nSe on 22 € enemmän kuin elokuussa. Yösähkön osuus pysyi samana, joten nousu tulee päiväkäytöstä." },
  { id: "kokous", title: "Kevätkokouksen esitys", ws: "yhdistys", min: 25, state: "yours", ask: { text: "Kumpi aika kevätkokoukselle merkitään esitykseen?", options: ["Tiistai 14.4. klo 18", "Torstai 16.4. klo 17.30"] }, recap: "Esityksessä on yhdeksän kalvoa. Vain kokouksen aika puuttuu.", reply: "Esitys on muuten valmis. Pöytäkirjassa on kaksi eri aikaa: tiistai 14.4. klo 18 ja torstai 16.4. klo 17.30. Kokoustila on vapaa molempina." },
  { id: "katto", title: "Vertaa kattotarjoukset", ws: "remontti", min: 70, state: "yours", recap: "Vertasin kolmea tarjousta. Halvin on 8 900 €, mutta siitä puuttuvat telineet.", next: "Päätä, pyydetäänkö halvimmasta uusi hinta telineineen.", reply: "Vertasin kolmea tarjousta samoilla neliöillä:\n\n- **8 900 €**, telineet puuttuvat\n- **10 400 €**, telineet ja vanhan katon vienti\n- **11 150 €**, sama ja kymmenen vuoden takuu\n\nHalvin ei ole halvin, jos telineet maksavat yli 1 500 €. Pyydänkö siitä uuden hinnan?" },
  { id: "vakuutus", title: "Vertaa vakuutustarjoukset", ws: "kotitalous", min: 2, state: "running", doing: "Lukee kolmatta tarjousta" },
  { id: "kirje", title: "Kirjoita uutiskirje", ws: "yhdistys", min: 1, state: "running", doing: "Kirjoittaa tapahtumaosiota" },
  { id: "kuitit", title: "Lisää lokakuun kuitit", ws: "kirjanpito", min: 6, state: "running", doing: "Käy läpi kuittia 14/21" },
  { id: "jasenet", title: "Päivitä jäsenluettelo", ws: "yhdistys", min: 260, state: "quiet", recap: "Luettelossa on nyt 48 jäsentä. Kolmelta puuttuu osoite.", next: "Kysy puuttuvat osoitteet kokouksessa.", reply: "Lisäsin neljä uutta jäsentä ja poistin kaksi eronnutta." },
  { id: "budjetti", title: "Kesäretken budjetti", ws: "retket", min: 320, state: "quiet", recapIs: "old", reply: "Budjetti on 640 € neljälle hengelle. Suurin erä on mökin vuokra." },
  { id: "matkat", title: "Tarkista matkalaskut", ws: "yhdistys", min: 400, state: "quiet", recap: "Kuusi laskua seitsemästä on kunnossa.", next: "Pyydä yhteen laskuun kuitti junalipusta.", reply: "Kuusi laskua on kunnossa. Yhdestä puuttuu junalipun kuitti." },
  { id: "kuvat", title: "Nimeä retken kuvat", ws: "retket", min: 1500, state: "quiet", reply: "Nimesin 214 kuvaa päivän ja paikan mukaan." },
  { id: "yhteys", title: "Kotisivun yhteystiedot", ws: "kotisivu", min: 1600, state: "quiet", recap: "Uusi puhelinnumero on sivulla, mutta sivua ei ole vielä julkaistu.", next: "Katso sivu ja pyydä julkaisemaan se.", reply: "Vaihdoin numeron. Muutos ei ole vielä julkinen." },
  { id: "laituri", title: "Laiturin kunnostus", ws: "mökki", min: 2900, state: "quiet", recap: "Tarvikelista on valmis, yhteensä 310 €.", next: "Tilaa laudat ennen maaliskuuta.", reply: "Tein tarvikelistan. Laudat ja ruuvit maksavat yhteensä 310 €. Ne mahtuvat pakettiautoon." },
  { id: "aukiolo", title: "Aukioloajat kotisivulle", ws: "kotisivu", min: 3000, state: "quiet", reply: "Aukioloajat ovat nyt etusivulla." },
  { id: "albumi", title: "Kesän albumi", ws: "valokuvat", min: 4500, state: "quiet", reply: "Albumissa on 60 kuvaa kahdeksalla aukeamalla." },
];
const TEN: Row[] = [
  { id: "teltta", title: "Etsi uusi teltta", ws: "retket", min: 12, state: "yours", ask: { text: "Montako nukkuu teltassa?", options: ["Kaksi", "Neljä"] }, reply: "Löysin viisi telttaa. Paino riippuu eniten siitä, montako siihen mahtuu." },
  { id: "varit", title: "Kotisivun värit", ws: "kotisivu", min: 35, state: "yours", recap: "Kaksi värivaihtoehtoa on valmiina katsottavaksi.", next: "Valitse vaihtoehdoista toinen.", reply: "Tein kaksi vaihtoehtoa, vihreän ja sinisen. Molemmissa teksti erottuu hyvin." },
  { id: "alv", title: "Syyskuun kirjanpito", ws: "kirjanpito", min: 48, state: "yours", recap: "Syyskuu täsmää yhtä tositetta lukuun ottamatta.", next: "Etsi 32,50 €:n kuitti 18. päivältä.", reply: "Syyskuu täsmää muuten, mutta 18. päivän 32,50 €:n maksulta puuttuu kuitti." },
  { id: "siemen", title: "Kevään siementilaus", ws: "puutarha", min: 95, state: "yours", ask: { text: "Tilaanko tomaatteja samat kuin viime vuonna?", options: ["Kyllä, samat", "Ei, ehdota uusia"] }, reply: "Lista on muuten valmis, yhteensä 27 €." },
  { id: "maksu", title: "Jäsenmaksujen seuranta", ws: "yhdistys", min: 130, state: "yours", recap: "41 jäsentä 48:sta on maksanut.", next: "Tarkista muistutus ennen kuin se lähtee.", reply: "Seitsemän maksua puuttuu. Kirjoitin muistutuksen valmiiksi, mutta en lähettänyt sitä." },
  { id: "tapetti", title: "Tapetin menekki", ws: "remontti", min: 180, state: "yours", recapIs: "old", reply: "Tarvitset seitsemän rullaa. Yksi niistä on varalla." },
  { id: "sanasto", title: "Viikon sanasto", ws: "kielikurssi", min: 240, state: "yours", reply: "Viikon 30 sanaa ovat kortteina. Viime viikolta mukana on kuusi vaikeinta." },
];
export function rowsOf(m: Moment): Row[] {
  const all = spacesOf(m);
  const rows = m === "ten" ? [...ROWS, ...TEN]
    : m === "quiet" ? ROWS.map((r) => (r.state === "quiet" ? r : { ...r, state: "quiet" as const, ask: undefined, doing: undefined, recapIs: undefined, min: r.min + 700, reply: r.reply ?? "Valmis." }))
    : ROWS;
  return rows.filter((r) => all.includes(r.ws));
}
/** Workspaces with nothing in the lists: when they were last used. */
const REST = ["3 viikkoa sitten", "kuukausi sitten", "2 kuukautta sitten", "elokuussa", "keväällä"];
export const usedOf = (ws: string, rows: Row[]) => {
  const min = Math.min(...rows.filter((r) => r.ws === ws).map((r) => r.min));
  if (min < 1) return "juuri nyt";
  if (min < 60) return `${min} min sitten`;
  if (min < 1440) return `${Math.floor(min / 60)} t sitten`;
  if (min < Infinity) return `${Math.floor(min / 1440)} pv sitten`;
  const i = FIFTEEN.indexOf(ws);
  return i < 0 ? "uusi" : ws === "puutarha" ? REST[0] : REST[i % REST.length];
};
export const DONE = "Valmis. Tarkista tulos ja kerro, jos haluat muutoksia.";

/** What else belongs to a workspace. `failed` and the counts are facts the
 * product has today, in other places. */
export type Around = { out?: { title: string; meta: string }[]; sched?: { name: string; when: string; failed?: string }[]; git?: { dirty: number; ahead: number }; done?: number };
export const AROUND: Record<string, Around> = {
  kotitalous: { out: [{ title: "Vakuutusten vertailu", meta: "Sivu · 12 min sitten" }, { title: "Sähkön kulutus kuukausittain", meta: "Sivu · eilen" }], sched: [{ name: "Aamun yhteenveto", when: "Arkisin 7.00" }], done: 6 },
  yhdistys: { out: [{ title: "Kevätkokouksen ohjelma", meta: "PDF · 40 min sitten" }, { title: "Jäsenluettelo", meta: "Taulukko · 4 t sitten" }], sched: [{ name: "Jäsenmaksujen tarkistus", when: "Maanantaisin 9.00" }], done: 11 },
  kotisivu: { out: [{ title: "Kotisivun luonnos", meta: "Sivu · eilen" }], sched: [{ name: "Varmuuskopio", when: "Joka päivä 10.00", failed: "Ei käynnistynyt tänään" }], git: { dirty: 3, ahead: 2 }, done: 4 },
  kirjanpito: { sched: [{ name: "Kuukauden kooste", when: "Kuun 1. päivä 8.00" }], git: { dirty: 1, ahead: 0 }, done: 3 },
  remontti: { out: [{ title: "Kattotarjoukset rinnakkain", meta: "Sivu · tunti sitten" }], done: 2 },
  retket: { out: [{ title: "Pakkauslista", meta: "Sivu · viime viikolla" }], done: 5 },
  reseptit: { git: { dirty: 0, ahead: 4 }, done: 2 },
  polkupyörät: { git: { dirty: 0, ahead: 0 } },
};
export const gitWords = (g: { dirty: number; ahead: number }) => [g.dirty ? (g.dirty === 1 ? "1 muuttunut tiedosto" : `${g.dirty} muuttunutta tiedostoa`) : "", g.ahead ? `${g.ahead} ${g.ahead === 1 ? "muutos" : "muutosta"} lähettämättä` : ""].filter(Boolean).join(" · ") || "Kaikki tallennettu ja lähetetty";

export type PlaceId = "spaces" | "shares" | "schedules" | "browser" | "resources" | "search";
export const PLACES: { id: PlaceId; label: string; short: string; href?: string }[] = [
  { id: "spaces", label: "Työtilat", short: "Työtilat", href: "/spaces" },
  { id: "shares", label: "Tuotokset", short: "Tuotokset", href: "/shares" },
  { id: "schedules", label: "Ajastukset", short: "Ajastukset", href: "/schedules" },
  { id: "browser", label: "Palvelimen selain", short: "Selain" },
  { id: "resources", label: "Agentin käytössä", short: "Käytössä", href: "/resources" },
  { id: "search", label: "Haku", short: "Haku" },
];

/** A question that arrives while one looks (moment `live`). */
export const COMES: Row = { id: "kopio", title: "Kotisivun varmuuskopio", ws: "kotisivu", min: 0, state: "yours", ask: { text: "Tila loppuu pian. Poistanko yli vuoden vanhat kopiot?", options: ["Poista vanhat", "Jätä kaikki"] }, reply: "Varmuuskopio onnistui, mutta tilaa on enää kahdelle." };

/** A step of a walk: a test id to press, words for a field, a choice in a
 * list, or the next thing that happens by itself. */
export type Step = string | { type: string; into: string } | { pick: string; into: string } | { event: number };
type Steps = Record<Dir, Step[]>;
const F = "old-a-vuokrahintojen-vertailu", B = "old-a-nuohouksen-tilaus", R = "archived-foot-restore";
const word: Step = { type: "pakettiauto", into: "page-find" };
const ctrlK: Step[] = ["place-search", { type: "pakettiauto", into: "switcher-input" }, "switcher-row-c-a-vuokrahintojen-vertailu"];
const three: Step[] = ["open-kokous", "agent-item-sahko", "agent-item-katto"];
/** What one comes to the page for, press by press, from the open page.
 * check-view.mjs walks them all and counts. A field's focus is a press, and
 * a choice in a list is two. */
export const TASKS: Record<string, { label: string; steps: Steps; ends: string }> = {
  open: { label: "Avaa odottava", ends: '[data-at="/c/katto"]', steps: { 1: ["open-katto"], 2: ["open-katto"], 3: ["open-katto"], 4: ["open-katto", "go-katto"] } },
  ask: { label: "Vastaa kysymykseen valitsemalla", ends: '[data-answered="kokous"]', steps: { 1: ["open-kokous", "opt-kokous-0"], 2: ["open-kokous", "opt-kokous-0"], 3: ["open-kokous", "opt-kokous-0"], 4: ["opt-kokous-0"] } },
  all: { label: "Lue kaikki kolme odottavaa", ends: '[data-read="3"]', steps: { 1: three, 2: three, 3: three, 4: ["open-kokous", "open-sahko", "open-katto"] } },
  archive: { label: "Lue vastaus ja arkistoi se", ends: '[data-archived="sahko"]', steps: { 1: ["open-sahko", "header-archive"], 2: ["open-sahko", "header-archive"], 3: ["open-sahko", "header-archive"], 4: ["open-sahko", "archive-sahko"] } },
  word: { label: "Etsi vanha sanalla", ends: '[data-at="/c/a-vuokrahintojen-vertailu"]', steps: { 1: ["to-old", word, F], 2: ["side-old", word, F], 3: ["page-find", word, F], 4: ctrlK } },
  time: { label: "Etsi viime viikon asia selaamalla", ends: '[data-at="/c/a-vuokrahintojen-vertailu"]', steps: { 1: ["to-old", F], 2: ["side-old", F], 3: [F], 4: ["space-polkupyörät", "ws-archive", F] } },
  week: { label: "Katso viikon valmiit", ends: '[data-weekly]', steps: { 1: ["to-old"], 2: ["side-old"], 3: ["only-old"], 4: ["space-yhdistys", "ws-archive"] } },
  back: { label: "Ota keskustelu takaisin ja jatka sitä", ends: '[data-restored="a-nuohouksen-tilaus"][data-at="/c/a-nuohouksen-tilaus"]', steps: { 1: ["to-old", B, R], 2: ["side-old", B, R], 3: [B, R], 4: ["space-mökki", "ws-archive", B, R] } },
  one: { label: "Yhden työtilan arkisto", ends: '[data-weekly="kirjanpito"]', steps: { 1: ["to-old", { pick: "kirjanpito", into: "old-ws" }], 2: ["side-old", "ws-kirjanpito"], 3: ["chip-kirjanpito", "only-old"], 4: ["space-kirjanpito", "ws-archive"] } },
  start: { label: "Uusi keskustelu hiljaisessa työtilassa", ends: '[data-testid="new-talk"]', steps: { 1: ["start-puutarha"], 2: ["start-puutarha"], 3: ["chip-puutarha", "start-puutarha"], 4: ["start-puutarha"] } },
  page: { label: "Työtilan oma sivu", ends: '[data-whole="mökki"]', steps: { 1: ["space-mökki"], 2: ["space-mökki"], 3: ["chip-mökki", "space-mökki"], 4: ["space-mökki"] } },
  add: { label: "Lisää työtila", ends: '[data-testid="add-page"]', steps: { 1: ["space-new"], 2: ["space-new"], 3: ["space-new"], 4: ["space-new"] } },
};
const day: Steps = { 1: ["open-kokous", "opt-kokous-0", "place-spaces"], 2: ["open-kokous", "opt-kokous-0", "place-spaces"], 3: ["open-kokous", "opt-kokous-0", "place-spaces"], 4: ["open-kokous"] };
const same = (...s: Step[]): Steps => ({ 1: s, 2: s, 3: s, 4: s });
const live: Step[] = [{ event: 0 }, { event: 1 }, { event: 2 }];
export const WALKS: Record<Moment, Steps> = {
  day,
  find: { 1: [...TASKS.word.steps[1], "place-spaces"], 2: [...TASKS.word.steps[2], "place-spaces"], 3: [...TASKS.word.steps[3], "place-spaces"], 4: ctrlK },
  week: { 1: ["to-old", { pick: "yhdistys", into: "old-ws" }], 2: ["side-old", "ws-yhdistys"], 3: ["only-old", "chip-yhdistys"], 4: ["space-yhdistys", "ws-archive"] },
  back: { 1: [...TASKS.back.steps[1], "place-spaces"], 2: [...TASKS.back.steps[2], "place-spaces"], 3: [...TASKS.back.steps[3], "place-spaces"], 4: ["space-mökki", "ws-archive", B, R] },
  ten: { 1: ["to-old"], 2: ["side-old"], 3: [], 4: ["open-teltta"] },
  quiet: { 1: ["to-old"], 2: ["side-old"], 3: ["only-old"], 4: ["open-jasenet"] },
  live: { 1: [...live, "show-fresh"], 2: [...live, "show-fresh", "side-old"], 3: [...live, "show-fresh"], 4: [...live, "show-fresh"] },
  part: { 1: ["to-old", "read-again"], 2: ["side-old", "read-again"], 3: ["read-again"], 4: ["space-yhdistys", "ws-archive"] },
  three: { 1: ["to-old"], 2: ["side-old"], 3: ["only-old"], 4: ["space-kotitalous", "ws-archive"] },
  one: { 1: [], 2: ["side-old"], 3: [], 4: ["space-kotitalous"] },
  none: same("space-new", "make-space"),
  w900: day, phone: { ...day, 1: ["to-old", F, "phone-spaces"], 2: ["side-old", F, "phone-spaces"], 3: ["open-kokous", "opt-kokous-0", "phone-spaces"] },
};
/** Steps taken by itself when a moment is opened by hand. */
export const OPENS: Partial<Record<Moment, number>> = { week: 1, part: 1 };
