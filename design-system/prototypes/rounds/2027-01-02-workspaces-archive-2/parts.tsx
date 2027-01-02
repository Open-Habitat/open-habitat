// What the directions share: one line, one fold, the head and its search field.
import { createContext, type KeyboardEvent, type ReactNode, useContext, useEffect, useRef } from "react";
import { ControlButton, LinkRow } from "../../../../web/src/components/ControlElements";
import { HabitatMark } from "../../../../web/src/components/HabitatMark";
import { Icon } from "../../../../web/src/components/Icon";
import { QuickTooltip } from "../../../../web/src/components/QuickTooltip";
import { markedParts } from "../../../../web/src/components/Switcher";
import { WorkspaceIcon } from "../../../../web/src/components/WorkspaceIcon";
import type { Space, Talk } from "./data";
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
export const wsName = (a: Act, id: string) => a.s.data.spaces.find((w) => w.id === id)?.name ?? "";
const Words = ({ text, terms }: { text: string; terms?: readonly string[] }) => (
	<>
		{terms
			? // biome-ignore lint/suspicious/noArrayIndexKey: parts of one fixed text.
				markedParts(text, terms).map((p, i) => (p.mark ? <mark key={i}>{p.text}</mark> : <span key={i}>{p.text}</span>))
			: text}
	</>
);

/** The words a search looks for, and where they were said. */
export const Sought = createContext<{ terms?: readonly string[]; said?: Map<string, string> }>({});

/** One conversation on one line; the press opens it. `place` tells apart the
 * same conversation shown in two places. */
export function Line({ a, t, ws, when, sameDay, mark = true, place = "" }: {
	a: Act; t: Talk; ws?: boolean; when?: string; sameDay?: boolean; mark?: boolean; place?: string;
}) {
	const { terms, said: where } = useContext(Sought);
	const more = where?.get(t.id);
	return (
		<li className="cw-line" data-state={t.state}>
			<div className="cw-row">
				<LinkRow href={talkHref(t)} kind="inline" className="cw-open" data-testid={`line-${t.title}`} data-row={`${place}|${t.id}`}>
					{mark ? <span className="cw-mark"><Mark t={t} /></span> : null}
					<span className="cw-title"><Words text={t.title} terms={terms} /><span className="ah-visually-hidden">, {said(t)}</span></span>
					{t.broken ? <b className="cw-bad">{t.broken}</b> : null}
					{ws ? <span className="cw-ws">{wsName(a, t.ws)}</span> : null}
					{when ? <small><span className={sameDay ? "ah-visually-hidden" : undefined}>{when}</span></small> : null}
				</LinkRow>
			</div>
			{more ? <p className="cw-more"><Words text={more} terms={terms} /></p> : null}
		</li>
	);
}

/** A part closed to its name and number. */
export function Fold({ a, id, name, count, mark, kind = "part", note, glance, first = false, children }: {
	a: Act; id: string; name: ReactNode; count?: number | string; mark?: ReactNode; kind?: "part" | "small"; note?: ReactNode;
	/** What a closed period held, in a few words. */
	glance?: ReactNode;
	/** Open before anyone has touched it. */
	first?: boolean; children: () => ReactNode;
}) {
	const open = a.isOpen(id, first);
	const H = kind === "small" ? "h3" : "h2";
	return (
		<section className="cw-fold" data-kind={kind} data-open={open || undefined} data-fold={id}>
			<H>
				<button type="button" data-testid={`fold-${id}`} aria-expanded={open} onClick={() => a.toggle(id, first)}>
					<Icon name={open ? "down" : "forward"} className="cw-chevron" />
					<span className="cw-name">{name}</span>
					{mark}
					{count === undefined ? null : <b>{count}</b>}
					{note}
					{glance ? <span className="ar-glance">{glance}</span> : null}
				</button>
			</H>
			{open ? <div className="cw-body">{children()}</div> : null}
		</section>
	);
}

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
/** Arrows go from line to line, as in the sidebar. */
export function keys(e: KeyboardEvent<HTMLElement>) {
	const step = ({ ArrowDown: 1, ArrowUp: -1 } as Record<string, number>)[e.key];
	if (!step || (e.target as HTMLElement).closest("input, textarea, select, [role=menu], [role=slider]")) return;
	const all = [...e.currentTarget.querySelectorAll<HTMLElement>(".cw-open, .cw button[aria-expanded]")];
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
