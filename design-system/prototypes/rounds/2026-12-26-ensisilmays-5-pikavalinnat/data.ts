import type { Workspace } from "../../../../web/src/app/snapshot.ts";

// Invented content: one person's twenty workspaces. Five are in ordinary use,
// one of them is where most of the work happens, and one more is hidden.

export type State = "reply" | "question" | "working" | "quiet";
export type Message = { who: "me" | "agent"; text: string };
export type Talk = { id: string; ws: string; title: string; state: State; minutes: number; recap?: string; next?: string; messages: Message[] };
/** `days`: on how many of the last 28 days a conversation was begun or
 * continued there. `last`: days since the latest one. */
export type Use = { days: number; last?: number };
/** `gone`: in the trash, or its folder is not there. Such a one is hidden too. */
export type World = { workspaces: Workspace[]; talks: Talk[]; use: Record<string, Use>; gone?: Record<string, "trash" | "missing">; renamed?: Record<string, string> };

export const idOf = (name: string) => `ws_${name}`;
export const nameOf = (id: string) => id.slice(3);
/** The name a person reads: a display name of their own, or the folder's. */
export const titleOf = (world: World, id: string) => world.renamed?.[id] ?? nameOf(id);

export const space = (name: string, visibility: "visible" | "hidden" = "visible"): Workspace =>
  ({
    workspace_id: idOf(name), name, path: `/home/aino/src/${name}`,
    kind: "directory", visibility, mutation_state: "allowed", presence: "present",
    facts: [{ source: "filesystem", state: "confirmed" }],
  }) as unknown as Workspace;

/** What a start page says the workspace is for. Some have none. */
export const ABOUT: Record<string, string> = {
  kotisivu: "Kotisivun sivut, kuvat ja julkaisu",
  "kotisivu-vanha": "Vanha kotisivu ennen uudistusta",
  talous: "Laskut, budjetti ja vakuutukset",
  pyoraretki: "Reitit, lautat ja varusteet",
  muistiinpanot: "Kaikki, millä ei ole muuta paikkaa",
  puutarha: "Istutukset ja kasvien hoito",
  "taloyhtion-putkiremontti-2026": "Aikataulu, tarjoukset ja kokoukset",
  reseptikirja: "Reseptit ja ostoslistat",
  sukututkimus: "Sukupuu ja lähteet",
  kesamokki: "Mökin remontti ja huolto",
  kirjanpito: "Tositteet ja tilinpäätös",
  valokuvat: "Kuvien järjestely ja albumit",
  kuorolaulu: "Nuotit ja harjoitusaikataulu",
  kielikurssi: "Ranskan sanastot ja tehtävät",
};
/** The order the five were first put in, which then stays. */
export const FIVE = ["kotisivu", "talous", "pyoraretki", "muistiinpanot", "puutarha"].map(idOf);
const FOUR = ["kotisivu", "talous", "pyoraretki", "muistiinpanot"];
const TWENTY = ["kotisivu", "talous", "pyoraretki", "muistiinpanot", "puutarha", "taloyhtion-putkiremontti-2026", "kotisivu-vanha", "reseptikirja", "sukututkimus", "kesamokki", "kirjanpito", "valokuvat", "kuorolaulu", "kielikurssi", "autohuolto", "lukupiiri", "lautapelit", "joululahjat", "varmuuskopiot", "kotiautomaatio"];
const MORE = ["blogi", "blogin-teema", "kirjastohaku", "saaasema", "matkapaivakirja", "kuntosali", "partio", "kokoustila", "laskupohjat", "verkkokauppa", "verkkokauppa-testi", "uutiskirje", "podcast", "tilastot", "karttatyo", "kysely-2026", "esitykset", "ansioluettelo", "vuokrasopimus", "talviurheilu"];

const USE: Record<string, Use> = {
  kotisivu: { days: 19, last: 0 }, talous: { days: 9, last: 0 }, muistiinpanot: { days: 8, last: 1 }, pyoraretki: { days: 6, last: 2 }, puutarha: { days: 4, last: 3 },
  joululahjat: { days: 2, last: 5 }, reseptikirja: { days: 2, last: 9 }, "taloyhtion-putkiremontti-2026": { days: 1, last: 12 }, kesamokki: { days: 0, last: 33 },
  sukututkimus: { days: 0, last: 41 }, kirjanpito: { days: 0, last: 58 }, valokuvat: { days: 0, last: 64 }, kuorolaulu: { days: 0, last: 75 }, "kotisivu-vanha": { days: 0, last: 96 },
  kielikurssi: { days: 0, last: 120 }, autohuolto: { days: 0, last: 134 }, lukupiiri: { days: 0, last: 160 }, lautapelit: { days: 0, last: 171 }, kotiautomaatio: { days: 0, last: 205 },
};
/** Five weeks later: the cycling trip and the garden rest, the pipes are being renewed. */
const LATER: Record<string, Use> = { ...USE, pyoraretki: { days: 0, last: 36 }, puutarha: { days: 1, last: 20 }, "taloyhtion-putkiremontti-2026": { days: 9, last: 0 } };

/** The third day with folders brought from elsewhere. */
const FIRST: Record<string, Use> = { kotisivu: { days: 2, last: 0 }, muistiinpanot: { days: 1, last: 1 } };

const talk = (id: string, ws: string, title: string, state: State, minutes: number, ask: string, answer: string, recap?: string, next?: string): Talk => ({
  id, ws: idOf(ws), title, state, minutes, recap, next,
  messages: [{ who: "me", text: ask }, ...(state === "working" ? [] : [{ who: "agent" as const, text: answer }])],
});
export const TALKS: Talk[] = [
  talk("sahko", "talous", "Sähkölaskut 2026", "reply", 6, "Kokoa tämän vuoden sähkölaskut yhteen taulukkoon.", "Taulukossa ovat nyt tammi–marraskuun laskut. Joulukuun lasku tulee vasta tammikuussa.", "Tammi–marraskuun laskut ovat taulukossa.", "Lisää joulukuun lasku, kun se tulee."),
  talk("yhteys", "kotisivu", "Yhteystiedot-sivu", "reply", 52, "Tee kotisivulle yhteystiedot.", "Sivu on valmis. Siinä ovat osoite, puhelinaika ja lomake.", "Yhteystiedot-sivu on valmis, ja lomake toimii.", "Katso sivu ja kerro, julkaistaanko se."),
  talk("kuvat", "kotisivu", "Kuvien pienennys", "working", 12, "Pienennä kotisivun kuvat, sivu latautuu hitaasti.", ""),
  talk("piparit", "muistiinpanot", "Piparit gluteenittomina", "quiet", 1500, "Muuta piparit gluteenittomiksi.", "Vaihdoin jauhot ja lisäsin psylliumia."),
  talk("fontit", "kotisivu", "Isompi teksti puhelimeen", "quiet", 2900, "Teksti on puhelimessa liian pientä.", "Suurensin tekstin ja tarkistin rivityksen."),
  talk("reitti", "pyoraretki", "Reitti saaristoon", "quiet", 3000, "Suunnittele kolmen päivän pyöräreitti saaristoon kesäkuulle.", "Reitti on valmis, ja lautta-ajat on tarkistettu."),
];

const FILES: Record<string, string[]> = {
  talous: ["sahkolaskut-2026.md", "joulukuu.md", "vakuutukset.md"], kotisivu: ["index.html", "yhteystiedot.html", "kuvat.md"], pyoraretki: ["reitti.md", "pakkauslista.md"],
};
export const filesIn = (id: string) => FILES[nameOf(id)] ?? ["muistio.md"];

export type Size = 1 | 4 | 20 | 40;
export type Time = "now" | "later" | "first";
export const worldOf = (size: Size, time: Time = "now"): World => ({
  workspaces: size === 1 ? [space("muistiinpanot")] : size === 4 ? FOUR.map((n) => space(n)) : [...TWENTY, ...(size === 40 ? MORE : [])].map((n) => space(n)).concat(space("arkisto-2025", "hidden")),
  talks: size === 1 ? TALKS.filter((t) => t.id === "piparit") : TALKS.filter((t) => (time === "now" || t.ws !== idOf("pyoraretki")) && (time !== "first" || t.ws !== idOf("talous"))),
  use: Object.fromEntries(Object.entries({ now: USE, later: LATER, first: FIRST }[time]).map(([n, u]) => [idOf(n), u])),
});

/* ---------- What is read from use ---------- */

const NONE: Use = { days: 0 };
export const useOf = (world: World, id: string) => world.use[id] ?? NONE;
const hidden = (world: World, id: string) => world.workspaces.find((w) => w.workspace_id === id)?.visibility === "hidden";
export const seen = (world: World) => world.workspaces.map((w) => w.workspace_id).filter((id) => !hidden(world, id));
export const byUse = (world: World) => (a: string, b: string) => useOf(world, b).days - useOf(world, a).days || (useOf(world, a).last ?? 1e6) - (useOf(world, b).last ?? 1e6) || nameOf(a).localeCompare(nameOf(b), "fi");
/** Used on three days in four weeks makes a workspace an ordinary one. */
export const ordinary = (world: World) => seen(world).filter((id) => useOf(world, id).days >= 3).sort(byUse(world)).slice(0, 5);
export const lastUsed = ({ last }: Use) =>
  last === undefined ? "ei käytetty" : last === 0 ? "tänään" : last === 1 ? "eilen" : last < 14 ? `${last} pv sitten` : last < 30 ? `${Math.round(last / 7)} vk sitten` : `${Math.round(last / 30)} kk sitten`;

/** Letters without their dots, so "pyörä" finds pyoraretki. */
export const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
export const slug = (s: string) => fold(s.trim()).replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "");
const within = (term: string, name: string) => { let at = 0; for (const c of name) if (c === term[at]) at++; return at === term.length; };

export type Found = { id: string; group: "quick" | "usual" | "other" | "found"; hidden: boolean };
/** The list's rows. Without a term the quick choices come first in the order
 * of their buttons (`first`), then the ordinary ones, then the rest by name.
 * With one the best match comes first, and use settles a tie. */
export function find(world: World, raw: string, { current = "", skip = [], first = [] }: { current?: string; skip?: string[]; first?: string[] } = {}): Found[] {
  const term = fold(raw.trim());
  if (!term) {
    const open = (id: string) => id !== current && !skip.includes(id);
    const quick = first.filter(open), rest = seen(world).filter((id) => open(id) && !quick.includes(id));
    const top = ordinary(world).filter((id) => rest.includes(id));
    const row = (group: Found["group"]) => (id: string) => ({ id, group, hidden: false });
    return [...quick.map(row("quick")), ...top.map(row("usual")), ...rest.filter((id) => !top.includes(id)).sort((a, b) => titleOf(world, a).localeCompare(titleOf(world, b), "fi")).map(row("other"))];
  }
  const score = (id: string) => {
    const name = fold(titleOf(world, id));
    if (name === term) return 0;
    if (name.startsWith(term)) return 1;
    if (hidden(world, id)) return 9;
    if (name.split("-").some((p) => p.startsWith(term))) return 2;
    if (name.includes(term)) return 3;
    if (term.length > 2 && fold(ABOUT[nameOf(id)] ?? "").includes(term)) return 4;
    return term.length > 2 && within(term, name) ? 5 : 9;
  };
  const all = world.workspaces.map((w) => w.workspace_id).filter((id) => !world.gone?.[id]).map((id) => ({ id, s: score(id) })).filter((x) => x.s < 9);
  // A slip of the finger is only looked for when nothing matches as written.
  const near = all.filter((x) => x.s < 5);
  return (near.length ? near : all).sort((a, b) => a.s - b.s || byUse(world)(a.id, b.id)).map(({ id }) => ({ id, group: "found" as const, hidden: hidden(world, id) }));
}
