// The three directions of the Työtilat page.
import { Fragment } from "react";
import { LinkRow } from "../../../../web/src/components/ControlElements";
import { HabitatMark } from "../../../../web/src/components/HabitatMark";
import { Icon } from "../../../../web/src/components/Icon";
import type { Space } from "./data";
import { type Act, byName, inWs, waits } from "./model";
import { Archive, archiveCount, Fold, Found, gap, Head, keys, Line, More, old, SpaceIcon, Start } from "./parts";

const visible = (a: Act) => a.s.data.spaces.filter((w) => !w.hidden).sort(byName);
const hidden = (a: Act) => a.s.data.spaces.filter((w) => w.hidden);

/** What a workspace's closed line or tile says with a mark: how many wait, or
 * that something runs. Nothing at all when it is quiet. */
function Signs({ a, w }: { a: Act; w: Space }) {
	const own = waits(a.s.data, w.id);
	const runs = inWs(a.s.data, w.id, "running").length;
	const bad = own.some((t) => t.broken);
	return (
		<>
			{bad ? <span className="cw-sign"><HabitatMark state="error" size={16} /><span className="ah-visually-hidden">, pysähtynyt virheeseen</span></span> : null}
			{own.length ? (
				<span className="cw-sign cw-waits"><HabitatMark state="waiting" size={16} /><b>{own.length}</b><span className="ah-visually-hidden"> odottaa sinua</span></span>
			) : runs ? (
				<span className="cw-sign"><HabitatMark state="working" size={16} /><span className="ah-visually-hidden">, käynnissä</span></span>
			) : null}
		</>
	);
}
function Hidden({ a, kind }: { a: Act; kind: "small" | "line" }) {
	const list = hidden(a);
	if (!list.length) return null;
	return (
		<Fold a={a} id="hidden" name="Piilotetut" count={list.length} kind={kind}>
			{() => (
				<ul className="cw-lines">
					{list.map((w) => (
						<li key={w.id} className="cw-line"><div className="cw-row">
							<span className="cw-open cw-still"><span className="cw-title cw-mono">{w.name}</span></span>
							<button type="button" className="cw-button" data-testid={`restore-${w.name}`} aria-label={`Palauta ${w.name}`}
								onClick={() => a.set({ data: { ...a.s.data, spaces: a.s.data.spaces.map((x) => (x.id === w.id ? { ...x, hidden: false } : x)) } })}>Palauta</button>
						</div></li>
					))}
				</ul>
			)}
		</Fold>
	);
}
/** What is broken is said by name in every direction, closed or not. */
function Broken({ a }: { a: Act }) {
	const list = waits(a.s.data).filter((t) => t.broken);
	return list.length ? <ul className="cw-lines cw-broken">{list.map((t) => <Line key={t.id} a={a} t={t} />)}</ul> : null;
}

/* ---------- 1 Osat ---------- */
function Parts({ a }: { a: Act }) {
	const waiting = waits(a.s.data).filter((t) => !t.broken);
	const all = old(a);
	return (
		<div className="cw-parts">
			<Broken a={a} />
			{waiting.length ? (
				<Fold a={a} id="waits" name="Odottaa sinua" count={waiting.length} mark={<HabitatMark state="waiting" size={18} />}>
					{() => <ul className="cw-lines">{waiting.map((t) => <Line key={t.id} a={a} t={t} ws />)}</ul>}
				</Fold>
			) : null}
			<Fold a={a} id="spaces" name="Kaikki työtilat" count={visible(a).length}>
				{() => (
					<>
						<ul className="cw-names">
							{visible(a).map((w) => (
								<li key={w.id}>
									<LinkRow href={`/workspaces/${w.id}`} kind="inline" className="cw-open" data-testid={`space-${w.name}`}>
										<span className="cw-title cw-mono">{w.name}</span><Signs a={a} w={w} />
									</LinkRow>
									<Start a={a} w={w} />
								</li>
							))}
						</ul>
						<Hidden a={a} kind="small" />
					</>
				)}
			</Fold>
			{all.length ? <Fold a={a} id="archive" name="Arkisto" count={archiveCount(a)} note={gap(a)}>{() => <Archive a={a} list={all} />}</Fold> : null}
		</div>
	);
}

/* ---------- 2 Laatat ---------- */
/** Only one is open at a time, so the page never grows back into a flood. */
export function openOne(a: Act, id: string, prefix = "one:") {
	const key = prefix + id;
	const next = { ...a.s.opened };
	const was = next[key];
	for (const k of Object.keys(next)) if (k.startsWith(prefix)) delete next[k];
	if (!was) next[key] = true;
	a.set({ opened: next });
}
export function Inside({ a, w, page = true }: { a: Act; w: Space; page?: boolean }) {
	const own = inWs(a.s.data, w.id, "old");
	const now = [...waits(a.s.data, w.id), ...inWs(a.s.data, w.id, "running"), ...inWs(a.s.data, w.id, "quiet").slice(0, 3)];
	return (
		<>
			{page ? (
				<div className="cw-acts">
					<Start a={a} w={w} label />
					<LinkRow href={`/workspaces/${w.id}`} kind="inline" className="cw-button cw-soft" data-testid={`page-${w.name}`}>Työtilan sivu<Icon name="forward" /></LinkRow>
				</div>
			) : null}
			{now.length ? <ul className="cw-lines">{now.map((t) => <Line key={t.id} a={a} t={t} />)}</ul> : null}
			{own.length && page ? <Fold a={a} id={`old:${w.id}`} name="Arkisto" count={own.length} kind="small">{() => <Archive a={a} list={own} id={`old:${w.id}`} />}</Fold> : null}
		</>
	);
}
function Tiles({ a }: { a: Act }) {
	const all = old(a);
	const close = (e: React.KeyboardEvent, name: string, id: string) => {
		if (e.key !== "Escape") return;
		openOne(a, id);
		document.querySelector<HTMLElement>(`[data-testid="tile-${name}"]`)?.focus();
	};
	return (
		<>
			<Broken a={a} />
			<div className="cw-tiles">
				{visible(a).map((w) => {
					const open = a.isOpen(`one:${w.id}`);
					return (
						<Fragment key={w.id}>
							<button type="button" className="cw-tile" data-testid={`tile-${w.name}`} aria-expanded={open} title={w.name} onClick={() => openOne(a, w.id)}>
								<SpaceIcon w={w} size="m" /><span className="cw-title cw-mono">{w.name}</span><Signs a={a} w={w} />
							</button>
							{open ? (
								// biome-ignore lint/a11y/noStaticElementInteractions: Escape closes what the tile opened.
								<section className="cw-under" aria-label={w.name} data-testid="under" onKeyDown={(e) => close(e, w.name, w.id)}>
									<Inside a={a} w={w} />
								</section>
							) : null}
						</Fragment>
					);
				})}
				{all.length ? (
					<>
						<button type="button" className="cw-tile cw-wide" data-testid="tile-archive" aria-expanded={a.isOpen("one:archive")} onClick={() => openOne(a, "archive")}>
							<Icon name="archive" /><span className="cw-title">Arkisto</span>{gap(a)}<small>{archiveCount(a)}</small>
						</button>
						{a.isOpen("one:archive") ? (
							// biome-ignore lint/a11y/noStaticElementInteractions: Escape closes what the tile opened.
							<section className="cw-under" aria-label="Arkisto" data-testid="under" onKeyDown={(e) => close(e, "archive", "archive")}><Archive a={a} list={all} /></section>
						) : null}
					</>
				) : null}
			</div>
			<Hidden a={a} kind="small" />
		</>
	);
}

/* ---------- 3 Rivit ---------- */
function SpaceLine({ a, w }: { a: Act; w: Space }) {
	const key = `peek:${w.id}`;
	const open = a.isOpen(key);
	const latest = [...waits(a.s.data, w.id), ...inWs(a.s.data, w.id, "running", "quiet")].slice(0, 3);
	const archived = inWs(a.s.data, w.id, "old");
	return (
		<li className="cw-line" data-open={open || undefined}>
			<div className="cw-row">
				<LinkRow href={`/workspaces/${w.id}`} kind="inline" className="cw-open" data-testid={`space-${w.name}`}>
					<span className="cw-mark"><SpaceIcon w={w} /></span><span className="cw-title cw-mono">{w.name}</span><Signs a={a} w={w} />
				</LinkRow>
				<More open={open} name={w.name} id={`peek-${w.name}`} onPress={() => a.toggle(key)} />
			</div>
			{open ? (
				<div className="cw-inner">
					{latest.length ? <ul className="cw-lines">{latest.map((t) => <Line key={t.id} a={a} t={t} />)}</ul> : null}
					{archived.length ? <Fold a={a} id={`old:${w.id}`} name="Arkisto" count={archived.length} kind="small">{() => <Archive a={a} list={archived} id={`old:${w.id}`} />}</Fold> : null}
					<div className="cw-acts"><Start a={a} w={w} label /></div>
				</div>
			) : null}
		</li>
	);
}
function Lines({ a }: { a: Act }) {
	const waiting = waits(a.s.data);
	const used = (w: Space) => Math.min(...a.s.data.talks.filter((t) => t.ws === w.id && t.state !== "old").map((t) => t.min));
	const sorted = [...visible(a)].sort((x, y) => used(x) - used(y));
	const first = sorted.slice(0, 5);
	const rest = sorted.slice(5).sort(byName);
	const all = old(a);
	return (
		<div className="cw-plain">
			{waiting.length ? <ul className="cw-lines" aria-label="Odottaa sinua" data-testid="waiting">{waiting.map((t) => <Line key={t.id} a={a} t={t} peek />)}</ul> : null}
			<ul className="cw-lines" aria-label="Viimeksi käytetyt työtilat">{first.map((w) => <SpaceLine key={w.id} a={a} w={w} />)}</ul>
			<div className="cw-tail">
				{rest.length ? <Fold a={a} id="rest" name="Muut työtilat" count={rest.length} kind="line">{() => <><ul className="cw-lines">{rest.map((w) => <SpaceLine key={w.id} a={a} w={w} />)}</ul><Hidden a={a} kind="small" /></>}</Fold> : <Hidden a={a} kind="line" />}
				{all.length ? <Fold a={a} id="archive" name="Arkisto" count={archiveCount(a)} kind="line" note={gap(a)}>{() => <Archive a={a} list={all} peek />}</Fold> : null}
			</div>
		</div>
	);
}

export function CalmPage({ a }: { a: Act }) {
	const Body = [Parts, Tiles, Lines][a.s.v - 1];
	return (
		// biome-ignore lint/a11y/noStaticElementInteractions: Arrow keys move between lines, as on today's page.
		<div className="ah-ws-page cw" data-testid="calm-page" data-dir={a.s.v} onKeyDown={keys}>
			<Head a={a} />
			{a.s.find ? <Found a={a} /> : <Body a={a} />}
		</div>
	);
}
