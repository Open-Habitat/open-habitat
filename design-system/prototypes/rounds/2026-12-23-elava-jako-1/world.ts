// One story for every scene: Aino's agent makes a price list, Aino shares it
// with Matti and Sanna, and the agent then makes new versions of it. Pure
// data and reducers; the direction (d) decides what a new version does to
// the share. All names are invented.

export type V = 1 | 2 | 3 | 4;
export const TITLE = "Kevätmalliston hinnasto";
/** When the agent made each version, and when Aino acts after it. */
export const MADE: Record<V, string> = { 1: "13.02", 2: "14.20", 3: "14.42", 4: "15.06" };
const ACT: Record<V, string> = { 1: "13.05", 2: "14.25", 3: "14.46", 4: "15.10" };
/** The agent's one line on what is new; the recipient sees it too. */
export const CHANGE: Partial<Record<V, string>> = {
  2: "Laukun hinta 79 € → 89 €",
  3: "Tuotekoodit lisätty",
  4: "Sadetakki takaisin listalle",
};

export type Person = { subject: string; display_name: string; login: string };
export const PEOPLE: Person[] = [
  ["anni", "Anni Hiltunen", "ahiltunen"],
  ["antti", "Antti Laine", "alaine"],
  ["elina", "Elina Koskinen", "ekoskinen"],
  ["jussi", "Jussi Niemi", "jniemi"],
  ["leena", "Leena Mäkinen", "lmakinen"],
  ["mattik", "Matti Kokko", "mkokko"],
  ["matti", "Matti Korhonen", "mkorhonen"],
  ["olli", "Olli Salminen", "osalminen"],
  ["riikka", "Riikka Lindholm", "rlindholm"],
  ["sanna", "Sanna Virtanen", "svirtanen"],
].map(([subject, display_name, login]) => ({ subject, display_name, login }));

/** What the host told the agent when it offered a version. */
export type Told = { kind: "updated" | "held" | "proposed"; people: number; live: V };
export type World = {
  /** 0 follows always, 1 updates and the owner can go back, 2 proposes. */
  d: number;
  /** The newest version the agent has made. */
  n: V;
  people: string[];
  /** The version the recipients see; null while not shared. */
  live: V | null;
  /** When what they see last changed, and whether it was a step back. */
  at: string;
  back: boolean;
  /** Direction 2: the owner went back, so new versions wait. */
  held: boolean;
  /** When each version reached the recipients, and which were taken back. */
  out: Partial<Record<V, string>>;
  pulled: V[];
  told: Partial<Record<V, Told>>;
  /** The version the public link serves. */
  pub: V | null;
  ended?: { why: "withdrawn" | "deleted"; at: string };
  /** The last version Matti opened, and whether he was ever a recipient. */
  seen: V | null;
  had: boolean;
};

export const now = (w: World) => ACT[w.n];
const start = (d: number): World => ({ d, n: 1, people: [], live: null, at: "", back: false, held: false, out: {}, pulled: [], told: {}, pub: null, seen: null, had: false });

function show(w: World, v: V, at: string): World {
  const newer = (Object.keys(w.out).map(Number) as V[]).filter((x) => x > v);
  return { ...w, live: v, at, back: !!w.live && v < w.live, out: { ...w.out, [v]: w.out[v] ?? at }, pulled: [...new Set([...w.pulled, ...newer])].filter((x) => x !== v) };
}

/** Saves the people. A new share starts from the newest version. */
export function share(w: World, people: string[]): World {
  if (!people.length) return end(w, "withdrawn");
  const had = w.had || people.includes("matti");
  if (w.live) return { ...w, people, had };
  return show({ ...w, people, had, ended: undefined, held: false, out: {}, pulled: [] }, w.n, now(w));
}
export const end = (w: World, why: "withdrawn" | "deleted"): World =>
  w.live || why === "deleted" ? { ...w, live: null, pub: why === "deleted" ? null : w.pub, ended: { why, at: now(w) } } : w;

/** The agent offers a new version of the same output. */
export function arrive(w: World): World {
  if (w.n === 4 || w.ended?.why === "deleted") return w;
  const n = (w.n + 1) as V;
  const next = { ...w, n };
  if (!w.live) return next;
  const kind = w.d === 2 ? "proposed" : w.held ? "held" : "updated";
  const told = { ...w.told, [n]: { kind, people: w.people.length, live: w.live } as Told };
  return kind === "updated" ? { ...show(next, n, MADE[n]), told } : { ...next, told };
}
/** The owner's own press: publish, go back, or resume from the newest. */
export const put = (w: World, v: V): World => ({ ...show(w, v, now(w)), held: w.d === 1 && v !== w.n });

/** The version a step back would show: the latest one that was out. */
export const previous = (w: World): V | undefined =>
  (Object.keys(w.out).map(Number) as V[]).filter((v) => w.live && v < w.live && !w.pulled.includes(v)).sort((a, b) => b - a)[0];
/** What Matti may still open besides the current one, newest first. */
export const earlier = (w: World): V[] =>
  (Object.keys(w.out).map(Number) as V[]).filter((v) => w.live && v < w.live && !w.pulled.includes(v)).sort((a, b) => b - a);

const seenFirst = (w: World): World => ({ ...w, seen: 1 });
const both = ["matti", "sanna"];
const shared = (d: number) => seenFirst(share(start(d), both));
const second = (d: number) => {
  const w = arrive(shared(d));
  return d === 2 ? put(w, 2) : w;
};
export const WORLDS: { id: string; label: string; make: (d: number) => World }[] = [
  { id: "ennen", label: "Ennen jakoa", make: start },
  { id: "jaettu", label: "Juuri jaettu", make: (d) => share(start(d), both) },
  { id: "uusi", label: "Agentti teki uuden version", make: (d) => arrive(shared(d)) },
  { id: "virhe", label: "Uudessa versiossa virhe", make: (d) => arrive(second(d)) },
  { id: "linkki", label: "Myös julkinen linkki", make: (d) => arrive({ ...shared(d), pub: 1 }) },
  { id: "poistettu", label: "Tuotos poistettu", make: (d) => end(second(d), "deleted") },
  { id: "lopetettu", label: "Jako lopetettu", make: (d) => end(second(d), "withdrawn") },
];
