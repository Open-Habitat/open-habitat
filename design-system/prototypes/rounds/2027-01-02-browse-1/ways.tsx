// The four directions.
import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import { stemsOf } from "../../../../web/src/app/switcherModel";
import { ControlButton } from "../../../../web/src/components/ControlElements";
import { Icon } from "../../../../web/src/components/Icon";
import { Menu } from "../../../../web/src/components/Overlays";
import { QuickTooltip } from "../../../../web/src/components/QuickTooltip";
import type { Act } from "./model";
import { count, find, first, type Item, narrowed, near, nothing, offered, type Option, options, type Part, partName, type Query, understand, WHAT, without } from "./query";
import { Count, Empty, Flat, home, number, Piece, Pressing, Results, Rows, Terms } from "./parts";
import { bare, dayOf, inside, MANY, type Period, periods, type Time } from "./time";

const openFirst = () => document.querySelector<HTMLElement>(".cw :is(.br-list, .br-zoomed) .cw-open")?.click();
const clearQuery = (a: Act) => a.ask(nothing, "");

/* ---------- 1 Kenttä: pieces in one field ---------- */
/** Written words narrow at once. What they could also be (a time, a
 * workspace, a kind) is offered under the field, and picked it is a piece. */
export function Field({ a }: { a: Act }) {
	const { q, data } = a.s, input = useRef<HTMLInputElement>(null);
	// Once they are there they stay, so that a press on a row does not miss it.
	const [touched, come] = useState(narrowed(q));
	const ideas = q.text.trim() ? offered(data, q) : touched ? first(data, q) : [];
	const items = find(data, q);
	// Nothing has the word itself: the list shows what Enter would pick.
	const ahead = !items.length || (ideas[0]?.exact && ideas[0].o.part !== "ws") ? ideas[0] : undefined;
	const pick = (x: (typeof ideas)[number]) => { a.ask({ ...q, text: q.text.trim() ? x.rest : "", ...x.o.set }); input.current?.focus({ preventScroll: true }); };
	const key = (e: KeyboardEvent<HTMLInputElement>) => {
		if (e.key === "Enter") { e.preventDefault(); if (ahead) pick(ahead); else if (narrowed(q)) openFirst(); }
		if (e.key === "Escape" && narrowed(q)) { e.preventDefault(); clearQuery(a); }
		if (e.key === "Backspace" && !e.currentTarget.selectionEnd) {
			const last = (["what", "ws", "time"] as Part[]).find((p) => q[p]);
			if (last) { e.preventDefault(); a.ask(without(q, last)); }
		}
	};
	const shown: Act = ahead ? { ...a, s: { ...a.s, q: { ...q, text: ahead.rest, ...ahead.o.set } } } : a;
	return (
		<>
			<div className="br-stick"><div className="br-field" onPointerDown={(e) => { if (e.target === e.currentTarget) { e.preventDefault(); input.current?.focus(); } }}>
				<Icon name="search" />
				{(["time", "ws", "what"] as const).map((p) => (q[p] ? <Piece key={p} a={a} q={q} part={p} onClear={() => { a.ask(without(q, p)); input.current?.focus({ preventScroll: true }); }} /> : null))}
				<input ref={input} data-home="" data-testid="field" aria-label="Etsi kaikesta, mitä olet tehnyt" placeholder={q.time || q.ws || q.what ? "" : "Sana, aika tai työtila"} autoComplete="off" spellCheck={false} value={q.text} onFocus={() => come(true)} onChange={(e) => a.ask({ ...q, text: e.target.value })} onKeyDown={key} />
				{narrowed(q) ? <button type="button" className="br-clear" data-testid="clear" aria-label="Poista kaikki rajaukset" onClick={() => { clearQuery(a); input.current?.focus({ preventScroll: true }); }}><Icon name="cross" /></button> : null}
			</div></div>
			{ideas.length ? (
				// biome-ignore lint/a11y/useSemanticElements: a row of buttons, not a form's fieldset.
				<div role="group" className="br-ideas" aria-label="Rajaa">
					{ideas.map((x) => (
						<button key={x.o.id} type="button" className="br-idea" data-read="" data-testid={`sug-${x.o.id}`} data-ahead={x === ahead || undefined} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(x)}>
							<span className={x.o.part === "ws" ? "cw-mono" : undefined}>{x.o.name}</span><small>{number(x.n)}</small>{x === ahead ? <kbd aria-hidden="true">↵</kbd> : null}
						</button>
					))}
				</div>
			) : null}
			<Results a={shown} />
		</>
	);
}

/* ---------- 2 Rivit: what stands on a row is pressed ---------- */
const SAMPLE = 3;
/** Each time shows its newest rows, and its name opens it alone. */
function Zoom({ a, list }: { a: Act; list: Period<Item>[] }) {
	return list.map((p) => (
		<section key={p.key} aria-label={p.name}>
			<h2><button type="button" className="br-zoom" data-read="" data-testid={`zoom-${p.key}`} aria-label={`Näytä vain ${p.name}, ${p.items.length}`} onClick={() => a.ask({ ...a.s.q, time: bare(p) })}>{p.short}<b>{number(p.items.length)}</b><Icon name="forward" /></button></h2>
			<Rows a={a} items={p.items.slice(0, SAMPLE)} />
		</section>
	));
}
export function Pressed({ a, own, title }: { a: Act; /** A workspace's own page is already in it. */ own?: string; title: string }) {
	const q: Query = own ? { ...a.s.q, ws: own } : a.s.q, { data } = a.s;
	const [finding, seek] = useState(!!q.text), head = useRef<HTMLElement>(null);
	const items = find(data, q), here: Act = { ...a, s: { ...a.s, q } };
	const ask = (next: Query) => {
		a.ask(own ? { ...next, ws: undefined } : next);
		requestAnimationFrame(() => {
			const main = document.getElementById("main");
			const over = head.current && main ? main.getBoundingClientRect().top + 60 - head.current.getBoundingClientRect().top : 0;
			if (main && over > 0) main.scrollTop -= over;
			home();
		});
	};
	const act: Act = { ...here, ask };
	const list = q.time ? inside(q.time, items) : periods(items, Date.now());
	const path: Time[] = [];
	for (let t = q.time; t; t = t.up) path.unshift(t);
	const shut = () => { seek(false); if (q.text) ask(without(q, "text")); requestAnimationFrame(() => document.querySelector<HTMLElement>("[data-testid=find-open]")?.focus()); };
	return (
		<Pressing value={{ ws: (t) => ask({ ...q, ws: t.ws }), what: (what) => ask({ ...q, what }), day: (at) => ask({ ...q, time: dayOf(at) }), has: (part) => !!q[part] }}>
			<section ref={head} className="br-done" aria-labelledby="done">
				<div className="br-stick">
				<header className="br-head">
					{finding ? (
						<div className="ws-find cw-find">
							<Icon name="search" />
							{/* biome-ignore lint/a11y/noAutofocus: the field was just asked for. */}
							<input autoFocus data-home="" data-testid="field" aria-label="Etsi sanalla" placeholder="Etsi…" autoComplete="off" value={q.text} onChange={(e) => ask({ ...q, text: e.target.value })} onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); shut(); } if (e.key === "Enter" && q.text) openFirst(); }} />
							<button type="button" data-testid="find-close" aria-label="Sulje haku" onClick={shut}><Icon name="cross" /></button>
						</div>
					) : null}
					<h2 id="done" className={finding ? "ah-visually-hidden" : undefined}>{title}</h2>
					{finding ? null : <QuickTooltip label="Etsi sanalla"><ControlButton size="row" variant="quiet" presentation="icon" aria-label="Etsi sanalla" data-testid="find-open" data-home="" onPress={() => seek(true)}><Icon name="search" /></ControlButton></QuickTooltip>}
				</header>
				{q.time || q.what || (q.ws && !own) ? (
					<div className="br-pieces">
						{path.slice(0, -1).map((t) => <button key={t.key} type="button" className="br-up" data-testid={`up-${t.key}`} onClick={() => ask({ ...q, time: t })}>{t.name}<Icon name="forward" /></button>)}
						{(["time", ...(own ? [] : ["ws"]), "what"] as Part[]).map((p) => (q[p] ? <Piece key={p} a={act} q={q} part={p} onClear={() => ask(without(q, p))} /> : null))}
					</div>
				) : null}
				</div>
				{q.time || q.what || q.text || (q.ws && !own) ? items.length ? <Count n={items.length} what={q.what} /> : null : null}
				{!items.length ? <Empty a={act} q={q} onPick={ask} /> : items.length <= MANY || list.length < 2 ? <div className="br-zoomed"><Flat a={act} items={items} /></div> : <div className="br-zoomed"><Terms value={stemsOf(q.text)}><Zoom a={act} list={list} /></Terms></div>}
			</section>
		</Pressing>
	);
}

/* ---------- 3 Jakauma: how the matches spread ---------- */
type Facet = { part: "time" | "ws" | "what"; name: string; rows: { o: Option; n: number; deep?: boolean }[] };
function facets(a: Act): Facet[] {
	const { q, data } = a.s;
	const timed = find(data, without(q, "time")), top = periods(timed, Date.now());
	const row = (p: Period<Item>, deep = false) => ({ o: { id: p.key, part: "time" as const, name: deep ? p.short : p.name, also: [], set: { time: bare(p) } }, n: p.items.length, deep });
	const time = top.flatMap((p) => {
		// A year that is chosen opens to its months, and stays open for them.
		const open = p.kind === "year" && q.time && q.time.from >= p.from && q.time.to <= p.to;
		return [row(p), ...(open ? inside(p, p.items).map((x) => row({ ...x, up: undefined }, true)) : [])];
	});
	// A time picked elsewhere is still named here.
	if (q.time && !time.some((x) => x.o.id === q.time?.key)) time.unshift({ o: { id: q.time.key, part: "time", name: q.time.name, also: [], set: { time: q.time } }, n: count(data, q), deep: false });
	const ws = new Map<string, number>();
	for (const x of find(data, without(q, "ws"))) ws.set(x.t.ws, (ws.get(x.t.ws) ?? 0) + 1);
	const all = options(data);
	return [
		{ part: "time", name: "Milloin", rows: time },
		{ part: "what", name: "Mitä syntyi", rows: WHAT.flatMap((w) => { const o = all.find((x) => x.id === w.id), n = count(data, { ...q, what: w.id }); return o && n ? [{ o, n }] : []; }) },
		{ part: "ws", name: "Missä", rows: [...ws].sort((x, y) => y[1] - x[1]).flatMap(([id, n]) => { const o = all.find((x) => x.part === "ws" && x.set.ws === id); return o ? [{ o, n }] : []; }) },
	];
}
const chosen = (q: Query, o: Option) => (o.part === "time" ? q.time?.key === o.id : o.part === "ws" ? q.ws === o.set.ws : q.what === o.id);
function FacetRows({ a, f, all, onPick }: { a: Act; f: Facet; all?: boolean; onPick?: () => void }) {
	const { q } = a.s, key = `ws-all`, open = all || f.part !== "ws" || a.isOpen(key) || f.rows.length <= 8;
	const most = Math.max(...f.rows.map((x) => x.n));
	const rows = open ? f.rows : f.rows.filter((x, i) => i < 6 || chosen(q, x.o));
	return (
		<ul>
			{rows.map(({ o, n, deep }) => {
				const on = chosen(q, o);
				return (
					<li key={o.id}>
						<button type="button" className="br-facet" data-read="" data-deep={deep || undefined} data-testid={`facet-${o.id}`} aria-pressed={on} onClick={() => { a.ask(on ? without(q, f.part) : { ...q, ...o.set }); onPick?.(); }}>
							<i aria-hidden="true" style={{ width: `${Math.max(2, (100 * n) / most)}%` }} />
							<span className={o.part === "ws" ? "cw-mono" : undefined}>{o.name}</span>{on ? <Icon name="cross" /> : <small>{number(n)}</small>}
						</button>
					</li>
				);
			})}
			{open ? null : <li><button type="button" className="cw-rest" data-testid="facet-rest" onClick={() => a.toggle(key)}>Kaikki {f.rows.length}</button></li>}
		</ul>
	);
}
export function Spread({ a }: { a: Act }) {
	const { q } = a.s, list = facets(a), [open, show] = useState<string | null>(null), now = list.find((f) => f.part === open);
	return (
		<div className="br-spread">
			<div className="br-main">
				<div className="br-stick"><div className="ws-find cw-find">
					<Icon name="search" />
					<input data-home="" data-testid="field" aria-label="Etsi kaikesta, mitä olet tehnyt" placeholder="Etsi…" autoComplete="off" value={q.text} onChange={(e) => a.ask({ ...q, text: e.target.value })} onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); clearQuery(a); } if (e.key === "Enter" && q.text) openFirst(); }} />
					{q.text ? <button type="button" data-testid="clear" aria-label="Tyhjennä" onClick={() => { a.ask(without(q, "text")); home(); }}><Icon name="cross" /></button> : null}
				</div>
				{/* biome-ignore lint/a11y/useSemanticElements: a row of buttons, not a form's fieldset. */}
				<div role="group" className="br-narrow" aria-label="Rajaa">
					{list.map((f) => q[f.part] ? <Piece key={f.part} a={a} q={q} part={f.part} onClear={() => a.ask(without(q, f.part))} />
						: f.rows.length ? <button key={f.part} type="button" className="br-idea" data-read="" data-testid={`open-${f.part}`} aria-expanded={open === f.part} onClick={() => show(open === f.part ? null : f.part)}>{f.name}<Icon name={open === f.part ? "up" : "down"} /></button> : null)}
				</div></div>
				{now && !q[now.part] ? <div className="br-drop"><FacetRows a={a} f={now} all onPick={() => show(null)} /></div> : null}
				<Results a={a} />
			</div>
			<aside className="br-column" aria-label="Rajaa">
				{list.map((f) => f.rows.length ? <section key={f.part}><h2 data-read="">{f.name}</h2><FacetRows a={a} f={f} /></section> : null)}
			</aside>
		</div>
	);
}

/* ---------- 4 Kysymys: said in one's own words, understood and corrected ---------- */
const TRY = ["mitä sain valmiiksi viime viikolla", "sivu, jonka agentti teki syksyllä", "remontti keväällä 2025"];
export function Asked({ a }: { a: Act }) {
	const { asked, q, data } = a.s, [text, write] = useState(asked), input = useRef<HTMLInputElement>(null), timer = useRef(0);
	const { left } = understand(data, asked);
	useEffect(() => () => clearTimeout(timer.current), []);
	const ask = (s: string) => { clearTimeout(timer.current); a.ask(understand(data, s).q, s); };
	// The sentence is read once the hand stops: half of it means something else.
	const typed = (s: string) => { write(s); clearTimeout(timer.current); timer.current = window.setTimeout(() => ask(s), 260); };
	/** What was set aside is said, with the word it may have meant. */
	const Left = () => {
		const word = left.join(" "), close = near(data, { text: word }), fixed = close && text.toLocaleLowerCase("fi").replace(word.toLocaleLowerCase("fi"), close.text);
		return <p className="br-left" role="status" data-testid="left">Ei osumia: {left.map((w) => <s key={w}>{w}</s>)}{close && fixed && fixed !== text ? <button type="button" className="br-way" data-testid="way-near" onClick={() => { write(fixed); ask(fixed); home(); }}>Tarkoititko <b>{close.text}</b></button> : null}</p>;
	};
	const items = find(data, q), tried = TRY.filter((s) => { const u = understand(data, s); return !u.left.length && count(data, u.q); });
	const fix = (part: Part, id: string) => {
		const o = options(data).find((x) => x.id === id);
		a.ask(id === "any" || !o ? without(q, part) : { ...q, ...o.set }, asked);
	};
	/** Instead of what was understood: its neighbours, with what each leaves. */
	const instead = (part: Exclude<Part, "text">) => {
		const all = options(data).filter((o) => o.part === part && !chosen(q, o));
		const t = q.time, kin = part === "time" && t ? all.filter((o) => o.id[0] === t.key[0] && o.set.time && Math.abs(o.set.time.from - t.from) < 86_400_000 * 800 && (t.key[0] !== "m" || (o.name.split(" ")[0] === t.name.split(" ")[0] || Math.abs(o.set.time.from - t.from) < 86_400_000 * 63))) : all;
		const list = kin.map((o) => ({ o, n: count(data, { ...q, ...o.set }) })).filter((x) => x.n);
		if (part === "ws") list.sort((x, y) => y.n - x.n);
		return [...list.slice(0, 6).map(({ o, n }) => ({ id: o.id, label: o.name, description: number(n) })), { id: "any", label: { time: "Mikä aika tahansa", ws: "Mikä työtila tahansa", what: "Mitä tahansa" }[part], description: number(count(data, without(q, part))) }];
	};
	return (
		<>
			<div className="br-stick"><div className="br-field br-ask">
				<Icon name="search" />
				<input ref={input} data-home="" data-testid="field" aria-label="Kerro omin sanoin, mitä etsit" placeholder="Mitä etsit?" autoComplete="off" spellCheck={false} value={text} onChange={(e) => typed(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (text !== asked) ask(text); else if (narrowed(q)) openFirst(); } if (e.key === "Escape" && text) { e.preventDefault(); write(""); ask(""); } }} />
				{text ? <button type="button" className="br-clear" data-testid="clear" aria-label="Tyhjennä" onClick={() => { write(""); ask(""); input.current?.focus({ preventScroll: true }); }}><Icon name="cross" /></button> : null}
			</div>
			{narrowed(q) ? (
				// biome-ignore lint/a11y/useSemanticElements: what was understood, not a form's fieldset.
				<div role="group" className="br-read" aria-label="Näin tämä ymmärrettiin" data-testid="read">
					<Count n={items.length} what={q.what} />
					{(["what", "time", "ws"] as const).map((p) => q[p] ? (
						<Menu key={p} label={`Vaihda: ${partName(data, q, p)}`} triggerLabel={`Vaihda: ${partName(data, q, p)}`} triggerTestId={`fix-${p}`} triggerClassName="br-fix" placement="bottom start" trigger={<><span className={p === "ws" ? "cw-mono" : undefined}>{partName(data, q, p)}</span><Icon name="down" /></>} items={instead(p)} onAction={(id) => fix(p, id)} />
					) : null)}
					{q.text ? <Piece a={a} q={q} part="text" onClear={() => a.ask(without(q, "text"), asked)} /> : null}
					{left.length ? <Left /> : null}
				</div>
			) : null}</div>
			{narrowed(q) ? null : left.length ? <Left /> : tried.length ? (
				<ul className="br-try" aria-label="Esimerkiksi">{tried.map((s) => <li key={s}><button type="button" data-read="" data-testid={`try-${s.split(/[ ,]/)[0]}`} onClick={() => { write(s); ask(s); }}>{s}</button></li>)}</ul>
			) : null}
			{items.length ? <Flat a={a} items={items} /> : <Empty a={a} onPick={(next) => a.ask(next, asked)} />}
		</>
	);
}
