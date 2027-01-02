// The round's moments and what each direction remembers as opened.
import { type Account, account, type Talk } from "./data";

export const cases = {
	large: "Iso tili, mitään ei ole avattu",
	small: "Pieni tili",
	some: "Monta avattu",
	later: "Takaisin myöhemmin",
	broken: "Jotain on rikki",
	find: "Haku auki",
	own: "Työtilan oma sivu",
	ownopen: "Työtilan sivu, osia avattu",
};
export type At = keyof typeof cases;
export const about: Record<At, string> = {
	large: "20 työtilaa, 10 odottaa, noin 400 arkistossa.",
	small: "Kaksi työtilaa, mikään ei odota.",
	some: "Sama tili, kun ihminen on avannut useita.",
	later: "Seuraavana päivänä. Auki on se, mikä jäi auki. Odottavia on tullut lisää.",
	broken: "Yksi keskustelu pysähtyi virheeseen ja arkistosta puuttuu osa.",
	find: "Etsitään vanhaa keskustelua sanalla.",
	own: "Yhdistyksen työtila: kaksi odottaa, yksi on käynnissä.",
	ownopen: "Sama sivu, kun siitä on avattu osia.",
};
export type Options = { v: number; now: boolean; at: At; w: number; theme: string };

/** What is open, by direction. In the product this stays in the browser, as
 * Hiljaiset's fold does; here it lasts until the moment is chosen again. */
export type Opened = Record<string, true>;
export type Scene = Options & {
	data: Account;
	opened: Opened;
	find: string | null;
	hint: string;
	/** The page's scroll and the row that was pressed, for the way back. */
	back?: { top: number; line: string };
};
export const YHDISTYS = "yhdistys";
const named = (a: Account, name: string) => a.spaces.find((w) => w.name === name)?.id ?? "";
const titled = (a: Account, title: string) => a.talks.find((t) => t.title.startsWith(title))?.id ?? "";

function openedAt(o: Options, a: Account): Opened {
	const keys: string[] = [];
	const { v, at } = o;
	if (at === "small" && v === 1) keys.push("spaces");
	if (at === "some") {
		if (v === 1) keys.push("waits", "spaces", "archive", "archive:thisWeek");
		if (v === 2) keys.push(`one:${named(a, "kirjanpito")}`, `old:${named(a, "kirjanpito")}`);
		if (v === 3)
			keys.push(`peek:${titled(a, "Kevätkokouksen")}`, `peek:${titled(a, "Vertaa kolmea")}`, "rest", "archive", "archive:lastWeek");
	}
	if (at === "later") {
		if (v === 1) keys.push("spaces");
		if (v === 2) keys.push(`one:${named(a, "taloyhtiö")}`);
		if (v === 3) keys.push(`peek:${titled(a, "Vertaa kolmea")}`);
	}
	if (at === "ownopen") {
		if (v === 1) keys.push("own:waits", "own:open", "own:goals");
		if (v === 2) keys.push("owntile:archive");
		if (v === 3) keys.push(`peek:${titled(a, "Kevätkokouksen")}`, "own:goals");
	}
	return Object.fromEntries(keys.map((k) => [k, true]));
}
export function start(o: Options): Scene {
	const data = account(o.at === "small" ? "small" : "large", { broken: o.at === "broken", later: o.at === "later" });
	return { ...o, data, opened: openedAt(o, data), find: o.at === "find" ? "pakettiauto" : null, hint: "" };
}
export const startPath = (s: Scene) =>
	s.at === "own" || s.at === "ownopen" ? `/workspaces/${named(s.data, YHDISTYS)}` : "/workspaces";

export type Act = {
	s: Scene;
	set: (patch: Partial<Scene>) => void;
	toggle: (key: string) => void;
	isOpen: (key: string) => boolean;
	hint: () => void;
};
export const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, "fi");
/** The question first, then the newest: today's order. */
export const waits = (a: Account, ws?: string) =>
	a.talks
		.filter((t) => t.state === "yours" && (!ws || t.ws === ws))
		.sort((x, y) => Number(!!y.broken) - Number(!!x.broken) || Number(!!y.ask) - Number(!!x.ask) || x.min - y.min);
export const inWs = (a: Account, ws: string, ...states: Talk["state"][]) =>
	a.talks.filter((t) => t.ws === ws && states.includes(t.state)).sort((x, y) => (y.archivedAt ?? 0) - (x.archivedAt ?? 0) || x.min - y.min);
export const talkHref = (t: Talk) => `/workspaces/${t.ws}?conversation=${t.id}`;
