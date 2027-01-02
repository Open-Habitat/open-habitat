// Periods of time as a person says them. Near time comes in fine steps and
// distant time in coarse ones, and the number of lines stays the same however
// old the account is: two weeks, three months, then a line for each year.
import type { Talk } from "./data";

const DAY = 86_400_000;
const MONTH = ["tammikuu", "helmikuu", "maaliskuu", "huhtikuu", "toukokuu", "kesäkuu", "heinäkuu", "elokuu", "syyskuu", "lokakuu", "marraskuu", "joulukuu"];
export const SHORT = MONTH.map((m) => m.slice(0, -3));
const WEEKDAY = ["su", "ma", "ti", "ke", "to", "pe", "la"];
const LONGDAY = ["sunnuntai", "maanantai", "tiistai", "keskiviikko", "torstai", "perjantai", "lauantai"];
const big = (s: string) => s.replace(/^./, (c) => c.toUpperCase());
export const midnight = (t: number) => new Date(t).setHours(0, 0, 0, 0);
/** Monday, `weeks` from this one. Counted in dates, so summer time is safe. */
const monday = (now: number, weeks = 0) => {
	const d = new Date(midnight(now));
	d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + weeks * 7);
	return d.getTime();
};
const dm = (t: number, month = true) => `${new Date(t).getDate()}.${month ? `${new Date(t).getMonth() + 1}.` : ""}`;

export type Period = {
	key: string;
	/** What is read where the line stands, and the whole name out of its place. */
	name: string;
	full: string;
	kind: "week" | "month" | "year" | "day";
	items: Talk[];
	/** The next finer step, when there is one worth opening. */
	parts: Period[];
};
export const at = (t: Talk) => t.archivedAt ?? 0;
/** More than this is not read as one list. */
export const MANY = 25;
export const FEW = 12;

const groupBy = (items: Talk[], key: (t: Talk) => number) => {
	const out = new Map<number, Talk[]>();
	for (const t of items) {
		const k = key(t);
		const list = out.get(k);
		if (list) list.push(t);
		else out.set(k, [t]);
	}
	return [...out.entries()];
};
/** A month's weeks, cut at the month's ends: the month's name has to stay true.
 * An end shorter than four days joins its neighbour. */
export function weeksOf(month: Talk[], key: string): Period[] {
	if (month.length <= MANY) return [];
	const first = new Date(at(month[0]));
	const y = first.getFullYear(), m = first.getMonth();
	const last = new Date(y, m + 1, 0).getDate();
	const cuts: [number, number][] = [];
	for (let d = 1; d <= last; ) {
		const end = Math.min(last, d + ((7 - new Date(y, m, d).getDay()) % 7));
		cuts.push([d, end]);
		d = end + 1;
	}
	if (cuts[0][1] - cuts[0][0] < 3) cuts.splice(0, 2, [1, cuts[1][1]]);
	const tail = cuts[cuts.length - 1];
	if (tail[1] - tail[0] < 3) cuts.splice(-2, 2, [cuts[cuts.length - 2][0], last]);
	return cuts.reverse().flatMap(([a, b]) => {
		const items = month.filter((t) => { const d = new Date(at(t)).getDate(); return d >= a && d <= b; });
		const name = `${dm(new Date(y, m, a).getTime(), false)}–${dm(new Date(y, m, b).getTime())}`;
		return items.length ? [{ key: `${key}/${a}`, name, full: `${name}${y}`, kind: "week" as const, items, parts: [] }] : [];
	});
}
/** What of time is left for the months once the two weeks have theirs. */
export function weeksAndRest(list: Talk[], now: number) {
	const from = monday(now), before = monday(now, -1);
	const week = (key: string, name: string, items: Talk[]): Period[] => (items.length ? [{ key, name, full: name, kind: "week", items, parts: [] }] : []);
	return {
		weeks: [
			...week("thisWeek", "Tällä viikolla", list.filter((t) => at(t) >= from)),
			...week("lastWeek", "Viime viikolla", list.filter((t) => at(t) >= before && at(t) < from)),
		],
		rest: list.filter((t) => at(t) < before),
		before,
	};
}
export function monthsOf(list: Talk[], now: number, before = monday(now, -1)): Period[] {
	return groupBy(list, (t) => new Date(at(t)).getFullYear() * 12 + new Date(at(t)).getMonth()).map(([n, items]) => {
		const y = Math.floor(n / 12), m = n % 12;
		// The days at its end are in a week above, so the month says "earlier".
		const split = new Date(y, m + 1, 1).getTime() > before && items.every((t) => at(t) < before);
		const name = split ? `Aiemmin ${MONTH[m]}ssa` : big(MONTH[m]);
		const key = `m${y}-${m}`;
		return { key, name, full: y === new Date(now).getFullYear() || split ? name : `${big(MONTH[m])} ${y}`, kind: "month", items, parts: weeksOf(items, key) };
	});
}
/** The lines of Sisäkkäin and Sisältö: every conversation is in exactly one. */
export function periods(list: Talk[], now: number): Period[] {
	const { weeks, rest, before } = weeksAndRest(list, now);
	const months = monthsOf(rest, now, before);
	const edge = new Date(before - DAY / 2);
	const near = edge.getFullYear() * 12 + edge.getMonth() - 2;
	const num = (p: Period) => { const d = new Date(at(p.items[0])); return d.getFullYear() * 12 + d.getMonth(); };
	const close = months.filter((p) => num(p) >= near), far = months.filter((p) => num(p) < near);
	const years = new Map<number, Period[]>();
	for (const p of far) {
		const y = Math.floor(num(p) / 12);
		years.set(y, [...(years.get(y) ?? []), p]);
	}
	const split = new Set(close.map((p) => Math.floor(num(p) / 12)));
	return [
		...weeks,
		...close,
		...[...years].map(([y, parts]): Period => {
			const name = split.has(y) ? `Aiemmin ${y}` : String(y);
			// A year with one month in it is that month.
			if (parts.length === 1) return { ...parts[0], name: parts[0].full };
			return { key: `y${y}`, name, full: name, kind: "year", items: parts.flatMap((p) => p.items), parts };
		}),
	];
}
/** Kalenteri: the days of a week, oldest first, as on a calendar. */
export const daysOf = (week: Period): Period[] =>
	groupBy(week.items, (t) => midnight(at(t))).reverse().map(([t, items]) => ({
		key: `d${new Date(t).getMonth() + 1}-${new Date(t).getDate()}`, name: WEEKDAY[new Date(t).getDay()], full: `${big(LONGDAY[new Date(t).getDay()])} ${dm(t)}`, kind: "day", items, parts: [],
	}));
export const monthOf = (p: Period) => new Date(at(p.items[0])).getMonth();
export const yearOf = (p: Period) => new Date(at(p.items[0])).getFullYear();

/** The day at the end of a row, as it is said this close or this far. A row
 * that no period stands over (`alone`) says its year too. */
export function dayText(t: number, now: number, alone = false) {
	const n = Math.round((midnight(now) - midnight(t)) / DAY);
	if (n <= 0) return "tänään";
	if (n === 1) return "eilen";
	return t >= monday(now, -1) ? `${WEEKDAY[new Date(t).getDay()]} ${dm(t)}` : `${dm(t)}${alone && n > 300 ? new Date(t).getFullYear() : ""}`;
}
