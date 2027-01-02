// What opens inside Arkisto: four ways from today to two years ago, and the
// first round's archive for comparison.
import { type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode, useContext, useMemo, useState } from "react";
import { stretchOf } from "../../../../web/src/app/workspacesPageState";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { Icon } from "../../../../web/src/components/Icon";
import { account, type Talk } from "./data";
import { type Act, archived } from "./model";
import { Fold, Line, Sought, wsName } from "./parts";
import { at, dayText, daysOf, FEW, monthOf, monthsOf, type Period, periods, SHORT, weeksAndRest, weeksOf, yearOf } from "./time";

export const number = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, "\u00a0");
/** A gap in the archive is said on its closed line. */
const Missing = () => <em className="cw-gap"><Icon name="warning" />Osa puuttuu</em>;
export const gapMark = (a: Act) => (a.s.data.gap === null ? null : <Missing />);
export const archiveCount = (a: Act) => {
	const n = archived(a.s.data).length;
	return a.s.data.gap === null ? number(n) : `yli ${number(Math.floor(n / 100) * 100)}`;
};

type Way = { a: Act; list: Talk[]; id: string; /** A workspace's own archive does not repeat its name. */ own: boolean };
const gapIn = (w: Way, p: Period): boolean =>
	w.a.s.data.gap !== null && !w.own && (p.kind === "year" ? p.parts.some((x) => gapIn(w, x)) : p.kind === "month" && yearOf(p) * 12 + monthOf(p) === w.a.s.data.gap);
/** Said where the missing ones would be, with the way to try again. */
const Again = ({ a }: { a: Act }) => (
	<p className="cw-partial" role="status">
		Osa näistä ei auennut.
		<ControlButton size="inline" variant="secondary" data-testid="read-again" onPress={() => a.set({ data: account("large") })}>Lue uudelleen</ControlButton>
	</p>
);

/** Rows, newest first. The day stands on the first row of each day only. */
function Rows({ w, items, place, ws = !w.own, alone }: { w: Way; items: Talk[]; place: string; ws?: boolean; alone?: boolean }) {
	const now = Date.now();
	return (
		<ul className="cw-lines">
			{items.map((t, i) => {
				const when = dayText(at(t), now, alone);
				return <Line key={t.id} a={w.a} t={t} ws={ws} mark={false} when={when} sameDay={i > 0 && dayText(at(items[i - 1]), now, alone) === when} place={place} />;
			})}
		</ul>
	);
}
/** One list with its weeks as quiet headings: nothing more to open. */
function Listed({ w, p, place }: { w: Way; p: Period; place: string }) {
	const weeks = p.parts.length ? p.parts : p.kind === "month" ? weeksOf(p.items, p.key) : [];
	return (
		<>
			{gapIn(w, p) ? <Again a={w.a} /> : null}
			{weeks.length ? weeks.map((x) => (
				<section key={x.key} className="ar-week" aria-label={x.full}>
					<h4 data-read="">{x.name}</h4>
					<Rows w={w} items={x.items} place={place} />
				</section>
			)) : <Rows w={w} items={p.items} place={place} />}
		</>
	);
}

/* ---------- 1 Sisäkkäin ---------- */
function Nested({ w, list, prefix = w.id, first = false }: { w: Way; list: Period[]; prefix?: string; first?: boolean }) {
	return list.map((p, i) => (
		<Fold key={p.key} a={w.a} id={`${w.id}:${p.key}`} name={p.name} count={number(p.items.length)} kind="small" first={first && i === 0} note={gapIn(w, p) ? <Missing /> : null}>
			{() => (
				<>
					{p.kind !== "year" && gapIn(w, p) ? <Again a={w.a} /> : null}
					{p.parts.length ? <Nested w={w} list={p.parts} prefix={prefix} /> : <Rows w={w} items={p.items} place={w.id} />}
				</>
			)}
		</Fold>
	));
}
const Inside = (w: Way) => <Nested w={w} list={periods(w.list, Date.now())} first={w.id.startsWith("find")} />;

/* ---------- 2 Asteikko ---------- */
/** All of time on one strip, near weeks wide and old months narrow. A press or
 * a drag takes the list there; the strip stays where it is. */
function Scale(w: Way) {
	const { a, id, list } = w;
	const now = Date.now();
	const { weeks, rest, before } = weeksAndRest(list, now);
	const steps = [...weeks, ...monthsOf(rest, now, before)].reverse();
	const prefix = `at:${id}:`;
	const found = steps.findIndex((p) => a.isOpen(prefix + p.key));
	const here = found < 0 ? steps.length - 1 : found;
	const p = steps[here];
	const [over, hover] = useState<number | null>(null);
	// The slider says its own value; the arrows beside the heading do not.
	const [held, hold] = useState(false);
	const go = (i: number) => {
		const next = steps[Math.max(0, Math.min(steps.length - 1, i))];
		if (next.key !== p.key) a.one(prefix, next.key, true);
	};
	const most = Math.max(...steps.map((x) => x.items.length));
	const label = (x: Period) => `${x.full}, ${x.items.length} keskustelua${gapIn(w, x) ? ", osa puuttuu" : ""}`;
	const nearest = (e: PointerEvent<HTMLElement>) => {
		const bars = [...e.currentTarget.querySelectorAll<HTMLElement>("[data-bar]")];
		const i = bars.findIndex((b) => e.clientX < b.getBoundingClientRect().right);
		return i < 0 ? bars.length - 1 : i;
	};
	const key = (e: KeyboardEvent) => {
		const to = { ArrowLeft: here - 1, ArrowDown: here - 1, ArrowRight: here + 1, ArrowUp: here + 1, PageDown: here - 12, PageUp: here + 12, Home: 0, End: steps.length - 1 }[e.key];
		if (to === undefined) return;
		e.preventDefault();
		go(to);
	};
	// Few steps are named each; many are named by their years.
	const each = steps.length <= 6;
	const groups: { name: string; from: number; n: number }[] = [];
	steps.forEach((x, i) => {
		const name = each ? x.name : x.key.startsWith("m") ? String(yearOf(x)) : "Nyt";
		const last = groups[groups.length - 1];
		if (!each && last?.name === name) last.n++;
		else groups.push({ name, from: i, n: 1 });
	});
	const gap = steps.find((x) => gapIn(w, x));
	const older = steps[here - 1], newer = steps[here + 1];
	return (
		<div className="ar-scale">
			<div className="ar-top">
				<div
					className="ar-strip" role="slider" tabIndex={0} aria-label="Ajankohta" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={here + 1} aria-valuetext={label(p)} data-testid="scale" data-read=""
					style={{ gridTemplateColumns: steps.map((x) => (each ? "1fr" : x.key.startsWith("m") ? "1fr" : "2.4fr")).join(" ") }}
					onKeyDown={key} onFocus={() => hold(true)} onBlur={() => hold(false)}
					onPointerDown={(e) => { e.currentTarget.setPointerCapture?.(e.pointerId); go(nearest(e)); }}
					onPointerMove={(e) => { const i = nearest(e); hover(e.pointerType === "mouse" ? i : null); if (e.buttons) go(i); }}
					onPointerLeave={() => hover(null)}
				>
					{steps.map((x, i) => (
						<span key={x.key} data-bar={i} data-testid={`bar-${x.key}`} data-here={i === here || undefined} data-gap={gapIn(w, x) || undefined} data-start={groups.some((g) => g.from === i && i) || undefined}>
							<i style={{ height: `${10 + 90 * Math.sqrt(x.items.length / most)}%` }} />
							{over === i && i !== here ? <em data-side={i < steps.length / 2 ? "start" : "end"}>{x.full}</em> : null}
						</span>
					))}
					{groups.map((g) => <b key={g.from} aria-hidden="true" style={{ gridColumn: `${g.from + 1} / span ${g.n}` }}>{g.name}</b>)}
				</div>
				<div className="ar-here">
					<button type="button" className="cw-arrow" data-testid="scale-older" disabled={!older} aria-label={older ? `Aiempi: ${older.full}` : "Aiempi"} onClick={() => go(here - 1)}><Icon name="back" /></button>
					<h3 aria-live={held ? "off" : "polite"} data-read="">{p.full} <b>{number(p.items.length)}</b></h3>
					<button type="button" className="cw-arrow" data-testid="scale-newer" disabled={!newer} aria-label={newer ? `Uudempi: ${newer.full}` : "Uudempi"} onClick={() => go(here + 1)}><Icon name="forward" /></button>
					{gap && gap !== p ? <button type="button" className="ar-goto" data-testid="scale-gap" onClick={() => go(steps.indexOf(gap))}><Icon name="warning" />Osa puuttuu: {gap.full.toLocaleLowerCase("fi")}</button> : null}
				</div>
			</div>
			<div className="ar-list">
				<Listed w={w} p={p} place={id} />
				{older ? <button type="button" className="cw-rest" data-testid="scale-next" onClick={() => go(here - 1)}>{older.full}</button> : null}
			</div>
		</div>
	);
}

/* ---------- 3 Kalenteri ---------- */
/** This week is open. Older time is one short line each: a week is its days
 * and a year its months, and each of them is one press. */
function Calendar(w: Way) {
	const { a, id, list } = w;
	const now = Date.now();
	const { weeks, rest } = weeksAndRest(list, now);
	const outside = new Set(rest);
	// A month on a calendar is whole, also when its last days are in a week above.
	const months = monthsOf(list, now).filter((p) => p.items.some((t) => outside.has(t)));
	const years = [...new Set(months.map(yearOf))].map((y) => ({ y, months: months.filter((p) => yearOf(p) === y).reverse() }));
	const prefix = `cal:${id}:`;
	const button = (p: Period, text: string, column: number) => {
		const open = a.isOpen(prefix + p.key);
		return (
			<button
				key={p.key} type="button" className="ar-cell" data-testid={`cal-${p.key}`} aria-expanded={open} aria-label={`${p.full}, ${p.items.length} keskustelua${gapIn(w, p) ? ", osa puuttuu" : ""}`}
				style={{ "--c": column + 1, "--half": (column % 6) + 1 } as CSSProperties} onClick={() => a.one(prefix, p.key)}
			>
				{text}{gapIn(w, p) ? <Icon name="warning" /> : null}
			</button>
		);
	};
	const opened = (parts: Period[]) => {
		const p = parts.find((x) => a.isOpen(prefix + x.key));
		return p ? (
			<section className="ar-opened" aria-label={p.full} data-testid="cal-open">
				<h3 data-read="">{p.full} <b>{number(p.items.length)}</b></h3>
				<Listed w={w} p={p} place={`${id}:${p.key}`} />
			</section>
		) : null;
	};
	const [current, last] = [weeks.find((p) => p.key === "thisWeek"), weeks.find((p) => p.key === "lastWeek")];
	const days = last ? daysOf(last) : [];
	const whole = last && a.isOpen(prefix + last.key);
	return (
		<div className="ar-calendar">
			{current ? <Fold a={a} id={`${id}:thisWeek`} name={current.name} kind="small" first>{() => <Rows w={w} items={current.items} place={`${id}:thisWeek`} />}</Fold> : null}
			{last ? (
				<section className="ar-band">
					<div className="ar-line" data-read="" data-kind="week">
						<h3><button type="button" data-testid="cal-lastWeek" aria-expanded={!!whole} onClick={() => a.one(prefix, last.key)}><Icon name={whole ? "down" : "forward"} className="cw-chevron" />{last.name}</button></h3>
						{/* biome-ignore lint/a11y/useSemanticElements: a row of buttons, not a form's fieldset. */}
						<div role="group" aria-label="Viime viikon päivät" className="ar-cells">{days.map((d) => button(d, d.name, (new Date(at(d.items[0])).getDay() + 6) % 7))}</div>
					</div>
					{whole ? <div className="ar-opened"><Rows w={w} items={last.items} place={`${id}:lastWeek`} /></div> : opened(days)}
				</section>
			) : null}
			{years.length === 1 && months.length === 1 ? (
				<Fold a={a} id={`${id}:${months[0].key}`} name={months[0].full.replace(/ \d{4}$/, "")} kind="small">{() => <Listed w={w} p={months[0]} place={`${id}:${months[0].key}`} />}</Fold>
			) : years.map(({ y, months: own }) => (
				<section key={y} className="ar-band">
					<div className="ar-line" data-read="" data-kind="year">
						<h3><span>{y}</span></h3>
						{/* biome-ignore lint/a11y/useSemanticElements: a row of buttons, not a form's fieldset. */}
						<div role="group" aria-label={`Vuoden ${y} kuukaudet`} className="ar-cells">{own.map((p) => button(p, SHORT[monthOf(p)], monthOf(p)))}</div>
					</div>
					{opened(own)}
				</section>
			))}
		</div>
	);
}

/* ---------- 4 Sisältö ---------- */
const byWs = (items: Talk[]) => {
	const out = new Map<string, Talk[]>();
	for (const t of items) out.set(t.ws, [...(out.get(t.ws) ?? []), t]);
	return [...out].sort((x, y) => y[1].length - x[1].length);
};
/** The workspaces a period stands out by: the most
 * conversations beyond its usual share. By number alone the weekly bookkeeping heads every line. */
function standsOut(w: Way, items: Talk[]) {
	const all = new Map(byWs(w.list).map(([ws, list]) => [ws, list.length]));
	const score = (ws: string, n: number) => n - (items.length * (all.get(ws) ?? 0)) / w.list.length;
	return byWs(items).sort((x, y) => score(y[0], y[1].length) - score(x[0], x[1].length));
}
/** A closed period tells where the work was, or in one workspace's own archive
 * which conversations were the largest. */
function glanceOf(w: Way, items: Talk[]): ReactNode {
	const names = standsOut(w, items);
	if (w.own || names.length === 1) return [...items].sort((x, y) => (y.size ?? 0) - (x.size ?? 0)).slice(0, 2).map((t) => t.title).join(" · ");
	// One of something does not tell a busy period apart.
	const told = names.filter(([, list]) => list.length > 1 || items.length <= FEW);
	return told.slice(0, 3).map(([ws, list], i) => <span key={ws}>{i ? ", " : ""}<span className="cw-mono">{wsName(w.a, ws)}</span> {list.length}</span>);
}
function Told({ w, list, first = false }: { w: Way; list: Period[]; first?: boolean }) {
	return list.map((p, i) => (
		<Fold key={p.key} a={w.a} id={`${w.id}:${p.key}`} name={p.name} count={number(p.items.length)} kind="small" first={first && i === 0} note={gapIn(w, p) ? <Missing /> : null} glance={glanceOf(w, p.items)}>
			{() => {
				if (p.kind === "year") return <Told w={w} list={p.parts} />;
				const again = gapIn(w, p) ? <Again a={w.a} /> : null;
				if (w.own) return p.parts.length ? <Told w={w} list={p.parts} /> : <Rows w={w} items={p.items} place={w.id} />;
				if (p.items.length <= FEW) return <>{again}<Rows w={w} items={p.items} place={w.id} /></>;
				return (
					<>
						{again}
						{byWs(p.items).map(([ws, items]) => (
							<Fold key={ws} a={w.a} id={`${w.id}:${p.key}:${ws}`} name={<span className="cw-mono">{wsName(w.a, ws)}</span>} count={number(items.length)} kind="small">
								{() => <Rows w={w} items={items} place={w.id} ws={false} />}
							</Fold>
						))}
					</>
				);
			}}
		</Fold>
	));
}
const Contents = (w: Way) => <Told w={w} list={periods(w.list, Date.now())} first={w.id.startsWith("find")} />;

/* ---------- The first round's archive ---------- */
function Before(w: Way) {
	const groups: { key: string; name: string; items: Talk[] }[] = [];
	for (const t of w.list) {
		const s = stretchOf(at(t), Date.now());
		const last = groups[groups.length - 1];
		if (last?.key === s.key) last.items.push(t);
		else groups.push({ key: s.key, name: s.kind === "thisWeek" ? "Tällä viikolla" : s.kind === "lastWeek" ? "Viime viikolla" : SHORT[s.month].replace(/^./, (c) => c.toUpperCase()) + "kuu", items: [t] });
	}
	return groups.map((g) => (
		<Fold key={g.key} a={w.a} id={`${w.id}:${g.key}`} name={g.name} count={g.items.length} kind="small">{() => <Rows w={w} items={g.items} place={w.id} />}</Fold>
	));
}

/** A short archive is read as it is, in every direction. */
export function Archive({ a, list, id = "archive", own = false }: { a: Act; list: Talk[]; id?: string; own?: boolean }) {
	const sought = useContext(Sought);
	const w = { a, list, id, own };
	const short = useMemo(() => (list.length <= FEW && sought.terms ? periods(list, Date.now()).flatMap((p) => (p.kind === "year" ? p.parts : [p])) : []), [list, sought.terms]);
	if (list.length <= FEW)
		return short.length ? short.map((p) => (
			<section key={p.key} className="ar-week" aria-label={p.full}><h4 data-read="">{p.full}</h4><Rows w={w} items={p.items} place={id} /></section>
		)) : <Rows w={w} items={list} place={id} alone />;
	const Way = a.s.now ? Before : [Inside, Scale, Calendar, Contents][a.s.v - 1];
	return <Way {...w} />;
}
