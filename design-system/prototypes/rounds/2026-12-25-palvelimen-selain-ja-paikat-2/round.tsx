import React, { type CSSProperties, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { MemoryRouter, useLocation, useNavigate } from "react-router";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import "../../../../web/src/app/composerStack.css";
import { measureRail, PLACE_ICONS, type RailPlace } from "../../../../web/src/components/AdaptiveRail";
import { ControlButton, LinkRow } from "../../../../web/src/components/ControlElements";
import { AssistantMessage, Composer, ConversationTimeline, UserMessage } from "../../../../web/src/components/Conversation";
import { ConversationFrame, ConversationStream } from "../../../../web/src/components/ConversationFrame";
import { Icon } from "../../../../web/src/components/Icon";
import { Markdown } from "../../../../web/src/components/Markdown";
import { ModelChip } from "../../../../web/src/components/ModelChip";
import { AgentHeader, type AgentNavModel, AppShell, NowSections, WorkspaceNavRow, WorkspaceRail } from "../../../../web/src/components/Navigation";
import { QuietSection } from "../../../../web/src/components/QuietSection";
import { ADAPTIVE_RAIL, allocate } from "../../../../web/src/components/railAllocation";
import { BrowserBar, BrowserFrame, BrowserPanel, BrowserRailRow, browserRailWords } from "../../../../web/src/components/ServerBrowser";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { SearchDoor } from "../../../../web/src/components/Switcher";
import { TerminalToggle } from "../../../../web/src/components/TerminalPanel";
import { ViewSplit } from "../../../../web/src/components/ViewPanel";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import { serverBrowserText } from "../../../../web/src/text/serverBrowser";
import { ASK, CASES, type Case, DONE, LINES, MAIN, NAMES, PHONE_LINE, PLACES, type PlaceId, ROWS, SAYS, USER, WS } from "./text";
import "./round.css";

// server-browser-hard-to-find, round 2: how every place in the rail keeps its
// name when the rail is full. 1 two rows; 2 a strip of their own; 3 the
// person's own and one door to the rest; 4 today's product. In every
// direction the person can also ask the agent to bring the browser into view.
// Everything but the parts named .pl- is a production component; the remote
// page is drawn, as no VNC runs here. All content is invented.

export const title = "Paikat sivupalkissa ja selaimen pyytäminen";
export const check = {
  ready: ".pl-app .ah-app-shell",
  clicks: [
    ["#m-ask", "#c-later", '[data-testid="pl-show"]', "#plus"],
    ["#m-ask", "#c-later", '[data-testid="pl-show"]', "#plus"],
    ["#m-ask", "#c-later", '[data-testid="pl-show"]', "#plus"],
    ["#m-ask", "#c-later", "#c-off", "#plus"],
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

type Dir = 1 | 2 | 3 | 4; // 4 is today
type Kind = "off" | "stopped" | "idle" | "person";
type St = { kind: Kind; panel: boolean; page: "new" | "bills" };
type Moment = "morning" | "low" | "tall" | "narrow" | "phone" | "ask";
type Ask = { id: number; text: string; to: PlaceId | "other"; cold: boolean; done: boolean };
type Api = {
  st: St; dir: Dir; phone: boolean; plus: boolean; name: string; asks: Ask[];
  look: () => void; set: (p: Partial<St>) => void; say: (t: string) => void;
  send: (text: string, ms?: number) => void; draft: string; setDraft: (t: string) => void;
  own: PlaceId[]; setOwn: (o: PlaceId[]) => void;
};
const START: Record<Case, St> = {
  here: { kind: "idle", panel: false, page: "bills" }, away: { kind: "idle", panel: false, page: "bills" }, later: { kind: "idle", panel: false, page: "bills" },
  cold: { kind: "stopped", panel: false, page: "new" }, off: { kind: "off", panel: false, page: "new" },
};
const intent = (t: string): PlaceId | "other" => {
  const s = t.toLowerCase();
  return /selai/.test(s) ? "browser" : /ajastu/.test(s) ? "schedules" : /tuoto/.test(s) ? "shares" : /etusiv/.test(s) ? "home" : /käytös/.test(s) ? "resources" : "other";
};

/** The browser's picture from round 1: a window, not a pointer. */
const WindowIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="4.5" width="18" height="15" rx="2.5" /><path d="M3 9.5h18M6.2 7h.01M9 7h.01" />
  </svg>
);
const Picture = ({ id }: { id: PlaceId }) => (id === "browser" ? <WindowIcon /> : <Icon name={id === "search" ? "search" : PLACE_ICONS[id]} />);
const summary = (k: Kind) => ({ kind: k }) as never;

/* ---------- The places, 1–3 ---------- */

type Place = (typeof PLACES)[number];

function usePlaces(api: Api) {
  const { pathname } = useLocation();
  const nav = useNavigate();
  const go = (p: Place) => (p.href ? nav(p.href) : p.id === "browser" ? api.look() : api.say("Haku toimii kuten nyt."));
  return { pathname, go, places: PLACES.filter((p) => p.id !== "browser" || api.st.kind !== "off") };
}

/** One place: the same control for every one of them. */
function Chip({ api, p, bare }: { api: Api; p: Place; bare?: boolean }) {
  const { pathname, go } = usePlaces(api);
  const kind = p.id === "browser" ? api.st.kind : "idle";
  const label = kind === "person" ? `${p.label}, sinä ohjaat` : bare ? p.label : undefined;
  const body = <><span className="pl-mark"><Picture id={p.id} />{kind === "person" ? <i data-kind={kind} /> : null}</span>{bare ? null : <span>{p.label}</span>}</>;
  const common = { className: "pl-chip", "data-testid": `place-${p.id}`, "aria-label": label, title: bare ? p.label : p.id === "search" ? "Ctrl+K" : undefined };
  return p.href
    ? <a {...common} href={p.href} aria-current={pathname === p.href ? "page" : undefined} onClick={(e) => { e.preventDefault(); go(p); }}>{body}</a>
    : <button {...common} type="button" data-on={(p.id === "browser" && api.st.panel) || undefined} onClick={() => go(p)}>{body}</button>;
}

const GAP = 4;
const SIZES = [30, 38, 46] as const;

/** 1: the same two rows at every height. Only the rows' height follows the
 * rail's own rule, which gives the lists their room first. */
function TwoRows({ api }: { api: Api }) {
  const { places } = usePlaces(api);
  const root = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<number>(SIZES[0]);
  useLayoutEffect(() => {
    const el = root.current;
    const nav = el?.closest<HTMLElement>(".ah-rail");
    if (!el || !nav) return;
    const fit = () => {
      const m = measureRail(nav);
      if (!m) return;
      const now = el.offsetHeight;
      const lines = Math.round((now + GAP) / (el.querySelector<HTMLElement>(".pl-chip")!.offsetHeight + GAP));
      const head = SIZES.map((s) => lines * (s + GAP) - GAP) as [number, number, number];
      setSize(SIZES[allocate(ADAPTIVE_RAIL, { ...m.consts, fixed: m.consts.fixed - now, head }, m.height).step]);
    };
    fit();
    const o = new ResizeObserver(fit);
    for (const t of [nav, ...nav.querySelectorAll(".ah-rail-regions, .ah-rail-convs > section, .ah-rail-ws-scroll > *")]) o.observe(t);
    return () => o.disconnect();
  }, []);
  return <div className="pl-flow" ref={root} data-places role="group" aria-label="Paikat" style={{ "--pl-chip-h": `${size}px` } as CSSProperties}>{places.map((p) => <Chip key={p.id} api={api} p={p} />)}</div>;
}

/** 2: a strip beside the lists; the narrow rail keeps it as it is. */
function Strip({ api }: { api: Api }) {
  const { places } = usePlaces(api);
  return <div className="pl-strip" data-places role="group" aria-label="Paikat">{places.map((p) => <Chip key={p.id} api={api} p={p} />)}</div>;
}

/** 3: the person's own places, and one door to the others. */
function Own({ api, collapsed }: { api: Api; collapsed: boolean }) {
  const { places, go } = usePlaces(api);
  const door = useRef<HTMLButtonElement>(null);
  const [at, setAt] = useState<{ x: number; y: number }>();
  const mine = places.filter((p) => api.own.includes(p.id));
  const rest = places.filter((p) => !api.own.includes(p.id));
  const app = () => door.current?.closest<HTMLElement>(".pl-app") ?? null;
  const toggle = () => {
    if (at) return setAt(undefined);
    const b = door.current!.getBoundingClientRect();
    const a = app()!.getBoundingClientRect();
    setAt(collapsed ? { x: b.right - a.left + 8, y: b.top - a.top } : { x: 10, y: b.bottom - a.top + 4 });
  };
  useEffect(() => {
    if (!at) return;
    const out = (e: Event) => { if (!(e.target as Element).closest?.(".pl-menu, .pl-more")) setAt(undefined); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { setAt(undefined); door.current?.focus(); } };
    document.addEventListener("pointerdown", out); document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", out); document.removeEventListener("keydown", key); };
  }, [at]);
  const item = (p: Place) => {
    const shown = api.own.includes(p.id);
    const body = <><span className="pl-mark"><Picture id={p.id} /></span><span>{p.label}<small>{p.does}</small></span></>;
    const act = () => { setAt(undefined); go(p); };
    return (
      <li key={p.id}>
        {p.href ? <a href={p.href} onClick={(e) => { e.preventDefault(); act(); }}>{body}</a> : <button type="button" onClick={act}>{body}</button>}
        <button type="button" className="pl-pin" aria-label={shown ? `Piilota ${p.label}` : `Pidä esillä ${p.label}`} onClick={() => api.setOwn(shown ? api.own.filter((x) => x !== p.id) : [...api.own, p.id])}>{shown ? "Piilota" : "Pidä esillä"}</button>
      </li>
    );
  };
  return (
    <div className={collapsed ? "pl-icons" : "pl-own"} data-places role="group" aria-label="Paikat">
      {mine.map((p) => <Chip key={p.id} api={api} p={p} bare={collapsed} />)}
      <button ref={door} type="button" className="pl-chip pl-more" data-testid="places-more" aria-haspopup="dialog" aria-expanded={!!at} aria-label={`Muut paikat, ${rest.length}`} title={collapsed ? "Muut paikat" : undefined} onClick={toggle}>
        {collapsed ? <Icon name="more" /> : <><span>Muut paikat</span><b>{rest.length}</b><Icon name="down" /></>}
      </button>
      {at && app() ? createPortal(
        <div className="pl-menu" role="dialog" aria-label="Muut paikat" style={{ left: at.x, top: at.y }}>
          {rest.length ? <><h3>Muut paikat</h3><ul>{rest.map(item)}</ul></> : null}
          {mine.length ? <><h3>Esillä</h3><ul>{mine.map(item)}</ul></> : null}
        </div>, app()!) : null}
    </div>
  );
}

const Plus = ({ api, corner }: { api: Api; corner?: boolean }) => (
  <button type="button" className="pl-plus" data-corner={corner || undefined} data-testid="new-plus" aria-label="Uusi keskustelu" onClick={() => api.say("Toisen kierroksen plus: tästä alkaisi uusi keskustelu.")}><Icon name="plus" />{corner ? null : <span>Uusi keskustelu</span>}</button>
);

/* ---------- The rail ---------- */

function Rail({ api, path, startNarrow }: { api: Api; path: string; startNarrow: boolean }) {
  const { dir, phone, st } = api;
  const [narrow, setNarrow] = useState(startNarrow);
  const [folded, setFolded] = useState(phone);
  const collapsed = narrow && !phone;
  const nav = useNavigate();
  const working = api.asks.some((a) => !a.done);
  const rows = ROWS.map((r) => {
    const state = r.id === MAIN && working ? "running" : r.state;
    const word = state === "running" ? "Työskentelee" : state === "yours" ? "Sinun vuorosi" : "Odottaa";
    return { state, model: { agentId: r.id, href: `/c/${r.id}`, title: r.title, workspaceId: WS[r.ws], workspaceName: WS[r.ws], changedAt: T0 - r.min * 60_000, selected: path === `/c/${r.id}`, detail: `${WS[r.ws]} · ${word}`, controlLabel: "", activityLabel: word, activity: state === "running" ? "working" : "waiting" } as AgentNavModel };
  });
  const list = (s: string) => rows.filter((r) => r.state === s).map((r) => r.model);
  const off = st.kind === "off";
  const words = browserRailWords(serverBrowserText.fi, summary(st.kind), 1, undefined, undefined);
  const base = (id: RailPlace["id"], testId: string, label: string, href: string): RailPlace => ({ id, testId, label, href, current: path === href, onNavigate: (h) => nav(h) });
  const today: RailPlace[] = [
    base("home", "home-link", "Etusivu", "/workspaces"), base("shares", "rail-shares", "Tuotokset", "/shares"), base("schedules", "rail-schedules", "Ajastukset", "/schedules"),
    ...(off ? [] : [{ id: "browser", testId: "browser-rail-row", label: "Oma selain", onOpen: api.look, state: st.kind, stateText: words.shown, said: words.said } as RailPlace]),
    base("resources", "rail-resources", "Agentin käytössä", "/resources"),
  ];
  const { places } = usePlaces(api);
  // The phone's drawer: a row each, as today. Etusivu is the product's own.
  const row = (p: Place) => (
    <div className="ah-rail-home-row" key={p.id}>
      <LinkRow href={p.href ?? "/selain"} onNavigate={() => (p.href ? nav(p.href) : api.look())} data-testid={`place-${p.id}`} kind="home" current={path === p.href} className="ah-rail-home" aria-label={collapsed ? p.label : undefined} tooltip={collapsed ? p.label : undefined}>
        <Picture id={p.id} /><span className="ah-rail-home-label">{p.label}</span>{p.id === "browser" && !collapsed ? <span className="sb-rail-state">{words.shown}</span> : null}
      </LinkRow>
    </div>
  );
  const middle = places.filter((p) => p.id !== "home" && p.id !== "search");
  const door = { label: "Hae keskusteluista", keyHint: "Ctrl+K", onOpen: () => api.say("Haku toimii kuten nyt.") };
  const pages = phone
    ? middle.map((p) => (p.id === "browser" && dir === 4 ? <BrowserRailRow key="browser" summary={summary(st.kind)} windows={1} onOpen={api.look} /> : row(p)))
    : dir === 4 ? (collapsed ? middle.filter((p) => p.id !== "browser").map(row) : null)
    : dir === 2 ? <Strip api={api} />
    : dir === 3 ? <Own key={String(collapsed)} api={api} collapsed={collapsed} />
    : collapsed ? <div className="pl-icons" data-places role="group" aria-label="Paikat">{places.map((p) => <Chip key={p.id} api={api} p={p} bare />)}</div>
    : <TwoRows api={api} />;
  return (
    <WorkspaceRail
      phoneLayout={phone} collapsed={collapsed} serverLabel="Habitat" connectionLabel="Yhdistetty" connectionTone="success" homeCurrent={path === "/workspaces"}
      filterValue="" resultSummary={String(WS.length)} listState="ready"
      adaptive={{ places: today, search: door, filter: false }}
      search={phone ? <SearchDoor {...door} /> : null}
      pages={<>{api.plus && !phone ? <Plus api={api} /> : null}{pages}</>} onToggle={() => setNarrow(!narrow)} onFilter={noop} onRefresh={noop} onCreateWorkspace={noop}
      sessionActions={<button type="button" className="pl-account" aria-label="Aino Testaaja, Tilivalikko"><span>A</span>{collapsed ? null : <b>Aino Testaaja</b>}</button>}
      now={<NowSections yours={list("yours")} running={list("running")} collapsed={collapsed} quiet={collapsed ? undefined : <QuietSection rows={list("quiet")} choice={{ workspace: null, sort: "newest" } as never} folded={folded} onFold={setFolded} />} />}
    >
      {WS.map((w) => <WorkspaceNavRow key={w} name={w} href={`/workspaces/${w}`} selected={path === `/workspaces/${w}`} />)}
    </WorkspaceRail>
  );
}

/* ---------- The conversation ---------- */

/** What the agent opened, in its reply. In sight it only says so; otherwise
 * it is the button that opens it. Nothing opens later by itself. */
function Show({ api, to }: { api: Api; to: PlaceId }) {
  const nav = useNavigate();
  const p = PLACES.find((x) => x.id === to)!;
  const seen = to === "browser" && api.st.panel;
  return (
    <div className="pl-show">
      <span className="pl-mark"><Picture id={to} /></span><b>{p.label}</b>
      {seen ? <span>{api.phone ? "avattu" : "näkyvissä vieressä"}</span>
        : <ControlButton size="row" variant={to === "browser" ? "primary" : "secondary"} data-testid="pl-show" aria-label={to === "browser" ? `Näytä ${p.label}` : `Avaa ${p.label}`} onPress={() => (p.href ? nav(p.href) : api.look())}>{to === "browser" ? "Näytä" : "Avaa"}</ControlButton>}
    </div>
  );
}

function reply(api: Api, a: Ask): { text: string; show?: PlaceId } {
  const label = PLACES.find((p) => p.id === a.to)?.label ?? "";
  if (a.to === "other") return { text: SAYS.other };
  if (a.to === "browser" && api.st.kind === "off") return { text: SAYS.off };
  if (api.dir === 4) return { text: a.to === "browser" ? SAYS.now : SAYS.nowPage(label) };
  if (a.to === "browser") return { text: a.cold ? SAYS.cold : SAYS.open, show: "browser" };
  return { text: SAYS.page(label), show: a.to };
}

function Talk({ api, early }: { api: Api; early: boolean }) {
  const { draft, setDraft } = api;
  const [term, setTerm] = useState(false);
  const [editor, setEditor] = useState(false);
  const [details, setDetails] = useState(false);
  const { pathname } = useLocation();
  // The newest answer and its button in sight, as in the product.
  const end = useRef<HTMLSpanElement>(null);
  const newest = api.asks.map((a) => a.done).join();
  useEffect(() => {
    const id = window.setTimeout(() => {
      let el = end.current?.parentElement ?? null;
      while (el && !(el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY))) el = el.classList.contains("pl-app") ? null : el.parentElement;
      if (el) el.scrollTop = el.scrollHeight;
    }, 60);
    return () => window.clearTimeout(id);
  }, [newest, pathname, api.st.panel]);
  const other = ROWS.find((r) => pathname === `/c/${r.id}` && r.id !== MAIN);
  const here = other ?? ROWS[0];
  const working = other ? other.state === "running" : api.asks.some((a) => !a.done);
  const user = (text: string, time: string) => <UserMessage sourceText={text} onCopy={noop} time={time}><Markdown text={text} /></UserMessage>;
  const agent = (text: string, time: string, live = false) => <AssistantMessage streamState={live ? "streaming" : "complete"} time={time} onCopy={noop}><Markdown text={text} /></AssistantMessage>;
  const [t1, t2] = early ? ["7.31", "7.40"] : ["10.10", "10.14"];
  const items = other
    ? [{ id: "u", kind: "user" as const, content: user(`${other.title}, kiitos.`, "9.40") }, { id: "a", kind: "assistant" as const, content: agent(working ? "Käyn aineiston läpi." : "Valmis. Tarkista tulos ja kerro, jos haluat muutoksia.", "9.44", working) }]
    : [
        { id: "u", kind: "user" as const, content: user(USER, t1) },
        { id: "a", kind: "assistant" as const, content: agent(DONE, t1) },
        ...api.asks.flatMap((a) => {
          const r = reply(api, a);
          return [
            { id: `u${a.id}`, kind: "user" as const, content: user(a.text, t2) },
            { id: `a${a.id}`, kind: "assistant" as const, content: a.done ? <>{agent(r.text, t2)}{r.show ? <Show api={api} to={r.show} /> : null}<span ref={end} /></> : agent(a.cold && a.to === "browser" ? "Käynnistän selaimen." : "Hetki.", t2, true) },
          ];
        }),
      ];
  const send = () => { if (draft.trim() && !other) api.send(draft.trim()); setDraft(""); };
  return (
    <ConversationFrame>
      <AgentHeader
        title={here.title} workspaceLabel={WS[here.ws]} workspaceHref={`/workspaces/${WS[here.ws]}`}
        activityLabel={working ? "Työskentelee" : "Ei käynnissä"} activityKind={working ? "working" : "neutral"} controlLabel="" detailsExpanded={details} onToggleDetails={() => setDetails(!details)}
        settings={{ model: MODEL, thinking: "medium" }} modelPicker={<ModelChip compact model={MODEL} thinking="medium" />}
        editorControl={<span className="ah-editor-controls"><ControlButton data-testid="toggle-editor" size="row" variant="quiet" className="ah-editor-toggle" aria-label="Editori" aria-pressed={editor} onPress={() => setEditor(!editor)}><Icon name="editor" /></ControlButton></span>}
        terminal={<TerminalToggle open={term} count={0} onPress={() => setTerm(!term)} />}
        rename={{ availability: { state: "enabled" }, onSave: async () => {} }}
        archive={{ state: "active", eligible: !working, busy: false, onArchive: noop, onRestore: noop }}
      />
      <ConversationStream><ConversationTimeline state="ready" historyMode="pagedAccessible" onJumpToLatest={noop} emptyLabel={null} items={items} /></ConversationStream>
      <Composer value={draft} onChange={setDraft} activity={working ? "working" : "idle"} selectedWorkingMode="steer" onModeChange={noop} onSendNow={send} onSteer={send} onFollowUp={send} onInterrupt={noop} sources={SOURCES} csrf="proto" speech={SPEECH} modelPicker={<ModelChip compact model={MODEL} thinking="medium" />} />
    </ConversationFrame>
  );
}

/* ---------- The browser panel: production bar and frame, a drawn page ---------- */

function Panel({ api }: { api: Api }) {
  const mine = api.st.kind === "person";
  const control = mine ? "person" : "agent";
  const take = (page?: St["page"]) => () => api.set({ kind: "person", ...(page ? { page } : {}) });
  const fresh = api.st.page === "new";
  return (
    <BrowserPanel control={control}
      bar={<BrowserBar control={control} agent="idle" waiting={false} running keysOn={false} popup={false} mac={false} onTake={take()} onGiveKeep={() => api.set({ kind: "idle" })} onClip={noop} onClosePopup={noop} onStop={() => api.set({ kind: "stopped", panel: false, page: "new" })} onDone={() => api.set({ kind: "idle", panel: false })} onClose={() => api.set({ panel: false })} onCancelWait={noop} onKeys={noop} />}>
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

function Main({ api, early }: { api: Api; early: boolean }) {
  const { pathname } = useLocation();
  const nav = useNavigate();
  const [total, setTotal] = useState(900);
  const [width, setWidth] = useState<number>();
  const max = Math.max(320, total - 360);
  const page = PLACES.find((p) => p.href === pathname);
  return (
    <ViewSplit open={api.st.panel} expanded={false} width={Math.min(max, width ?? Math.round(total * 0.52))} min={320} max={max} panel={api.st.panel ? <Panel api={api} /> : null} onMeasure={setTotal} measureWhenClosed onResize={setWidth} onReset={() => setWidth(undefined)} onShowConversation={() => api.set({ panel: false })}>
      {pathname.startsWith("/c/") ? <Talk api={api} early={early} /> : (
        <div className="pl-else"><h1>{page?.label ?? pathname.split("/").pop()}</h1><p>Tämän sivun sisältö ei ole mukana prototyypissä.</p><ControlButton size="row" onPress={() => nav(`/c/${MAIN}`)}>Takaisin keskusteluun</ControlButton></div>
      )}
    </ViewSplit>
  );
}

function App({ moment, which, ...outer }: Pick<Api, "dir" | "phone" | "plus" | "own" | "setOwn"> & { moment: Moment; which: Case }) {
  const { dir, phone } = outer;
  const asking = moment === "ask";
  const later = asking && which === "later";
  const [st, setSt] = useState<St>(START[asking ? which : "here"]);
  const [asks, setAsks] = useState<Ask[]>(later ? [{ id: 1, text: ASK, to: "browser", cold: false, done: true }] : []);
  const [draft, setDraft] = useState(asking && which !== "away" && !later ? ASK : "");
  const [note, setNote] = useState("");
  const { pathname } = useLocation();
  const root = useRef<HTMLDivElement>(null);
  const now = useRef({ pathname, draft, st });
  now.current = { pathname, draft, st };
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const set = (p: Partial<St>) => setSt((s) => ({ ...s, ...p }));
  const look = () => set({ panel: true, ...(now.current.st.kind === "stopped" ? { kind: "idle" as const } : {}) });
  const send = (text: string, ms = 1200) => {
    const id = Date.now();
    const to = intent(text);
    const cold = now.current.st.kind === "stopped";
    setAsks((a) => [...a, { id, text, to, cold, done: false }]);
    timers.current.push(window.setTimeout(() => {
      setAsks((a) => a.map((x) => (x.id === id ? { ...x, done: true } : x)));
      if (to !== "browser" || now.current.st.kind === "off") return;
      // The one rule: only in front of the person who asked, while they still
      // look at that conversation. On a phone the browser would cover a
      // message being written, so there the button waits too.
      if (dir !== 4 && now.current.pathname === `/c/${MAIN}` && !(phone && now.current.draft)) look();
      else if (cold) set({ kind: "idle" });
    }, cold && to === "browser" ? ms + 800 : ms));
  };
  const name = dir === 4 ? "Oma selain" : "Palvelimen selain";
  serverBrowserText.fi.ownBrowser = name;
  const api: Api = { ...outer, st, set, asks, look, send, draft, setDraft, name, say: (t) => { setNote(t); timers.current.push(window.setTimeout(() => setNote(""), 2600)); } };
  // They asked, then went to another conversation before the answer came.
  useEffect(() => { if (asking && which === "away") send(ASK, 2600); }, []);
  // On a phone the places are in the drawer, so that moment starts with it.
  useEffect(() => { if (moment === "phone") root.current?.querySelector<HTMLElement>('[data-testid="navigation-open"]')?.click(); }, []);
  // The drawer closes when the browser opens; today it stays over it.
  useEffect(() => { if (st.panel && phone && dir !== 4) root.current?.querySelector<HTMLElement>(".ah-mobile-open .ah-mobile-scrim")?.click(); }, [st.panel]);
  const yours = ROWS.filter((r) => r.state === "yours" && !(r.id === MAIN && asks.some((a) => !a.done))).length;
  const talk = pathname.startsWith("/c/");
  const plus = outer.plus && phone ? <Plus api={api} corner={talk} /> : null;
  return (
    <div className="pl-app" ref={root} data-dir={dir} data-own={(dir !== 4 && !phone) || undefined} data-phone={phone || undefined} data-plus={outer.plus || undefined}>
      <AppShell mobileTitle={ROWS.find((r) => pathname === `/c/${r.id}`)?.title} navigationBadge={yours} rail={<Rail api={api} path={pathname} startNarrow={moment === "narrow"} />} main={<Main api={api} early={later} />} />
      {talk && !st.panel ? plus : null}
      {note ? <div className="pl-toast" role="status">{note}</div> : null}
    </div>
  );
}

/* ---------- The review page ---------- */

const HEIGHT: Partial<Record<Moment, number>> = { morning: 800, low: 680, tall: 1100, narrow: 800 };
const MOMENTS: [Moment, string][] = [["morning", "Tavallinen aamu"], ["low", "Matala ikkuna"], ["tall", "Korkea ikkuna"], ["narrow", "Kapea palkki"], ["phone", "Puhelin"], ["ask", "Pyydä agenttia"]];

/** What the places leave for the lists, counted from the screen. */
function count(phone: boolean): string {
  const app = document.querySelector(".pl-app");
  const rail = app?.querySelector(".ah-rail");
  const box = app?.querySelector(".ah-rail-convs");
  if (!app || !rail || !box) return "";
  const c = box.getBoundingClientRect();
  if (phone) return c.height ? `Keskustelut alkavat ${Math.round(c.top - app.getBoundingClientRect().top)} px valikon yläreunasta.` : "";
  const whole = (sel: string, r: DOMRect, chip: number) => {
    const rows = [...app.querySelectorAll(sel)].map((e) => e.getBoundingClientRect());
    const all = rows.every((x) => x.bottom <= r.bottom + 1);
    return `${rows.filter((x) => x.bottom <= r.bottom + 1 - (all ? 0 : chip)).length}/${rows.length}`;
  };
  const ws = app.querySelector(".ah-rail-ws-scroll")?.getBoundingClientRect();
  return `Näkyvissä ${whole('.ah-rail-convs li[data-testid^="agent-item-"]', c, 22)} keskustelua ja ${ws ? whole(".ah-workspace-list > li", ws, 22) : "0"} työtilaa.`;
}

// Kept over a switch of direction, so the same moment is compared.
const kept = { moment: "morning" as Moment, which: "here" as Case, plus: false, own: ["home", "browser"] as PlaceId[], theme: initialTheme(["light", "dark"]) as "light" | "dark" };

function Review({ dir }: { dir: Dir }) {
  const small = innerWidth <= 800;
  const [, redraw] = useState(0);
  const [run, setRun] = useState(0);
  const [seen, setSeen] = useState("");
  const change = (p: Partial<typeof kept>, again = true) => { Object.assign(kept, p); if (again) setRun((r) => r + 1); else redraw((r) => r + 1); };
  if (small && kept.moment !== "ask") kept.moment = "phone";
  const { moment, which, plus, own, theme } = kept;
  const phone = small || moment === "phone" || (moment === "ask" && which === "later");
  const h = phone ? undefined : HEIGHT[moment];
  pretend(phone ? (small ? null : { width: 390, height: 844 }) : { height: h ?? Math.max(601, innerHeight - 170) });
  useLayoutEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  useEffect(() => () => pretend(null), []);
  useEffect(() => {
    const tick = () => setSeen(moment === "ask" || moment === "narrow" ? "" : count(phone));
    setSeen("");
    const id = window.setInterval(tick, 300);
    return () => window.clearInterval(id);
  }, [moment, phone]);
  const say = moment === "ask" ? (dir === 4 && which !== "off" ? "Nyt agentti voi käynnistää selaimen, mutta ei tuoda sitä näkyviin. Se voi vain neuvoa." : CASES.find((c) => c.id === which)!.say) : moment === "phone" && dir !== 4 ? PHONE_LINE : "";
  return (
    <div className="pl-review" data-small={small || undefined}>
      <header className="pl-bar">
        <p className="pl-what">{LINES[dir - 1]}</p>
        <div className="pl-ctl">
          <span role="group" aria-label="Hetki">{MOMENTS.filter(([m]) => !small || m === "phone" || m === "ask").map(([m, l]) => <button key={m} id={`m-${m}`} type="button" aria-pressed={moment === m} onClick={() => change({ moment: m })}>{small && m === "phone" ? "Valikko" : l}</button>)}</span>
          <span><button id="plus" type="button" aria-pressed={plus} onClick={() => change({ plus: !plus }, false)}>Iso plus</button>
            {small ? null : <button id="theme" type="button" aria-pressed={theme === "dark"} onClick={() => change({ theme: theme === "dark" ? "light" : "dark" }, false)}>Tumma</button>}</span>
          {seen ? <span className="pl-count">{seen}</span> : null}
        </div>
        {moment === "ask" ? <div className="pl-ctl"><span role="group" aria-label="Tilanne">{CASES.map((c) => <button key={c.id} id={`c-${c.id}`} type="button" aria-pressed={which === c.id} onClick={() => change({ which: c.id })}>{c.label}</button>)}</span></div> : null}
        {say ? <p className="pl-say">{say}</p> : null}
      </header>
      <div className="pl-stage" data-phone={(phone && !small) || undefined} data-fixed={h || undefined}>
        <div className="pl-fit" style={h ? ({ "--pl-h": `${h}px` } as CSSProperties) : undefined}>
          <MemoryRouter key={`${phone}-${run}`} initialEntries={[moment === "ask" && which === "away" ? "/c/kokous" : `/c/${MAIN}`]}>
            <StatusBellProvider items={[]}>
              <App moment={moment} which={which} dir={dir} phone={phone} plus={plus} own={own} setOwn={(o) => change({ own: o }, false)} />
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
const variants = NAMES.map((_, v) => () => <Review key={v} dir={(v + 1) as Dir} />);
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
