// Time as a person says it: near in fine steps, distant in coarse ones. The
// same names are written, pressed and read as headings in every direction.
import { stemsOf } from "../../../../web/src/app/switcherModel";

const DAY = 86_400_000;
const MONTH = ["tammikuu", "helmikuu", "maaliskuu", "huhtikuu", "toukokuu", "kesäkuu", "heinäkuu", "elokuu", "syyskuu", "lokakuu", "marraskuu", "joulukuu"];
const WEEKDAY = ["su", "ma", "ti", "ke", "to", "pe", "la"];
const LONGDAY = ["sunnuntai", "maanantai", "tiistai", "keskiviikko", "torstai", "perjantai", "lauantai"];
/** Season, its first month, and winter's belongs to the year it ends in. */
const SEASON: [string, number][] = [["talvi", -1], ["kevät", 2], ["kesä", 5], ["syksy", 8]];
const big = (s: string) => s.replace(/^./, (c) => c.toUpperCase());
export const midnight = (t: number) => new Date(t).setHours(0, 0, 0, 0);
const plus = (t: number, days: number) => { const d = new Date(t); d.setDate(d.getDate() + days); return d.getTime(); };
/** Monday, `weeks` from this one. Counted in dates, so summer time is safe. */
const monday = (now: number, weeks = 0) => plus(midnight(now), -((new Date(now).getDay() + 6) % 7) + weeks * 7);
const first = (y: number, m: number) => new Date(y, m, 1).getTime();
const dm = (t: number, month = true) => `${new Date(t).getDate()}.${month ? `${new Date(t).getMonth() + 1}.` : ""}`;

/** A stretch of time; `to` is not in it. */
export type Time = { key: string; name: string; from: number; to: number; /** What was pressed before it. */ up?: Time; /** Other ways to write it. */ also?: string[] };
export type Dated = { at: number };
export type Period<T extends Dated = Dated> = Time & { kind: "week" | "month" | "year"; items: T[]; short: string };
export const within = (t: Time | undefined, at: number) => !t || (at >= t.from && at < t.to);
/** More than this is not read as one list. */
export const MANY = 25;

const cut = <T extends Dated>(items: T[], p: Omit<Period<T>, "items">): Period<T>[] => {
	const own = items.filter((x) => within(p, x.at));
	return own.length ? [{ ...p, items: own }] : [];
};
/** A month's weeks, cut at the month's ends: the month's name has to stay true.
 * An end shorter than four days joins its neighbour. */
function weeksOf<T extends Dated>(items: T[], from: number, to: number): Period<T>[] {
	const cuts: [number, number][] = [];
	for (let a = from; a < to; ) {
		const b = Math.min(to, plus(monday(a), 7));
		cuts.push([a, b]);
		a = b;
	}
	const days = ([a, b]: [number, number]) => Math.round((b - a) / DAY);
	if (cuts.length > 1 && days(cuts[0]) < 4) cuts.splice(0, 2, [cuts[0][0], cuts[1][1]]);
	if (cuts.length > 1 && days(cuts[cuts.length - 1]) < 4) cuts.splice(-2, 2, [cuts[cuts.length - 2][0], cuts[cuts.length - 1][1]]);
	return cuts.reverse().flatMap(([a, b]) => cut(items, { key: `w${a}`, name: `${dm(a, false)}–${dm(plus(b, -1))}`, short: `${dm(a, false)}–${dm(plus(b, -1))}`, kind: "week", from: a, to: b }));
}
const monthName = (y: number, m: number) => `${big(MONTH[m])} ${y}`;
const monthsOf = <T extends Dated>(items: T[], from: number, to: number): Period<T>[] => {
	const out: Period<T>[] = [];
	for (let d = new Date(from); d.getTime() < to; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
		const y = d.getFullYear(), m = d.getMonth();
		out.unshift(...cut(items, { key: `m${y}-${m}`, name: monthName(y, m), short: big(MONTH[m]), kind: "month", from: Math.max(from, d.getTime()), to: Math.min(to, first(y, m + 1)) }));
	}
	return out;
};
/** Two weeks, three months, then a line for each year: never more lines than
 * that however old the account is. Everything is in exactly one of them. */
export function periods<T extends Dated>(items: T[], now: number): Period<T>[] {
	if (!items.length) return [];
	const week = monday(now), before = monday(now, -1);
	const edge = new Date(plus(before, -1)), y = edge.getFullYear(), m = edge.getMonth();
	const near = first(y, m - 2);
	const oldest = new Date(Math.min(...items.map((x) => x.at)));
	const out = [
		...cut(items, { key: "thisWeek", name: "Tällä viikolla", short: "Tällä viikolla", kind: "week", from: week, to: Infinity }),
		...cut(items, { key: "lastWeek", name: "Viime viikolla", short: "Viime viikolla", kind: "week", from: before, to: week }),
		...monthsOf(items, near, before).map((p) => {
			const d = new Date(p.from);
			// The days at its end are in a week above, so the month says "earlier".
			return p.to < first(d.getFullYear(), d.getMonth() + 1) ? { ...p, key: `e${p.key}`, name: `Aiemmin ${MONTH[d.getMonth()]}ssa`, short: `Aiemmin ${MONTH[d.getMonth()]}ssa` } : p;
		}),
	];
	for (let n = new Date(near - 1).getFullYear(); n >= oldest.getFullYear(); n--) {
		const to = Math.min(near, first(n + 1, 0)), name = to < first(n + 1, 0) ? `Aiemmin ${n}` : String(n);
		const [p] = cut(items, { key: `y${n}`, name, short: name, kind: "year", from: first(n, 0), to });
		if (!p) continue;
		// A year with one month in it is that month.
		const months = monthsOf(p.items, p.from, p.to);
		out.push(months.length === 1 ? months[0] : p);
	}
	return out;
}
/** The next finer steps inside one, when there are any worth opening. */
export function inside<T extends Dated>(t: Time, items: T[]): Period<T>[] {
	const days = (t.to - t.from) / DAY;
	const list = days > 40 ? monthsOf(items, t.from, t.to) : days > 8 && items.length > MANY ? weeksOf(items, t.from, t.to) : [];
	return list.length > 1 ? list.map((p) => ({ ...p, up: t })) : [];
}
export const bare = ({ key, name, from, to, up }: Time): Time => ({ key, name, from, to, up });

/** Headings of a flat list: days in a week, weeks in a month, else periods. */
export function headings<T extends Dated>(items: T[], now: number, t?: Time): { key: string; name: string; items: T[] }[] {
	if (!items.length) return [];
	const days = t ? (Math.min(t.to, now + DAY) - t.from) / DAY : Infinity;
	if (days < 1.5) return [{ key: "one", name: "", items }];
	if (days < 8.5) {
		const out: { key: string; name: string; items: T[] }[] = [];
		for (const x of items) {
			const d = midnight(x.at), last = out[out.length - 1];
			if (last?.key === `d${d}`) last.items.push(x);
			else out.push({ key: `d${d}`, name: `${big(LONGDAY[new Date(d).getDay()])} ${dm(d)}`, items: [x] });
		}
		return out;
	}
	if (t && days < 40) return weeksOf(items, t.from, t.to === Infinity ? plus(midnight(now), 1) : t.to);
	return periods(items, now).flatMap((p) => (p.kind === "year" ? monthsOf(p.items, p.from, p.to) : [p]));
}

/** Every time that can be written or offered, the likeliest first. */
export function times(now: number, oldest: number): Time[] {
	const today = midnight(now), d = new Date(now), y = d.getFullYear(), m = d.getMonth();
	const t = (key: string, name: string, from: number, to: number, ...also: string[]): Time => ({ key, name, from, to, also });
	const out = [
		t("today", "Tänään", today, Infinity),
		t("yesterday", "Eilen", plus(today, -1), today, "eiliseltä"),
		t("thisWeek", "Tällä viikolla", monday(now), Infinity, "tämä viikko", "tältä viikolta"),
		t("lastWeek", "Viime viikolla", monday(now, -1), monday(now), "viime viikko", "viime viikolta", "viime viikon"),
		t("thisMonth", "Tässä kuussa", first(y, m), Infinity, "tämä kuu"),
		t("lastMonth", "Viime kuussa", first(y, m - 1), first(y, m), "viime kuu", "viime kuulta", "viime kuun"),
		t("lastYear", "Viime vuonna", first(y - 1, 0), first(y, 0), "viime vuosi", "viime vuodelta", "viime vuoden"),
	];
	for (let n = 2; n <= 7; n++) {
		const day = plus(today, -n), name = LONGDAY[new Date(day).getDay()];
		out.push(t(`d${day}`, `${big(name)} ${dm(day)}`, day, plus(day, 1), name, `viime ${name}`, `viime ${name}na`, `${name}na`));
	}
	for (let k = 0; first(y, m - k + 1) > oldest; k++) {
		const f = new Date(y, m - k, 1), name = MONTH[f.getMonth()];
		out.push(t(`m${f.getFullYear()}-${f.getMonth()}`, monthName(f.getFullYear(), f.getMonth()), f.getTime(), first(y, m - k + 1), name, `viime ${name}`));
	}
	for (let n = y; n >= new Date(oldest).getFullYear(); n--)
		for (const [name, from] of [...SEASON].reverse()) {
			const a = first(n, from), b = first(n, from + 3);
			if (a > now || b <= oldest) continue;
			out.push(t(`s${n}-${name}`, `${big(name)} ${name === "talvi" ? `${n - 1}–${n}` : n}`, a, b, name, `viime ${name}`, `viime ${name}nä`, `${name} ${n}`, ...(name === "talvi" ? [`talvi ${n - 1}`] : [])));
		}
	for (let n = y; n >= new Date(oldest).getFullYear(); n--) out.push(t(`y${n}`, String(n), first(n, 0), first(n + 1, 0), `vuosi ${n}`, `vuonna ${n}`, `vuodelta ${n}`));
	return out;
}
/** A word without its ending, so that *syksyltä* and *syksy* are the same. */
export const stem = (w: string) => {
	const low = w.toLocaleLowerCase("fi");
	if (/^\d+$/.test(low) || low.length < 4) return low;
	// The product's rule starts at five letters; *kesä* has to meet *kesällä*.
	return low.length === 4 ? low.replace(/[aeiouyäö]+$/u, "") : (stemsOf(low)[0] ?? low);
};
export const wordsOf = (s: string) => s.split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/** The day at the end of a row, as it is said this close or this far. */
export function dayText(t: number, now: number, year = false) {
	const n = Math.round((midnight(now) - midnight(t)) / DAY);
	if (n <= 0) return "tänään";
	if (n === 1) return "eilen";
	return t >= monday(now, -1) ? `${WEEKDAY[new Date(t).getDay()]} ${dm(t)}` : `${dm(t)}${year ? new Date(t).getFullYear() : ""}`;
}
/** One day, for *what else was done then*. */
export const dayOf = (at: number): Time => ({ key: `d${midnight(at)}`, name: `${big(LONGDAY[new Date(at).getDay()])} ${dm(at)}${new Date(at).getFullYear()}`, from: midnight(at), to: plus(midnight(at), 1) });
