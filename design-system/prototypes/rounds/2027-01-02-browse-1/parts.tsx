// What the directions share: one row, the flat list with its headings, the
// pieces that say what is narrowed, and the way out of an empty list.
import { createContext, type KeyboardEvent, type ReactNode, useContext, useEffect, useRef } from "react";
import { LinkRow } from "../../../../web/src/components/ControlElements";
import { HabitatMark } from "../../../../web/src/components/HabitatMark";
import { Icon } from "../../../../web/src/components/Icon";
import { markedParts } from "../../../../web/src/components/Switcher";
import { WorkspaceIcon } from "../../../../web/src/components/WorkspaceIcon";
import { stemsOf } from "../../../../web/src/app/switcherModel";
import type { Kind, Output, Space, Talk } from "./data";
import { type Act, DRAWN, talkHref } from "./model";
import { count, find, type Item, narrowed, near, nothing, type Part, partName, type Query, waysOut, without } from "./query";
import { dayText, headings, MANY } from "./time";

export const iconOf = (w: Pick<Space, "name" | "emoji">) => ({
	name: w.name,
	glyph: { letters: w.name.slice(0, 2).toUpperCase(), hue: [...w.name].reduce((n, c) => n + c.charCodeAt(0), 0) % 8 },
	show: w.emoji ? { kind: "emoji" as const, value: w.emoji } : { kind: "glyph" as const },
	source: "",
});
export const SpaceIcon = ({ w, size = "s" }: { w: Space; size?: "s" | "m" }) => <WorkspaceIcon icon={iconOf(w)} size={size} />;
export const number = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, "\u00a0");
export const wsName = (a: Act, id: string) => a.s.data.spaces.find((w) => w.id === id)?.name ?? "";

export function Mark({ t, size = 16 }: { t: Talk; size?: number }) {
	return t.state === "running" ? <HabitatMark state="working" size={size} />
		: t.state === "yours" ? <HabitatMark state="waiting" size={size} {...(t.ask ? { ask: "question" as const } : {})} />
		: <HabitatMark state="idle" size={size} />;
}
export const said = (t: Talk) => (t.state === "running" ? "käynnissä" : t.ask ? "kysyy sinulta" : t.state === "yours" ? "uusi vastaus" : t.state === "old" ? "arkistoitu" : "avoin");
const Words = ({ text, terms }: { text: string; terms: readonly string[] }) => (
	// biome-ignore lint/suspicious/noArrayIndexKey: parts of one fixed text.
	<>{terms.length ? markedParts(text, terms).map((p, i) => (p.mark ? <mark key={i}>{p.text}</mark> : <span key={i}>{p.text}</span>)) : text}</>
);
export const KINDS: Record<Kind, { icon: "globe" | "file" | "image"; one: string }> = { page: { icon: "globe", one: "sivu" }, file: { icon: "file", one: "tiedosto" }, image: { icon: "image", one: "kuva" } };
/** A name this short says nothing by itself, so what was done stands beside it. */
const poor = (t: Talk) => t.title.length < 24 && !/\d/.test(t.title) && t.title.split(" ").length < 4 && !!t.recap && !t.recap.toLocaleLowerCase("fi").includes(t.title.slice(0, 5).toLocaleLowerCase("fi"));
const kindsOf = (outs: Output[] = []) => (["page", "file", "image"] as const).filter((k) => outs.some((o) => o.kind === k));

/** In Rivit what stands on a row is pressed to narrow by it. */
export type Press = { ws: (t: Talk) => void; what: (k: Kind) => void; day: (at: number) => void; has: (part: Part) => boolean };
export const Pressing = createContext<Press | null>(null);
export const Terms = createContext<readonly string[]>([]);

export function Row({ a, x, ws = true, sameDay, year }: { a: Act; x: Item; ws?: boolean; sameDay?: boolean; year?: boolean }) {
	const terms = useContext(Terms), press = useContext(Pressing);
	const { t, o } = x, name = o?.title ?? t.title, when = dayText(x.at, Date.now(), year);
	const kinds = o ? [] : kindsOf(t.outs), space = wsName(a, t.ws);
	const icons = kinds.map((k) => (press && !press.has("what")
		? <button key={k} type="button" className="br-tag br-kind" data-testid={`only-${k}`} aria-label={`Näytä vain ${{ page: "sivut", file: "tiedostot", image: "kuvat" }[k]}`} onClick={() => press.what(k)}><Icon name={KINDS[k].icon} /></button>
		: <span key={k} className="br-kind"><Icon name={KINDS[k].icon} /><span className="ah-visually-hidden">, {KINDS[k].one}</span></span>));
	const facts = (
		<>
			{icons}
			{ws ? (press ? <button type="button" className="br-tag cw-ws" data-testid={`only-${space}`} aria-label={`Näytä vain työtila ${space}`} onClick={() => press.ws(t)}>{space}</button> : <span className="cw-ws">{space}</span>) : null}
			{press && !press.has("time") ? <button type="button" className="br-tag br-day" data-same={sameDay || undefined} data-testid={`only-day-${when}`} aria-label={`Näytä vain ${when}`} onClick={() => press.day(x.at)}>{when}</button>
				: <small className="br-day" data-same={sameDay || undefined}>{when}</small>}
		</>
	);
	return (
		<li className="cw-line br-row" data-state={t.state} data-out={o?.kind}>
			<div className="cw-row" data-split={press ? "" : undefined} data-bare={(!ws && !kinds.length) || undefined}>
				<LinkRow href={talkHref(t, o?.id)} kind="inline" className="cw-open" data-testid={`line-${name}`} data-row={x.key}>
					<span className="cw-mark">{o ? <Icon name={KINDS[o.kind].icon} /> : t.state === "old" ? null : <Mark t={t} />}</span>
					<span className="cw-title">
						<b><Words text={name} terms={terms} /></b>
						{o ? (t.title === o.title ? null : <span className="br-more"><Words text={t.title} terms={terms} /></span>) : poor(t) && !x.said ? <span className="br-more">{t.recap}</span> : null}
						<span className="ah-visually-hidden">, {o ? `${KINDS[o.kind].one}${o.link ? ", jaettu linkillä" : ""}` : said(t)}</span>
						{x.said ? <span className="br-said"><Words text={x.said} terms={terms} /></span> : null}
					</span>
					{press ? null : <span className="br-facts">{facts}</span>}
				</LinkRow>
				{press ? <span className="br-facts">{facts}</span> : null}
			</div>
		</li>
	);
}
export function Rows({ a, items, ws, year }: { a: Act; items: Item[]; ws?: boolean; year?: boolean }) {
	const now = Date.now();
	return <ul className="cw-lines">{items.map((x, i) => <Row key={x.key} a={a} x={x} ws={ws ?? !a.s.q.ws} year={year} sameDay={i > 0 && dayText(items[i - 1].at, now) === dayText(x.at, now)} />)}</ul>;
}

/** One list, newest first, under the names of its times. It is drawn as it is
 * scrolled, and stays drawn for the way back. */
export function Flat({ a, items }: { a: Act; items: Item[] }) {
	const end = useRef<HTMLButtonElement>(null), { drawn } = a.s;
	const more = () => a.set({ drawn: drawn + DRAWN * 2 });
	const latest = useRef(more);
	latest.current = more;
	const left = items.length > drawn;
	useEffect(() => {
		if (!left || !end.current) return;
		const watch = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) latest.current(); }, { rootMargin: "600px 0px" });
		watch.observe(end.current);
		return () => watch.disconnect();
	}, [left, drawn]);
	let room = drawn;
	return (
		<Terms value={stemsOf(a.s.q.text)}>
			<div className="br-list" data-testid="list">
				{/* A list this short needs no names of times over it: each row has its day. */}
				{(items.length <= MANY ? [{ key: "one", name: "", items }] : headings(items, Date.now(), a.s.q.time)).map((g) => {
					if (room <= 0) return null;
					const part = g.items.slice(0, room);
					room -= part.length;
					return (
						<section key={g.key} aria-label={g.name || "Keskustelut"}>
							{g.name ? <h2 className="br-when" data-read="">{g.name}<b>{number(g.items.length)}</b></h2> : null}
							<Rows a={a} items={part} year={!g.name && !a.s.q.time} />
						</section>
					);
				})}
				{left ? <button ref={end} type="button" className="cw-rest" data-testid="more" onClick={more}>Näytä lisää</button> : null}
			</div>
		</Terms>
	);
}

/** What is narrowed, and one press takes it away. */
export function Piece({ a, q, part, onClear }: { a: Act; q: Query; part: Part; onClear: () => void }) {
	const name = partName(a.s.data, q, part);
	return (
		<button type="button" className="br-piece" data-part={part} data-testid={`piece-${part}`} aria-label={`Poista rajaus ${name}`} onClick={() => { onClear(); home(); }}>
			<span className={part === "ws" ? "cw-mono" : undefined}>{name}</span><Icon name="cross" />
		</button>
	);
}
/** The focus does not fall to the page when what had it goes away. */
export const home = () => requestAnimationFrame(() => {
	if (document.activeElement === document.body || !document.activeElement) document.querySelector<HTMLElement>(".cw [data-home]")?.focus({ preventScroll: true });
});
export function Count({ n, what }: { n: number; what?: Query["what"] }) {
	const word = what === "page" ? ["sivu", "sivua"] : what === "file" ? ["tiedosto", "tiedostoa"] : what === "image" ? ["kuva", "kuvaa"] : what ? ["jaettu", "jaettua"] : ["keskustelu", "keskustelua"];
	return <p className="br-count" role="status" data-testid="count">{number(n)} {word[n === 1 ? 0 : 1]}</p>;
}
/** Nothing fits all of it: each part that can go is named with what is then left. */
export function Empty({ a, onPick, q = a.s.q }: { a: Act; q?: Query; onPick: (q: Query) => void }) {
	const data = a.s.data, close = near(data, q) ?? near(data, { text: q.text }), ways = waysOut(data, q);
	return (
		<div className="br-none" data-testid="none">
			<p role="status">Ei osumia.</p>
			<div>
				{close ? <button type="button" className="br-way" data-testid="way-near" onClick={() => { const next = { ...q, text: close.text }; onPick(count(data, next) ? next : { text: close.text }); home(); }}>Tarkoititko <b>{close.text}</b><small>{number(close.n)}</small></button> : null}
				{ways.map(({ part, n }) => <button key={part} type="button" className="br-way" data-testid={`way-${part}`} onClick={() => { onPick(without(q, part)); home(); }}>Ilman rajausta <b>{partName(data, q, part)}</b><small>{number(n)}</small></button>)}
				<button type="button" className="br-way" data-testid="way-all" onClick={() => { onPick(nothing); home(); }}>Näytä kaikki<small>{number(count(data, nothing))}</small></button>
			</div>
		</div>
	);
}
/** The list of a narrowing, or the way out. */
export function Results({ a }: { a: Act }) {
	const items = find(a.s.data, a.s.q);
	return items.length ? <>{narrowed(a.s.q) ? <Count n={items.length} what={a.s.q.what} /> : null}<Flat a={a} items={items} /></> : <Empty a={a} onPick={(q) => a.ask(q)} />;
}

/** A part closed to its name and number, as on the page that was chosen. */
export function Fold({ a, id, name, n, mark, children }: { a: Act; id: string; name: string; n: number; mark?: ReactNode; children: () => ReactNode }) {
	const open = a.isOpen(id);
	return (
		<section className="cw-fold" data-kind="part" data-open={open || undefined} data-fold={id}>
			<h2>
				<button type="button" data-testid={`fold-${id}`} aria-expanded={open} onClick={() => a.toggle(id)}>
					<Icon name={open ? "down" : "forward"} className="cw-chevron" /><span className="cw-name">{name}</span>{mark}<b>{number(n)}</b>
				</button>
			</h2>
			{open ? <div className="cw-body">{children()}</div> : null}
		</section>
	);
}
/** Arrows go from row to row, and from the field to the first of them. */
export function keys(e: KeyboardEvent<HTMLElement>) {
	const step = ({ ArrowDown: 1, ArrowUp: -1 } as Record<string, number>)[e.key], from = e.target as HTMLElement;
	if (!step || from.closest("[role=menu]") || (from.matches("input") && step < 0)) return;
	const all = [...e.currentTarget.querySelectorAll<HTMLElement>(".cw-open, .cw button[aria-expanded], .br-zoom")];
	const here = from.closest<HTMLElement>(".cw-row")?.querySelector<HTMLElement>(".cw-open") ?? from;
	const at = all.indexOf(here);
	const next = from.matches("input") ? e.currentTarget.querySelector<HTMLElement>(".br-list .cw-open, .br-zoomed .cw-open") : at < 0 ? undefined : (all[at + step] ?? (step < 0 ? e.currentTarget.querySelector<HTMLElement>("input") : undefined));
	if (!next) return;
	e.preventDefault();
	next.focus();
}
