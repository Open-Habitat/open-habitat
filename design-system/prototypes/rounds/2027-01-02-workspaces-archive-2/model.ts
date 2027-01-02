// The round's moments, what is opened in each, and the way to a conversation.
import { type Account, account, NOVEMBER, SPRING, type Talk, TUESDAY } from "./data";
import { at as time, daysOf, FEW, monthOf, monthsOf, type Period, periods, weeksAndRest, yearOf } from "./time";

export const cases = {
	open: "Arkisto avattu",
	closed: "Arkisto kiinni",
	tuesday: "Löytyi: viime tiistai",
	november: "Löytyi: marraskuu",
	spring: "Löytyi: kevät 2025",
	back: "Takaisin keskustelusta",
	young: "Kolmen viikon tili",
	find: "Haku, muutama osuma",
	findmany: "Haku, paljon osumia",
	own: "Yhden työtilan arkisto, iso",
	own12: "Yhden työtilan arkisto, 12",
	gap: "Osa jäi lukematta",
};
export type At = keyof typeof cases;
export const about: Record<At, string> = {
	open: "Noin 2 400 keskustelua kahdelta ja puolelta vuodelta. Tänään on tiistai 5.1.2027.",
	closed: "Sivu, ennen kuin arkisto avataan.",
	tuesday: `Etsitty: ${TUESDAY}, 29.12.`,
	november: `Etsitty: ${NOVEMBER}, 18.11.`,
	spring: `Etsitty: ${SPRING}, 15.4.2025.`,
	back: "Marraskuun keskustelu on luettu, ja palataan. Sama kohta, sama rivi.",
	young: "30 keskustelua. Vuosia ei ole, joten niitä ei näytetä.",
	find: "Haku sanalla takuu. Osumat ovat samoissa jaksoissa.",
	findmany: "Haku sanalla kuitit.",
	own: "Kirjanpidon oma arkisto, noin 450 keskustelua.",
	own12: "Mökin oma arkisto. Näin lyhyt näkyy suoraan.",
	gap: "Osa huhtikuusta 2025 ei auennut.",
};
/** `now`: the archive as it was in the first round. */
export type Options = { v: number; now: boolean; at: At; w: number; theme: string };
export type Opened = Record<string, boolean>;
export type Scene = Options & {
	data: Account;
	opened: Opened;
	find: string | null;
	hint: string;
	/** The page's scroll and the row that was pressed, for the way back. */
	back?: { top: number; row: string; path: string };
};
const named = (a: Account, name: string) => a.spaces.find((w) => w.name === name)?.id ?? "";
const titled = (a: Account, title: string) => a.talks.find((t) => t.title === title && t.state === "old");
export const archived = (a: Account, ws?: string) => a.talks.filter((t) => t.state === "old" && (!ws || t.ws === ws)).sort((x, y) => time(y) - time(x));
export const targets = { tuesday: TUESDAY, november: NOVEMBER, spring: SPRING };

/** Where a conversation is in each direction: what has to be opened, as
 * [what is remembered, the control that does it]. */
export function wayTo(v: number, a: Account, t: Talk, id = "archive"): [string, string][] {
	const list = archived(a), now = Date.now();
	const has = (p: Period) => p.items.includes(t);
	const fold = (key: string): [string, string] => [key, `fold-${key}`];
	const { weeks, rest, before } = weeksAndRest(list, now);
	if (v === 2) {
		const p = [...weeks, ...monthsOf(rest, now, before)].find(has);
		return p ? [[`at:${id}:${p.key}`, `bar-${p.key}`]] : [];
	}
	if (v === 3) {
		const week = weeks.find(has);
		if (week?.key === "thisWeek") return [];
		const day = week && daysOf(week).find(has);
		const key = day?.key ?? `m${yearOf({ items: [t] } as Period)}-${monthOf({ items: [t] } as Period)}`;
		return [[`cal:${id}:${key}`, `cal-${key}`]];
	}
	const way: [string, string][] = [];
	let level: Period[] = periods(list, now), last: Period | undefined;
	for (let p = level.find(has); p; p = level.find(has)) {
		way.push(fold(`${id}:${p.key}`));
		last = p;
		level = v === 1 || p.kind === "year" ? p.parts : [];
	}
	if (v === 4 && last && last.items.length > FEW) way.push(fold(`${id}:${last.key}:${t.ws}`));
	return way;
}
function openedAt(o: Options, a: Account): Opened {
	if (o.at === "closed") return {};
	const keys = ["archive", "own:archive"];
	const title = o.at === "back" ? NOVEMBER : o.at === "gap" ? SPRING : targets[o.at as keyof typeof targets];
	const t = title && titled(a, title);
	if (t && !o.now) keys.push(...wayTo(o.v, a, t).map(([key]) => key));
	return Object.fromEntries(keys.map((k) => [k, true]));
}
export function start(o: Options): Scene {
	const data = account(o.at === "young" ? "small" : "large", o.at === "gap");
	return { ...o, data, opened: openedAt(o, data), find: o.at === "find" ? "takuu" : o.at === "findmany" ? "kuitit" : null, hint: "" };
}
export const startPath = (s: Scene) =>
	s.at === "own" || s.at === "own12" ? `/workspaces/${named(s.data, s.at === "own" ? "kirjanpito" : "mökki")}` : "/workspaces";

export type Act = {
	s: Scene;
	set: (patch: Partial<Scene>) => void;
	/** `first`: how it stands before anyone has touched it. */
	toggle: (key: string, first?: boolean) => void;
	isOpen: (key: string, first?: boolean) => boolean;
	/** Opens one of its kind and closes the others; again closes it. */
	one: (prefix: string, key: string, stay?: boolean) => void;
	hint: () => void;
};
export const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, "fi");
/** The question first, then the newest: today's order. */
export const waits = (a: Account, ws?: string) =>
	a.talks
		.filter((t) => t.state === "yours" && (!ws || t.ws === ws))
		.sort((x, y) => Number(!!y.ask) - Number(!!x.ask) || x.min - y.min);
export const inWs = (a: Account, ws: string, ...states: Talk["state"][]) =>
	a.talks.filter((t) => t.ws === ws && states.includes(t.state)).sort((x, y) => time(y) - time(x) || x.min - y.min);
export const talkHref = (t: Talk) => `/workspaces/${t.ws}?conversation=${t.id}`;
