// The one story every scene reads: Aino shares a price list, Matti and
// others receive it, Kaisa administers the server. Pure data and reducers;
// what one persona does is what the others then see. All names are invented.

export type VersionId = "v1" | "v2";
export type Level = "own" | "named" | "server";
export type Answer = { kind: "ok" | "changes"; at: string; text?: string; sent?: boolean };
export type Grant = { s: string; opened?: string; answer?: Answer };
export type Ended = { why: "withdrawn" | "moved" | "admin"; at: string };
export type Share = { level: Level; grants: Grant[]; until?: string; opened: number; ended?: Ended };
export type World = { v1: Share; v2?: Share; paused: boolean; dismissed: string[]; adminEnded: string[] };

export const TITLE = "Kevätmalliston hinnasto";
export const VERSION: Record<VersionId, string> = { v1: "17.12. klo 10.42", v2: "18.12. klo 9.15" };
export const DAY: Record<VersionId, string> = { v1: "17.12.", v2: "18.12." };
export const NOW = "18.12. klo 9.30";
export const TODAY = "18.12.";
export const SERVER_USERS = 38;

export type Person = { s: string; name: string; login: string };
export const PEOPLE: Person[] = [
  ["aino", "Aino Lehto", "alehto"],
  ["anni", "Anni Hiltunen", "ahiltunen"],
  ["antti", "Antti Laine", "alaine"],
  ["elina", "Elina Koskinen", "ekoskinen"],
  ["jussi", "Jussi Niemi", "jniemi"],
  ["kaisa", "Kaisa Rantanen", "krantanen"],
  ["leena", "Leena Mäkinen", "lmakinen"],
  ["mattik", "Matti Kokko", "mkokko"],
  ["matti", "Matti Korhonen", "mkorhonen"],
  ["olli", "Olli Salminen", "osalminen"],
  ["riikka", "Riikka Lindholm", "rlindholm"],
  ["sanna", "Sanna Virtanen", "svirtanen"],
].map(([s, name, login]) => ({ s, name, login }));
export const DIRECTORY = PEOPLE.filter((p) => p.s !== "aino");
export const person = (s: string) => PEOPLE.find((p) => p.s === s)!;
export const first = (s: string) => person(s).name.split(" ")[0];
/** The people of Aino's conversation, for the prefill. */
export const IN_CONVERSATION = ["matti", "sanna"];

export const EXPIRY = [
  { id: "none", label: "Ei pääty" },
  { id: "7", label: "7 pv", day: "25.12." },
  { id: "30", label: "30 pv", day: "17.1." },
  { id: "90", label: "90 pv", day: "18.3." },
] as const;

const private_ = (): Share => ({ level: "own", grants: [], opened: 0 });
const quote = "Laukun hinta on vielä vanha: pitäisi olla 89 €, ei 79 €.";
const answers = (): Share => ({
  level: "named",
  opened: 0,
  grants: [
    { s: "jussi", opened: "17.12. klo 11.02", answer: { kind: "ok", at: "17.12. klo 11.05" } },
    { s: "sanna", opened: "17.12. klo 11.10", answer: { kind: "changes", at: "17.12. klo 11.20", text: quote } },
    { s: "leena", opened: "17.12. klo 10.58" },
    { s: "matti" },
  ],
});
const settled = (): Share => {
  const s = answers();
  s.grants[1].answer!.sent = true;
  s.grants[3] = { s: "matti", opened: "17.12. klo 13.02", answer: { kind: "ok", at: "17.12. klo 13.06", text: "Hyvä, viedään myyntiin." } };
  return s;
};
const base = { paused: false, dismissed: [], adminEnded: [] };

/** Moves the people to the new copy and ends the old one, in one step.
 * Receipts and answers stay with the copy they were about. */
export function moveShare(w: World): World {
  const { level, grants, until } = w.v1;
  return {
    ...w,
    v1: { ...w.v1, ended: { why: "moved", at: NOW } },
    v2: { level, until, opened: 0, grants: level === "named" ? grants.map(({ s }) => ({ s })) : [] },
  };
}

export const WORLDS: { id: string; label: string; make: () => World }[] = [
  { id: "ennen", label: "Ennen jakoa", make: () => ({ ...base, v1: private_() }) },
  { id: "vastaukset", label: "Jaettu, vastauksia", make: () => ({ ...base, v1: answers() }) },
  { id: "uusi", label: "Uusi versio valmis", make: () => ({ ...base, v1: settled(), v2: private_() }) },
  { id: "paivitetty", label: "Jako päivitetty", make: () => moveShare({ ...base, v1: settled(), v2: private_() }) },
  {
    id: "kaikille",
    label: "Kaikille, päättyy",
    make: () => ({
      ...base,
      v1: { level: "server", until: "17.1.", opened: 7, grants: [{ s: "sanna", opened: "17.12. klo 11.10", answer: { kind: "ok", at: "17.12. klo 11.20" } }] },
    }),
  },
  { id: "peruttu", label: "Jako peruttu", make: () => ({ ...base, v1: { ...answers(), ended: { why: "withdrawn", at: NOW } } }) },
  { id: "tauolla", label: "Palvelin tauolla", make: () => ({ ...base, paused: true, v1: answers() }) },
];

export const live = (s?: Share) => !!s && s.level !== "own" && !s.ended;
export const has = (s: Share | undefined, who: string) => live(s) && (s!.level === "server" || s!.grants.some((g) => g.s === who));
/** The person was a recipient of a share that has since ended. */
export const had = (s: Share | undefined, who: string) => !!s?.ended && (s.level === "server" || s.grants.some((g) => g.s === who));

function touch(sh: Share, s: string, f: (g: Grant) => Grant): Share {
  const known = sh.grants.some((g) => g.s === s);
  return { ...sh, grants: known ? sh.grants.map((g) => (g.s === s ? f(g) : g)) : [...sh.grants, f({ s })] };
}
/** The first successful open only; opening again changes nothing. */
export function recordOpen(sh: Share, s: string): Share {
  if (sh.grants.find((g) => g.s === s)?.opened) return sh;
  return { ...touch(sh, s, (g) => ({ ...g, opened: NOW })), opened: sh.opened + 1 };
}
export const recordAnswer = (sh: Share, s: string, answer: Answer) => touch(sh, s, (g) => ({ ...g, answer }));

export function counts(sh: Share) {
  const ok = sh.grants.filter((g) => g.answer?.kind === "ok").length;
  const changes = sh.grants.filter((g) => g.answer?.kind === "changes").length;
  const opened = sh.level === "server" ? sh.opened : sh.grants.filter((g) => g.opened).length;
  return { ok, changes, opened, total: sh.level === "server" ? SERVER_USERS : sh.grants.length };
}
/** The owner's one line: what needs attention first, then who has opened. */
export function summary(sh: Share): string {
  const c = counts(sh);
  return [
    c.changes ? `${c.changes} pyytää muutoksia` : "",
    c.ok ? `${c.ok} hyväksyi` : "",
    sh.level === "server" ? `${c.opened} on avannut` : `${c.opened}/${c.total} on avannut`,
  ].filter(Boolean).join(" · ");
}
export const endedText = (e: Ended) =>
  e.why === "moved" ? "Korvattu uudella versiolla: tämä ei enää aukea muille"
  : e.why === "admin" ? `Ylläpitäjä lopetti jaon ${e.at}`
  : `Peruit jaon ${e.at}`;
