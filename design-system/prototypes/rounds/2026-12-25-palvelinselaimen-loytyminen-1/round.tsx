import React, { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { MemoryRouter, useLocation, useNavigate } from "react-router";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";
import "../../../../web/src/app/composerStack.css";
import type { RailPlace } from "../../../../web/src/components/AdaptiveRail";
import { ControlButton, LinkRow } from "../../../../web/src/components/ControlElements";
import { AssistantMessage, Composer, ConversationTimeline, UserMessage } from "../../../../web/src/components/Conversation";
import { ConversationFrame, ConversationStream } from "../../../../web/src/components/ConversationFrame";
import { Icon, type IconName } from "../../../../web/src/components/Icon";
import { Markdown } from "../../../../web/src/components/Markdown";
import { ModelChip } from "../../../../web/src/components/ModelChip";
import { AgentHeader, type AgentNavModel, AppShell, NowSections, WorkspaceNavRow, WorkspaceRail } from "../../../../web/src/components/Navigation";
import { QuietSection } from "../../../../web/src/components/QuietSection";
import { BrowserBar, BrowserFrame, BrowserGaveBackLine, BrowserPanel, BrowserRailRow, BrowserRowMarks, browserRailWords, BrowserTurnCard } from "../../../../web/src/components/ServerBrowser";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { TerminalToggle } from "../../../../web/src/components/TerminalPanel";
import { ViewSplit } from "../../../../web/src/components/ViewPanel";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import { serverBrowserText } from "../../../../web/src/text/serverBrowser";
import { BLOCKED, DRAFT, LINES, MAIN, NAMES, NOW_LINE, REQUEST, ROWS, USER, WORKING, WS } from "./text";
import "./round.css";

// server-browser-hard-to-find, round 1: what leads the person to the server
// browser. 1 the same place in the rail, made unmistakable; 2 a button beside
// the conversation; 3 a button where the need arises. "Nykyinen" is today's
// product. Everything but the parts named .bb- is a production component; the
// remote page is drawn, as no VNC runs here. All content is invented.

export const title = "Palvelimen selaimen löytyminen";
export const check = {
  ready: ".bb-app .ah-app-shell",
  clicks: [
    ["#m-agent", "#m-ask", "#now", "#now"],
    ["#m-agent", "#m-ask", '[data-testid="bb-header-browser"]', "#now"],
    ["#m-agent", "#m-ask", '[data-testid="bb-line-open"]', "#now"],
  ],
};

setPersonalLanguage("fi");
const noop = () => {};
const pending = () => new Promise<never>(() => {});
const T0 = Date.now();
const MODEL = "anthropic/claude-opus-5-5";
const SOURCES = { commands: async () => ({ answered_by: "running" as const, commands: [] }), files: async () => ({ files: [], matched: 0, truncated: false }), workspaceName: WS[0] } as never;
const SPEECH = { onOpenSettings: noop, deps: { mint: pending, microphone: pending, capture: pending, socket: () => { throw new Error("no stream"); }, now: () => Date.now(), setInterval: (f: () => void, ms: number) => window.setInterval(f, ms), clearInterval: (id: number) => window.clearInterval(id) } } as never;

/* ---------- A phone on a wide screen, without a frame ----------
   The production CSS and components ask the window for its width. For the
   phone picture the width queries are answered as 390 × 844 would. */

const PHONE = { width: 390, height: 844 };
let simulated = false;
const answer = (q: string) =>
  q.replace(/\(\s*(max|min)-(width|height)\s*:\s*([\d.]+)(px|rem)\s*\)/g, (_, side, dim: "width" | "height", n, unit) => {
    const limit = Number(n) * (unit === "rem" ? 16 : 1);
    return (side === "max" ? PHONE[dim] <= limit : PHONE[dim] >= limit) ? "(min-width: 0px)" : "(min-width: 99999px)";
  }).replace(/\(\s*width\s*<=\s*([\d.]+)px\s*\)/g, (_, n) => (PHONE.width <= Number(n) ? "(min-width: 0px)" : "(min-width: 99999px)"));
const realMatch = window.matchMedia.bind(window);
window.matchMedia = (q: string) => realMatch(simulated ? answer(q) : q);
const original = new Map<CSSMediaRule, string>();
function simulate(on: boolean) {
  if (on === simulated) return;
  simulated = on;
  const walk = (rules: CSSRuleList) => {
    for (const r of Array.from(rules)) {
      if (r instanceof CSSMediaRule) {
        if (!original.has(r)) original.set(r, r.media.mediaText);
        const was = original.get(r)!;
        const next = on ? answer(was) : was;
        if (r.media.mediaText !== next) r.media.mediaText = next;
      }
      if ("cssRules" in r) walk((r as CSSGroupingRule).cssRules);
    }
  };
  for (const s of Array.from(document.styleSheets)) walk(s.cssRules);
}

/* ---------- State ---------- */

type Dir = 0 | 1 | 2 | 3; // 0 is today
type Kind = "stopped" | "idle" | "agent" | "ask" | "person";
type Page = "new" | "login" | "bills";
type St = { kind: Kind; panel: boolean; page: Page; site?: string; back?: number };
type Moment = "closed" | "agent" | "ask";
const START: Record<Moment, St> = {
  closed: { kind: "stopped", panel: false, page: "new" },
  agent: { kind: "agent", panel: false, page: "bills" },
  ask: { kind: "ask", panel: false, page: "login" },
};
type Api = { st: St; dir: Dir; phone: boolean; name: string; look: () => void; take: (page?: Page, site?: string) => void; give: () => void; set: (p: Partial<St>) => void; };

const summary = (k: Kind) => (k === "ask" ? { kind: "ask" as const, text: REQUEST } : { kind: k }) as never;

/** The round's own window icon (direction 1); the product's is a pointer. */
const WindowIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="4.5" width="18" height="15" rx="2.5" /><path d="M3 9.5h18M6.2 7h.01M9 7h.01" />
  </svg>
);

/* ---------- Direction 1: the rail's own row ---------- */

function OwnRow({ api, collapsed }: { api: Api; collapsed: boolean }) {
  const { shown, said } = browserRailWords(serverBrowserText.fi, summary(api.st.kind), 1, undefined, ROWS[0].title);
  const label = said.replace("Oma selain", api.name);
  return (
    <button type="button" className="bb-own" data-testid="browser-rail-row" data-kind={api.st.kind} data-collapsed={collapsed || undefined} aria-label={label} title={collapsed ? label : undefined} onClick={api.look}>
      <span className="bb-own-mark"><WindowIcon />{collapsed && ["agent", "ask", "person"].includes(api.st.kind) ? <i /> : null}</span>
      {collapsed ? null : <><span className="bb-own-name">{api.name}</span><span className="bb-own-state">{shown}</span></>}
    </button>
  );
}

/* ---------- The rail ---------- */

function Rail({ api, path }: { api: Api; path: string }) {
  const { dir, phone, st } = api;
  const [narrow, setNarrow] = useState(false);
  const [folded, setFolded] = useState(phone);
  const collapsed = narrow && !phone;
  const rows: AgentNavModel[] = ROWS.map((r) => {
    const main = r.id === MAIN;
    const working = main && st.kind === "agent";
    const yours = main && (st.kind === "ask" || st.kind === "stopped" || st.kind === "idle");
    return {
      agentId: r.id, href: `/c/${r.id}`, title: r.title, workspaceId: WS[r.ws], workspaceName: WS[r.ws], changedAt: T0 - r.min * 60_000,
      selected: path === `/c/${r.id}`, detail: `${WS[r.ws]} · ${working ? "Työskentelee" : yours ? "Sinun vuorosi" : "Odottaa"}`, controlLabel: "",
      activityLabel: working ? "Työskentelee" : yours ? "Sinun vuorosi" : "Odottaa", activity: working ? "working" : "waiting",
    } as AgentNavModel;
  });
  const [main, ...rest] = rows;
  const running = st.kind === "agent" || st.kind === "person";
  const words = browserRailWords(serverBrowserText.fi, summary(st.kind), 1, undefined, ROWS[0].title);
  const nav = useNavigate();
  const base = (id: RailPlace["id"], testId: string, label: string, href: string): RailPlace => ({ id, testId, label, href, current: path === href, onNavigate: (h) => nav(h) });
  const browser: RailPlace = { id: "browser", testId: "browser-rail-row", label: "Oma selain", onOpen: api.look, state: st.kind, stateText: words.shown, said: words.said };
  const places = [
    base("home", "home-link", "Etusivu", "/workspaces"), base("shares", "rail-shares", "Tuotokset", "/shares"), base("schedules", "rail-schedules", "Ajastukset", "/schedules"),
    ...(dir === 1 ? [] : [browser]), base("resources", "rail-resources", "Agentin käytössä", "/resources"),
  ];
  const row = (id: string, icon: IconName, label: string, href: string) => (
    <div className="ah-rail-home-row" key={id}>
      <LinkRow href={href} onNavigate={(h: string) => nav(h)} data-testid={id} kind="home" current={path === href} className="ah-rail-home" aria-label={collapsed ? label : undefined} tooltip={collapsed ? label : undefined}>
        <Icon name={icon} /><span className="ah-rail-home-label">{label}</span>
      </LinkRow>
    </div>
  );
  const own = dir === 1 ? <OwnRow api={api} collapsed={collapsed} /> : null;
  const pages = !phone && !collapsed ? own : (
    <>
      {row("rail-shares", "outputs", "Tuotokset", "/shares")}
      {row("rail-schedules", "clock", "Ajastukset", "/schedules")}
      {own ? <div className="ah-rail-home-row">{own}</div> : (collapsed ? null : <BrowserRailRow summary={summary(st.kind)} windows={1} conversation={ROWS[0].title} onOpen={api.look} />)}
      {row("rail-resources", "access", "Agentin käytössä", "/resources")}
    </>
  );
  return (
    <WorkspaceRail
      phoneLayout={phone} collapsed={collapsed} serverLabel="Habitat" connectionLabel="Yhdistetty" connectionTone="success" homeCurrent={path === "/workspaces"}
      filterValue="" resultSummary="4" listState="ready"
      adaptive={{ places, search: { label: "Hae keskusteluista", keyHint: "Ctrl+K", onOpen: noop }, filter: false }}
      pages={pages} onToggle={() => setNarrow(!narrow)} onFilter={noop} onRefresh={noop} onCreateWorkspace={noop}
      sessionActions={<button type="button" className="bb-account" aria-label="Aino Testaaja, Tilivalikko"><span>A</span>{collapsed ? null : <><b>Aino Testaaja</b></>}</button>}
      now={<NowSections yours={running ? [] : [main]} running={running ? [main] : []} collapsed={collapsed} quiet={collapsed ? undefined : <QuietSection rows={rest} choice={{ workspace: null, sort: "newest" } as never} folded={folded} onFold={setFolded} />} />}
    >
      {WS.map((w) => <WorkspaceNavRow key={w} name={w} href={`/workspaces/${w}`} selected={false} />)}
    </WorkspaceRail>
  );
}

/* ---------- The conversation ---------- */

const visits = (st: St) => {
  const page = (path: string, title: string, min: number) => ({ origin: "https://energia.example", path, title, callId: path, at: T0 - min * 60_000 });
  const pages = [page("/", "Energia", 3), ...(st.page === "bills" ? [page("/laskut", "Laskut", 1)] : [])];
  return { summary: { sites: ["https://energia.example"], pageCount: pages.length, downloadCount: 0, actionCount: 0, startedAt: T0 - 180_000 }, detail: { pages, downloads: [], actions: [] }, coverage: "command-results-only" } as never;
};

/** Direction 2: the browser among the conversation's own tools. */
function HeaderBrowser({ api }: { api: Api }) {
  const k = api.st.kind;
  const words = k === "agent" ? "agentti" : k === "ask" ? "odottaa sinua" : k === "person" ? "sinä ohjaat" : "";
  const shown = words && !api.phone;
  const label = `Selain${words ? `, ${words}` : ""}`;
  return (
    <ControlButton data-testid="bb-header-browser" size="row" variant="quiet" className="bb-head" data-kind={k} aria-label={label} aria-pressed={api.st.panel} tooltip="Palvelimella oleva oma selaimesi" onPress={() => (api.st.panel ? api.set({ panel: false }) : api.look())}>
      <Icon name="browser" /><span className="bb-head-word">Selain</span>{shown ? <span className="bb-head-state">{words}</span> : words ? <i className="bb-dot" /> : null}
    </ControlButton>
  );
}

/** Direction 3: one line where the person is about to need the browser. */
function NeedLine({ api, draft }: { api: Api; draft: string }) {
  const site = /\b((?:[\w-]+\.)+(?:example|fi|com|org|net))\b/i.exec(draft)?.[1];
  if (api.st.panel) return null;
  if (api.st.kind === "ask")
    return (
      <div className="bb-line" data-ask>
        <Icon name="browser" /><p><b>Agentti odottaa sinua selaimessa.</b> {REQUEST}</p>
        <ControlButton size="inline" variant="primary" data-testid="bb-line-open" onPress={() => api.take("login")}><Icon name="user" />Ota ohjaus ja hoida</ControlButton>
        <ControlButton size="inline" data-testid="bb-line-look" onPress={api.look}>Katso ensin</ControlButton>
      </div>
    );
  if (!site || api.st.kind === "agent") return null;
  return (
    <div className="bb-line">
      <Icon name="browser" /><p>Vaatiiko <b>{site}</b> kirjautumisen?</p>
      <ControlButton size="inline" data-testid="bb-line-open" onPress={() => api.take("login", site)}>Kirjaudu palvelimen selaimessa</ControlButton>
    </div>
  );
}

function Talk({ api }: { api: Api }) {
  const { st, dir, name } = api;
  const [draft, setDraft] = useState(DRAFT);
  const [term, setTerm] = useState(false);
  const [editor, setEditor] = useState(false);
  const [details, setDetails] = useState(false);
  const { pathname } = useLocation();
  const other = ROWS.find((r) => pathname === `/c/${r.id}` && r.id !== MAIN);
  const closed = st.kind === "stopped" || st.kind === "idle";
  const live = !closed && !other;
  const working = live && st.kind === "agent";
  const user = (text: string, time: string) => <UserMessage sourceText={text} onCopy={noop} time={time}><Markdown text={text} /></UserMessage>;
  const agent = (text: string, time: string, extra?: ReactNode) => <><AssistantMessage streamState="complete" time={time} onCopy={noop}><Markdown text={text} /></AssistantMessage>{extra}</>;
  const items = other
    ? [{ id: "u", kind: "user" as const, content: user(`${other.title}, kiitos.`, "9.40") }, { id: "a", kind: "assistant" as const, content: agent("Valmis. Tarkista tulos ja kerro, jos haluat muutoksia.", "9.44") }]
    : [
        { id: "u", kind: "user" as const, content: user(USER, "10.10") },
        closed
          ? { id: "a", kind: "assistant" as const, content: agent(BLOCKED(name), "10.11", dir === 3 ? (
              <div className="bb-card" data-testid="bb-reply-card">
                <Icon name="browser" /><p><b>energia.example vaatii kirjautumisen</b><span>Kirjaudut itse. Sen jälkeen agentti jatkaa.</span></p>
                <ControlButton size="row" variant="primary" data-testid="bb-reply-open" onPress={() => api.take("login")}>Kirjaudu palvelimen selaimessa</ControlButton>
              </div>
            ) : null) }
          : { id: "a", kind: "assistant" as const, content: <>{agent(WORKING, "10.11")}{st.back ? <BrowserGaveBackLine at={st.back} /> : null}
              {/* 3: while it waits for the person the card is above the field. */}
              {dir === 3 && st.kind === "ask" ? null : <BrowserTurnCard state={st.kind === "agent" ? "working" : st.kind === "ask" ? "ask" : "control"} visits={visits(st)} request={st.kind === "ask" ? REQUEST : undefined} agentWindow="Energia" onLook={api.look} onTake={() => api.take()} onGiveBack={api.give} />}</> },
      ];
  return (
    <ConversationFrame>
      <AgentHeader
        title={other?.title ?? ROWS[0].title} workspaceLabel={WS[other?.ws ?? 0]} workspaceHref={`/workspaces/${WS[other?.ws ?? 0]}`}
        activityLabel={working ? "Työskentelee" : "Ei käynnissä"} activityKind={working ? "working" : "neutral"} controlLabel="" detailsExpanded={details} onToggleDetails={() => setDetails(!details)}
        settings={{ model: MODEL, thinking: "medium" }} modelPicker={<ModelChip compact model={MODEL} thinking="medium" />}
        guideControl={dir === 2 ? <HeaderBrowser api={api} /> : undefined}
        editorControl={<span className="ah-editor-controls"><ControlButton data-testid="toggle-editor" size="row" variant="quiet" className="ah-editor-toggle" aria-label="Editori" aria-pressed={editor} onPress={() => setEditor(!editor)}><Icon name="editor" /></ControlButton></span>}
        terminal={<TerminalToggle open={term} count={0} onPress={() => setTerm(!term)} />}
        rename={{ availability: { state: "enabled" }, onSave: async () => {} }}
        archive={{ state: "active", eligible: !working, busy: false, onArchive: noop, onRestore: noop }}
      />
      <ConversationStream><ConversationTimeline state="ready" historyMode="pagedAccessible" onJumpToLatest={noop} emptyLabel={null} items={items} /></ConversationStream>
      {dir === 3 && !other ? <NeedLine api={api} draft={draft} /> : null}
      <Composer value={other ? "" : draft} onChange={setDraft} activity={working ? "working" : "idle"} selectedWorkingMode="steer" onModeChange={noop} onSendNow={() => setDraft("")} onSteer={() => setDraft("")} onFollowUp={() => setDraft("")} onInterrupt={noop} sources={SOURCES} csrf="proto" speech={SPEECH} modelPicker={<ModelChip compact model={MODEL} thinking="medium" />} />
    </ConversationFrame>
  );
}

/* ---------- The browser panel: production bar and frame, a drawn page ---------- */

function Remote({ api }: { api: Api }) {
  const { page, site = "energia.example" } = api.st;
  const firm = site.split(".")[0].replace(/^./, (c) => c.toUpperCase());
  const mine = api.st.kind === "person";
  // A click on the picture takes control, as in the product.
  const act = (next?: Page) => () => (mine ? next && api.set({ page: next }) : api.take(next));
  const url = page === "new" ? "" : page === "login" ? `${site}/kirjaudu` : `${site}/laskut`;
  return (
    <div className="bb-chrome">
      <div className="bb-tabs"><span>{page === "new" ? "Uusi välilehti" : firm}</span></div>
      <button type="button" className="bb-url" data-testid="bb-url" onClick={act(page === "new" ? "login" : undefined)}>{url || "Hae tai kirjoita osoite"}</button>
      <div className="bb-web">
        {page === "new" ? <button type="button" className="bb-tile" data-testid="bb-tile" onClick={act("login")}><b>E</b>energia.example</button>
          : page === "login" ? <div className="bb-form"><h3>{firm}: kirjaudu</h3><span>Käyttäjätunnus</span><i>aino.testaaja</i><span>Salasana</span><i>••••••••</i><button type="button" data-testid="bb-login" onClick={act("bills")}>Kirjaudu</button></div>
          : <div className="bb-form"><h3>Laskut</h3>{[["Syyskuu", "84,20 €"], ["Elokuu", "61,75 €"], ["Heinäkuu", "58,10 €"]].map(([m, e]) => <p key={m}><span>{m}</span><b>{e}</b></p>)}</div>}
      </div>
    </div>
  );
}

function Panel({ api }: { api: Api }) {
  const mine = api.st.kind === "person";
  const control = mine ? "person" : "agent";
  const agent = api.st.kind === "agent" ? "busy" : api.st.kind === "ask" ? "waits" : "idle";
  return (
    <BrowserPanel control={control} says={api.st.kind === "ask" ? REQUEST : undefined}
      bar={<BrowserBar control={control} agent={agent} waiting={false} running keysOn={false} popup={false} mac={false} onTake={() => api.take()} onGiveKeep={() => api.set({ kind: "agent" })} onClip={noop} onClosePopup={noop} onStop={() => api.set({ kind: "stopped", panel: false, page: "new" })} onDone={api.give} onClose={() => api.set({ panel: false })} onCancelWait={noop} onKeys={noop} />}>
      <BrowserFrame control={control} agent={agent} waiting={false} onTakeNow={noop} onTakeAfter={noop} onMidCancel={noop} onKeep={noop}><Remote api={api} /></BrowserFrame>
    </BrowserPanel>
  );
}

function Main({ api }: { api: Api }) {
  const { pathname } = useLocation();
  const nav = useNavigate();
  const [total, setTotal] = useState(900);
  const [width, setWidth] = useState<number>();
  const max = Math.max(320, total - 360);
  return (
    <ViewSplit open={api.st.panel} expanded={false} width={Math.min(max, width ?? Math.round(total * 0.52))} min={320} max={max} panel={api.st.panel ? <Panel api={api} /> : null} onMeasure={setTotal} measureWhenClosed onResize={setWidth} onReset={() => setWidth(undefined)} onShowConversation={() => api.set({ panel: false })}>
      {pathname.startsWith("/c/") ? <Talk api={api} /> : (
        <div className="bb-else"><p>Tämä sivu ei ole mukana prototyypissä.</p><ControlButton size="row" onPress={() => nav(`/c/${MAIN}`)}>Takaisin keskusteluun</ControlButton></div>
      )}
    </ViewSplit>
  );
}

function App({ api }: { api: Api }) {
  const { pathname } = useLocation();
  const root = useRef<HTMLDivElement>(null);
  // On a phone the rail is a drawer. Where the rail is the way to the
  // browser, the drawer starts open so that the way is seen.
  useEffect(() => {
    if (api.phone && api.dir < 2) root.current?.querySelector<HTMLElement>('[data-testid="navigation-open"]')?.click();
  }, []);
  // Every proposal closes the drawer when the browser opens; today it stays.
  useEffect(() => {
    if (api.st.panel && api.phone && api.dir) root.current?.querySelector<HTMLElement>(".ah-mobile-scrim")?.click();
  }, [api.st.panel]);
  return (
    <div className="bb-app" ref={root} data-dir={api.dir} data-phone={api.phone || undefined}>
      <AppShell mobileTitle={ROWS.find((r) => pathname === `/c/${r.id}`)?.title} navigationBadge={api.st.kind === "agent" || api.st.kind === "person" ? 0 : 1} rail={<Rail api={api} path={pathname} />} main={<Main api={api} />} />
    </div>
  );
}

/* ---------- The review page ---------- */

function Review({ v }: { v: number }) {
  const [theme, setTheme] = useState(() => initialTheme(["light", "dark"]) as "light" | "dark");
  const [moment, setMoment] = useState<Moment>("closed");
  const [today, setToday] = useState(false);
  const small = innerWidth <= 800;
  const [wantPhone, setPhone] = useState(false);
  const phone = small || wantPhone;
  const [run, setRun] = useState(0);
  const [st, setSt] = useState<St>(START.closed);
  simulate(wantPhone && !small);
  useLayoutEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  useEffect(() => () => simulate(false), []);
  const set = (p: Partial<St>) => setSt((s) => ({ ...s, ...p }));
  const go = (m: Moment) => { setMoment(m); setSt(START[m]); setRun(run + 1); };
  const dir = (today ? 0 : v + 1) as Dir;
  const name = dir === 1 ? "Palvelimen selain" : "Oma selain";
  // The panel's title follows the direction's name.
  serverBrowserText.fi.ownBrowser = name;
  const api: Api = {
    st, dir, phone, name, set,
    look: () => set({ panel: true, ...(st.kind === "stopped" ? { kind: "idle" as const, page: "new" as const } : {}) }),
    take: (page, site) => set({ kind: "person", panel: true, ...(page ? { page } : {}), ...(site ? { site } : {}) }),
    give: () => set({ kind: "agent", panel: false, page: "bills", back: Date.now() }),
  };
  const moments: [Moment, string][] = [["closed", "Kiinni"], ["agent", "Agentti käyttää"], ["ask", "Odottaa sinua"]];
  return (
    <div className="bb-review" data-small={small || undefined}>
      <header className="bb-bar">
        <p className="bb-what">{today ? NOW_LINE : LINES[v]}</p>
        <div className="bb-ctl">
          <span role="group" aria-label="Selaimen tila">{moments.map(([m, l]) => <button key={m} id={`m-${m}`} type="button" aria-pressed={moment === m} onClick={() => go(m)}>{l}</button>)}</span>
          {small ? null : <button id="phone" type="button" aria-pressed={wantPhone} onClick={() => { setPhone(!wantPhone); setSt(START[moment]); }}>Puhelin</button>}
          <button id="now" type="button" aria-pressed={today} onClick={() => { setToday(!today); setSt(START[moment]); }}>Nykyinen</button>
          {small ? null : <button id="theme" type="button" aria-pressed={theme === "dark"} onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>Tumma</button>}
        </div>
      </header>
      <div className="bb-stage" data-phone={(wantPhone && !small) || undefined}>
        <MemoryRouter key={`${dir}-${phone}-${run}`} initialEntries={[`/c/${MAIN}`]}>
          <StatusBellProvider items={[]}>
            <BrowserRowMarks.Provider value={new Map(st.kind === "agent" ? [[MAIN, "working"]] : st.kind === "ask" ? [[MAIN, "ask"]] : st.kind === "person" ? [[MAIN, "control"]] : []) as never}>
              <App api={api} />
            </BrowserRowMarks.Provider>
          </StatusBellProvider>
        </MemoryRouter>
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
const variants = NAMES.map((_, v) => () => <Review key={v} v={v} />);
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
