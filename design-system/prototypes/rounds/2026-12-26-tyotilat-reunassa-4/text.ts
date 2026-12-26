// Finnish texts and invented content of the round. No real people or places.
export type Dir = 0 | 1 | 2 | 3; // 0 is round 3's Kevyt, a switch for comparison
export const NAMES = ["1 Sivu", "2 Lista", "3 Rajaus"];
export const LINES = [
  "Sivu: Työtilat avaa sivun, jolla näkyy, mitä kussakin työtilassa on kesken.",
  "Lista: Työtilat avaa listan napin viereen. Valitset, ja lista sulkeutuu. Sivu sen takana pysyy.",
  "Rajaus: valittu työtila jää päälle. Vasemmalla näkyvät vain sen keskustelut, kunnes vapautat sen.",
];
export const COMPARE = "Vertailu: viime kierroksen Kevyt. Työtilat ovat luettelona keskustelujen alla.";

export type Moment = "day" | "new" | "look" | "low" | "four" | "one" | "forty" | "none" | "narrow" | "phone";
export const MOMENTS: [Moment, string][] = [["day", "Päivä"], ["new", "Uusi keskustelu"], ["look", "Yksi työtila"], ["low", "Matala"], ["four", "4"], ["forty", "40"], ["one", "1"], ["none", "Ei yhtään"], ["narrow", "Reuna yksin"], ["phone", "Puhelin"]];
export const HINTS: Record<Moment, string> = {
  day: "Viisitoista työtilaa, Työtilat painettu.",
  new: "Aloita keskustelu työtilassa puutarha, jota et ole käyttänyt viikkoihin.",
  look: "Katso, mitä työtilassa yhdistys on meneillään.",
  low: "Ikkunan korkeus 680 px, Työtilat painettu.",
  four: "Neljä työtilaa, Työtilat painettu.",
  forty: "Neljäkymmentä työtilaa. Kirjoita nimen alku.",
  one: "Yksi työtila, Työtilat painettu.",
  none: "Ei vielä yhtään työtilaa. Lisää ensimmäinen.",
  narrow: "Vain reuna näkyy, Työtilat painettu.",
  phone: "Valikossa on rivi jokaiselle paikalle. Paina Työtilat.",
};

const FIFTEEN = ["kotitalous", "yhdistys", "retket", "kotisivu", "puutarha", "kirjanpito", "remontti", "kielikurssi", "valokuvat", "sukututkimus", "mökki", "reseptit", "harrastukset", "polkupyörät", "kirjahylly"];
const MORE = ["autoilu", "kuoro", "lukupiiri", "taloyhtiö", "lemmikit", "musiikki", "sauna", "kesäjuhlat", "leivonta", "neuleet", "säätilastot", "kartat", "elokuvat", "lautapelit", "varasto", "vakuutukset", "matkakirja", "muutto", "marjastus", "kuntosali", "esitelmä", "opinnot", "kuvakirja", "siemenet", "tilastot"];
export const spacesOf = (m: Moment) => (m === "none" ? [] : m === "one" ? FIFTEEN.slice(0, 1) : m === "four" ? FIFTEEN.slice(0, 4) : m === "forty" ? [...FIFTEEN, ...MORE] : FIFTEEN);
export const hiddenOf = (m: Moment) => (m === "none" || m === "one" ? [] : m === "four" ? ["joulu-2024"] : ["joulu-2024", "vanha-kotisivu"]);
export const EMOJI: Record<string, string> = { kotitalous: "🏠", retket: "⛺", puutarha: "🌱", remontti: "🔨", mökki: "🛶", valokuvat: "📷", polkupyörät: "🚲" };

export const MAIN = "sahko";
/** `min`: minutes since the last change. */
export type Row = { id: string; title: string; ws: string; min: number; state: "yours" | "running" | "quiet"; said?: string };
export const ROWS: Row[] = [
  { id: MAIN, title: "Syyskuun sähkölasku", ws: "kotitalous", min: 4, state: "yours" },
  { id: "kokous", title: "Kevätkokouksen esitys", ws: "yhdistys", min: 25, state: "yours" },
  { id: "katto", title: "Vertaa kattotarjoukset", ws: "remontti", min: 70, state: "yours" },
  { id: "vakuutus", title: "Vertaa vakuutustarjoukset", ws: "kotitalous", min: 2, state: "running" },
  { id: "kirje", title: "Kirjoita uutiskirje", ws: "yhdistys", min: 1, state: "running" },
  { id: "kuitit", title: "Lisää lokakuun kuitit", ws: "kirjanpito", min: 6, state: "running" },
  { id: "jasenet", title: "Päivitä jäsenluettelo", ws: "yhdistys", min: 260, state: "quiet" },
  { id: "budjetti", title: "Kesäretken budjetti", ws: "retket", min: 320, state: "quiet" },
  { id: "matkat", title: "Tarkista matkalaskut", ws: "yhdistys", min: 400, state: "quiet" },
  { id: "kuvat", title: "Nimeä retken kuvat", ws: "retket", min: 1500, state: "quiet" },
  { id: "yhteys", title: "Kotisivun yhteystiedot", ws: "kotisivu", min: 1600, state: "quiet" },
  { id: "laituri", title: "Laiturin kunnostus", ws: "mökki", min: 2900, state: "quiet" },
  { id: "aukiolo", title: "Aukioloajat kotisivulle", ws: "kotisivu", min: 3000, state: "quiet" },
  { id: "albumi", title: "Kesän albumi", ws: "valokuvat", min: 4500, state: "quiet" },
];
/** Workspaces with nothing in the lists: when they were last used. */
const REST = ["3 viikkoa sitten", "kuukausi sitten", "2 kuukautta sitten", "elokuussa", "keväällä"];
export const usedOf = (ws: string, rows: Row[]) => {
  const min = Math.min(...rows.filter((r) => r.ws === ws).map((r) => r.min));
  if (min < 60) return `${Math.max(1, min)} min sitten`;
  if (min < 1440) return `${Math.floor(min / 60)} t sitten`;
  if (min < Infinity) return `${Math.floor(min / 1440)} pv sitten`;
  const i = [...FIFTEEN, ...MORE].indexOf(ws);
  return i < 0 ? "uusi" : ws === "puutarha" ? REST[0] : REST[i % REST.length];
};
export const USER = "Lisää syyskuun sähkölasku taulukkoon.";
export const DONE = "Lisäsin syyskuun laskun, **84,20 €**, taulukkoon `sahko-2026.xlsx`.";

export type PlaceId = "home" | "spaces" | "shares" | "schedules" | "browser" | "resources" | "search";
export type Lang = "fi" | "en" | "ja";
/** `short` is always a word of the full name, so the page is recognised. */
export const PLACES: { id: PlaceId; label: string; short: string; en: string; ja: string; href?: string }[] = [
  { id: "home", label: "Etusivu", short: "Etusivu", en: "Home", ja: "ホーム", href: "/workspaces" },
  { id: "spaces", label: "Työtilat", short: "Työtilat", en: "Spaces", ja: "スペース" },
  { id: "shares", label: "Tuotokset", short: "Tuotokset", en: "Outputs", ja: "成果物", href: "/shares" },
  { id: "schedules", label: "Ajastukset", short: "Ajastukset", en: "Schedules", ja: "予定", href: "/schedules" },
  { id: "browser", label: "Palvelimen selain", short: "Selain", en: "Browser", ja: "ブラウザ" },
  { id: "resources", label: "Agentin käytössä", short: "Käytössä", en: "Resources", ja: "接続先", href: "/resources" },
  { id: "search", label: "Haku", short: "Haku", en: "Search", ja: "検索" },
];
export type Item = { id: string; title: string; meta: string };
export const ITEMS: Partial<Record<PlaceId, Item[]>> = {
  shares: [
    { id: "vertailu", title: "Vakuutusten vertailu", meta: "Sivu · kotitalous · 12 min" },
    { id: "ohjelma", title: "Kevätkokouksen ohjelma", meta: "PDF · yhdistys · 40 min" },
    { id: "kulutus", title: "Sähkön kulutus kuukausittain", meta: "Sivu · kotitalous · eilen" },
  ],
  schedules: [
    { id: "aamu", title: "Aamun yhteenveto", meta: "Arkisin 7.00 · kotitalous" },
    { id: "varmuus", title: "Kotisivun varmuuskopio", meta: "Joka päivä 10.00 · kotisivu" },
  ],
  resources: [
    { id: "posti", title: "Sähköposti", meta: "Yhteys · luku ja luonnokset" },
    { id: "laskut", title: "Laskujen luku", meta: "Taito · kaikki työtilat" },
  ],
};

/** A step of a walk: a test id to press, or a word to type in the find field. */
export type Step = string | { type: string };
const door = "place-spaces";
/** What one goes to the workspaces for, press by press. The page plays the
 * moments' own from here, and check-view.mjs walks them all. The start is
 * the conversation, the lists in sight. */
export const TASKS: Record<string, { label: string; steps: Record<Dir, Step[]>; ends: string }> = {
  new: { label: "Uusi keskustelu työtilassa", ends: '[data-testid="new-talk"]', steps: { 0: ["start-puutarha"], 1: [door, "start-puutarha"], 2: [door, "start-puutarha"], 3: [door, "start-puutarha"] } },
  page: { label: "Työtilan sivu", ends: '[data-testid="space-page"]', steps: { 0: ["space-puutarha"], 1: [door, "space-puutarha"], 2: [door, "space-puutarha"], 3: [door, "space-puutarha", "narrow-page"] } },
  look: { label: "Työtilan keskustelut", ends: '[data-seen="yhdistys"]', steps: { 0: ["space-yhdistys"], 1: [door], 2: [door, "space-yhdistys"], 3: [door, "space-yhdistys"] } },
  editor: { label: "Työtilan editori tai pääte", ends: '[data-testid="toggle-editor"][aria-pressed="true"]', steps: { 0: ["space-mökki", "home-conversation-laituri", "toggle-editor"], 1: [door, "space-mökki", "home-conversation-laituri", "toggle-editor"], 2: [door, "space-mökki", "home-conversation-laituri", "toggle-editor"], 3: [door, "space-mökki", "agent-item-laituri", "toggle-editor"] } },
  add: { label: "Lisää työtila", ends: '[data-testid="add-page"]', steps: { 0: ["space-new"], 1: [door, "space-new"], 2: [door, "space-new"], 3: [door, "space-new"] } },
  unhide: { label: "Palauta piilotettu", ends: '[data-back="joulu-2024"]', steps: { 0: ["space-hidden", "restore-joulu-2024"], 1: [door, "space-hidden", "restore-joulu-2024"], 2: [door, "space-hidden", "restore-joulu-2024"], 3: [door, "space-hidden", "restore-joulu-2024"] } },
  refresh: { label: "Päivitä luettelo", ends: '[data-refreshed="1"]', steps: { 0: ["space-refresh"], 1: [door, "space-refresh"], 2: [door, "space-refresh"], 3: [door, "space-refresh"] } },
};
/** The rest of each moment's own walk after its opening. */
const go = (name: string): Record<Dir, Step[]> => ({ 0: [`space-${name}`], 1: [door, `space-${name}`], 2: [door, `space-${name}`], 3: [door, `space-${name}`] });
const first: Record<Dir, Step[]> = { 0: ["space-new", "make-space"], 1: [door, "space-new", "make-space"], 2: [door, "space-new", "make-space"], 3: [door, "space-new", "make-space"] };
const typed: Record<Dir, Step[]> = { 0: [{ type: "ki" }, "space-kirjahylly"], 1: [door, { type: "ki" }, "space-kirjahylly"], 2: [door, { type: "ki" }, "space-kirjahylly"], 3: [door, { type: "ki" }, "space-kirjahylly"] };
export const WALKS: Record<Moment, Record<Dir, Step[]>> = {
  day: go("remontti"), new: TASKS.new.steps, look: TASKS.look.steps, low: go("remontti"), four: go("retket"), forty: typed, one: go("kotitalous"), none: first,
  narrow: { ...go("remontti"), 0: ["rail-all-workspaces", "space-remontti"] }, phone: go("remontti"),
};
/** Steps already taken when a moment opens. */
export const STARTS: Record<Moment, number> = { day: 1, new: 0, look: 0, low: 1, four: 1, forty: 2, one: 1, none: 0, narrow: 1, phone: 0 };
