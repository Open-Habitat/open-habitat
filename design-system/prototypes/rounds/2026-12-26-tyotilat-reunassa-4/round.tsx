import React, { type CSSProperties, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { Button, Link, RouterProvider } from "react-aria-components";
import { MemoryRouter, useLocation, useNavigate } from "react-router";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import "../../../../web/src/app/composerStack.css";
import { PLACE_ICONS, type RailPlace } from "../../../../web/src/components/AdaptiveRail";
import { ControlButton, LinkRow } from "../../../../web/src/components/ControlElements";
import { AssistantMessage, Composer, ConversationTimeline, UserMessage } from "../../../../web/src/components/Conversation";
import { ConversationFrame, ConversationStream } from "../../../../web/src/components/ConversationFrame";
import { HomeConversationGrid, HomeWorkspaces, type HomeConversation } from "../../../../web/src/components/HomeWorkspaces";
import { Icon } from "../../../../web/src/components/Icon";
import { Markdown } from "../../../../web/src/components/Markdown";
import { ModelChip } from "../../../../web/src/components/ModelChip";
import { AgentHeader, type AgentNavModel, AppShell, ArchivedWorkspaces, NowSections, WorkspaceNavRow, WorkspaceRail } from "../../../../web/src/components/Navigation";
import { QuickTooltip, TooltipSide } from "../../../../web/src/components/QuickTooltip";
import { QuietSection } from "../../../../web/src/components/QuietSection";
import type { SectionChoice } from "../../../../web/src/components/SectionFilter";
import { BrowserBar, BrowserFrame, BrowserPanel } from "../../../../web/src/components/ServerBrowser";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { SearchDoor } from "../../../../web/src/components/Switcher";
import { TerminalToggle } from "../../../../web/src/components/TerminalPanel";
import { ViewSplit } from "../../../../web/src/components/ViewPanel";
import { WorkspaceActions } from "../../../../web/src/components/WorkspaceActions";
import { WorkspaceIcon, type WorkspaceIconModel } from "../../../../web/src/components/WorkspaceIcon";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import { serverBrowserText } from "../../../../web/src/text/serverBrowser";
import { COMPARE, type Dir, DONE, EMOJI, hiddenOf, HINTS, ITEMS, type Lang, LINES, MAIN, type Moment, MOMENTS, NAMES, type PlaceId, PLACES, type Row, ROWS, spacesOf, STARTS, type Step, TASKS, usedOf, USER, WALKS } from "./text";
import "./round.css";

// server-browser-hard-to-find, round 4: Työtilat is a place of its own in the
// chosen strip (round 3's Kevyt). The axis is what a press on it brings: 1 a
// page, 2 a list beside the strip, 3 a choice that narrows the column. 0 is
// Kevyt with the list still in the column, a switch for comparison.
// Everything but the parts named .pl- is a production component. All content
// is invented.

export const title = "Työtilat reunassa";
export const check = {
  ready: ".pl-app .ah-app-shell",
  clicks: [
    ["#again", "#plus", "#next"],
    ["#again", "#plus", "#next"],
    ["#again", "#plus", "#next"],
  ],
};

setPersonalLanguage("fi");
const noop = () => {};
const pending = () => new Promise<never>(() => {});
const T0 = Date.now();
const MODEL = "anthropic/claude-opus-5-5";
const SOURCES = { commands: async () => ({ answered_by: "running" as const, commands: [] }), files: async () => ({ files: [], matched: 0, truncated: false }), workspaceName: "kotitalous" } as never;
const SPEECH = { onOpenSettings: noop, deps: { mint: pending, microphone: pending, capture: pending, socket: () => { throw new Error("no stream"); }, now: () => Date.now(), setInterval: (f: () => void, ms: number) => window.setInterval(f, ms), clearInterval: (id: number) => window.clearInterval(id) } } as never;

/* ---------- The window's size, as the product should believe it ----------
   Production CSS and components ask the window for its size. Here the product
   is drawn in a window of a named height or as a phone, so the queries are
   answered as that window would. */

type Win = { width?: number; height: number } | null;
let win: Win = null;
const holds = (yes: boolean) => (yes ? "(min-width: 0px)" : "(min-width: 99999px)");
const answer = (q: string, w: NonNullable<Win>) =>
  q.replace(/\(\s*(max|min)-(width|height)\s*:\s*([\d.]+)(px|rem)\s*\)/g, (all, side, dim: "width" | "height", n, unit) => {
    const size = w[dim];
    if (size === undefined) return all;
    const limit = Number(n) * (unit === "rem" ? 16 : 1);
    return holds(side === "max" ? size <= limit : size >= limit);
  }).replace(/\(\s*width\s*<=\s*([\d.]+)px\s*\)/g, (all, n) => (w.width === undefined ? all : holds(w.width <= Number(n))));
const realMatch = window.matchMedia.bind(window);
window.matchMedia = (q: string) => realMatch(win ? answer(q, win) : q);
const original = new Map<CSSMediaRule, string>();
function pretend(next: Win) {
  if (JSON.stringify(next) === JSON.stringify(win)) return;
  win = next;
  const walk = (rules: CSSRuleList) => {
    for (const r of Array.from(rules)) {
      if (r instanceof CSSMediaRule) {
        if (!original.has(r)) original.set(r, r.media.mediaText);
        const was = original.get(r)!;
        const text = win ? answer(was, win) : was;
        if (r.media.mediaText !== text) r.media.mediaText = text;
      }
      if ("cssRules" in r) walk((r as CSSGroupingRule).cssRules);
    }
  };
  for (const s of Array.from(document.styleSheets)) walk(s.cssRules);
}

/* ---------- State ---------- */

type Kind = "stopped" | "idle" | "person";
type St = {
  kind: Kind; panel: string | null; page: "new" | "bills"; rest: Kind;
  spaces: string[]; hidden: string[]; rows: Row[]; clone: boolean;
  /** 3: the workspace the column is narrowed to. */
  pick: string | null;
  /** The column's sections' own filters, as today. */
  only: Record<"yours" | "running" | "quiet", string | null>;
  /** 2 and 3: the list is open. */
  open: boolean;
  back: string; refreshed: number;
};
type Api = {
  st: St; dir: Dir; phone: boolean; plus: boolean; iconed: boolean; lang: Lang; moment: Moment; rest: Kind;
  look: () => void; done: () => void; set: (p: Partial<St>) => void; say: (t: string) => void;
  /** Leave for a page; the list and the phone's drawer close. */
  go: (path: string) => void;
  draft: string; setDraft: (t: string) => void;
};

/** The browser's picture from round 1: a window, not a pointer. */
const WindowIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="4.5" width="18" height="15" rx="2.5" /><path d="M3 9.5h18M6.2 7h.01M9 7h.01" />
  </svg>
);
/** Työtilat: two folders. The product draws a workspace as a folder; one
 * folder alone would read as files, and a pile as Tuotokset. */
const SpacesIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M2.5 11a1.6 1.6 0 0 1 1.6-1.6h3.1l1.7 1.8h6a1.6 1.6 0 0 1 1.6 1.6v5.6a1.6 1.6 0 0 1-1.6 1.6H4.1a1.6 1.6 0 0 1-1.6-1.6z" />
    <path d="M7.5 6.2a1.6 1.6 0 0 1 1.6-1.6h3.1l1.7 1.8h6a1.6 1.6 0 0 1 1.6 1.6v5.6a1.6 1.6 0 0 1-1.6 1.6" />
  </svg>
);
const Picture = ({ id }: { id: PlaceId }) => (id === "browser" ? <WindowIcon /> : id === "spaces" ? <SpacesIcon /> : <Icon name={id === "search" ? "search" : PLACE_ICONS[id]} />);
const iconOf = (ws: string): WorkspaceIconModel => ({ name: ws, glyph: { letters: ws.slice(0, 2).toUpperCase(), hue: ([...ws].reduce((n, c) => n + c.charCodeAt(0), 0) % 8) }, show: EMOJI[ws] ? { kind: "emoji", value: EMOJI[ws] } : { kind: "glyph" }, source: "" });
/** A workspace's mark in a list: a folder as today, or its icon while those
 * are on (workspace-icons, experimental). */
const Tile = ({ ws, iconed }: { ws: string; iconed: boolean }) => (iconed ? <WorkspaceIcon icon={iconOf(ws)} size="m" /> : <Icon name="folder" className="pl-folder" />);
const nameOf = (p: (typeof PLACES)[number], lang: Lang) => (lang === "fi" ? p.short : p[lang]);
const byName = (a: string, b: string) => a.localeCompare(b, "fi");
const wsPath = (ws: string) => `/w/${encodeURIComponent(ws)}`;
const newPath = (ws: string) => `/new/${encodeURIComponent(ws)}`;
const wsIn = (path: string, st: St) => (path.startsWith("/c/") ? st.rows.find((r) => path === `/c/${r.id}`)?.ws : path.startsWith("/w/") || path.startsWith("/new/") ? decodeURIComponent(path.split("/")[2]) : undefined);
const countOf = (st: St, ws: string, state: Row["state"]) => st.rows.filter((r) => r.ws === ws && r.state === state).length;
const workspace = (ws: string) => ({ workspace_id: ws, name: ws, display_name: ws, visibility: "visible", kind: "directory", mutation_state: "allowed", path: `~/${ws}`, facts: [], git_summary: { branch: "main", dirty_count: 0 } }) as never;
const conversation = (r: Row): HomeConversation => ({ id: r.id, href: `/c/${r.id}`, title: r.title, workspace: r.ws, workspaceId: r.ws, browserSession: true, process: r.min < 1440 ? "running" : "confirmed_exited", attention: "seen", history: "readable", status: { activity: r.state === "running" ? "working" : r.state === "yours" ? "waiting" : "closed", label: r.state === "running" ? "Työskentelee" : r.state === "yours" ? "Sinun vuorosi" : `Hiljainen · ${usedOf(r.ws, [r])}`, yourTurn: r.state === "yours", newReply: false } }) as never;

/* ---------- The strip ---------- */

/** What lives in a place, for its mark, as round 3 settled: a filled number
 * waits for the person, an arc is at work. The words say it too. */
type Live = { kind: "ask" | "work" | "mine"; n?: number; said: string };
function liveOf(api: Api, id: PlaceId): Live | undefined {
  if (id === "browser" && api.st.kind === "person") return { kind: "mine", said: "sinä ohjaat" };
  // Waiting and running conversations are in the column beside, or its marks;
  // only what has no other place is marked here.
  if (id === "spaces" && api.st.clone) return { kind: "work", said: "1 työtila kopioituu" };
}
const Mark = ({ live }: { live?: Live }) => (live ? <i className="pl-live" data-kind={live.kind} aria-hidden="true">{live.n}</i> : null);

function Spot({ id, name, said, live, href, current, pressed, expanded, narrowed, onPress, picture, quiet, lang }: {
  id: string; name?: string; said: string; live?: Live; href?: string; current?: boolean; pressed?: boolean; expanded?: boolean; narrowed?: boolean; onPress: () => void; picture: ReactNode; quiet?: boolean; lang?: Lang;
}) {
  const words = live ? `${said}, ${live.said}` : said;
  const body = <><span className="pl-pic">{picture}<Mark live={live} /></span>{name ? <span className="pl-name" lang={lang}>{name}</span> : null}</>;
  const common = { className: "pl-place", "data-testid": `place-${id}`, "aria-label": words, "data-quiet": quiet || undefined, "data-narrowed": narrowed || undefined };
  const el = href
    ? <Link {...common} href={href} aria-current={current ? "page" : undefined}>{body}</Link>
    : <Button {...common} data-on={current || pressed || undefined} data-open={expanded || undefined} aria-pressed={pressed} aria-expanded={expanded} aria-current={current ? "true" : undefined} onPress={onPress}>{body}</Button>;
  return <RouterProvider navigate={onPress}>{!name || words !== name ? <QuickTooltip label={words}>{el}</QuickTooltip> : el}</RouterProvider>;
}

/** Tab goes through the strip as before; the arrows are a shortcut in it. */
function arrows(e: React.KeyboardEvent<HTMLElement>) {
  const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
  if ((!step && e.key !== "Home" && e.key !== "End") || e.altKey) return;
  const all = [...e.currentTarget.querySelectorAll<HTMLElement>(".pl-place")];
  const at = all.indexOf(document.activeElement as HTMLElement);
  if (at < 0) return;
  e.preventDefault();
  all[e.key === "Home" ? 0 : e.key === "End" ? all.length - 1 : (at + step! + all.length) % all.length]?.focus();
}

const Fold = ({ collapsed, onPress }: { collapsed: boolean; onPress: () => void }) => (
  <Spot id="fold" quiet said={collapsed ? "Näytä luettelot" : "Piilota luettelot"} picture={<Icon name={collapsed ? "forward" : "back"} />} onPress={onPress} />
);

/** Another round's large plus, as a switch. It starts in the workspace one is
 * in; in 3 the narrowing says which. */
function Plus({ api, corner }: { api: Api; corner?: boolean }) {
  const { pathname } = useLocation();
  const ws = (api.dir === 3 && api.st.pick) || wsIn(pathname, api.st) || api.st.rows[0]?.ws || api.st.spaces[0];
  return <button type="button" className="pl-plus" data-corner={corner || undefined} data-testid="new-plus" aria-label="Uusi keskustelu" onClick={() => (ws ? api.go(newPath(ws)) : api.go("/add"))}><Icon name="plus" />{corner ? null : <span>Uusi keskustelu</span>}</button>;
}

/* ---------- The workspaces, as a list (2 and 3) and as a page (1) ---------- */

const FIND_FROM = 12; // the product's own limit for its filter field

/** Finding by name, shared: starts first, then anywhere in the name. */
function useFind(all: string[]) {
  const [term, setTerm] = useState("");
  const q = term.trim().toLocaleLowerCase("fi");
  const hits = all.filter((w) => w.toLocaleLowerCase("fi").includes(q)).sort((a, b) => Number(b.startsWith(q)) - Number(a.startsWith(q)) || byName(a, b));
  return { term, setTerm, q, hits };
}
/** Enter takes the first hit, with Shift a new conversation in it; the arrows
 * walk the rows. */
function listKeys(e: React.KeyboardEvent<HTMLElement>) {
  const rows = [...e.currentTarget.querySelectorAll<HTMLElement>("[data-space]")];
  const at = rows.indexOf(document.activeElement as HTMLElement);
  const inField = (e.target as HTMLElement).tagName === "INPUT";
  if (e.key === "Enter" && (inField || (at >= 0 && e.shiftKey))) {
    const row = rows[Math.max(0, at)];
    if (!row) return;
    e.preventDefault();
    (e.shiftKey ? row.closest("li")!.querySelector<HTMLElement>("[data-start]")! : row).click();
  } else if (e.key === "ArrowDown" || (e.key === "ArrowUp" && at >= 0)) {
    e.preventDefault();
    const next = rows[at + (e.key === "ArrowDown" ? 1 : -1)];
    (next ?? (e.key === "ArrowUp" ? e.currentTarget.querySelector<HTMLElement>("input") : null))?.focus();
  }
}
const Find = ({ term, setTerm, phone }: { term: string; setTerm: (t: string) => void; phone: boolean }) => (
  <div className="pl-find"><Icon name="search" /><input data-testid="space-find" type="text" autoFocus={!phone} autoComplete="off" aria-label="Etsi työtilaa" placeholder="Etsi työtilaa" value={term} onChange={(e) => setTerm(e.target.value)} />{term ? <button type="button" aria-label="Tyhjennä" onClick={() => setTerm("")}><Icon name="cross" /></button> : null}</div>
);
const Start = ({ api, ws }: { api: Api; ws: string }) => (
  <QuickTooltip label={`Uusi keskustelu: ${ws}`}><ControlButton size="row" variant="quiet" className="pl-start" data-start="" data-testid={`start-${ws}`} aria-label={`Uusi keskustelu työtilassa ${ws}`} onPress={() => api.go(newPath(ws))}><Icon name="plus" /></ControlButton></QuickTooltip>
);
function Hidden({ api, force }: { api: Api; force: string }) {
  const [open, setOpen] = useState(false);
  const all = api.st.hidden.filter((w) => w.includes(force));
  if (!all.length) return null;
  const shown = open || !!force;
  return <div className="pl-hidden">
    <button type="button" data-testid="space-hidden" aria-expanded={shown} onClick={() => setOpen(!open)}><Icon name={shown ? "down" : "forward"} />Piilotetut <span className="ah-rail-count">{all.length}</span></button>
    {shown ? <ul>{all.map((w) => <li key={w}><span>{w}</span><ControlButton size="inline" variant="secondary" data-testid={`restore-${w}`} aria-label={`Palauta ${w}`} onPress={() => { api.set({ hidden: api.st.hidden.filter((x) => x !== w), spaces: [...api.st.spaces, w], back: w }); api.say(`${w} on taas näkyvissä.`); }}>Palauta</ControlButton></li>)}</ul> : null}
  </div>;
}
const refresh = (api: Api) => () => { api.set({ refreshed: api.st.refreshed + 1 }); api.say("Luettelo on ajan tasalla."); };
const Refresh = ({ api }: { api: Api }) => <QuickTooltip label="Päivitä luettelo"><ControlButton size="row" variant="quiet" data-testid="space-refresh" aria-label="Päivitä luettelo" onPress={refresh(api)}><Icon name="refresh" /></ControlButton></QuickTooltip>;
const Clone = () => <p className="pl-clone" role="status"><i className="pl-live" data-kind="work" aria-hidden="true" /><span><b>matkablogi</b> kopioituu GitHubista</span></p>;
const Nothing = ({ api }: { api: Api }) => (
  <div className="pl-none"><b>Ei vielä työtiloja</b><p>Työtila on kansio, jossa agentti tekee yhtä asiaa: sen tiedostot ja keskustelut pysyvät yhdessä.</p>
    <ControlButton size="row" variant="primary" data-testid="space-new" onPress={() => api.go("/add")}><Icon name="plus" />Lisää ensimmäinen työtila</ControlButton></div>
);

/** 2 and 3: every workspace by name, as in today's list, so each keeps its
 * place. `onPick` is the whole difference between the two. */
function SpaceList({ api, onPick, current, all }: { api: Api; onPick: (ws: string) => void; current?: string; all?: () => void }) {
  const { st, phone } = api;
  const { term, setTerm, q, hits } = useFind(st.spaces);
  const box = useRef<HTMLDivElement>(null);
  const field = st.spaces.length > FIND_FROM;
  useEffect(() => { if (!field && !phone) (box.current?.querySelector<HTMLElement>("[data-space], [data-testid='space-new']"))?.focus({ preventScroll: true }); }, []);
  useEffect(() => { box.current?.querySelector(".pl-rows")?.scrollTo(0, 0); }, [q]);
  if (!st.spaces.length) return <Nothing api={api} />;
  return (
    <div className="pl-list" ref={box} onKeyDown={listKeys}>
      {field ? <Find term={term} setTerm={setTerm} phone={phone} /> : null}
      <div className="pl-rows">
        {st.clone ? <Clone /> : null}
        {all ? <button type="button" className="pl-all" data-testid="space-all" onClick={all}><Icon name="grid" /><span>Kaikki työtilat</span></button> : null}
        <ul>{hits.map((w, i) => {
          const n = countOf(st, w, "yours");
          const run = countOf(st, w, "running");
          const said = [n ? `${n} odottaa sinua` : "", run ? `${run} käynnissä` : ""].filter(Boolean).join(", ");
          return <li key={w} data-first={(!!q && i === 0) || undefined}>
            <button type="button" className="pl-row" data-space="" data-testid={`space-${w}`} title={said || undefined} aria-label={said ? `${w}, ${said}` : w} aria-current={current === w ? "true" : undefined} onClick={() => onPick(w)}>
              <Tile ws={w} iconed={api.iconed} /><span>{w}</span>{run ? <i className="pl-live" data-kind="work" aria-hidden="true" /> : null}{n ? <i className="pl-live" data-kind="ask" aria-hidden="true">{n}</i> : null}
            </button><Start api={api} ws={w} /></li>;
        })}</ul>
        {hits.length ? null : <p className="pl-empty">Ei työtilaa nimellä ”{term.trim()}”.</p>}
        <Hidden key={String(!!q)} api={api} force={q} />
      </div>
      <footer><ControlButton size="row" variant="quiet" data-testid="space-new" onPress={() => api.go("/add")}><Icon name="folderPlus" /><span>Uusi työtila</span></ControlButton><Refresh api={api} /></footer>
      {field && !phone ? <p className="pl-keys"><kbd>Enter</kbd> {api.dir === 3 ? "rajaa" : "avaa"} <kbd>Vaihto Enter</kbd> uusi keskustelu</p> : null}
    </div>
  );
}

/** 2: over the column at the button; on a phone over the menu. */
function Pop({ api, children }: { api: Api; children: ReactNode }) {
  const me = useRef<HTMLDivElement>(null);
  const [host, setHost] = useState<HTMLElement | null>(null);
  const [at, setAt] = useState<CSSProperties>({ opacity: 0 });
  useEffect(() => { setHost(document.querySelector<HTMLElement>(".pl-app")); }, []);
  const door = () => host?.querySelector<HTMLElement>('[data-testid="place-spaces"]');
  const close = () => { api.set({ open: false }); };
  useLayoutEffect(() => {
    if (!host || !me.current) return;
    if (api.phone) return setAt({});
    const b = door()!.getBoundingClientRect();
    const a = host.getBoundingClientRect();
    // The page may be drawn smaller than its true size.
    const k = a.width / host.offsetWidth;
    const top = (b.top - a.top) / k - 6;
    setAt({ left: (b.right - a.left) / k + 4, top: Math.max(8, Math.min(host.offsetHeight - me.current.offsetHeight - 8, top)) });
  }, [host, api.st.hidden.length]);
  useEffect(() => {
    if (!host) return;
    const out = (e: Event) => { const t = e.target as Node; if (host.contains(t) && !me.current?.contains(t) && !door()?.contains(t)) close(); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); close(); door()?.focus(); } };
    document.addEventListener("pointerdown", out); document.addEventListener("keydown", key, true);
    return () => { document.removeEventListener("pointerdown", out); document.removeEventListener("keydown", key, true); };
  }, [host]);
  if (!host) return null;
  return createPortal(<div ref={me} className="pl-pop" data-sheet={api.phone || undefined} role="dialog" aria-label="Työtilat" style={at}>
    <header><h2>Työtilat <span className="ah-rail-count">{api.st.spaces.length || null}</span></h2><ControlButton size="row" variant="quiet" aria-label="Sulje" data-testid="space-close" onPress={close}><Icon name="cross" /></ControlButton></header>
    {children}</div>, host);
}

/** 1: the page. What is going on first, then the rest by name. */
function SpacesPage({ api }: { api: Api }) {
  const { st, phone } = api;
  const { term, setTerm, q, hits } = useFind(st.spaces);
  const live = (w: string) => countOf(st, w, "yours") + countOf(st, w, "running") > 0;
  const now = q ? [] : st.spaces.filter(live).sort((a, b) => Number(!!countOf(st, b, "yours")) - Number(!!countOf(st, a, "yours")) || byName(a, b));
  const rest = q ? hits : st.spaces.filter((w) => !live(w)).sort(byName);
  const order = { yours: 0, running: 1, quiet: 2 };
  const talks = (w: string) => st.rows.filter((r) => r.ws === w).sort((a, b) => order[a.state] - order[b.state] || a.min - b.min);
  const title = (w: string) => <button type="button" className="pl-row" data-space="" data-testid={`space-${w}`} onClick={() => api.go(wsPath(w))}><Tile ws={w} iconed={api.iconed} /><span>{w}</span><small>{q && live(w) ? "kesken" : usedOf(w, st.rows)}</small></button>;
  const n = (s: Row["state"]) => st.rows.filter((r) => r.state === s).length;
  return (
    <div className="pl-page" data-testid="spaces-page" onKeyDown={listKeys}>
      <header><div><h1>Työtilat</h1>{st.spaces.length ? <p>{st.spaces.length === 1 ? "1 työtila" : `${st.spaces.length} työtilaa`} · {n("yours")} odottaa sinua · {n("running")} käynnissä</p> : null}</div>
        {st.spaces.length ? <><Refresh api={api} /><ControlButton size="row" variant="secondary" data-testid="space-new" onPress={() => api.go("/add")}><Icon name="folderPlus" />Uusi työtila</ControlButton></> : null}</header>
      {st.spaces.length ? null : <Nothing api={api} />}
      {st.spaces.length > FIND_FROM ? <Find term={term} setTerm={setTerm} phone={phone} /> : null}
      {st.clone ? <Clone /> : null}
      {now.length ? <section aria-labelledby="pl-now"><h2 id="pl-now">Kesken</h2><ul className="pl-now">{now.map((w) => {
        const all = talks(w);
        return <li key={w} data-seen={w}><div>{title(w)}<Start api={api} ws={w} /></div>
          <ul>{all.slice(0, 3).map((r) => <li key={r.id}><button type="button" data-testid={`talk-${r.id}`} onClick={() => api.go(`/c/${r.id}`)}><i className="pl-dot" data-state={r.state} aria-hidden="true" /><span>{r.title}</span><small>{r.state === "yours" ? "Sinun vuorosi" : r.state === "running" ? "Työskentelee" : usedOf(w, [r])}</small></button></li>)}
            {all.length > 3 ? <li><button type="button" onClick={() => api.go(wsPath(w))}><i aria-hidden="true" /><small>{all.length - 3} muuta</small></button></li> : null}</ul></li>;
      })}</ul></section> : null}
      {rest.length ? <section aria-label={q ? "Osumat" : "Muut"}>{now.length ? <h2>Muut</h2> : null}<ul className="pl-rest">{rest.map((w, i) => <li key={w} data-first={(!!q && i === 0) || undefined}>{title(w)}<Start api={api} ws={w} /></li>)}</ul></section> : st.spaces.length && q ? <p className="pl-empty">Ei työtilaa nimellä ”{term.trim()}”.</p> : null}
      <Hidden key={String(!!q)} api={api} force={q} />
    </div>
  );
}

/** 3: what the column is narrowed to, above its conversations. */
function Narrowed({ api, path }: { api: Api; path: string }) {
  const ws = api.st.pick!;
  const off = () => { api.set({ pick: null }); if (!api.phone) queueMicrotask(() => document.querySelector<HTMLElement>('[data-testid="place-spaces"]')?.focus()); };
  const away = api.st.rows.filter((r) => r.state === "yours" && r.ws !== ws).length;
  return (
    <div className="pl-narrow" data-seen={ws} role="group" aria-label={`Rajattu työtilaan ${ws}`}>
      <div><button type="button" className="pl-row" data-testid="narrow-page" aria-current={path === wsPath(ws) ? "page" : undefined} title="Avaa työtilan sivu" onClick={() => api.go(wsPath(ws))}><Tile ws={ws} iconed={api.iconed} /><span>{ws}</span><Icon name="forward" /></button>
        <Start api={api} ws={ws} />
        <QuickTooltip label="Näytä kaikki työtilat"><ControlButton size="row" variant="quiet" data-testid="narrow-off" aria-label="Näytä kaikki työtilat" onPress={off}><Icon name="cross" /></ControlButton></QuickTooltip></div>
      {away ? <button type="button" className="pl-away" data-testid="narrow-away" onClick={off}><i className="pl-live" data-kind="ask" aria-hidden="true">{away}</i>odottaa muissa työtiloissa</button> : null}
    </div>
  );
}

/* ---------- The rail ---------- */

function Rail({ api, path, startNarrow }: { api: Api; path: string; startNarrow: boolean }) {
  const { dir, phone, st } = api;
  const [narrow, setNarrow] = useState(startNarrow);
  const [folded, setFolded] = useState(phone);
  const [filter, setFilter] = useState("");
  const collapsed = narrow && !phone;
  const nav = useNavigate();
  const here = wsIn(path, st);
  const home = path.startsWith("/w/") ? here : undefined;
  const rows = st.rows.filter((r) => st.spaces.includes(r.ws)).map((r) => {
    const word = r.state === "running" ? "Työskentelee" : r.state === "yours" ? "Sinun vuorosi" : "Odottaa";
    return { state: r.state, model: { agentId: r.id, href: `/c/${r.id}`, title: r.title, workspaceId: r.ws, workspaceName: r.ws, ...(api.iconed ? { workspaceIcon: iconOf(r.ws) } : {}), changedAt: T0 - r.min * 60_000, selected: path === `/c/${r.id}`, detail: `${r.ws} · ${word}`, controlLabel: "", activityLabel: word, activity: r.state === "running" ? "working" : "waiting" } as AgentNavModel };
  });
  const list = (s: Row["state"]) => rows.filter((r) => r.state === s).map((r) => r.model);
  const known = [...st.spaces].sort(byName).map((w) => ({ id: w, name: w, ...(api.iconed ? { icon: iconOf(w) } : {}) }));
  // 3 has one choice for the column; elsewhere each section keeps its own.
  const choice = (s: keyof St["only"]): SectionChoice => (dir === 3 ? { workspace: st.pick, onWorkspace: (w) => api.set({ pick: w }) } : { workspace: st.only[s], onWorkspace: (w) => api.set({ only: { ...st.only, [s]: w } }) });
  const base = (id: RailPlace["id"], testId: string, label: string, href: string): RailPlace => ({ id, testId, label, href, current: path === href, onNavigate: (h) => nav(h) });
  const today: RailPlace[] = [base("home", "home-link", "Etusivu", "/workspaces"), base("shares", "rail-shares", "Tuotokset", "/shares")];
  const places = PLACES.filter((p) => p.id !== "spaces" || dir !== 0);
  const inSpaces = path === "/spaces" || path === "/add" || path.startsWith("/w/");
  const press = (id: PlaceId) => () => {
    const p = PLACES.find((x) => x.id === id)!;
    if (id === "spaces") { if (dir === 1) api.go("/spaces"); else { if (dir === 3 && collapsed) setNarrow(false); api.set({ open: !st.open }); } }
    else if (p.href) api.go(p.href);
    else if (id === "browser") api.look();
    else api.say("Haku aukeaa ruudun keskelle kuten nyt.");
  };
  const pick = dir === 3 ? st.pick : null;
  const links = places.map((p) => {
    const spaces = p.id === "spaces";
    const full = p.id === "search" ? `${p.label} · Ctrl+K` : spaces && pick ? `Työtilat, rajattu: ${pick}` : p.label;
    return <Spot key={p.id} id={p.id} lang={spaces && pick ? "fi" : api.lang} name={spaces && pick ? pick : nameOf(p, api.lang)} said={full} live={liveOf(api, p.id)} href={spaces && dir === 1 ? "/spaces" : p.href} narrowed={spaces && !!pick}
      current={spaces ? inSpaces && !(dir === 1 && path !== "/spaces") : path === p.href} expanded={spaces && dir > 1 ? st.open : undefined} pressed={p.id === "browser" ? st.panel === "browser" : undefined}
      picture={spaces && pick ? <WorkspaceIcon icon={api.iconed ? iconOf(pick) : { ...iconOf(pick), show: { kind: "glyph" } }} size="s" /> : <Picture id={p.id} />} onPress={press(p.id)} />;
  });
  const row = (p: (typeof PLACES)[number]) => {
    const spaces = p.id === "spaces";
    return <div className="ah-rail-home-row" key={p.id}>
      <LinkRow href={p.href ?? (spaces ? "/spaces" : "/selain")} onNavigate={press(p.id)} data-testid={`place-${p.id}`} kind="home" current={spaces ? inSpaces : path === p.href} className="ah-rail-home">
        <Picture id={p.id} /><span className="ah-rail-home-label">{p.label}</span>{spaces ? <span className="pl-end">{pick ?? (st.spaces.length || "")}</span> : null}
      </LinkRow>
    </div>;
  };
  const doorway = { label: "Hae keskusteluista", keyHint: "Ctrl+K", onOpen: press("search") };
  const fold = <Fold collapsed={collapsed} onPress={() => { setNarrow(!narrow); api.set({ open: false }); }} />;
  const strip = phone ? places.filter((p) => p.id !== "home" && p.id !== "search").map(row)
    : <TooltipSide.Provider value="end"><div className="pl-edge" onKeyDown={arrows}><div className="pl-places" role="group" aria-label="Paikat">{links}</div>{collapsed ? null : fold}</div></TooltipSide.Provider>;
  const current = home ?? here;
  const toDoor = () => { api.set({ open: false }); document.querySelector<HTMLElement>('[data-testid="place-spaces"]')?.focus(); };
  const choose = (w: string) => {
    // With one workspace there is nothing to narrow, so it opens.
    if (st.spaces.length === 1) return api.go(wsPath(w));
    api.set({ pick: w, open: false });
  };
  const opened = !st.open || dir < 2 ? null
    : dir === 2 ? <Pop api={api}><SpaceList api={api} current={current} onPick={(w) => api.go(wsPath(w))} /></Pop>
    : phone ? <Pop api={api}><SpaceList api={api} current={pick ?? undefined} onPick={choose} all={pick ? () => api.set({ pick: null, open: false }) : undefined} /></Pop>
    : <div className="pl-column" role="region" aria-label="Työtilat" onKeyDown={(e) => { if (e.key === "Escape") toDoor(); }}>
        <header><h2>{st.spaces.length > 1 ? "Rajaa työtilaan" : "Työtilat"}</h2><ControlButton size="row" variant="quiet" aria-label="Takaisin keskusteluihin" data-testid="space-close" onPress={toDoor}><Icon name="cross" /></ControlButton></header>
        <SpaceList api={api} current={pick ?? undefined} onPick={choose} all={pick ? () => api.set({ pick: null, open: false }) : undefined} />
      </div>;
  const term = filter.trim().toLocaleLowerCase("fi");
  const matches = st.spaces.filter((w) => w.includes(term)).sort(byName);
  const account = <button type="button" className="pl-account" aria-label="Aino Testaaja, Tilivalikko" onClick={() => api.say("Tilivalikko aukeaa kuten nyt.")}><span>A</span>{collapsed ? null : <b>Aino Testaaja</b>}</button>;
  const only = st.spaces.length === 1 ? { name: st.spaces[0], href: wsPath(st.spaces[0]), current: path === wsPath(st.spaces[0]), adding: path === "/add" } : undefined;
  // Sinun vuorosi does not say a row's workspace today; without the list
  // beside it, it has to. The row has no slot for it, so the text is drawn.
  const tags = dir && !api.iconed && !pick ? list("yours").map((r) => `[data-testid="rail-yours"] [data-testid="agent-item-${r.agentId}"] .ah-nav-time::before{content:"${r.workspaceName}"}`).join("") : "";
  return <>
    <style>{tags}</style>
    <WorkspaceRail
      phoneLayout={phone} collapsed={collapsed} serverLabel="Habitat" connectionLabel="Yhdistetty" connectionTone="success" homeCurrent={path === "/workspaces"}
      filterValue={filter} resultSummary={String(matches.length)} listState={st.spaces.length ? (matches.length ? "ready" : "filtered-empty") : "empty"} only={dir === 0 ? only : undefined}
      adaptive={{ places: today, search: doorway, filter: dir === 0 && st.spaces.length > FIND_FROM }}
      search={phone ? <SearchDoor {...doorway} /> : null}
      pages={<>{api.plus && !phone ? <Plus api={api} /> : null}{strip}{pick && !collapsed ? <Narrowed api={api} path={path} /> : null}{opened}</>}
      onToggle={() => setNarrow(!narrow)} onFilter={setFilter} onRefresh={refresh(api)} onCreateWorkspace={() => api.go("/add")}
      sessionActions={collapsed ? <>{account}{fold}</> : account}
      clones={dir === 0 && st.clone ? <Clone /> : undefined}
      archived={dir === 0 ? <ArchivedWorkspaces workspaces={st.hidden.map((w) => ({ id: w, name: w, href: wsPath(w) }))} onRestore={(w) => api.set({ hidden: st.hidden.filter((x) => x !== w), spaces: [...st.spaces, w], back: w })} /> : undefined}
      now={<NowSections yours={list("yours")} running={list("running")} collapsed={collapsed} yoursChoice={choice("yours")} runningChoice={choice("running")} workspaces={known}
        quiet={collapsed ? undefined : <QuietSection rows={list("quiet")} workspaces={known} choice={{ ...choice("quiet"), sort: "newest" }} folded={folded} onFold={setFolded} />} />}
    >
      {matches.map((w) => {
        const n = countOf(st, w, "yours"), run = countOf(st, w, "running");
        return <WorkspaceNavRow key={w} name={w} href={wsPath(w)} selected={path === wsPath(w)} icon={api.iconed ? iconOf(w) : undefined}
          hint={n ? { kind: "attention", count: n, text: `${n} odottaa sinua` } : run ? { kind: "working", count: run, text: `${run} käynnissä` } : undefined}
          workspaceMenu={<WorkspaceActions workspace={workspace(w)} onNew={() => api.go(newPath(w))} rail />} />;
      })}
    </WorkspaceRail>
  </>;
}

/* ---------- Pages ---------- */

function Talk({ api }: { api: Api }) {
  const { draft, setDraft, st } = api;
  const [term, setTerm] = useState(false);
  const [editor, setEditor] = useState(false);
  const [details, setDetails] = useState(false);
  const { pathname } = useLocation();
  const nav = useNavigate();
  const fresh = pathname.startsWith("/new/");
  const ws = wsIn(pathname, st) ?? "kotitalous";
  const here = st.rows.find((r) => pathname === `/c/${r.id}`);
  const working = here?.state === "running";
  const user = (text: string, time: string) => <UserMessage sourceText={text} onCopy={noop} time={time}><Markdown text={text} /></UserMessage>;
  const agent = (text: string, time: string, live = false) => <AssistantMessage streamState={live ? "streaming" : "complete"} time={time} onCopy={noop}><Markdown text={text} /></AssistantMessage>;
  const main = here?.id === MAIN;
  const items = !here ? [] : [
    { id: "u", kind: "user" as const, content: user(here.said ?? (main ? USER : `${here.title}, kiitos.`), "9.40") },
    { id: "a", kind: "assistant" as const, content: agent(main ? DONE : working ? "Käyn aineiston läpi." : "Valmis. Tarkista tulos ja kerro, jos haluat muutoksia.", "9.44", working) },
  ];
  const send = () => {
    const text = draft.trim();
    if (!text) return;
    setDraft("");
    if (!fresh) return api.say("Viesti lähtisi agentille kuten nyt.");
    const id = `n${st.rows.length}`;
    api.set({ rows: [{ id, title: text.slice(0, 44), said: text, ws, min: 0, state: "running" }, ...st.rows] });
    nav(`/c/${id}`);
  };
  return (
    <ConversationFrame>
      <AgentHeader
        title={here?.title ?? "Uusi keskustelu"} workspaceLabel={ws} workspaceHref={wsPath(ws)}
        activityLabel={working ? "Työskentelee" : "Ei käynnissä"} activityKind={working ? "working" : "neutral"} controlLabel="" detailsExpanded={details} onToggleDetails={() => setDetails(!details)}
        settings={{ model: MODEL, thinking: "medium" }} modelPicker={<ModelChip compact model={MODEL} thinking="medium" />}
        editorControl={<span className="ah-editor-controls"><ControlButton data-testid="toggle-editor" size="row" variant="quiet" className="ah-editor-toggle" aria-label="Editori" aria-pressed={editor} onPress={() => setEditor(!editor)}><Icon name="editor" /></ControlButton></span>}
        terminal={<TerminalToggle open={term} count={0} onPress={() => setTerm(!term)} />}
        rename={{ availability: { state: "enabled" }, onSave: async () => {} }}
        archive={{ state: "active", eligible: !working, busy: false, onArchive: noop, onRestore: noop }}
      />
      <ConversationStream>{fresh ? <div className="pl-fresh" data-testid="new-talk"><Tile ws={ws} iconed={api.iconed} /><h1>Uusi keskustelu</h1><p>Työtila <b>{ws}</b></p></div> : <ConversationTimeline state="ready" onJumpToLatest={noop} emptyLabel={null} items={items} />}</ConversationStream>
      <Composer key={pathname} value={draft} onChange={setDraft} activity={working ? "working" : "idle"} selectedWorkingMode="steer" onModeChange={noop} onSendNow={send} onSteer={send} onFollowUp={send} onInterrupt={noop} sources={SOURCES} csrf="proto" speech={SPEECH} modelPicker={<ModelChip compact model={MODEL} thinking="medium" />} />
    </ConversationFrame>
  );
}

const archive = { errorId: null, pendingId: null, run: undefined } as never;
/** The workspace's page: production's actions and cards, without its Git,
 * sound and start page. */
function SpacePage({ api, ws }: { api: Api; ws: string }) {
  const talks = api.st.rows.filter((r) => r.ws === ws);
  return (
    <div className="pl-page" data-testid="space-page" data-seen={ws}>
      <header><Tile ws={ws} iconed={api.iconed} /><div><h1 className="pl-mono">{ws}</h1><p>~/{ws}</p></div></header>
      <WorkspaceActions page workspace={workspace(ws)} onNew={() => api.go(newPath(ws))} onHide={() => { api.set({ spaces: api.st.spaces.filter((w) => w !== ws), hidden: [...api.st.hidden, ws], pick: null }); api.go("/workspaces"); }} settingsAvailable onDelete={() => api.say("Poisto kysyy vahvistuksen kuten nyt.")} />
      <section><h2>Avoimet keskustelut</h2>{talks.length ? <HomeConversationGrid conversations={talks.map(conversation)} archiveAction={archive} /> : <p className="pl-empty">Ei avoimia keskusteluja.</p>}</section>
    </div>
  );
}
function AddPage({ api }: { api: Api }) {
  const [name, setName] = useState(api.moment === "none" ? "kotitalous" : "");
  const make = () => {
    const ws = name.trim().toLocaleLowerCase("fi").replace(/\s+/g, "-");
    if (!ws) return;
    if (!api.st.spaces.includes(ws)) api.set({ spaces: [...api.st.spaces, ws] });
    api.go(wsPath(ws));
  };
  return (
    <div className="pl-page" data-testid="add-page">
      <header><div><h1>Uusi työtila</h1><p>Sivu on kuten nyt, tässä lyhyenä.</p></div></header>
      <label>Nimi<input value={name} autoFocus={!api.phone} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") make(); }} /></label>
      <div className="pl-buttons"><ControlButton size="row" variant="primary" onPress={make} data-testid="make-space" isDisabled={!name.trim()}>Luo työtila</ControlButton>
        <ControlButton size="row" variant="secondary" onPress={() => { api.set({ clone: true }); api.say("Kopiointi alkoi. Merkki näkyy työtiloissa."); }}><Icon name="github" />Kopioi GitHubista</ControlButton></div>
    </div>
  );
}
function Home({ api }: { api: Api }) {
  const { st, dir } = api;
  const talks = st.rows.filter((r) => st.spaces.includes(r.ws));
  if (!st.spaces.length) return <div className="pl-page" data-testid="home-page"><header><div><h1>Etusivu</h1></div></header><Nothing api={api} /></div>;
  // 1 takes the list of workspaces to its own page, so the front page keeps
  // only conversations. In the others it stays as it is today.
  if (dir === 1) return <div className="pl-page" data-testid="home-page"><header><div><h1>Etusivu</h1><p>{talks.filter((r) => r.state === "yours").length} odottaa sinua</p></div></header><HomeConversationGrid conversations={talks.filter((r) => r.state !== "quiet").map(conversation)} archiveAction={archive} /></div>;
  return <div className="pl-page" data-testid="home-page"><HomeWorkspaces workspaces={st.spaces.map(workspace)} conversations={talks.map(conversation)} onNew={(w) => api.go(newPath(w))} onCreate={() => api.go("/add")} /></div>;
}

function Panel({ api }: { api: Api }) {
  const mine = api.st.kind === "person";
  const control = mine ? "person" : "agent";
  const take = (page?: St["page"]) => () => api.set({ kind: "person", ...(page ? { page } : {}) });
  const fresh = api.st.page === "new";
  return (
    <BrowserPanel control={control}
      bar={<BrowserBar control={control} agent="idle" waiting={false} running keysOn={false} popup={false} mac={false} onTake={take()} onGiveKeep={() => api.set({ kind: api.rest })} onClip={noop} onClosePopup={noop} onStop={() => api.set({ kind: "stopped", panel: null, page: "new" })} onDone={api.done} onClose={() => api.set({ panel: null })} onCancelWait={noop} onKeys={noop} />}>
      <BrowserFrame control={control} agent="idle" waiting={false} onTakeNow={noop} onTakeAfter={noop} onMidCancel={noop} onKeep={noop}>
        <div className="pl-chrome">
          <div className="pl-tabs"><span>{fresh ? "Uusi välilehti" : "Energia"}</span></div>
          <button type="button" className="pl-url" onClick={take()}>{fresh ? "Hae tai kirjoita osoite" : "energia.example/laskut"}</button>
          <div className="pl-web">
            {fresh ? <button type="button" className="pl-tile" onClick={take("bills")}><b>E</b>energia.example</button>
              : <div className="pl-form"><h3>Laskut</h3>{[["Syyskuu", "84,20 €"], ["Elokuu", "61,75 €"], ["Heinäkuu", "58,10 €"]].map(([m, e]) => <p key={m}><span>{m}</span><b>{e}</b></p>)}</div>}
          </div>
        </div>
      </BrowserFrame>
    </BrowserPanel>
  );
}


function Main({ api }: { api: Api }) {
  const { pathname } = useLocation();
  const [total, setTotal] = useState(900);
  const [width, setWidth] = useState<number>();
  const max = Math.max(320, total - 360);
  const page = PLACES.find((p) => p.href === pathname);
  const items = page && ITEMS[page.id];
  const view = pathname.startsWith("/c/") || pathname.startsWith("/new/") ? <Talk api={api} />
    : pathname === "/spaces" ? <SpacesPage api={api} /> : pathname === "/add" ? <AddPage api={api} /> : pathname === "/workspaces" ? <Home api={api} />
    : pathname.startsWith("/w/") ? <SpacePage api={api} ws={wsIn(pathname, api.st)!} />
    : <div className="pl-page"><header><div><h1>{page?.label}</h1></div></header><ul className="pl-items">{items?.map((i) => <li key={i.id}><b>{i.title}</b><small>{i.meta}</small></li>)}</ul></div>;
  return (
    <ViewSplit open={!!api.st.panel} expanded={false} width={Math.min(max, width ?? Math.round(total * 0.52))} min={320} max={max} panel={api.st.panel ? <Panel api={api} /> : null} onMeasure={setTotal} measureWhenClosed onResize={setWidth} onReset={() => setWidth(undefined)} onShowConversation={() => api.set({ panel: null })}>
      {pathname.startsWith("/c/") || pathname.startsWith("/new/") ? view : <div className="pl-scroll" key={pathname}>{view}</div>}
    </ViewSplit>
  );
}

function App({ moment, w, ...outer }: Pick<Api, "dir" | "phone" | "plus" | "iconed" | "lang"> & { moment: Moment; w: number }) {
  const { dir, phone } = outer;
  const [st, setSt] = useState<St>(() => {
    const spaces = [...spacesOf(moment)];
    return { kind: "idle", rest: "idle", panel: null, page: "bills", spaces, hidden: [...hiddenOf(moment)], rows: ROWS.filter((r) => spaces.includes(r.ws)), clone: false, pick: null, only: { yours: null, running: null, quiet: null }, open: false, back: "", refreshed: 0 };
  });
  const [draft, setDraft] = useState("");
  const [note, setNote] = useState("");
  const { pathname } = useLocation();
  const nav = useNavigate();
  const root = useRef<HTMLDivElement>(null);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const set = (p: Partial<St>) => setSt((s) => ({ ...s, ...p }));
  const shut = () => root.current?.querySelector<HTMLElement>(".ah-mobile-open .ah-mobile-scrim")?.click();
  const api: Api = {
    ...outer, moment, st, set, draft, setDraft, rest: "idle",
    go: (path) => { set({ open: false, panel: null }); nav(path); if (phone) shut(); },
    look: () => { set({ panel: "browser", open: false, ...(st.kind === "stopped" ? { kind: "idle" as const } : {}) }); if (phone) shut(); },
    done: () => set({ kind: "idle", panel: null }),
    say: (t) => { setNote(t); clearTimeout(timer.current); timer.current = window.setTimeout(() => setNote(""), 2600); },
  };
  serverBrowserText.fi.ownBrowser = "Palvelimen selain";
  // On a phone the places are in the drawer, so it starts open.
  useEffect(() => { if (phone) root.current?.querySelector<HTMLElement>('[data-testid="navigation-open"]')?.click(); }, []);
  const yours = st.rows.filter((r) => r.state === "yours").length;
  const talk = pathname.startsWith("/c/");
  const size = { "--pl-strip": "68px", "--pl-rail": `${68 + Math.max(284, Math.min(356, w - 814 - 68))}px` } as CSSProperties;
  return (
    <div className="pl-app" ref={root} style={size} data-dir={dir} data-edge={!phone || undefined} data-phone={phone || undefined} data-plus={outer.plus || undefined} data-pick={(dir === 3 && st.pick) || undefined} data-list={(st.open && dir) || undefined} data-back={st.back || undefined} data-refreshed={st.refreshed || undefined}>
      <AppShell mobileTitle={st.rows.find((r) => pathname === `/c/${r.id}`)?.title ?? (pathname === "/spaces" ? "Työtilat" : wsIn(pathname, st))} navigationBadge={yours} rail={<Rail api={api} path={pathname} startNarrow={moment === "narrow"} />} main={<Main api={api} />} />
      {outer.plus && phone && !st.panel ? <Plus api={api} corner={true} /> : null}
      {note ? <div className="pl-toast" data-low={!talk || undefined} role="status">{note}</div> : null}
    </div>
  );
}

/* ---------- The walks ---------- */

/** Production's names for the same controls in the column's list. */
const OLD: [RegExp, string][] = [[/^space-new$/, "workspace-create"], [/^space-hidden$/, "toggle-archived"], [/^start-/, "workspace-start-"], [/^restore-/, "restore-workspace-"], [/^space-(?!refresh)/, "workspace-"]];
function target(step: string, dir: Dir): string {
  if (step.startsWith("agent-item-")) return `.pl-app [data-testid="${step}"] a`;
  if (dir === 0 && step === "space-refresh") return ".pl-app .ah-rail-refresh button";
  const hit = dir === 0 && step !== "make-space" ? OLD.find(([r]) => r.test(step)) : undefined;
  return `.pl-app [data-testid="${hit ? step.replace(hit[0], hit[1]) : step}"]`;
}
const frame = () => new Promise<void>((r) => { let done = false; const end = () => { if (!done) { done = true; r(); } }; requestAnimationFrame(() => requestAnimationFrame(end)); setTimeout(end, 120); });
async function take(step: Step, dir: Dir): Promise<boolean> {
  for (let i = 0; i < 30; i++) {
    const el = document.querySelector<HTMLElement>(typeof step === "string" ? target(step, dir) : `.pl-app [data-testid="${dir ? "space-find" : "workspace-filter"}"]`);
    if (el) {
      if (typeof step === "string") el.click();
      else { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(el, step.type); el.dispatchEvent(new Event("input", { bubbles: true })); }
      await frame();
      return true;
    }
    await frame();
  }
  return false;
}
const startOf = (m: Moment, dir: Dir) => (dir ? STARTS[m] : Math.max(0, STARTS[m] - 1));

/* ---------- The review page ---------- */

const LANGS: [Lang, string][] = [["fi", "FI"], ["en", "EN"], ["ja", "JA"]];

/** What is in sight, measured from the screen. */
function count(): string {
  const app = document.querySelector<HTMLElement>(".pl-app");
  if (!app) return "";
  const main = app.querySelector("main");
  const frameBox = app.getBoundingClientRect();
  const whole = (sel: string, box: Element | null, chip = 0) => {
    const rows = [...app.querySelectorAll(sel)];
    const b = box?.getBoundingClientRect();
    if (!rows.length || !b?.height) return "";
    const edge = Math.min(b.bottom, frameBox.bottom) + 1;
    const last = rows.at(-1)!.getBoundingClientRect().bottom <= edge;
    const seen = rows.filter((e) => { const r = e.getBoundingClientRect(); return r.height && r.top >= b.top - 1 && r.bottom <= edge - (last ? 0 : chip); }).length;
    return `${seen}/${rows.length}`;
  };
  const covered = app.querySelector(".pl-column");
  const talks = covered ? "" : whole('.ah-rail-convs li[data-testid^="agent-item-"]', app.querySelector(".ah-rail-convs"), 22);
  const spaces = app.querySelector(".pl-rows") ? whole(".pl-rows > ul > li", app.querySelector(".pl-rows")) : app.querySelector('[data-testid="spaces-page"]') ? whole("[data-space]", app.querySelector(".pl-scroll")) : app.dataset.dir === "0" ? whole(".ah-workspace-list > li", app.querySelector(".ah-rail-ws-scroll"), 22) : "";
  return [talks ? `keskusteluja näkyvissä ${talks}` : covered ? "keskustelut listan alla" : "", spaces ? `työtiloja ${spaces}` : "", main ? `sivulle ${main.offsetWidth} px` : ""].filter(Boolean).join(", ");
}

// Kept over a switch of version, so the same moment is compared.
const asked = new URLSearchParams(location.search);
const kept = { moment: "day" as Moment, step: undefined as number | undefined, plus: asked.has("plus"), iconed: asked.has("icons"), lang: "fi" as Lang, compare: asked.has("compare"), clone: false, theme: initialTheme(["light", "dark"]) as "light" | "dark" };
if (MOMENTS.some(([m]) => m === asked.get("at"))) kept.moment = asked.get("at") as Moment;
if (asked.has("step")) kept.step = Number(asked.get("step"));
let redo: () => void = noop;

function Review({ dir: chosen }: { dir: 1 | 2 | 3 }) {
  const small = innerWidth < 600;
  const [, redraw] = useState(0);
  const [run, setRun] = useState(0);
  const [seen, setSeen] = useState("");
  const [presses, setPresses] = useState(0);
  const [step, setStep] = useState(0);
  const [room, setRoom] = useState(innerWidth);
  const { moment, plus, iconed, lang, compare, theme } = kept;
  const dir: Dir = compare ? 0 : chosen;
  const phone = small || moment === "phone";
  const change = (p: Partial<typeof kept>, again = false) => { Object.assign(kept, p); if (again) { if (!("step" in p)) kept.step = undefined; setRun((r) => r + 1); } else redraw((r) => r + 1); };
  redo = () => change({ step: kept.step }, true);
  // The window is as wide as the panel gives, within what the product draws
  // as a desktop; a narrower panel shows it a little smaller.
  const w = phone ? 390 : Math.max(900, Math.min(1280, room));
  const h = phone ? 844 : moment === "low" ? 680 : 800;
  const zoom = phone ? 1 : Math.min(1, room / w);
  pretend(phone && small ? null : { width: w, height: h });
  useLayoutEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  useEffect(() => () => pretend(null), []);
  useEffect(() => { const f = () => setRoom(innerWidth); addEventListener("resize", f); return () => removeEventListener("resize", f); }, []);
  const walk = WALKS[moment][dir];
  const key = `${phone}-${run}-${dir}-${moment}`;
  // Open the moment: the steps before it are really pressed.
  useEffect(() => {
    let live = true;
    const app = () => document.querySelector(".pl-app");
    const pressed = (e: Event) => { if (app()?.contains(e.target as Node) && !(e.target as HTMLElement).closest(".ah-mobile-scrim")) setPresses((n) => n + 1); };
    setPresses(0); setStep(0);
    void (async () => {
      await frame();
      if (phone) await frame();
      if (!live) return;
      document.addEventListener("click", pressed, true);
      const n = Math.min(walk.length, kept.step ?? startOf(moment, dir));
      for (let i = 0; i < n && live; i++) { await take(walk[i], dir); if (live) setStep(i + 1); }
      if (live) document.documentElement.dataset.ready = key;
    })();
    return () => { live = false; document.removeEventListener("click", pressed, true); };
  }, [key]);
  useEffect(() => { setSeen(""); const id = window.setInterval(() => setSeen(count()), 300); return () => window.clearInterval(id); }, [key]);
  const next = async () => { if (step < walk.length) { const s = step; setStep(s + 1); await take(walk[s], dir); } };
  const flip = (id: string, on: boolean, label: string, act: () => void) => <button id={id} type="button" aria-pressed={on} onClick={act}>{label}</button>;
  return (
    <div className="pl-review" data-small={small || undefined}>
      <header className="pl-bar">
        <p className="pl-what">{compare ? COMPARE : LINES[chosen - 1]} <span className="pl-say">{HINTS[moment].replace(compare ? /,? ?Työtilat painettu| Paina Työtilat\./ : /$^/, "")}</span></p>
        <div className="pl-ctl"><span role="group" aria-label="Hetki">{MOMENTS.filter(([m]) => !small || (m !== "low" && m !== "narrow")).map(([m, l]) => <button key={m} id={`m-${m}`} type="button" aria-pressed={moment === m} onClick={() => change({ moment: m }, true)}>{l}</button>)}</span></div>
        <div className="pl-ctl">
          <span><button id="next" type="button" className="pl-go" disabled={step >= walk.length} onClick={next}>Seuraava painallus</button><button id="again" type="button" onClick={() => change({}, true)}>Alusta</button></span>
          <span>{flip("compare", compare, "Vertaa: Kevyt", () => change({ compare: !compare }))}{flip("plus", plus, "Iso plus", () => change({ plus: !plus }))}{flip("icons", iconed, "Kuvakkeet", () => change({ iconed: !iconed }))}{small ? null : flip("theme", theme === "dark", "Tumma", () => change({ theme: theme === "dark" ? "light" : "dark" }))}</span>
          {phone ? null : <span role="group" aria-label="Paikkojen nimet">{LANGS.map(([l, t]) => <button key={l} id={`l-${l}`} type="button" aria-pressed={lang === l} onClick={() => change({ lang: l })}>{t}</button>)}</span>}
        </div>
        <p className="pl-count"><b>Painalluksia {presses}</b>{seen ? ` · ${seen}` : ""}{small ? "" : ` · ikkuna ${w} × ${h}`}</p>
      </header>
      <div className="pl-stage" data-phone={(phone && !small) || undefined} data-fixed={!phone || undefined}>
        <div className="pl-fit" style={phone ? undefined : ({ "--pl-h": `${h}px`, "--pl-w": `${w}px`, zoom } as CSSProperties)}>
          <MemoryRouter key={key} initialEntries={[moment === "none" ? "/workspaces" : `/c/${MAIN}`]}>
            <StatusBellProvider items={[]}>
              <App moment={moment} w={w} dir={dir} phone={phone} plus={plus} iconed={iconed} lang={lang} />
            </StatusBellProvider>
          </MemoryRouter>
        </div>
      </div>
    </div>
  );
}

// Host stand-in: only what the production shell asks for.
const realFetch = window.fetch.bind(window);
window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const path = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url, "http://prototype.test/").pathname;
  if (path.endsWith("/recap")) return Response.json({ schema_version: 1, recap: null, latest_message: "m1", latest_message_at: null });
  return path.startsWith("/api/") ? new Response("", { status: 404 }) : realFetch(input, init);
};

document.documentElement.lang = "fi";
const root = createRoot(document.getElementById("root")!);
const stageSink = { set innerHTML(view: ReactNode) { flushSync(() => root.render(view === "" ? null : view)); } };
const variants = NAMES.map((_, v) => () => <Review key={v} dir={(v + 1) as 1 | 2 | 3} />);
const picker = document.createElement("nav");
picker.className = "proto-picker";
picker.setAttribute("aria-label", "Prototype variants");
picker.innerHTML = '<span class="proto-picker-highlight" aria-hidden="true"></span>';
const startAt = Math.max(0, Math.min(NAMES.length - 1, Number(asked.get("v") ?? 1) - 1 || 0));
NAMES.forEach((n, i) => {
  const b = document.createElement("button");
  b.className = "proto-picker-item";
  b.textContent = n;
  if (i === startAt) { b.setAttribute("data-active", ""); b.setAttribute("aria-current", "true"); }
  picker.append(b);
});
document.body.append(picker);
new Function("stage", "variants", pickerSource)(stageSink, variants);

/** For the video and the check: open a direction in a moment, with that many
 * of its walk's steps taken, or walk a task of the table from the start. */
const settled = async () => { for (let i = 0; i < 60; i++) { await frame(); if (document.documentElement.dataset.ready) return; } };
Object.assign(window, {
  round: {
    moments: MOMENTS.map(([m]) => m), tasks: TASKS,
    async show(p: { v?: 1 | 2 | 3; at?: Moment; step?: number; compare?: boolean; plus?: boolean; icons?: boolean; theme?: "light" | "dark" }) {
      Object.assign(kept, { moment: p.at ?? kept.moment, step: p.step, compare: !!p.compare, plus: !!p.plus, iconed: !!p.icons, theme: p.theme ?? kept.theme });
      if (p.v) document.querySelectorAll<HTMLElement>(".proto-picker-item")[p.v - 1]?.click();
      flushSync(() => redo());
      delete document.documentElement.dataset.ready;
      await settled();
    },
    next: () => document.getElementById("next")!.click(),
    take: (s: Step, dir: Dir) => take(s, dir),
  },
});
