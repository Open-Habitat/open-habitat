// Finnish texts and invented content of the round. No real people or places.
export type Dir = 1 | 2 | 3 | 4; // 4 is round 4's page, unchanged
export const NAMES = ["1 Odottavat", "2 Kartta", "3 Yksi kerrallaan", "4 Alkupiste"];
export const LINES = [
  "Odottavat: ensin se, mikä tarvitsee sinua, joka työtilasta. Voit vastata suoraan tästä.",
  "Kartta: jokaisella työtilalla on oma ruutunsa, joka pysyy paikallaan. Paina ruutua.",
  "Yksi kerrallaan: valitse työtila vasemmalta, ja näet oikealla kaiken, mitä siinä on.",
  "Alkupiste: viime kierroksen sivu sellaisenaan.",
];

export type Moment = "day" | "answer" | "start" | "busy" | "ten" | "quiet" | "live" | "three" | "one" | "none" | "w900" | "phone";
export const MOMENTS: [Moment, string][] = [["day", "Aamu"], ["answer", "Vastaa"], ["start", "Aloita"], ["busy", "Kiireinen"], ["ten", "10 odottaa"], ["quiet", "Hiljaista"], ["live", "Valmistuu"], ["three", "3 työtilaa"], ["one", "1"], ["none", "Ei yhtään"], ["w900", "900 px"], ["phone", "Puhelin"]];
export const HINTS: Record<Moment, string> = {
  day: "Viisitoista työtilaa, kolme asiaa odottaa sinua.",
  answer: "Vastaa yhdistyksen kysymykseen ja sitten remontin tarjouksiin.",
  start: "Aloita keskustelu työtilassa puutarha, jota et ole käyttänyt viikkoihin.",
  busy: "Työtilassa yhdistys on kaksitoista avointa keskustelua.",
  ten: "Kymmenen asiaa odottaa sinua kahdeksassa työtilassa.",
  quiet: "Mikään ei odota eikä mikään ole käynnissä.",
  live: "Katso sivua: hetken päästä yksi työ valmistuu ja sitten tulee uusi kysymys.",
  three: "Kolme työtilaa.",
  one: "Yksi työtila.",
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
  { id: "laituri", title: "Laiturin kunnostus", ws: "mökki", min: 2900, state: "quiet", recap: "Tarvikelista on valmis, yhteensä 310 €.", next: "Tilaa laudat ennen maaliskuuta.", reply: "Tein tarvikelistan. Laudat ja ruuvit maksavat yhteensä 310 €." },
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
const BUSY: Row[] = [
  TEN[4],
  { id: "tila", title: "Kokoustilan varaus", ws: "yhdistys", min: 55, state: "yours", ask: { text: "Varaanko tilan kahdeksi vai kolmeksi tunniksi?", options: ["Kaksi tuntia", "Kolme tuntia"] }, reply: "Tila on vapaa. Hinta on 25 € tunnilta." },
  { id: "avustus", title: "Avustushakemus kunnalle", ws: "yhdistys", min: 200, state: "yours", recap: "Hakemus on valmis lukuun ottamatta allekirjoittajaa.", next: "Kerro, kuka allekirjoittaa.", reply: "Hakemuksen liitteet ovat koossa. Allekirjoittajan nimi puuttuu." },
  { id: "talkoot", title: "Kevättalkoiden kutsu", ws: "yhdistys", min: 3, state: "running", doing: "Muotoilee kutsua" },
  { id: "saannot", title: "Sääntöjen muutokset", ws: "yhdistys", min: 420, state: "quiet", recap: "Muutokset on merkitty tekstiin.", next: "Vie muutokset kokouksen esityslistalle.", reply: "Merkitsin kolme muutosta tekstiin." },
  { id: "tilasto", title: "Kävijämäärät vuosittain", ws: "yhdistys", min: 500, state: "quiet", reply: "Kävijöitä oli tänä vuonna 312." },
  { id: "logo", title: "Tunnuksen painoversio", ws: "yhdistys", min: 640, state: "quiet", reply: "Painoversio on valmis kolmessa koossa." },
  { id: "arkisto", title: "Vanhat pöytäkirjat", ws: "yhdistys", min: 900, state: "quiet", reply: "Vuodet 2015–2020 on nimetty samalla tavalla." },
];
export function rowsOf(m: Moment): Row[] {
  const all = spacesOf(m);
  const rows = m === "ten" ? [...ROWS, ...TEN] : m === "busy" ? [...ROWS, ...BUSY]
    : m === "quiet" ? ROWS.map((r) => (r.state === "quiet" ? r : { ...r, state: "quiet" as const, ask: undefined, doing: undefined, recapIs: undefined, min: r.min + 700, reply: r.reply ?? "Valmis." }))
    : ROWS;
  return rows.filter((r) => all.includes(r.ws));
}
/** What happens while one looks (moment `live`). */
export const EVENTS: ((rows: Row[]) => Row[])[] = [
  (rows) => rows.map((r) => (r.id === "kuitit" ? { ...r, state: "yours" as const, min: 0, doing: undefined, recapIs: "writing" as const, reply: "Lisäsin 21 kuittia. Yhdestä puuttuu päivämäärä: rautakaupan **18,90 €**." } : r)),
  (rows) => [{ id: "kopio", title: "Kotisivun varmuuskopio", ws: "kotisivu", min: 0, state: "yours" as const, ask: { text: "Tila loppuu pian. Poistanko yli vuoden vanhat kopiot?", options: ["Poista vanhat", "Jätä kaikki"] }, reply: "Varmuuskopio onnistui, mutta tilaa on enää kahdelle." }, ...rows],
];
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

export type PlaceId = "home" | "spaces" | "shares" | "schedules" | "browser" | "resources" | "search";
export const PLACES: { id: PlaceId; label: string; short: string; href?: string }[] = [
  { id: "home", label: "Etusivu", short: "Etusivu", href: "/workspaces" },
  { id: "spaces", label: "Työtilat", short: "Työtilat", href: "/spaces" },
  { id: "shares", label: "Tuotokset", short: "Tuotokset", href: "/shares" },
  { id: "schedules", label: "Ajastukset", short: "Ajastukset", href: "/schedules" },
  { id: "browser", label: "Palvelimen selain", short: "Selain" },
  { id: "resources", label: "Agentin käytössä", short: "Käytössä", href: "/resources" },
  { id: "search", label: "Haku", short: "Haku" },
];

/** A step of a walk: a test id to press, words for a field, or the next
 * thing that happens by itself. */
export type Step = string | { type: string; into: string } | { event: number };
type Steps = Record<Dir, Step[]>;
const all = (...s: Step[]): Steps => ({ 1: s, 2: s, 3: s, 4: s });
const OWN = "Kyllä, pyydä uusi hinta telineineen.";
const own: Step[] = [{ type: OWN, into: "write-katto" }, "send-katto"];
/** What one comes to the page for, press by press, from the open page.
 * check-view.mjs walks them all and counts. */
export const TASKS: Record<string, { label: string; steps: Steps; ends: string; at?: Moment }> = {
  ask: { label: "Vastaa kysymykseen valitsemalla", ends: '[data-answered="kokous"]', steps: { 1: ["opt-kokous-0"], 2: ["space-yhdistys", "opt-kokous-0"], 3: ["opt-kokous-0"], 4: ["talk-kokous", "opt-kokous-0"] } },
  own: { label: "Lue vastaus ja vastaa omin sanoin", ends: '[data-answered="katto"]', steps: { 1: ["open-katto", ...own], 2: ["space-remontti", ...own], 3: ["space-remontti", "open-katto", ...own], 4: ["talk-katto", ...own] } },
  all: { label: "Lue kaikki kolme odottavaa", ends: '[data-read="3"]', steps: { 1: ["open-kokous", "open-sahko", "open-katto"], 2: ["space-yhdistys", "peek-close", "space-kotitalous", "peek-close", "space-remontti"], 3: ["open-kokous", "next-waiting", "open-sahko", "next-waiting", "open-katto"], 4: ["talk-kokous", "place-spaces", "talk-sahko", "place-spaces", "talk-katto"] } },
  archive: { label: "Arkistoi luettu keskustelu", ends: '[data-archived="sahko"]', steps: { 1: ["archive-sahko"], 2: ["space-kotitalous", "archive-sahko"], 3: ["space-kotitalous", "archive-sahko"], 4: ["space-kotitalous", "archive-sahko"] } },
  start: { label: "Uusi keskustelu hiljaisessa työtilassa", ends: '[data-testid="new-talk"]', steps: { 1: ["start-puutarha"], 2: ["start-puutarha"], 3: ["space-puutarha", "conversation-start"], 4: ["start-puutarha"] } },
  output: { label: "Avaa työtilan tuotos", ends: '[data-out]', steps: { 1: ["place-shares", "out-remontti-0"], 2: ["space-remontti", "out-remontti-0"], 3: ["space-remontti", "out-remontti-0"], 4: ["place-shares", "out-remontti-0"] } },
  page: { label: "Työtilan kaikki asiat", ends: '[data-whole="mökki"]', steps: { 1: ["space-mökki"], 2: ["space-mökki", "whole"], 3: ["space-mökki"], 4: ["space-mökki"] } },
  hide: { label: "Piilota työtila", ends: '[data-hid="mökki"]', steps: { 1: ["space-mökki", "workspace-archive"], 2: ["space-mökki", "whole", "workspace-archive"], 3: ["space-mökki", "workspace-archive"], 4: ["space-mökki", "workspace-archive"] } },
  add: { label: "Lisää työtila", ends: '[data-testid="add-page"]', steps: all("space-new") },
};
const day: Steps = { 1: ["open-kokous"], 2: ["space-yhdistys"], 3: ["space-remontti"], 4: ["space-yhdistys"] };
const answer: Steps = {
  1: ["opt-kokous-0", "open-katto", ...own], 2: ["space-yhdistys", "opt-kokous-0", "peek-close", "space-remontti", ...own],
  3: ["opt-kokous-0", "space-remontti", "open-katto", ...own], 4: ["talk-kokous", "opt-kokous-0", "place-spaces", "talk-katto", ...own],
};
export const WALKS: Record<Moment, Steps> = {
  day, answer, start: TASKS.start.steps,
  busy: { 1: ["space-yhdistys"], 2: ["space-yhdistys"], 3: ["open-kokous"], 4: ["space-yhdistys"] },
  ten: { 1: ["open-teltta", "open-kokous"], 2: ["space-retket", "peek-close", "space-yhdistys"], 3: ["open-teltta", "next-waiting"], 4: ["talk-teltta"] },
  quiet: { 1: ["open-jasenet"], 2: ["space-mökki"], 3: ["space-mökki"], 4: ["space-mökki"] },
  live: { 1: [{ event: 0 }, { event: 1 }, "show-fresh"], 2: [{ event: 0 }, { event: 1 }, "space-kotisivu"], 3: [{ event: 0 }, { event: 1 }, "next-waiting"], 4: [{ event: 0 }, { event: 1 }] },
  three: { ...day, 3: ["space-kotitalous"] }, one: { 1: ["open-sahko"], 2: ["space-kotitalous"], 3: ["open-sahko"], 4: ["space-kotitalous"] }, none: all("space-new", "make-space"),
  w900: day, phone: answer,
};
/** On a phone 3 opens on its list, so its walks first pick a workspace. */
const PHONE3: Partial<Record<Moment, Step[]>> = {
  answer: ["space-yhdistys", "opt-kokous-0", "on-back", "space-remontti", "open-katto", ...own], phone: ["space-yhdistys", "opt-kokous-0", "next-waiting", "open-sahko"],
  busy: ["space-yhdistys", "open-kokous"], ten: ["space-retket", "open-teltta", "next-waiting"], live: [{ event: 0 }, { event: 1 }, "space-kotisivu"], one: ["space-kotitalous", "open-sahko"],
};
export const walkOf = (m: Moment, dir: Dir, phone: boolean): Step[] => (dir === 3 && phone && PHONE3[m]) || WALKS[m][dir];
