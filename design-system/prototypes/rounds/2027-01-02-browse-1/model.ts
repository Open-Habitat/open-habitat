// The round's moments, and the way to each of the five things looked for.
import { type Account, account, CAMPAIGN_PAGE, KAYAKS, PIER, SPRING, type Talk, TUESDAY } from "./data";
import { nothing, optionOf, type Query, timeOf, understand } from "./query";
import { inside, periods } from "./time";

export const cases = {
	start: "Mitään ei ole valittu",
	word: "1 Sana: takuu",
	week: "2 Viime viikolla valmistunut",
	matter: "3 Yksi asia kaikista työtiloista",
	page: "4 Se sivu syksyltä",
	restore: "5 Vanha takaisin",
	back: "Takaisin keskustelusta",
	none: "Ei osumia",
	young: "Kolmen viikon tili",
	own: "Yhden työtilan keskustelut",
	spaces: "Työtilat-sivu",
};
export type At = keyof typeof cases;
export const about: Record<At, string> = {
	start: "Noin 2 400 keskustelua kahdelta ja puolelta vuodelta. Tänään on tiistai 5.1.2027.",
	word: `Haussa ${SPRING}, 15.4.2025.`,
	week: `Haussa ${TUESDAY}, 29.12.`,
	matter: "Kaikki, missä puhuttiin pakettiautosta. Yhden otsikko on vain Kumpi näistä.",
	page: `Haussa agentin tekemä sivu ${CAMPAIGN_PAGE}, 14.10. Keskustelun otsikko on Tee tästä sivu.`,
	restore: `Haussa mökin keskustelu ${PIER}, 14.7.2025. Se palautetaan.`,
	back: "Keskustelu on luettu, ja palataan. Sama rajaus, sama kohta, sama rivi.",
	none: "Sana on kirjoitettu väärin ja aika on väärä.",
	young: "Noin 30 keskustelua.",
	own: "Kirjanpidon työtilasta.",
	spaces: "Mitä Arkistosta jää jäljelle.",
};
/** `now`: the product as it is today. */
export type Options = { v: number; now: boolean; at: At; w: number; theme: string };
export type Scene = Options & {
	data: Account;
	q: Query;
	/** Kysymys keeps the sentence as it was written. */
	asked: string;
	/** Rows drawn so far. A new narrowing starts from the top. */
	drawn: number;
	opened: Record<string, boolean>;
	hint: string;
	back?: { top: number; row: string; path: string };
	/** Today's own places. */
	today?: "search";
};
export const DRAWN = 60;
export const TEXT = { word: "takuu", matter: "pakettiauto", page: "sivu syksyltä", week: "viime viikolla", restore: "mökki" } as const;
export const RESTORE_WORD = "mökki";
const named = (a: Account, name: string) => a.spaces.find((w) => w.name === name)?.id ?? "";
const pick = (a: Account, ...ids: string[]): Query => Object.assign({}, nothing, ...ids.map((id) => optionOf(a, id)?.set));

/** The narrowing each of them ends in, in this direction. */
function queryAt(o: Options, a: Account): Query {
	if (o.v === 4) return understand(a, ASKED[o.at] ?? "").q;
	const at = o.at === "back" ? "page" : o.at;
	if (at === "word" || at === "matter") return { text: TEXT[at] };
	if (at === "none") return { ...pick(a, "lastWeek"), text: "kylpyhunoe" };
	if (at === "week") return pick(a, "lastWeek");
	if (at === "restore") return o.v === 2 ? nothing : o.v === 3 ? { text: RESTORE_WORD } : pick(a, "mökki");
	if (at === "own") return pick(a, "kirjanpito");
	if (at !== "page") return nothing;
	if (o.v === 1) return pick(a, "page", "s2026-syksy");
	return pick(a, "page", "m2026-9");
}
const ASKED: Partial<Record<At, string>> = { word: "takuu", matter: "pakettiauto", week: "viime viikolla", page: "sivu syksyltä", back: "sivu syksyltä", restore: "mökki", none: "kylpyhunoe viime viikolla", own: "kirjanpito" };
export function start(o: Options): Scene {
	const data = account(o.at === "young" ? "small" : "large");
	return { ...o, data, q: queryAt(o, data), asked: ASKED[o.at] ?? "", drawn: o.at === "back" || o.at === "page" ? 400 : DRAWN, opened: {}, hint: "", today: o.now && ["word", "matter", "none"].includes(o.at) ? "search" : undefined };
}
export const HOME = ["/find", "/workspaces", "/all", "/find"];
export const homeOf = (s: Pick<Scene, "v" | "now">) => (s.now ? "/workspaces" : HOME[s.v - 1]);
export function startPath(s: Scene) {
	if (s.now) return ["page", "back"].includes(s.at) ? "/shares" : "/workspaces";
	if (s.at === "spaces") return "/workspaces";
	if (s.v === 2 && (s.at === "own" || s.at === "restore")) return `/workspaces/${named(s.data, s.at === "own" ? "kirjanpito" : "mökki")}`;
	return homeOf(s);
}
export const target: Partial<Record<At, string>> = { word: SPRING, week: TUESDAY, matter: KAYAKS, page: CAMPAIGN_PAGE, back: CAMPAIGN_PAGE, restore: PIER };

/* ---------- The way a person goes, step by step ---------- */
/** `over`: the whole list was read, and it was not there. */
export type Step = { press: string; over?: boolean } | { type: string } | { key: string };
const row = (at: At): Step => ({ press: `line-${target[at]}` });
/** The person remembers autumn, not the month: where only months are offered,
 * November is tried first. `phone`: the narrow column is folded behind its three names. */
export function wayTo(v: number, at: At, a: Account, phone = false): Step[] {
	const field: Step = { press: "field" }, sug = (id: string): Step => ({ press: `sug-${id}` }), facet = (part: string, id: string): Step[] => [...(phone ? [{ press: `open-${part}` }] : []), { press: `facet-${id}` }];
	const end: Step[] = at === "restore" ? [row(at), { press: "archived-foot-restore" }] : [row(at)];
	if (v === 4) return [field, { type: TEXT[at as keyof typeof TEXT] }, ...end];
	if (v === 1)
		return {
			word: [field, { type: "takuu" }, ...end], matter: [field, { type: "pakettiauto" }, ...end], week: [field, sug("lastWeek"), ...end],
			page: [field, sug("page"), { type: "syksy" }, sug("s2026-syksy"), ...end], restore: [field, { type: RESTORE_WORD }, ...end],
		}[at as keyof typeof TEXT];
	if (v === 3)
		return {
			word: [field, { type: "takuu" }, ...end], matter: [field, { type: "pakettiauto" }, ...end], week: [...facet("time", "lastWeek"), ...end],
			page: [...facet("what", "page"), ...facet("time", "m2026-10"), ...(phone ? [{ press: "piece-time", over: true }, ...facet("time", "m2026-9")] : [{ press: "facet-m2026-9", over: true }]), ...end], restore: [field, { type: RESTORE_WORD }, ...end],
		}[at as keyof typeof TEXT];
	// Rivit: the week inside October is pressed as its own heading, when there is one.
	const items = a.talks.flatMap((t) => (t.outs ?? []).filter((o) => o.kind === "page").map((o) => ({ at: timeOf(t), o })));
	const month = periods(items, Date.now()).find((p) => p.key === "m2026-9");
	const week = month && inside(month, month.items).find((p) => p.items.some((x) => x.o.title === CAMPAIGN_PAGE));
	return {
		word: [{ press: "find-open" }, { type: "takuu" }, ...end], matter: [{ press: "find-open" }, { type: "pakettiauto" }, ...end], week: [{ press: "zoom-lastWeek" }, ...end],
		page: [{ press: "only-page" }, { press: "zoom-m2026-10" }, { press: "piece-time", over: true }, { press: "zoom-m2026-9" }, ...(week ? [{ press: `zoom-${week.key}` }] : []), ...end], restore: [{ press: "fold-spaces" }, { press: "space-mökki" }, ...end],
	}[at as keyof typeof TEXT];
}

export type Act = {
	s: Scene;
	set: (patch: Partial<Scene>) => void;
	/** A new narrowing: the list starts from its top. */
	ask: (q: Query, asked?: string) => void;
	toggle: (key: string) => void;
	isOpen: (key: string) => boolean;
	go: (path: string) => void;
	hint: () => void;
};
export const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, "fi");
/** The question first, then the newest: today's order. */
export const waits = (a: Account, ws?: string) => a.talks.filter((t) => t.state === "yours" && (!ws || t.ws === ws)).sort((x, y) => Number(!!y.ask) - Number(!!x.ask) || x.min - y.min);
export const inWs = (a: Account, ws: string, ...states: Talk["state"][]) => a.talks.filter((t) => t.ws === ws && states.includes(t.state)).sort((x, y) => timeOf(y) - timeOf(x));
export const talkHref = (t: Talk, out?: string) => `/workspaces/${t.ws}?conversation=${t.id}${out ? `&out=${out}` : ""}`;
