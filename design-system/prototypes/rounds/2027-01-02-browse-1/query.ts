// What narrows the list, and what a narrowing leaves. One of each at most:
// a time, a workspace, a kind of output, and words. Every direction asks the
// same question of the same rules; only the way to say it differs.
import { stemsOf } from "../../../../web/src/app/switcherModel";
import type { Account, Kind, Output, Talk } from "./data";
import { stem, type Time, times, within, wordsOf } from "./time";

export type What = Kind | "link";
export type Query = { text: string; time?: Time; ws?: string; what?: What };
export const nothing: Query = { text: "" };
export const narrowed = (q: Query) => !!(q.text.trim() || q.time || q.ws || q.what);
export type Part = "text" | "time" | "ws" | "what";
export const without = (q: Query, part: Part): Query => ({ ...q, [part]: part === "text" ? "" : undefined });

export const WHAT: { id: What; name: string; one: string; also: string[] }[] = [
	{ id: "page", name: "Sivut", one: "sivu", also: ["sivu", "sivut", "sivuja", "sivun", "nettisivu", "verkkosivu", "raportti"] },
	{ id: "file", name: "Tiedostot", one: "tiedosto", also: ["tiedosto", "tiedostot", "tiedostoja", "tiedoston", "taulukko", "pdf", "liite"] },
	{ id: "image", name: "Kuvat", one: "kuva", also: ["kuva", "kuvat", "kuvia", "kuvan"] },
	{ id: "link", name: "Linkillä jaetut", one: "jaettu", also: ["jaettu", "jaetut", "julkinen", "julkiset", "linkki", "linkillä"] },
];
export const whatName = (w: What) => WHAT.find((x) => x.id === w)?.name ?? "";

/** A row: a conversation, or one thing that came out of it. */
export type Item = { key: string; t: Talk; o?: Output; at: number; /** Where the words were, when not in the name. */ said?: string };
/** When it was last worked on. Archiving or restoring does not move it. */
const START = Date.now();
export const timeOf = (t: Talk) => t.archivedAt ?? START - t.min * 60_000;

const lower = new WeakMap<object, string>();
const low = (o: object, text: () => string) => {
	let s = lower.get(o);
	if (s === undefined) lower.set(o, (s = text().toLocaleLowerCase("fi")));
	return s;
};
const has = (s: string, terms: string[]) => terms.every((x) => s.includes(x));
const fits = (o: Output, what: What) => (what === "link" ? !!o.link : o.kind === what);
const places = (t: Talk) => [t.said, t.ask, t.reply, t.recap].filter((x): x is string => !!x);

const kept = new Map<string, { a: Account; items: Item[] }>();
/** Newest first. Words are found in the name, in what was said and in the
 * names of what was made, by the product's own search rule. */
export function find(a: Account, q: Query): Item[] {
	const key = `${q.text.trim()}|${q.time?.from}-${q.time?.to}|${q.ws}|${q.what}`;
	const hit = kept.get(key);
	if (hit?.a === a) return hit.items;
	const terms = stemsOf(q.text), items: Item[] = [];
	const spaces = new Map(a.spaces.map((w) => [w.id, w.name]));
	for (const t of a.talks) {
		if (q.ws && t.ws !== q.ws) continue;
		const at = timeOf(t);
		if (!within(q.time, at)) continue;
		const name = low(t, () => `${t.title} ${spaces.get(t.ws)}`);
		const missing = terms.filter((x) => !name.includes(x));
		const place = missing.length ? places(t).find((x) => has(x.toLocaleLowerCase("fi"), missing)) : undefined;
		if (q.what) {
			for (const o of t.outs ?? []) {
				if (!fits(o, q.what)) continue;
				const named = missing.every((x) => low(o, () => o.title).includes(x));
				if (named || place) items.push({ key: `${t.id}/${o.id}`, t, o, at, said: named ? undefined : place });
			}
			continue;
		}
		const made = missing.length && !place ? t.outs?.find((o) => has(low(o, () => o.title), missing)) : undefined;
		if (!missing.length || place || made) items.push({ key: t.id, t, at, said: place ?? made?.title });
	}
	items.sort((x, y) => y.at - x.at);
	if (kept.size > 400) kept.clear();
	kept.set(key, { a, items });
	return items;
}
export const count = (a: Account, q: Query) => find(a, q).length;

/* ---------- What can be picked, with the ways to write it ---------- */
export type Option = { id: string; part: Exclude<Part, "text">; name: string; also: string[]; set: Partial<Query> };
let known: { a: Account["spaces"]; day: number; list: Option[] } | undefined;
export function options(a: Account): Option[] {
	const now = Date.now(), day = Math.floor(now / 86_400_000);
	if (known?.a === a.spaces && known.day === day) return known.list;
	const oldest = Math.min(...a.talks.map(timeOf));
	const list: Option[] = [
		...times(now, oldest).map((t): Option => ({ id: t.key, part: "time", name: t.name, also: t.also ?? [], set: { time: t } })),
		...WHAT.map((w): Option => ({ id: w.id, part: "what", name: w.name, also: w.also, set: { what: w.id } })),
		...a.spaces.map((w): Option => ({ id: w.name, part: "ws", name: w.name, also: [], set: { ws: w.id } })),
	];
	known = { a: a.spaces, day, list };
	return list;
}
export const optionOf = (a: Account, id: string) => options(a).find((o) => o.id === id);

/** What is being written can be one of these: the last words, as a beginning. */
export function offered(a: Account, q: Query, limit = 5): { o: Option; n: number; rest: string; exact: boolean }[] {
	const words = wordsOf(q.text), out: { o: Option; n: number; rest: string; exact: boolean }[] = [];
	for (let len = Math.min(3, words.length); len > 0; len--) {
		const tail = words.slice(-len), rest = words.slice(0, -len).join(" ");
		if (tail.join("").length < 2) continue;
		for (const o of options(a)) {
			if (q[o.part] || out.some((x) => x.o === o)) continue;
			const names = [o.name, ...o.also].map(wordsOf);
			const begins = names.some((n) => n.length >= len && tail.every((w, i) => {
				const x = n[i].toLocaleLowerCase("fi"), y = w.toLocaleLowerCase("fi");
				return i < len - 1 ? stem(x) === stem(y) : x.startsWith(y) || (y.length > 4 && x.startsWith(stem(y)));
			})) || (o.part === "ws" && len === 1 && o.name.split("-").some((x) => x.startsWith(tail[0].toLocaleLowerCase("fi"))));
			if (!begins) continue;
			const n = count(a, { ...q, text: rest, ...o.set });
			if (n) out.push({ o, n, rest, exact: names.some((x) => x.length === len && x.every((w, i) => stem(w) === stem(tail[i]))) });
			if (out.length === limit) return out;
		}
		if (out.length) break;
	}
	return out;
}
/** Before anything is written: what people come for most, and where they have
 * been lately. */
export function first(a: Account, q: Query): { o: Option; n: number; rest: string; exact: boolean }[] {
	const recent = [...a.talks].sort((x, y) => timeOf(y) - timeOf(x)).slice(0, 40);
	const often = new Map<string, number>();
	for (const t of recent) often.set(t.ws, (often.get(t.ws) ?? 0) + 1);
	const ws = [...often].sort((x, y) => y[1] - x[1]).slice(0, 2).map(([id]) => a.spaces.find((w) => w.id === id)?.name ?? "");
	return ["lastWeek", "lastMonth", "page", "file", ...ws].flatMap((id) => {
		const o = optionOf(a, id);
		const n = o && !q[o.part] ? count(a, { ...q, ...o.set }) : 0;
		return o && n ? [{ o, n, rest: q.text, exact: false }] : [];
	});
}

/* ---------- A sentence in one's own words ---------- */
const SMALL = new Set("se ne tuo nuo tämä ja tai joka jonka jotka mikä mitä mitkä missä milloin kun että oli olin on ovat ollut minä mun minun me jossa josta jota jolla agentti agentin teki tein teimme tehtiin tehty tehdyt sain saatiin valmiiksi valmistui etsi näytä hae löydä kaikki kaikkia kaiken asiat asia asiasta jotain jokin joku siitä sitä sen niitä keskustelu keskustelut keskustelun keskustelua viimeksi aiemmin joskus silloin työtila työtilassa työtilasta koskeva koskevat liittyvä liittyvät olla voisitko voitko palauta takaisin muistaakseni ehkä noin puhuttiin puhuimme kirjoitti antoi".split(" "));
export type Understood = { q: Query; /** Words that were looked for and are nowhere with the rest. */ left: string[] };
export function understand(a: Account, text: string): Understood {
	const words = wordsOf(text), q: Query = { text: "" }, rest: string[] = [];
	for (let i = 0; i < words.length; ) {
		let took = 0;
		for (let len = Math.min(4, words.length - i); len > 0 && !took; len--) {
			const part = words.slice(i, i + len);
			for (const o of options(a)) {
				if (q[o.part]) continue;
				if (![o.name, ...o.also].map(wordsOf).some((n) => n.length === len && n.every((w, k) => w.toLocaleLowerCase("fi") === part[k].toLocaleLowerCase("fi") || stem(w) === stem(part[k]) || (o.part === "ws" && w.length > 7 && part[k].toLocaleLowerCase("fi").startsWith(w.slice(0, 7)))))) continue;
				Object.assign(q, o.set);
				took = len;
				break;
			}
		}
		if (!took && !SMALL.has(words[i].toLocaleLowerCase("fi"))) rest.push(words[i]);
		i += took || 1;
	}
	// A word that leaves nothing is set aside, and it is said that it was.
	const left: string[] = [];
	let keep = rest;
	while (keep.length && !count(a, { ...q, text: keep.join(" ") })) {
		const worst = keep.map((w) => ({ w, n: count(a, { ...q, text: w }) })).sort((x, y) => x.n - y.n)[0].w;
		left.push(worst);
		keep = keep.filter((w) => w !== worst);
	}
	return { q: { ...q, text: keep.join(" ") }, left };
}

/* ---------- The way out when nothing fits ---------- */
function apart(x: string, y: string) {
	const row = Array.from({ length: y.length + 1 }, (_, i) => i);
	for (let i = 1; i <= x.length; i++) {
		let before = row[0];
		row[0] = i;
		for (let j = 1; j <= y.length; j++) {
			const was = row[j];
			row[j] = Math.min(row[j] + 1, row[j - 1] + 1, before + Number(x[i - 1] !== y[j - 1]));
			before = was;
		}
	}
	return row[y.length];
}
/** A word of the account's own that is nearly the one written. */
export function near(a: Account, q: Query): { text: string; n: number } | undefined {
	const words = wordsOf(q.text.toLocaleLowerCase("fi"));
	const i = words.findIndex((w) => w.length > 3 && !count(a, { text: w }));
	if (i < 0) return;
	const seen = new Map<string, number>();
	for (const t of a.talks) for (const w of wordsOf(t.title.toLocaleLowerCase("fi"))) {
		// *Kylpyhuoneen* is meant by *kylpyhunoe* too: as long a beginning is enough.
		if (w.length < words[i].length - 2) continue;
		for (const x of new Set([w, w.slice(0, words[i].length)])) seen.set(x, (seen.get(x) ?? 0) + 1);
	}
	const best = [...seen].map(([w, n]) => ({ w, n, d: apart(w, words[i]) })).filter((x) => x.d <= (words[i].length > 5 ? 2 : 1)).sort((x, y) => x.d - y.d || y.n - x.n)[0];
	if (!best) return;
	const text = words.with(i, best.w).join(" "), n = count(a, { ...q, text });
	return n ? { text, n } : undefined;
}
export const waysOut = (a: Account, q: Query) =>
	(["time", "ws", "what", "text"] as const).flatMap((part) => {
		if (part === "text" ? !q.text.trim() : !q[part]) return [];
		const n = count(a, without(q, part));
		return n && narrowed(without(q, part)) ? [{ part, n }] : [];
	});
export const partName = (a: Account, q: Query, part: Part) =>
	part === "text" ? q.text.trim() : part === "time" ? (q.time?.name ?? "") : part === "ws" ? (a.spaces.find((w) => w.id === q.ws)?.name ?? "") : q.what ? whatName(q.what) : "";
