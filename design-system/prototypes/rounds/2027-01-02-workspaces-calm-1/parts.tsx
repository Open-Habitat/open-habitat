// What the three directions share: one line, one fold, the archive, the search.
import { type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { stretchOf } from "../../../../web/src/app/workspacesPageState";
import { rankGroups, stemsOf } from "../../../../web/src/app/switcherModel";
import { ControlButton, LinkRow } from "../../../../web/src/components/ControlElements";
import { HabitatMark } from "../../../../web/src/components/HabitatMark";
import { Icon, type IconName } from "../../../../web/src/components/Icon";
import { QuickTooltip } from "../../../../web/src/components/QuickTooltip";
import { markedParts } from "../../../../web/src/components/Switcher";
import { WorkspaceIcon } from "../../../../web/src/components/WorkspaceIcon";
import { ageOf, searchReply, type Space, type Talk } from "./data";
import { type Act, talkHref } from "./model";

export const iconOf = (w: Pick<Space, "name" | "emoji">) => ({
	name: w.name,
	glyph: { letters: w.name.slice(0, 2).toUpperCase(), hue: [...w.name].reduce((n, c) => n + c.charCodeAt(0), 0) % 8 },
	show: w.emoji ? { kind: "emoji" as const, value: w.emoji } : { kind: "glyph" as const },
	source: "",
});
export const SpaceIcon = ({ w, size = "s" }: { w: Space; size?: "s" | "m" }) => <WorkspaceIcon icon={iconOf(w)} size={size} />;

export function Mark({ t, size = 16 }: { t: Talk; size?: number }) {
	if (t.broken) return <HabitatMark state="error" size={size} />;
	if (t.state === "old") return <Icon name="archive" />;
	return t.state === "running" ? (
		<HabitatMark state="working" size={size} />
	) : t.state === "yours" ? (
		<HabitatMark state="waiting" size={size} {...(t.ask ? { ask: "question" as const } : {})} />
	) : (
		<HabitatMark state="idle" size={size} />
	);
}
export const said = (t: Talk) =>
	t.broken ?? (t.state === "running" ? "käynnissä" : t.ask ? "kysyy sinulta" : t.state === "yours" ? "uusi vastaus" : t.state === "old" ? "arkistoitu" : "hiljainen");
const wsName = (a: Act, id: string) => a.s.data.spaces.find((w) => w.id === id)?.name ?? "";
const Words = ({ text, terms }: { text: string; terms?: readonly string[] }) => (
	<>
		{terms
			? // biome-ignore lint/suspicious/noArrayIndexKey: parts of one fixed text.
				markedParts(text, terms).map((p, i) => (p.mark ? <mark key={i}>{p.text}</mark> : <span key={i}>{p.text}</span>))
			: text}
	</>
);

/** One conversation on one line. The press opens it; what else the line could
 * tell stays behind the arrow, where a direction has one. */
export function Line({ a, t, ws, when, terms, more, mark = true, peek }: {
	a: Act; t: Talk; ws?: boolean; when?: string; terms?: readonly string[]; more?: string; mark?: boolean;
	/** The line can tell more in its place (direction 3). */
	peek?: boolean;
}) {
	const key = `peek:${t.id}`;
	const open = !!peek && a.isOpen(key);
	return (
		<li className="cw-line" data-state={t.state} data-open={open || undefined}>
			<div className="cw-row">
				<LinkRow href={talkHref(t)} kind="inline" className="cw-open" data-testid={`line-${t.title}`}>
					{mark ? <span className="cw-mark"><Mark t={t} /></span> : null}
					<span className="cw-title"><Words text={t.title} terms={terms} /><span className="ah-visually-hidden">, {said(t)}</span></span>
					{t.broken ? <b className="cw-bad">{t.broken}</b> : null}
					{ws ? <span className="cw-ws">{wsName(a, t.ws)}</span> : null}
					{when ? <small>{when}</small> : null}
				</LinkRow>
				{peek ? <More open={open} name={t.title} id={`peek-${t.title}`} onPress={() => a.toggle(key)} /> : null}
			</div>
			{more ? <p className="cw-more"><Words text={more} terms={terms} /></p> : null}
			{open ? <Peek a={a} t={t} here={ws === false} /> : null}
		</li>
	);
}
export const More = ({ open, name, id, onPress }: { open: boolean; name: string; id: string; onPress: () => void }) => (
	<button type="button" className="cw-arrow" data-testid={id} aria-expanded={open} aria-label={`Lisää: ${name}`} onClick={onPress}>
		<Icon name={open ? "down" : "forward"} />
	</button>
);
function Peek({ a, t, here }: { a: Act; t: Talk; here?: boolean }) {
	const text = t.ask ?? (t.next ? t.next : (t.recap ?? t.reply));
	return (
		<div className="cw-peek">
			{text ? <p>{text}</p> : null}
			<small>
				{here ? "" : `${wsName(a, t.ws)} · `}{ageOf(t.min)}
			</small>
		</div>
	);
}

/** A part closed to its name and number. */
export function Fold({ a, id, name, count, mark, kind = "part", note, icon, children }: {
	a: Act; id: string; name: string; count?: number | string; mark?: ReactNode; kind?: "part" | "line" | "small"; note?: ReactNode; icon?: IconName; children: () => ReactNode;
}) {
	const open = a.isOpen(id);
	const H = kind === "small" ? "h3" : "h2";
	return (
		<section className="cw-fold" data-kind={kind} data-open={open || undefined} data-fold={id}>
			<H>
				<button type="button" data-testid={`fold-${id}`} aria-expanded={open} onClick={() => a.toggle(id)}>
					<Icon name={open ? "down" : "forward"} className="cw-chevron" />
					{icon ? <Icon name={icon} className="cw-folded-icon" /> : null}
					<span>{name}</span>
					{mark}
					{count === undefined ? null : <b>{count}</b>}
					{note}
				</button>
			</H>
			{open ? <div className="cw-body">{children()}</div> : null}
		</section>
	);
}

/* ---------- The archive ---------- */
const day = (t: number) => {
	const n = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 86_400_000);
	return n <= 0 ? "Tänään" : n === 1 ? "Eilen" : new Date(t).toLocaleDateString("fi", { day: "numeric", month: "numeric" });
};
const MONTH = ["tammikuu", "helmikuu", "maaliskuu", "huhtikuu", "toukokuu", "kesäkuu", "heinäkuu", "elokuu", "syyskuu", "lokakuu", "marraskuu", "joulukuu"];
function stretches(list: Talk[]) {
	const out: { key: string; name: string; items: Talk[] }[] = [];
	for (const t of list) {
		const s = stretchOf(t.archivedAt ?? 0, Date.now());
		const name = s.kind === "thisWeek" ? "Tällä viikolla" : s.kind === "lastWeek" ? "Viime viikolla" : s.month === new Date().getMonth() ? `Aiemmin ${MONTH[s.month]}ssa` : MONTH[s.month].replace(/^./, (c) => c.toUpperCase());
		const last = out.at(-1);
		if (last?.key === s.key) last.items.push(t);
		else out.push({ key: s.key, name, items: [t] });
	}
	return out;
}
/** The shared archive: weeks and months with their numbers, each opened in
 * its place. A short archive is not worth a second fold. */
export function Archive({ a, list, id = "archive", peek }: { a: Act; list: Talk[]; id?: string; peek?: boolean }) {
	const lines = (items: Talk[]) => (
		<ul className="cw-lines">
			{items.map((t) => <Line key={t.id} a={a} t={t} when={day(t.archivedAt ?? 0)} ws={id === "archive"} mark={false} peek={peek} />)}
		</ul>
	);
	return (
		<>
			{a.s.data.partial && id === "archive" ? (
				<p className="cw-partial" role="status">
					Vanhempia keskusteluja voi puuttua.
					<ControlButton size="inline" variant="secondary" data-testid="read-again" onPress={() => a.set({ data: { ...a.s.data, partial: false } })}>Lue uudelleen</ControlButton>
				</p>
			) : null}
			{list.length <= 12 ? lines(list) : stretches(list).map((s) => (
				<Fold key={s.key} a={a} id={`${id}:${s.key}`} name={s.name} count={s.items.length} kind="small">{() => lines(s.items)}</Fold>
			))}
		</>
	);
}
export const old = (a: Act) => a.s.data.talks.filter((t) => t.state === "old").sort((x, y) => (y.archivedAt ?? 0) - (x.archivedAt ?? 0));
export const archiveCount = (a: Act) => `${a.s.data.partial ? "yli " : ""}${a.s.data.partial ? Math.floor(old(a).length / 10) * 10 : old(a).length}`;
/** A gap in the archive is said on its closed line. */
export const gap = (a: Act) => (a.s.data.partial ? <em className="cw-gap"><Icon name="warning" />Osa puuttuu</em> : null);

/* ---------- The head and the search ---------- */
export function Head({ a }: { a: Act }) {
	const { find } = a.s;
	const button = useRef<HTMLDivElement>(null);
	const close = () => {
		a.set({ find: null });
		requestAnimationFrame(() => button.current?.querySelector("button")?.focus());
	};
	return (
		<header className="cw-head">
			{find === null ? (
				<>
					<h1 data-testid="calm-title">Työtilat</h1>
					<div ref={button}>
						<QuickTooltip label="Etsi">
							<ControlButton size="row" variant="quiet" presentation="icon" aria-label="Etsi keskusteluista" data-testid="find-open" onPress={() => a.set({ find: "" })}><Icon name="search" /></ControlButton>
						</QuickTooltip>
					</div>
					<QuickTooltip label="Uusi työtila">
						<ControlButton size="row" variant="quiet" presentation="icon" aria-label="Uusi työtila" data-testid="space-new" onPress={a.hint}><Icon name="folderPlus" /></ControlButton>
					</QuickTooltip>
				</>
			) : (
				<>
					<h1 className="ah-visually-hidden">Työtilat</h1>
					<Find value={find} onChange={(q) => a.set({ find: q })} onClose={close} />
				</>
			)}
		</header>
	);
}
function Find({ value, onChange, onClose }: { value: string; onChange: (q: string) => void; onClose: () => void }) {
	const field = useRef<HTMLInputElement>(null);
	useEffect(() => field.current?.focus({ preventScroll: true }), []);
	return (
		<div className="ws-find cw-find">
			<Icon name="search" />
			<input
				ref={field} data-testid="find-field" aria-label="Etsi keskusteluista ja työtiloista" placeholder="Etsi…" autoComplete="off" value={value}
				onChange={(e) => onChange(e.target.value)}
				onKeyDown={(e) => {
					if (e.key === "Escape") { e.preventDefault(); onClose(); }
					if (e.key === "Enter") document.querySelector<HTMLElement>(".cw-found .cw-open")?.click();
				}}
			/>
			<button type="button" data-testid="find-close" aria-label="Sulje haku" onClick={onClose}><Icon name="cross" /></button>
		</div>
	);
}
/** The same rule as Ctrl+K: names and messages, open ones and the archive. */
export function Found({ a }: { a: Act }) {
	const q = a.s.find ?? "";
	const [all, setAll] = useState(false);
	const terms = stemsOf(q);
	const { talks, spaces } = a.s.data;
	const byId = new Map(talks.map((t) => [t.id, t]));
	const groups = rankGroups(
		talks.map((t) => ({ agentId: t.id, href: talkHref(t), title: t.title, workspaceName: wsName(a, t.ws), archived: t.state === "old", changedAt: Date.now() - t.min * 60000 })),
		q, searchReply(q),
	);
	const places = spaces.filter((w) => terms.length && terms.every((s) => w.name.toLocaleLowerCase("fi").includes(s)));
	if (!terms.length) return null;
	if (!groups.length && !places.length) return <p className="cw-none" role="status">Ei osumia.</p>;
	const shown = all ? groups : groups.slice(0, 12);
	return (
		<div className="cw-found">
			<ul className="cw-lines">
				{places.map((w) => (
					<li key={w.id} className="cw-line"><div className="cw-row">
						<LinkRow href={`/workspaces/${w.id}`} kind="inline" className="cw-open"><span className="cw-mark"><SpaceIcon w={w} /></span><span className="cw-title cw-mono"><Words text={w.name} terms={terms} /></span></LinkRow>
					</div></li>
				))}
				{shown.map((g) => {
					const t = byId.get(g.conversation.agentId);
					return t ? <Line key={t.id} a={a} t={t} ws terms={terms} more={g.title ? undefined : g.hits[0]?.snippet} /> : null;
				})}
			</ul>
			{groups.length > shown.length ? <button type="button" className="cw-rest" data-testid="find-more" onClick={() => setAll(true)}>Vielä {groups.length - shown.length}</button> : null}
		</div>
	);
}

/** Arrows go from line to line, as in the sidebar. */
export function keys(e: KeyboardEvent<HTMLElement>) {
	const step = ({ ArrowDown: 1, ArrowUp: -1 } as Record<string, number>)[e.key];
	if (!step || (e.target as HTMLElement).closest("input, textarea, select, [role=menu]")) return;
	const all = [...e.currentTarget.querySelectorAll<HTMLElement>(".cw-open, .cw-fold button[aria-expanded], .cw-tile")];
	const here = (document.activeElement as HTMLElement)?.closest<HTMLElement>(".cw-row")?.querySelector<HTMLElement>(".cw-open") ?? (document.activeElement as HTMLElement);
	const next = all[all.indexOf(here) + step];
	if (all.indexOf(here) < 0 || !next) return;
	e.preventDefault();
	next.focus();
}
export const Start = ({ w, a, label }: { w: Space; a: Act; label?: boolean }) => label ? (
	<LinkRow href={`/workspaces/${w.id}?conversation=new`} kind="inline" className="cw-button" data-testid={`start-${w.name}`}><Icon name="plus" />Uusi keskustelu</LinkRow>
) : (
	<LinkRow href={`/workspaces/${w.id}?conversation=new`} kind="inline" className="cw-plus" aria-label={`Uusi keskustelu työtilassa ${w.name}`} data-testid={`start-${w.name}`}><Icon name="plus" /></LinkRow>
);
