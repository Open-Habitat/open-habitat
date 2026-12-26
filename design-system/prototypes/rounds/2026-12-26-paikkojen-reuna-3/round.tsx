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
import { Icon } from "../../../../web/src/components/Icon";
import { Markdown } from "../../../../web/src/components/Markdown";
import { ModelChip } from "../../../../web/src/components/ModelChip";
import { AgentHeader, type AgentNavModel, AppShell, NowSections, WorkspaceNavRow, WorkspaceRail } from "../../../../web/src/components/Navigation";
import { QuickTooltip, TooltipSide } from "../../../../web/src/components/QuickTooltip";
import { QuietSection } from "../../../../web/src/components/QuietSection";
import { BrowserBar, BrowserFrame, BrowserPanel, BrowserRailRow, browserRailWords } from "../../../../web/src/components/ServerBrowser";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { SearchDoor } from "../../../../web/src/components/Switcher";
import { TerminalToggle } from "../../../../web/src/components/TerminalPanel";
import { ViewSplit } from "../../../../web/src/components/ViewPanel";
import { WorkspaceIcon, type WorkspaceIconModel } from "../../../../web/src/components/WorkspaceIcon";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import { serverBrowserText } from "../../../../web/src/text/serverBrowser";
import { DONE, HINTS, type Item, JOBS, type Lang, LINES, MAIN, NAMES, OUTPUTS, PHONE_LINE, PLACES, type PlaceId, RESOURCES, ROWS, type Row, TALKS, TODAY, USER, WS, WS_ICON } from "./text";
import "./round.css";

// server-browser-hard-to-find, round 3: what the strip of places at the
// rail's edge is for. 1 only the places; 2 everything that stays put; 3 it
// turns the column beside it; 4 round 2's strip, its code and CSS unchanged.
// Everything but the parts named .pl- is a production component; the remote
// page is drawn, as no VNC runs here. All content is invented.

export const title = "Paikkojen oma reuna";
export const check = {
  ready: ".pl-app .ah-app-shell",
  clicks: [
    ["#again", "#plus", "#seventh"],
    ["#again", "#plus", "#seventh"],
    ["#again", "#plus", "#seventh"],
    ["#again", "#plus", "#seventh"],
  ],
};

setPersonalLanguage("fi");
const noop = () => {};
const pending = () => new Promise<never>(() => {});
const T0 = Date.now();
const MODEL = "anthropic/claude-opus-5-5";
const SOURCES = { commands: async () => ({ answered_by: "running" as const, commands: [] }), files: async () => ({ files: [], matched: 0, truncated: false }), workspaceName: WS[0] } as never;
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

type Dir = 0 | 1 | 2 | 3 | 4; // 0 is today, a switch for comparison
type Kind = "off" | "stopped" | "idle" | "person" | "agent" | "ask";
/** The panel beside the conversation: the browser, or an output's id. */
type St = { kind: Kind; panel: string | null; page: "new" | "bills"; fresh: string[] };
type Moment = "morning" | "busy" | "long" | "low" | "small" | "narrow" | "phone";
type Column = PlaceId | "talk";
type Api = {
  st: St; dir: Dir; phone: boolean; plus: boolean; full: boolean; lang: Lang; moment: Moment; rest: Kind;
  look: () => void; done: () => void; set: (p: Partial<St>) => void; say: (t: string) => void;
  draft: string; setDraft: (t: string) => void;
};

/** The browser's picture from round 1: a window, not a pointer. */
const WindowIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="4.5" width="18" height="15" rx="2.5" /><path d="M3 9.5h18M6.2 7h.01M9 7h.01" />
  </svg>
);
const Picture = ({ id }: { id: PlaceId | "talk" }) => (id === "browser" ? <WindowIcon /> : <Icon name={id === "search" ? "search" : id === "photos" ? "image" : id === "talk" ? "message" : PLACE_ICONS[id]} />);
const summary = (k: Kind) => ({ kind: k }) as never;
const icon = (i: number): WorkspaceIconModel => ({ name: WS[i], glyph: { letters: WS[i].slice(0, 2).toUpperCase(), hue: (i * 3 + 1) % 8 }, show: WS_ICON[i] ? { kind: "emoji", value: WS_ICON[i] } : { kind: "glyph" }, source: "" });
const stateOf = (r: Row, m: Moment) => (m === "busy" && r.busy) || r.state;
const nameOf = (p: { label: string; short: string; en: [string, string]; ja: [string, string] }, lang: Lang, full: boolean) => (lang === "fi" ? (full ? p.label : p.short) : p[lang][full ? 1 : 0]);

/* ---------- The places ---------- */

type Place = (typeof PLACES)[number];

function usePlaces(api: Api) {
  const { pathname } = useLocation();
  const nav = useNavigate();
  const go = (p: Place) => (p.href ? nav(p.href) : p.id === "browser" ? api.look() : api.say("Haku aukeaa ruudun keskelle kuten nyt."));
  return { pathname, go, places: PLACES.filter((p) => (p.id !== "browser" || api.st.kind !== "off") && (p.id !== "photos" || kept.seventh)) };
}

/** What lives in a place, for its mark: a filled number waits for the
 * person, an outlined one is new, an arc is at work. The words say it too. */
type Live = { kind: "ask" | "new" | "work" | "mine"; n?: number; said: string };
function liveOf(api: Api, id: PlaceId): Live | undefined {
  if (id === "browser") {
    const k = api.st.kind;
    if (k === "ask") return { kind: "ask", n: 1, said: "odottaa sinua" };
    if (k === "agent") return { kind: "work", said: "agentti käyttää" };
    if (k === "person") return { kind: "mine", said: "sinä ohjaat" };
  }
  if (id === "shares" && api.st.fresh.length) return { kind: "new", n: api.st.fresh.length, said: `${api.st.fresh.length} uutta` };
  if (id === "schedules" && api.moment === "busy") return { kind: "work", said: "1 käynnissä" };
}
const Mark = ({ live }: { live?: Live }) => (live ? <i className="pl-live" data-kind={live.kind} aria-hidden="true">{live.n}</i> : null);

/** One control of the strip: an icon, a name and a mark, always the same
 * shape. The tooltip carries the full name and the mark's words. */
function Spot({ id, name, said, live, href, current, pressed, onPress, picture, quiet, refer }: {
  id: string; name?: string; said: string; live?: Live; href?: string; current?: boolean; pressed?: boolean; onPress: () => void; picture: ReactNode; quiet?: boolean; refer?: React.Ref<HTMLButtonElement>;
}) {
  const words = live ? `${said}, ${live.said}` : said;
  const body = <><span className="pl-pic">{picture}<Mark live={live} /></span>{name ? <span className="pl-name" lang={kept.lang}>{name}</span> : null}</>;
  const tip = !name || words.replace(/​/g, "") !== name.replace(/​/g, "") ? words : undefined;
  const common = { className: "pl-place", "data-testid": `place-${id}`, "aria-label": words, "data-quiet": quiet || undefined };
  const el = href
    ? <Link {...common} href={href} aria-current={current ? "page" : undefined}>{body}</Link>
    : <Button {...common} ref={refer} data-on={current || pressed || undefined} aria-pressed={pressed} aria-current={current ? "true" : undefined} onPress={onPress}>{body}</Button>;
  return <RouterProvider navigate={onPress}>{tip ? <QuickTooltip label={tip}>{el}</QuickTooltip> : el}</RouterProvider>;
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

/** A small list beside the strip. */
function Pop({ door, label, onClose, children }: { door: HTMLElement; label: string; onClose: () => void; children: ReactNode }) {
  const app = door.closest<HTMLElement>(".pl-app")!;
  const me = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<CSSProperties>({ visibility: "hidden" });
  useLayoutEffect(() => {
    const b = door.getBoundingClientRect();
    const a = app.getBoundingClientRect();
    const h = me.current!.offsetHeight;
    const wide = b.width > 120;
    setAt({ left: wide ? b.left - a.left : b.right - a.left + 8, top: Math.max(8, Math.min(a.height - h - 8, wide ? b.top - a.top - h - 6 : b.top - a.top)) });
    me.current!.querySelector<HTMLElement>("a, button")?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    const out = (e: Event) => { const t = e.target as Node; if (!me.current?.contains(t) && !door.contains(t)) onClose(); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); door.focus(); } };
    document.addEventListener("pointerdown", out); document.addEventListener("keydown", key, true);
    return () => { document.removeEventListener("pointerdown", out); document.removeEventListener("keydown", key, true); };
  }, []);
  return createPortal(<div ref={me} className="pl-menu" role="dialog" aria-label={label} style={at}>{children}</div>, app);
}

function Account({ api, inStrip, narrow }: { api: Api; inStrip?: boolean; narrow?: boolean }) {
  const door = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const pick = (t: string) => () => { setOpen(false); api.say(t); };
  return <>
    {inStrip
      ? <Spot id="account" refer={door} name="Aino" said="Aino Testaaja, oma valikko, yhdistetty" picture={<span className="pl-face">A</span>} onPress={() => setOpen(!open)} />
      : <button ref={door} type="button" className="pl-account" data-testid="place-account" aria-label="Aino Testaaja, Tilivalikko" aria-expanded={open} onClick={() => setOpen(!open)}><span>A</span>{narrow ? null : <b>Aino Testaaja</b>}</button>}
    {open && door.current ? <Pop door={door.current} label="Tilivalikko" onClose={() => setOpen(false)}>
      <h3>Aino Testaaja</h3>
      <ul>
        <li><button type="button" onClick={pick("Asetukset aukeavat kuten nyt.")}><Icon name="gear" /><span>Asetukset</span></button></li>
        <li><button type="button" onClick={pick("Uloskirjautuminen toimii kuten nyt.")}><Icon name="logout" /><span>Kirjaudu ulos</span></button></li>
      </ul>
    </Pop> : null}
  </>;
}

const Fold = ({ collapsed, what, onPress, n }: { collapsed: boolean; what: string; onPress: () => void; n?: number }) => (
  <Spot id="fold" quiet said={`${collapsed ? "Näytä" : "Piilota"} ${what}`} live={n ? { kind: "ask", n, said: `${n} odottaa sinua` } : undefined} picture={<Icon name={collapsed ? "forward" : "back"} />} onPress={onPress} />
);

const Plus = ({ api, corner, strip }: { api: Api; corner?: boolean; strip?: boolean }) => (
  <button type="button" className="pl-plus" data-corner={corner || undefined} data-strip={strip || undefined} data-testid="new-plus" aria-label="Uusi keskustelu" title={strip ? "Uusi keskustelu" : undefined} onClick={() => api.say("Toisen kierroksen plus: tästä alkaisi uusi keskustelu.")}><Icon name="plus" />{corner || strip ? null : <span>Uusi keskustelu</span>}</button>
);

/** 4: round 2's strip as it was, with that round's own mark. */
function OldChip({ api, p }: { api: Api; p: Place }) {
  const { pathname, go } = usePlaces(api);
  const mine = p.id === "browser" && api.st.kind === "person";
  const label = nameOf(p, api.lang, true);
  const body = <><span className="pl-mark"><Picture id={p.id} />{mine ? <i data-kind="person" /> : null}</span><span>{label}</span></>;
  const common = { className: "pl-chip", "data-testid": `place-${p.id}`, "aria-label": mine ? `${label}, sinä ohjaat` : undefined, title: p.id === "search" ? "Ctrl+K" : undefined };
  return p.href
    ? <a {...common} href={p.href} aria-current={pathname === p.href ? "page" : undefined} onClick={(e) => { e.preventDefault(); go(p); }}>{body}</a>
    : <button {...common} type="button" data-on={(p.id === "browser" && api.st.panel === "browser") || undefined} onClick={() => go(p)}>{body}</button>;
}

/** 2: the workspaces of the strip. As many as fit; the rest, and a new one,
 * are behind the last. Collapsed, an icon says what its lists would. */
function StripSpaces({ api, path, collapsed, onFit }: { api: Api; path: string; collapsed: boolean; onFit?: (n: number) => void }) {
  const nav = useNavigate();
  const box = useRef<HTMLDivElement>(null);
  const door = useRef<HTMLButtonElement>(null);
  const [fits, setFits] = useState(WS.length);
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => {
    const el = box.current!;
    const fit = () => setFits(Math.max(0, Math.min(WS.length, Math.floor((el.clientHeight - 32) / 45))));
    fit();
    const o = new ResizeObserver(fit);
    o.observe(el);
    return () => o.disconnect();
  }, []);
  useEffect(() => onFit?.(fits), [fits]);
  const live = (i: number): Live | undefined => {
    if (!collapsed) return undefined;
    const mine = ROWS.filter((r) => r.ws === i);
    const n = mine.filter((r) => stateOf(r, api.moment) === "yours").length;
    return n ? { kind: "ask", n, said: `${n} odottaa sinua` } : mine.some((r) => stateOf(r, api.moment) === "running") ? { kind: "work", said: "agentti työskentelee" } : undefined;
  };
  const go = (w: string) => () => { setOpen(false); nav(`/workspaces/${w}`); };
  const rest = WS.length - fits;
  return (
    <div className="pl-spaces" ref={box} role="group" aria-label="Työtilat">
      {WS.slice(0, fits).map((w, i) => <Spot key={w} id={`ws-${w}`} name={w} said={`Työtila ${w}`} live={live(i)} href={`/workspaces/${w}`} current={path === `/workspaces/${w}`} picture={<WorkspaceIcon icon={icon(i)} size="m" />} onPress={go(w)} />)}
      <Spot id="ws-all" quiet refer={door} said={rest ? `Kaikki työtilat, ${rest} ei mahtunut` : "Kaikki työtilat"} picture={<span className="pl-rest">{rest ? `+${rest}` : <Icon name="more" />}</span>} onPress={() => setOpen(!open)} />
      {open && door.current ? <Pop door={door.current} label="Työtilat" onClose={() => setOpen(false)}>
        <h3>Työtilat</h3>
        <ul>{WS.map((w, i) => <li key={w}><button type="button" onClick={go(w)}><WorkspaceIcon icon={icon(i)} size="m" /><code>{w}</code></button></li>)}
          <li><button type="button" onClick={() => { setOpen(false); api.say("Uusi työtila tehdään kuten nyt."); }}><Icon name="folderPlus" /><span>Uusi työtila</span></button></li></ul>
      </Pop> : null}
    </div>
  );
}

/* ---------- What a place holds, as a page and in 3 as the column ---------- */

const TITLE = (id: Column) => (id === "talk" ? TALKS.label : PLACES.find((p) => p.id === id)!.label);

function Items({ api, id, wide }: { api: Api; id: Column; wide?: boolean }) {
  const nav = useNavigate();
  const [open, setOpen] = useState<string>();
  const [find, setFind] = useState("");
  const list = (items: Item[], act: (i: Item) => void, end?: (i: Item) => ReactNode, at?: string) => (
    <ul className="pl-items" data-wide={wide || undefined}>{items.map((i) => (
      <li key={i.id}>
        <button type="button" className="pl-item" data-testid={`item-${i.id}`} aria-expanded={i.more ? open === i.id : undefined} data-on={at === i.id || undefined} onClick={() => act(i)}>
          {i.ws !== undefined ? <WorkspaceIcon icon={icon(i.ws)} size="m" /> : null}
          <span><b>{i.title}</b><small>{i.meta}</small></span>{end?.(i)}
        </button>
        {i.more && open === i.id ? <p className="pl-more">{i.more}</p> : null}
      </li>))}</ul>
  );
  const toggle = (i: Item) => setOpen(open === i.id ? undefined : i.id);
  if (id === "shares") return list(OUTPUTS, (i) => api.set({ panel: i.id, fresh: api.st.fresh.filter((x) => x !== i.id) }), (i) => (api.st.fresh.includes(i.id) ? <em className="pl-tag">Uusi</em> : null), api.st.panel ?? undefined);
  if (id === "schedules") return list(JOBS, toggle, (i) => (api.moment === "busy" && i.id === "varmuus" ? <em className="pl-tag" data-work>Käynnissä</em> : null));
  if (id === "resources") return list(RESOURCES, toggle);
  if (id === "photos") return <p className="pl-empty">Tähän tulisi seitsemännen paikan sisältö.</p>;
  if (id === "browser") {
    const k = api.st.kind;
    const said = k === "ask" ? "Odottaa, että kirjaudut" : k === "agent" ? "Agentti käyttää" : k === "person" ? "Sinä ohjaat" : k === "stopped" ? "Ei käynnissä" : "Kukaan ei käytä";
    return <>{list([{ id: "energia", title: k === "stopped" ? "Käynnistä selain" : "energia.example", meta: said }], api.look, () => <Mark live={liveOf(api, "browser")} />, api.st.panel ? "energia" : undefined)}
      {api.st.panel === "browser" ? null : <ControlButton size="row" variant={k === "ask" ? "primary" : "secondary"} data-testid="show-beside" onPress={api.look}>Näytä keskustelun vieressä</ControlButton>}</>;
  }
  if (id === "search") {
    const q = find.trim().toLowerCase();
    const hits = ROWS.filter((r) => r.title.toLowerCase().includes(q));
    return <>
      <input className="pl-find" autoFocus aria-label="Etsi keskusteluista" placeholder="Etsi keskusteluista" value={find} onChange={(e) => setFind(e.target.value)} />
      {hits.length ? list(hits.map((r) => ({ id: r.id, title: r.title, meta: WS[r.ws], ws: r.ws })), (i) => nav(`/c/${i.id}`)) : <p className="pl-empty">Ei osumia.</p>}
    </>;
  }
  return <p className="pl-empty">Etusivu on kuten nyt: keskustelut ja työtilat koko sivun leveydellä.</p>;
}

/** 3: Sinun vuorosi while the column shows something else. */
function Waiting({ api, path, onBack }: { api: Api; path: string; onBack: () => void }) {
  const nav = useNavigate();
  const rows = ROWS.filter((r) => stateOf(r, api.moment) === "yours");
  if (!rows.length) return null;
  return (
    <section className="pl-waiting" aria-label="Sinun vuorosi">
      <h2 className="ah-rail-section-head"><span>Sinun vuorosi</span><span className="ah-rail-count ah-rail-count-attention">{rows.length}</span>
        <button type="button" data-testid="back-to-talk" onClick={onBack}>{rows.length > 2 ? `Näytä kaikki ${rows.length}` : "Keskustelut"}</button></h2>
      {rows.slice(0, 2).map((r) => <a key={r.id} href={`/c/${r.id}`} title={r.title} aria-current={path === `/c/${r.id}` ? "page" : undefined} onClick={(e) => { e.preventDefault(); nav(`/c/${r.id}`); }}><WorkspaceIcon icon={icon(r.ws)} /><span>{kept.moment === "long" ? r.long : r.title}</span></a>)}
    </section>
  );
}

/* ---------- The rail ---------- */

function Rail({ api, path, startNarrow }: { api: Api; path: string; startNarrow: boolean }) {
  const { dir, phone, st, moment } = api;
  const [narrow, setNarrow] = useState(startNarrow);
  const [folded, setFolded] = useState(phone);
  const [column, setColumn] = useState<Column>("talk");
  const collapsed = narrow && !phone;
  const nav = useNavigate();
  const iconed = dir === 2 && !phone;
  const rows = ROWS.map((r) => {
    const state = stateOf(r, moment);
    const word = state === "running" ? "Työskentelee" : state === "yours" ? "Sinun vuorosi" : "Odottaa";
    return { state, model: { agentId: r.id, href: `/c/${r.id}`, title: moment === "long" || (phone && kept.moment === "long") ? r.long : r.title, workspaceId: WS[r.ws], workspaceName: WS[r.ws], ...(iconed ? { workspaceIcon: icon(r.ws) } : {}), changedAt: T0 - r.min * 60_000, selected: path === `/c/${r.id}`, detail: `${WS[r.ws]} · ${word}`, controlLabel: "", activityLabel: word, activity: state === "running" ? "working" : "waiting" } as AgentNavModel };
  });
  const list = (s: string) => rows.filter((r) => r.state === s).map((r) => r.model);
  const waiting = list("yours").length;
  const off = st.kind === "off";
  const words = browserRailWords(serverBrowserText.fi, summary(st.kind), 1, undefined, undefined);
  const base = (id: RailPlace["id"], testId: string, label: string, href: string): RailPlace => ({ id, testId, label, href, current: path === href, onNavigate: (h) => nav(h) });
  const today: RailPlace[] = [
    base("home", "home-link", "Etusivu", "/workspaces"), base("shares", "rail-shares", "Tuotokset", "/shares"), base("schedules", "rail-schedules", "Ajastukset", "/schedules"),
    ...(off ? [] : [{ id: "browser", testId: "browser-rail-row", label: "Oma selain", onOpen: api.look, state: st.kind, stateText: words.shown, said: words.said } as RailPlace]),
    base("resources", "rail-resources", "Agentin käytössä", "/resources"),
  ];
  const { places, go } = usePlaces(api);
  // The phone's drawer: a row each, as today. Etusivu is the product's own.
  const row = (p: Place) => (
    <div className="ah-rail-home-row" key={p.id}>
      <LinkRow href={p.href ?? "/selain"} onNavigate={() => (p.href ? nav(p.href) : api.look())} data-testid={`place-${p.id}`} kind="home" current={path === p.href} className="ah-rail-home" aria-label={collapsed ? p.label : undefined} tooltip={collapsed ? p.label : undefined}>
        <Picture id={p.id} /><span className="ah-rail-home-label">{p.label}</span>
        {p.id === "browser" && !collapsed ? <span className="sb-rail-state">{words.shown}</span> : phone && dir !== 4 && liveOf(api, p.id) ? <span className="sb-rail-state">{liveOf(api, p.id)!.said}</span> : null}
      </LinkRow>
    </div>
  );
  const middle = places.filter((p) => p.id !== "home" && p.id !== "search");
  const door = { label: "Hae keskusteluista", keyHint: "Ctrl+K", onOpen: () => api.say("Haku aukeaa ruudun keskelle kuten nyt.") };
  const label = (p: Place) => nameOf(p, api.lang, api.full);
  const full = (p: Place) => nameOf(p, api.lang, true) + (p.id === "search" ? " · Ctrl+K" : "");

  const links = places.map((p) => <Spot key={p.id} id={p.id} name={label(p)} said={full(p)} live={liveOf(api, p.id)} href={p.href} current={path === p.href} pressed={p.id === "browser" ? st.panel === "browser" : undefined} picture={<Picture id={p.id} />} onPress={() => go(p)} />);
  const group = (content: ReactNode) => <div className="pl-places" data-places role="group" aria-label="Paikat">{content}</div>;
  const show = (c: Column) => () => { setColumn(c); if (narrow) setNarrow(false); };
  const fold = (n?: number) => <Fold collapsed={collapsed} what={dir === 3 ? "palsta" : dir === 2 ? "keskustelut" : "luettelot"} n={n} onPress={() => setNarrow(!narrow)} />;
  const strips: Record<number, () => ReactNode> = {
    1: () => <div className="pl-edge" onKeyDown={arrows}>{group(links)}{collapsed ? null : fold()}</div>,
    2: () => <div className="pl-edge" onKeyDown={arrows}>
      {api.plus ? <Plus api={api} strip /> : null}{group(links)}<hr /><StripSpaces api={api} path={path} collapsed={collapsed} />
      <Spot id="explain" name={api.lang === "fi" ? "Selitä" : api.lang === "en" ? "Explain" : "説明"} said="Selitä tämä näkymä" picture={<Icon name="explain" />} onPress={() => api.say("Selitä toimii kuten nyt, mutta samassa kohdassa joka sivulla.")} />
      <Account api={api} inStrip />{fold(collapsed ? waiting : undefined)}</div>,
    3: () => <div className="pl-edge" onKeyDown={arrows}>
      {api.plus ? <Plus api={api} strip /> : null}
      {group([
        <Spot key="talk" id="talk" name={nameOf(TALKS, api.lang, api.full)} said={nameOf(TALKS, api.lang, true)} live={collapsed && waiting ? { kind: "ask", n: waiting, said: `${waiting} odottaa sinua` } : undefined} current={!collapsed && column === "talk"} picture={<Picture id="talk" />} onPress={show("talk")} />,
        ...places.filter((p) => p.id !== "home").map((p) => <Spot key={p.id} id={p.id} name={label(p)} said={full(p)} live={liveOf(api, p.id)} current={!collapsed && column === p.id} picture={<Picture id={p.id} />} onPress={show(p.id)} />),
      ])}
      <span className="pl-gap" /><Account api={api} inStrip />{fold()}</div>,
  };
  const page = PLACES.find((p) => p.id === column);
  const toTalk = () => { setColumn("talk"); document.querySelector<HTMLElement>('[data-testid="place-talk"]')?.focus(); };
  const col = dir !== 3 || phone || collapsed ? null : column === "talk"
    ? <div className="pl-colhead"><h2>Keskustelut</h2><button type="button" data-testid="open-home" aria-current={path === "/workspaces" ? "page" : undefined} onClick={() => nav("/workspaces")}><Icon name="home" />Etusivu</button></div>
    : <div className="pl-column" role="region" aria-label={TITLE(column)} onKeyDown={(e) => { if (e.key === "Escape") toTalk(); }}>
        <div className="pl-colhead"><h2>{TITLE(column)}</h2>{page?.href ? <button type="button" data-testid="open-page" aria-current={path === page.href ? "page" : undefined} onClick={() => nav(page.href!)}><Icon name="expand" />Avaa sivuna</button> : null}</div>
        <div className="pl-colbody"><Items key={column} api={api} id={column} /></div>
        <Waiting api={api} path={path} onBack={toTalk} />
      </div>;

  const pages = phone
    ? middle.map((p) => (p.id === "browser" && dir === 0 ? <BrowserRailRow key="browser" summary={summary(st.kind)} windows={1} onOpen={api.look} /> : row(p)))
    : dir === 0 ? (collapsed ? middle.filter((p) => p.id !== "browser").map(row) : null)
    : dir === 4 ? <div className="pl-strip" data-places role="group" aria-label="Paikat">{places.map((p) => <OldChip key={p.id} api={api} p={p} />)}</div>
    : <TooltipSide.Provider value="end">{strips[dir]()}{col}</TooltipSide.Provider>;
  const account = <Account api={api} narrow={collapsed} />;
  return (
    <WorkspaceRail
      phoneLayout={phone} collapsed={collapsed} serverLabel="Habitat" connectionLabel="Yhdistetty" connectionTone="success" homeCurrent={path === "/workspaces"}
      filterValue="" resultSummary={String(WS.length)} listState="ready"
      adaptive={{ places: today, search: door, filter: false }}
      search={phone ? <SearchDoor {...door} /> : null}
      pages={<>{api.plus && !phone && dir !== 2 && dir !== 3 ? <Plus api={api} /> : null}{pages}</>} onToggle={() => setNarrow(!narrow)} onFilter={noop} onRefresh={noop} onCreateWorkspace={() => api.say("Uusi työtila tehdään kuten nyt.")}
      sessionActions={(dir === 2 || dir === 3) && !phone ? undefined : dir === 1 && collapsed ? <>{account}{fold()}</> : account}
      now={<NowSections yours={list("yours")} running={list("running")} collapsed={collapsed} quiet={collapsed ? undefined : <QuietSection rows={list("quiet")} choice={{ workspace: null, sort: "newest" } as never} folded={folded} onFold={setFolded} />} />}
    >
      {WS.map((w) => <WorkspaceNavRow key={w} name={w} href={`/workspaces/${w}`} selected={path === `/workspaces/${w}`} />)}
    </WorkspaceRail>
  );
}

/* ---------- The conversation ---------- */

function Talk({ api }: { api: Api }) {
  const { draft, setDraft } = api;
  const [term, setTerm] = useState(false);
  const [editor, setEditor] = useState(false);
  const [details, setDetails] = useState(false);
  const { pathname } = useLocation();
  const here = ROWS.find((r) => pathname === `/c/${r.id}`) ?? ROWS[0];
  const first = here.id === MAIN;
  const working = stateOf(here, api.moment) === "running";
  const user = (text: string, time: string) => <UserMessage sourceText={text} onCopy={noop} time={time}><Markdown text={text} /></UserMessage>;
  const agent = (text: string, time: string, live = false) => <AssistantMessage streamState={live ? "streaming" : "complete"} time={time} onCopy={noop}><Markdown text={text} /></AssistantMessage>;
  const items = [
    { id: "u", kind: "user" as const, content: user(first ? USER : `${here.title}, kiitos.`, "9.40") },
    { id: "a", kind: "assistant" as const, content: agent(first ? DONE : working ? "Käyn aineiston läpi." : "Valmis. Tarkista tulos ja kerro, jos haluat muutoksia.", "9.44", working) },
  ];
  const send = () => { if (draft.trim()) api.say("Viesti lähtisi agentille kuten nyt."); setDraft(""); };
  return (
    <ConversationFrame>
      <AgentHeader
        title={api.moment === "long" ? here.long : here.title} workspaceLabel={WS[here.ws]} workspaceHref={`/workspaces/${WS[here.ws]}`}
        activityLabel={working ? "Työskentelee" : "Ei käynnissä"} activityKind={working ? "working" : "neutral"} controlLabel="" detailsExpanded={details} onToggleDetails={() => setDetails(!details)}
        settings={{ model: MODEL, thinking: "medium" }} modelPicker={<ModelChip compact model={MODEL} thinking="medium" />}
        editorControl={<span className="ah-editor-controls"><ControlButton data-testid="toggle-editor" size="row" variant="quiet" className="ah-editor-toggle" aria-label="Editori" aria-pressed={editor} onPress={() => setEditor(!editor)}><Icon name="editor" /></ControlButton></span>}
        terminal={<TerminalToggle open={term} count={0} onPress={() => setTerm(!term)} />}
        rename={{ availability: { state: "enabled" }, onSave: async () => {} }}
        archive={{ state: "active", eligible: !working, busy: false, onArchive: noop, onRestore: noop }}
      />
      <ConversationStream><ConversationTimeline state="ready" onJumpToLatest={noop} emptyLabel={null} items={items} /></ConversationStream>
      <Composer value={draft} onChange={setDraft} activity={working ? "working" : "idle"} selectedWorkingMode="steer" onModeChange={noop} onSendNow={send} onSteer={send} onFollowUp={send} onInterrupt={noop} sources={SOURCES} csrf="proto" speech={SPEECH} modelPicker={<ModelChip compact model={MODEL} thinking="medium" />} />
    </ConversationFrame>
  );
}

/* ---------- Beside the conversation ---------- */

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


/** An output, drawn as a plain page. */
function Output({ api, id }: { api: Api; id: string }) {
  const o = OUTPUTS.find((x) => x.id === id)!;
  return (
    <section className="pl-output" aria-label={o.title}>
      <header><b>{o.title}</b><ControlButton size="row" variant="quiet" aria-label="Sulje" onPress={() => api.set({ panel: null })}><Icon name="cross" /></ControlButton></header>
      <div><h3>{o.title}</h3><p>{o.meta} · {WS[o.ws!]}</p><span /><span /><span /></div>
    </section>
  );
}

function Main({ api }: { api: Api }) {
  const { pathname } = useLocation();
  const nav = useNavigate();
  const [total, setTotal] = useState(900);
  const [width, setWidth] = useState<number>();
  const max = Math.max(320, total - 360);
  const page = PLACES.find((p) => p.href === pathname);
  const panel = api.st.panel;
  return (
    <ViewSplit open={!!panel} expanded={false} width={Math.min(max, width ?? Math.round(total * 0.52))} min={320} max={max} panel={panel === "browser" ? <Panel api={api} /> : panel ? <Output api={api} id={panel} /> : null} onMeasure={setTotal} measureWhenClosed onResize={setWidth} onReset={() => setWidth(undefined)} onShowConversation={() => api.set({ panel: null })}>
      {pathname.startsWith("/c/") ? <Talk api={api} /> : (
        <div className="pl-else"><h1>{page?.label ?? pathname.split("/").pop()}</h1>
          {page ? <Items api={api} id={page.id} wide /> : <p className="pl-empty">Työtilan sivu on kuten nyt.</p>}
          <ControlButton size="row" onPress={() => nav(`/c/${MAIN}`)}>Takaisin keskusteluun</ControlButton></div>
      )}
    </ViewSplit>
  );
}

function App({ moment, w, ...outer }: Pick<Api, "dir" | "phone" | "plus" | "full" | "lang"> & { moment: Moment; w: number }) {
  const { dir, phone } = outer;
  const busy = moment === "busy";
  const [st, setSt] = useState<St>({ kind: kept.off ? "off" : busy ? "ask" : "idle", panel: null, page: "bills", fresh: busy ? OUTPUTS.filter((o) => o.fresh).map((o) => o.id) : [] });
  const [draft, setDraft] = useState("");
  const [note, setNote] = useState("");
  const { pathname } = useLocation();
  const root = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const set = (p: Partial<St>) => setSt((s) => ({ ...s, ...p }));
  const rest: Kind = busy ? "agent" : "idle";
  const api: Api = {
    ...outer, moment, st, set, draft, setDraft, rest,
    look: () => set({ panel: "browser", ...(st.kind === "stopped" ? { kind: "idle" as const } : {}) }),
    done: () => set({ kind: rest, panel: null }),
    say: (t) => { setNote(t); timers.current.push(window.setTimeout(() => setNote(""), 2600)); },
  };
  serverBrowserText.fi.ownBrowser = dir === 0 ? "Oma selain" : "Palvelimen selain";
  // Seen on its page, new is no longer new.
  useEffect(() => { if (pathname === "/shares" && st.fresh.length) { const id = window.setTimeout(() => set({ fresh: [] }), 1500); return () => clearTimeout(id); } }, [pathname]);
  // On a phone the places are in the drawer, so that moment starts with it.
  useEffect(() => { if (phone) root.current?.querySelector<HTMLElement>('[data-testid="navigation-open"]')?.click(); }, []);
  // The drawer closes when the browser opens; today it stays over it.
  useEffect(() => { if (st.panel && phone && dir !== 0) root.current?.querySelector<HTMLElement>(".ah-mobile-open .ah-mobile-scrim")?.click(); }, [st.panel]);
  const yours = ROWS.filter((r) => stateOf(r, moment) === "yours").length;
  const talk = pathname.startsWith("/c/");
  const plus = outer.plus && phone ? <Plus api={api} corner={talk} /> : null;
  // The rail's width as the product's own rule would give it in this window.
  const [strip, least, most] = [[0, 296, 356], [68, 284, 356], [76, 264, 300], [76, 272, 320], [80, 284, 284]][dir];
  const size = { "--pl-strip": `${strip}px`, "--pl-rail": `${strip + Math.max(least, Math.min(most, w - 814 - strip))}px` } as CSSProperties;
  return (
    <div className="pl-app" ref={root} style={size} data-dir={dir} data-edge={(!phone && dir > 0 && dir < 4) || undefined} data-own={(dir !== 0 && !phone) || undefined} data-phone={phone || undefined} data-plus={outer.plus || undefined}>
      <AppShell mobileTitle={ROWS.find((r) => pathname === `/c/${r.id}`)?.title} navigationBadge={yours} rail={<Rail api={api} path={pathname} startNarrow={moment === "narrow"} />} main={<Main api={api} />} />
      {talk && !st.panel ? plus : null}
      {note ? <div className="pl-toast" role="status">{note}</div> : null}
    </div>
  );
}

/* ---------- The review page ---------- */

const SIZE: Record<Moment, [number, number]> = { morning: [1280, 800], busy: [1280, 800], long: [1280, 800], low: [1280, 680], small: [1100, 680], narrow: [1280, 800], phone: [390, 844] };
const MOMENTS: [Moment, string][] = [["morning", "Tavallinen aamu"], ["busy", "Kiireinen aamu"], ["long", "Pitkät otsikot"], ["low", "Matala ikkuna"], ["small", "Pieni ikkuna"], ["narrow", "Luettelot kiinni"], ["phone", "Puhelin"]];
const LANGS: [Lang, string][] = [["fi", "Suomi"], ["en", "English"], ["ja", "日本語"]];

/** What the strip leaves for the lists, measured from the screen. */
function count(phone: boolean): string {
  const app = document.querySelector(".pl-app");
  const box = app?.querySelector(".ah-rail-convs");
  const regions = app?.querySelector(".ah-rail-regions");
  const main = app?.querySelector(".ah-shell-body > main") ?? app?.querySelector("main");
  if (!app || !main) return "";
  const talk = `Keskustelulle ${Math.round(main.getBoundingClientRect().width)} px`;
  if (app.querySelector(".pl-column")) return `Palsta näyttää jotain muuta kuin keskusteluja. ${talk}.`;
  if (!box || !regions) return phone ? "" : `${talk}.`;
  const c = box.getBoundingClientRect();
  if (phone) return c.height ? `Keskustelut alkavat ${Math.round(c.top - app.getBoundingClientRect().top)} px valikon yläreunasta.` : "";
  const whole = (sel: string, r: DOMRect, chip: number) => {
    const rows = [...app.querySelectorAll(sel)].map((e) => e.getBoundingClientRect());
    const all = rows.every((x) => x.bottom <= r.bottom + 1);
    return `${rows.filter((x) => x.bottom <= r.bottom + 1 - (all ? 0 : chip)).length}/${rows.length}`;
  };
  const ws = app.querySelector(".ah-rail-ws-scroll")?.getBoundingClientRect();
  const spaces = app.querySelectorAll(".pl-spaces .pl-name").length;
  const names = [...app.querySelectorAll<HTMLElement>('.ah-rail-convs li[data-testid^="agent-item-"] .ah-nav-label')];
  const cut = names.filter((n) => n.scrollWidth > n.clientWidth).length;
  const room = names.length ? Math.round(names.reduce((sum, n) => sum + n.clientWidth, 0) / names.length) : 0;
  const r = regions.getBoundingClientRect();
  return `Luettelot ${Math.round(r.width)} × ${Math.round(r.height)} px, näkyvissä ${whole('.ah-rail-convs li[data-testid^="agent-item-"]', c, 22)} keskustelua ja ${ws?.height ? whole(".ah-workspace-list > li", ws, 22) : `${spaces}/${WS.length}`} työtilaa, otsikolle tilaa noin ${room} px, katkenneita ${cut}/${names.length}. ${talk}.`;
}

// Kept over a switch of version, so the same moment is compared.
const kept = { moment: "morning" as Moment, plus: false, full: false, lang: "fi" as Lang, seventh: false, off: false, today: false, theme: initialTheme(["light", "dark"]) as "light" | "dark" };
{
  const at = new URLSearchParams(location.search).get("at") as Moment;
  if (at in SIZE) kept.moment = at;
}

function Review({ dir: chosen }: { dir: 1 | 2 | 3 | 4 }) {
  const small = innerWidth <= 800;
  const [, redraw] = useState(0);
  const [run, setRun] = useState(0);
  const [seen, setSeen] = useState("");
  const change = (p: Partial<typeof kept>, again = false) => { Object.assign(kept, p); if (again) setRun((r) => r + 1); else redraw((r) => r + 1); };
  const { moment, plus, full, lang, seventh, off, today, theme } = kept;
  const dir: Dir = today ? 0 : chosen;
  const phone = small || moment === "phone";
  const [w, h] = SIZE[phone ? "phone" : moment];
  pretend(phone && small ? null : { width: w, height: h });
  useLayoutEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  useEffect(() => () => pretend(null), []);
  useEffect(() => {
    setSeen("");
    const id = window.setInterval(() => setSeen(count(phone)), 300);
    return () => window.clearInterval(id);
  }, [moment, phone]);
  const hint = phone ? PHONE_LINE : today ? "" : HINTS[moment]?.[chosen - 1] ?? "";
  const flip = (id: string, on: boolean, label: string, act: () => void) => <button id={id} type="button" aria-pressed={on} onClick={act}>{label}</button>;
  return (
    <div className="pl-review" data-small={small || undefined}>
      <header className="pl-bar">
        <p className="pl-what">{today ? TODAY : LINES[chosen - 1]} {hint ? <span className="pl-say">{hint}</span> : null}</p>
        <div className="pl-ctl">
          <span role="group" aria-label="Hetki">{MOMENTS.filter(([m]) => !small || m === "phone" || m === "busy" || m === "long").map(([m, l]) => <button key={m} id={`m-${m}`} type="button" aria-pressed={moment === m || (small && m === "phone" && !["busy", "long"].includes(moment))} onClick={() => change({ moment: m }, true)}>{small && m === "phone" ? "Valikko" : l}</button>)}</span>
          {small ? null : <button id="again" type="button" onClick={() => setRun((r) => r + 1)}>Alusta</button>}
        </div>
        <div className="pl-ctl">
          <span>{flip("plus", plus, "Iso plus", () => change({ plus: !plus }))}{small ? <button id="again" type="button" onClick={() => setRun((r) => r + 1)}>Alusta</button> : null}
            {flip("seventh", seventh, "Seitsemäs paikka", () => change({ seventh: !seventh }))}{flip("off", off, "Selain estetty", () => change({ off: !off }, true))}</span>
          {small ? null : <span role="group" aria-label="Paikkojen nimet">{flip("full", full, "Koko nimet", () => change({ full: !full }))}{LANGS.map(([l, t]) => <button key={l} id={`l-${l}`} type="button" aria-pressed={lang === l} onClick={() => change({ lang: l })}>{t}</button>)}</span>}
          <span>{flip("today", today, "Vertaa: nyt", () => change({ today: !today }))}{small ? null : flip("theme", theme === "dark", "Tumma", () => change({ theme: theme === "dark" ? "light" : "dark" }))}</span>
        </div>
        {small ? null : <p className="pl-count">{seen || " "}</p>}
      </header>
      <div className="pl-stage" data-phone={(phone && !small) || undefined} data-fixed={!phone || undefined}>
        <div className="pl-fit" style={phone ? undefined : ({ "--pl-h": `${h}px`, "--pl-w": `${w}px` } as CSSProperties)}>
          <MemoryRouter key={`${phone}-${run}`} initialEntries={[`/c/${MAIN}`]}>
            <StatusBellProvider items={[]}>
              <App key={dir} moment={moment} w={w} dir={dir} phone={phone} plus={plus} full={full} lang={lang} />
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
  return path.startsWith("/api/") ? new Response("", { status: 404 }) : realFetch(input, init);
};

document.documentElement.lang = "fi";
const root = createRoot(document.getElementById("root")!);
const stageSink = { set innerHTML(view: ReactNode) { flushSync(() => root.render(view === "" ? null : view)); } };
const variants = NAMES.map((_, v) => () => <Review key={v} dir={(v + 1) as 1 | 2 | 3 | 4} />);
const picker = document.createElement("nav");
picker.className = "proto-picker";
picker.setAttribute("aria-label", "Prototype variants");
picker.innerHTML = '<span class="proto-picker-highlight" aria-hidden="true"></span>';
const startAt = Math.max(0, Math.min(NAMES.length - 1, Number(new URLSearchParams(location.search).get("v") ?? 1) - 1 || 0));
NAMES.forEach((n, i) => {
  const b = document.createElement("button");
  b.className = "proto-picker-item";
  b.textContent = n;
  if (i === startAt) { b.setAttribute("data-active", ""); b.setAttribute("aria-current", "true"); }
  picker.append(b);
});
document.body.append(picker);
new Function("stage", "variants", pickerSource)(stageSink, variants);
