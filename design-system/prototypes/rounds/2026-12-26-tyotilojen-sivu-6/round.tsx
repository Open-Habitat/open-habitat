import React, { type CSSProperties, type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { UNSAFE_PortalProvider } from "react-aria";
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
import { ConversationArchiveList, ArchivedFoot } from "../../../../web/src/components/ConversationArchive";
import { AssistantMessage, Composer, ConversationTimeline, UserMessage } from "../../../../web/src/components/Conversation";
import { ConversationFrame, ConversationStream } from "../../../../web/src/components/ConversationFrame";
import { HomeConversationGrid, type HomeConversation } from "../../../../web/src/components/HomeWorkspaces";
import { Icon } from "../../../../web/src/components/Icon";
import { Markdown } from "../../../../web/src/components/Markdown";
import { ModelChip } from "../../../../web/src/components/ModelChip";
import { AgentHeader, type AgentNavModel, AppShell, NowSections, WorkspaceRail } from "../../../../web/src/components/Navigation";
import { TooltipSide } from "../../../../web/src/components/QuickTooltip";
import { QuietSection } from "../../../../web/src/components/QuietSection";
import type { SectionChoice } from "../../../../web/src/components/SectionFilter";
import { BrowserBar, BrowserFrame, BrowserPanel } from "../../../../web/src/components/ServerBrowser";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { SearchDoor, Switcher, type SwitcherItem } from "../../../../web/src/components/Switcher";
import { TerminalToggle } from "../../../../web/src/components/TerminalPanel";
import { ViewSplit } from "../../../../web/src/components/ViewPanel";
import { WorkspaceActions } from "../../../../web/src/components/WorkspaceActions";
import { daysAgo, recentConversations, switcherRows } from "../../../../web/src/app/switcherModel";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import { switcherText } from "../../../../web/src/text/switcher";
import { serverBrowserText } from "../../../../web/src/text/serverBrowser";
import { BACK, GONE, NOW, oldOf, partly, searchAll, talkOf } from "./archive";
import { Waiting } from "./base";
import { AROUND, COMES, type Dir, DONE, hiddenOf, HINTS, LINES, type Moment, MOMENTS, NAMES, OPENS, type PlaceId, PLACES, type Row, rowsOf, spacesOf, type Step, T0, TASKS, usedOf, WALKS } from "./data";
import { Below, Sides, Timeline } from "./pages";
import { type Api, byName, newPath, Nothing, scroller, type St, Tile, urgent, view0, wsIn, wsPath } from "./shared";
import { arrows, Picture, Plus, Spot } from "./strip";
import "./round.css";

// server-browser-hard-to-find, round 6: the page of workspaces shows what
// waits and is for going, not for handling (settled); the axis is how one
// archive shared by all workspaces lives on it: 1 below, 2 a side of its own,
// 3 one timeline, 4 round 5's page as it was. The strip and the plus are the
// chosen ones in all four, and so are the conversation and the search.
// All content is invented.

export const title = "Työtilat ja yhteinen arkisto";
export const check = {
  ready: ".pl-app .ah-app-shell",
  clicks: [
    ["#next", "#again", "#next"],
    ["#next", "#again", "#next"],
    ["#next", "#again", "#next"],
    ["#next", "#again", "#next"],
  ],
};

setPersonalLanguage("fi");
const noop = () => {};
const pending = () => new Promise<never>(() => {});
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

const workspace = (ws: string) => ({ workspace_id: ws, name: ws, display_name: ws, visibility: "visible", kind: "directory", mutation_state: "allowed", path: `~/${ws}`, facts: [], git_summary: { branch: "main", dirty_count: AROUND[ws]?.git?.dirty ?? 0 } }) as never;
const conversation = (r: Row): HomeConversation => ({ id: r.id, href: `/c/${r.id}`, title: r.title, workspace: r.ws, workspaceId: r.ws, browserSession: true, process: r.min < 1440 ? "running" : "confirmed_exited", attention: "seen", history: "readable", status: { activity: r.state === "running" ? "working" : r.state === "yours" ? "waiting" : "closed", label: r.state === "running" ? "Työskentelee" : r.state === "yours" ? "Sinun vuorosi" : `Hiljainen · ${usedOf(r.ws, [r])}`, yourTurn: r.state === "yours", newReply: false } }) as never;

/* ---------- The rail: the strip and the plus, as chosen ---------- */

function Rail({ api, path }: { api: Api; path: string }) {
  const { phone, st } = api;
  const [narrow, setNarrow] = useState(false);
  const [folded, setFolded] = useState(phone);
  const collapsed = narrow && !phone;
  const nav = useNavigate();
  const rows = st.rows.filter((r) => st.spaces.includes(r.ws)).map((r) => {
    const word = r.state === "running" ? "Työskentelee" : r.state === "yours" ? "Sinun vuorosi" : "Odottaa";
    return { state: r.state, model: { agentId: r.id, href: `/c/${r.id}`, title: r.title, workspaceId: r.ws, workspaceName: r.ws, changedAt: T0 - r.min * 60_000, selected: path === `/c/${r.id}`, detail: `${r.ws} · ${word}`, controlLabel: "", activityLabel: word, activity: r.state === "running" ? "working" : "waiting" } as AgentNavModel };
  });
  const list = (s: Row["state"]) => rows.filter((r) => r.state === s).map((r) => r.model);
  const known = [...st.spaces].sort(byName).map((w) => ({ id: w, name: w }));
  const choice = (s: keyof St["only"]): SectionChoice => ({ workspace: st.only[s], onWorkspace: (w) => api.set({ only: { ...st.only, [s]: w } }) });
  const base = (id: RailPlace["id"], testId: string, label: string, href: string): RailPlace => ({ id, testId, label, href, current: path === href, onNavigate: (h) => nav(h) });
  const today: RailPlace[] = [base("shares", "rail-shares", "Tuotokset", "/shares")];
  const inSpaces = path === "/spaces" || path === "/add" || path.startsWith("/w/");
  const press = (id: PlaceId) => () => {
    const p = PLACES.find((x) => x.id === id)!;
    if (p.href) api.go(p.href);
    else if (id === "browser") api.browser();
    else openSearch();
  };
  const links = PLACES.map((p) => <Spot key={p.id} id={p.id} name={p.short} said={p.id === "search" ? `${p.label} · Ctrl+K` : p.label} href={p.href} current={p.id === "spaces" ? inSpaces : path === p.href} pressed={p.id === "browser" ? !!st.panel : undefined} picture={<Picture id={p.id} />} onPress={press(p.id)} />);
  const row = (p: (typeof PLACES)[number]) => <div className="ah-rail-home-row" key={p.id}>
    <LinkRow href={p.href ?? "/selain"} onNavigate={press(p.id)} data-testid={`place-${p.id}`} kind="home" current={p.id === "spaces" ? inSpaces : path === p.href} className="ah-rail-home"><Picture id={p.id} /><span className="ah-rail-home-label">{p.label}</span>{p.id === "spaces" ? <span className="pl-end">{st.spaces.length || ""}</span> : null}</LinkRow>
  </div>;
  const doorway = { label: "Hae keskusteluista", keyHint: "Ctrl+K", onOpen: press("search") };
  const fold = <Spot id="fold" quiet said={collapsed ? "Näytä luettelot" : "Piilota luettelot"} picture={<Icon name={collapsed ? "forward" : "back"} />} onPress={() => setNarrow(!narrow)} />;
  const strip = phone ? PLACES.filter((p) => p.id !== "search").map(row)
    : <TooltipSide.Provider value="end"><div className="pl-edge" onKeyDown={arrows}><div className="pl-places" role="group" aria-label="Paikat">{links}</div>{collapsed ? null : fold}</div></TooltipSide.Provider>;
  const rowArchive = { reason: () => "", run: (id: string, leave?: () => void) => { leave?.(); api.archive(id); } };
  const account = <button type="button" className="pl-account" aria-label="Aino Testaaja, Tilivalikko" onClick={() => api.say("Tilivalikko aukeaa kuten nyt.")}><span>A</span>{collapsed ? null : <b>Aino Testaaja</b>}</button>;
  const tags = list("yours").map((r) => `[data-testid="rail-yours"] [data-testid="agent-item-${r.agentId}"] .ah-nav-time::before{content:"${r.workspaceName}"}`).join("");
  return <>
    <style>{tags}</style>
    <WorkspaceRail
      phoneLayout={phone} collapsed={collapsed} serverLabel="Habitat" connectionLabel="Yhdistetty" connectionTone="success" homeCurrent={false}
      filterValue="" resultSummary="" listState={st.spaces.length ? "ready" : "empty"}
      adaptive={{ places: today, search: doorway, filter: false }}
      search={phone ? <SearchDoor {...doorway} /> : null}
      pages={<><div className="hb-plusrow"><Plus id="plus" look={collapsed ? "square" : "wide"} here={path.startsWith("/new/")} onPress={() => api.go(newPath(wsIn(path, st) ?? st.spaces[0] ?? "muistiinpanot"))} /></div>{strip}</>}
      onToggle={() => setNarrow(!narrow)} onFilter={noop} onRefresh={noop} onCreateWorkspace={() => api.go("/add")}
      sessionActions={collapsed ? <>{account}{fold}</> : account}
      now={<NowSections yours={list("yours")} running={list("running")} collapsed={collapsed} archive={rowArchive} yoursChoice={choice("yours")} runningChoice={choice("running")} workspaces={known}
        quiet={collapsed ? undefined : <QuietSection archive={rowArchive} rows={list("quiet")} workspaces={known} choice={{ ...choice("quiet"), sort: "newest" }} folded={folded} onFold={setFolded} />} />}
    >{null}</WorkspaceRail>
  </>;
}

/* ---------- Pages around the one in question ---------- */

/** What the walks type into the conversation's own field, and send. */
const talkField = { write: (_: string) => {}, };

function Talk({ api, draft, setDraft }: { api: Api; draft: string; setDraft: (t: string) => void }) {
  const { st } = api;
  const [term, setTerm] = useState(false);
  const [editor, setEditor] = useState(false);
  const [details, setDetails] = useState(false);
  const { pathname } = useLocation();
  const nav = useNavigate();
  const fresh = pathname.startsWith("/new/");
  const ws = wsIn(pathname, st) ?? "kotitalous";
  const here = st.rows.find((r) => pathname === `/c/${r.id}`);
  const old = here ? undefined : st.old.find((o) => pathname === `/c/${o.id}`);
  const working = here?.state === "running";
  talkField.write = setDraft;
  useEffect(() => { if (here) api.read(here.id); }, [here?.id]);
  const user = (text: string, time: string) => <UserMessage sourceText={text} onCopy={noop} time={time}><Markdown text={text} /></UserMessage>;
  const agent = (text: string, time: string, live = false) => <AssistantMessage streamState={live ? "streaming" : "complete"} time={time} onCopy={noop}><Markdown text={text} /></AssistantMessage>;
  const items = old ? [
    { id: "u", kind: "user" as const, content: user(`${old.title}, kiitos.`, "9.10") },
    { id: "a", kind: "assistant" as const, content: agent(talkOf(old), "9.18") },
  ] : !here ? [] : [
    { id: "u", kind: "user" as const, content: user(here.said ?? `${here.title}, kiitos.`, "9.40") },
    ...(working && !here.answered ? [] : [{ id: "a", kind: "assistant" as const, content: agent(`${here.reply ?? DONE}${here.ask ? `\n\n**${here.ask.text}**` : ""}`, "9.44") }]),
    ...(here.answered ? [{ id: "u2", kind: "user" as const, content: user(here.answered, "9.50") }] : []),
    ...(working ? [{ id: "w", kind: "assistant" as const, content: agent(here.answered ? "Selvä, jatkan siitä." : `${here.doing ?? "Aloitan"}.`, "9.50", true) }] : []),
  ];
  const gone = old && GONE.includes(old.ws) ? "Työtila on poistettu, joten keskustelua voi vain lukea." : undefined;
  // Settled on 26.12.2026: after archiving comes the next one that waits.
  const onward = (from: Row) => { const next = st.rows.filter((r) => r.state === "yours" && r.id !== from.id).sort(urgent)[0]; api.go(next ? `/c/${next.id}` : newPath(from.ws)); };
  const to = old?.to ? st.rows.find((r) => r.id === old.to) : undefined;
  const send = () => {
    const text = draft.trim();
    if (!text) return;
    setDraft("");
    if (here) return api.answer(here.id, text);
    const id = `n${st.rows.length}`;
    api.set({ rows: [{ id, title: text.slice(0, 44), said: text, ws, min: 0, state: "running", doing: "Aloittaa" }, ...st.rows] });
    nav(`/c/${id}`);
  };
  return (
    <ConversationFrame>
      <AgentHeader
        title={here?.title ?? old?.title ?? "Uusi keskustelu"} workspaceLabel={ws} workspaceHref={wsPath(ws)}
        activityLabel={working ? "Työskentelee" : "Ei käynnissä"} activityKind={working ? "working" : "neutral"} controlLabel="" detailsExpanded={details} onToggleDetails={() => setDetails(!details)}
        settings={{ model: MODEL, thinking: "medium" }} modelPicker={<ModelChip compact model={MODEL} thinking="medium" />}
        editorControl={<span className="ah-editor-controls"><ControlButton data-testid="toggle-editor" size="row" variant="quiet" className="ah-editor-toggle" aria-label="Editori" aria-pressed={editor} onPress={() => setEditor(!editor)}><Icon name="editor" /></ControlButton></span>}
        terminal={<TerminalToggle open={term} count={0} onPress={() => setTerm(!term)} />}
        rename={{ availability: { state: "enabled" }, onSave: async () => {} }}
        archive={here || old ? { state: old ? "archived" : "active", eligible: !working, busy: false, blockedReason: gone, onArchive: () => { if (here) { api.archive(here.id); onward(here); } }, onRestore: () => old && api.restore(old.id) } : undefined}
      />
      <ConversationStream>{fresh ? <div className="pl-fresh" data-testid="new-talk"><Tile ws={ws} /><h1>Uusi keskustelu</h1><p>Työtila <b>{ws}</b></p></div> : <ConversationTimeline state="ready" onJumpToLatest={noop} emptyLabel={null} items={items} />}
        {here?.ask ? <div className="mt-options pl-ask">{here.ask.options.map((o, i) => <ControlButton key={o} size="row" variant="secondary" data-testid={`opt-${here.id}-${i}`} onPress={() => api.answer(here.id, o)}>{o}</ControlButton>)}</div> : null}</ConversationStream>
      {old ? <ArchivedFoot archivedAt={new Date(old.at).toISOString()} restoreReason={gone} onRestore={() => api.restore(old.id)}>{to ? <button type="button" className="ol-on" data-testid="goes-on" onClick={() => api.go(`/c/${to.id}`)}>Jatkuu: {to.title}<Icon name="forward" /></button> : null}</ArchivedFoot>
        : <Composer key={pathname} value={draft} onChange={setDraft} activity={working ? "working" : "idle"} selectedWorkingMode="steer" onModeChange={noop} onSendNow={send} onSteer={send} onFollowUp={send} onInterrupt={noop} sources={SOURCES} csrf="proto" speech={SPEECH} modelPicker={<ModelChip compact model={MODEL} thinking="medium" />} />}
    </ConversationFrame>
  );
}

const archiver = (api: Api) => ({ errorId: null, pendingId: null, run: api.archive }) as never;
/** The workspace's own page: production's actions and cards, without its Git,
 * sound and start page. Its archive is today's in 4; in 1-3 it leads to the
 * shared one with the workspace chosen. */
function SpacePage({ api, ws }: { api: Api; ws: string }) {
  const [open, setOpen] = useState(false);
  const talks = api.st.rows.filter((r) => r.ws === ws);
  const old = api.st.old.filter((o) => o.ws === ws);
  const lead = () => { api.look({ ...view0, side: "old", ws, only: true }); api.go("/spaces"); };
  return (
    <div className="pl-page" data-testid="space-page" data-seen={ws} data-whole={ws} data-weekly={open ? ws : undefined}>
      <header><Tile ws={ws} /><div><h1 className="pl-mono">{ws}</h1><p>~/{ws}</p></div></header>
      <WorkspaceActions page workspace={workspace(ws)} onNew={() => api.go(newPath(ws))} onHide={() => api.hide(ws)} settingsAvailable onDelete={() => api.say("Poisto kysyy vahvistuksen kuten nyt.")} />
      <section><h2>Avoimet keskustelut</h2>{talks.length ? <HomeConversationGrid conversations={talks.map(conversation)} archiveAction={archiver(api)} /> : <p className="pl-empty">Ei avoimia keskusteluja.</p>}</section>
      {api.dir === 4 ? <div className="ah-workspace-archive"><button type="button" className="ol-sum" data-testid="ws-archive" aria-expanded={open} onClick={() => setOpen(!open)}><Icon name={open ? "down" : "forward"} />Arkisto · {api.st.part ? "?" : old.length}</button>
        {open ? <ConversationArchiveList now={NOW} count={api.st.part ? "?" : old.length} rows={old.map((o) => ({ id: o.id, title: o.title, href: `/c/${o.id}`, archivedAt: new Date(o.at).toISOString(), traces: [] }))} onRestore={(x) => api.restore(x.id)}>{api.st.part ? <p role="status">Arkisto voi olla vajaa.</p> : null}</ConversationArchiveList> : null}</div>
        : old.length ? <button type="button" className="ol-lead" data-testid="ws-archive" onClick={lead}><Icon name="archive" /><span>Arkisto</span><small>{old.length}</small><Icon name="forward" /></button> : null}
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
        <ControlButton size="row" variant="secondary" onPress={() => { api.set({ clone: true }); api.say("Kopiointi alkoi. Se näkyy työtiloissa."); }}><Icon name="github" />Kopioi GitHubista</ControlButton></div>
    </div>
  );
}
function Listed({ api, id }: { api: Api; id: PlaceId }) {
  const rows = id === "shares" ? api.st.spaces.flatMap((w) => (AROUND[w]?.out ?? []).map((o, i) => ({ key: `out-${w}-${i}`, title: o.title, meta: `${o.meta} · ${w}` })))
    : id === "schedules" ? api.st.spaces.flatMap((w) => (AROUND[w]?.sched ?? []).map((s, i) => ({ key: `sched-${w}-${i}`, title: s.name, meta: `${s.when} · ${w}${s.failed ? ` · ${s.failed.toLocaleLowerCase("fi")}` : ""}` })))
    : [{ key: "mail", title: "Sähköposti", meta: "Yhteys · luku ja luonnokset" }];
  return <div className="pl-page"><header><div><h1>{PLACES.find((p) => p.id === id)!.label}</h1></div></header><ul className="pl-items">{rows.map((i) => <li key={i.key}><button type="button" data-testid={i.key} onClick={() => (id === "shares" ? api.output(i.title) : api.say("Aukeaa kuten nyt."))}><b>{i.title}</b><small>{i.meta}</small></button></li>)}</ul></div>;
}
function Panel({ api }: { api: Api }) {
  const close = () => api.set({ panel: null });
  return (
    <BrowserPanel control="agent" bar={<BrowserBar control="agent" agent="idle" waiting={false} running keysOn={false} popup={false} mac={false} onTake={() => api.say("Ohjaus siirtyy sinulle kuten nyt.")} onGiveKeep={noop} onClip={noop} onClosePopup={noop} onStop={close} onDone={close} onClose={close} onCancelWait={noop} onKeys={noop} />}>
      <BrowserFrame control="agent" agent="idle" waiting={false} onTakeNow={noop} onTakeAfter={noop} onMidCancel={noop} onKeep={noop}><div className="pl-web">energia.example/laskut</div></BrowserFrame>
    </BrowserPanel>
  );
}

function Main({ api, draft, setDraft }: { api: Api; draft: string; setDraft: (t: string) => void }) {
  const { pathname } = useLocation();
  const [total, setTotal] = useState(900);
  const max = Math.max(320, total - 360);
  const place = PLACES.find((p) => p.href === pathname)?.id;
  const talk = pathname.startsWith("/c/") || pathname.startsWith("/new/");
  const Page = [Below, Sides, Timeline, Waiting][api.dir - 1];
  const view = talk ? <Talk api={api} draft={draft} setDraft={setDraft} />
    : pathname === "/spaces" ? <Page key={api.st.refreshed} api={api} />
    : pathname === "/add" ? <AddPage api={api} />
    : pathname.startsWith("/w/") ? <SpacePage api={api} ws={wsIn(pathname, api.st)!} /> : <Listed api={api} id={place ?? "shares"} />;
  return (
    <ViewSplit open={!!api.st.panel} expanded={false} width={Math.min(max, Math.round(total * 0.52))} min={320} max={max} panel={api.st.panel ? <Panel api={api} /> : null} onMeasure={setTotal} measureWhenClosed onResize={noop} onReset={noop} onShowConversation={() => api.set({ panel: null })}>
      {talk ? view : <div className="pl-scroll" key={pathname}>{view}</div>}
    </ViewSplit>
  );
}

/** The product's own search window (Ctrl+K) over the same search as the
 * page's field. */
let openSearch: () => void = noop;
function Finder({ api }: { api: Api }) {
  const t = switcherText.fi;
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [at, setAt] = useState(0);
  const [wide, setWide] = useState<ReadonlySet<string>>(new Set());
  openSearch = () => { setQ(""); setAt(0); setWide(new Set()); setOpen(true); };
  useEffect(() => { const key = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); openSearch(); } }; addEventListener("keydown", key); return () => removeEventListener("keydown", key); }, []);
  if (!open) return null;
  const { conversations, groups, terms } = searchAll(api.st.rows, api.st.old, q.trim());
  const rows = switcherRows({ q: q.trim(), groups, recent: recentConversations(conversations, []), expanded: wide });
  const items = rows.map((r): SwitcherItem => {
    if (r.kind === "continue") return { kind: "continue", key: r.key, label: t.continueSearch(r.query) };
    if (r.kind === "hit") return { kind: "hit", key: r.key, who: t.who[r.hit.role], text: r.hit.snippet, terms, ago: t.ago(daysAgo(Date.parse(r.hit.at), T0)) };
    const best = r.group?.hits[0], more = r.group ? r.group.hitCount - 1 : 0, row = api.st.rows.find((x) => x.id === r.conversation.agentId);
    return { kind: "conversation", key: r.key, title: r.conversation.title, titleTerms: r.group?.title ? terms : [], workspace: r.conversation.workspaceName, mark: r.conversation.archived ? "idle" : row?.state === "running" ? "working" : row?.state === "yours" ? "waiting" : "done", archived: r.conversation.archived, ago: t.ago(daysAgo(r.conversation.changedAt ?? T0, T0)), line: best ? { who: t.who[best.role], text: best.snippet, terms } : undefined, more: more > 0 ? { count: more, open: !!r.open } : undefined };
  });
  const choose = (i: number) => { const r = rows[i]; if (!r || r.kind === "continue") return; setOpen(false); api.go(`/c/${r.conversation.agentId}`); };
  return <Switcher open query={q} items={items} heading={q.trim() ? undefined : t.recent} status={api.st.part ? t.building(212, 412) : undefined} empty={q.trim() ? t.empty(q.trim()) : undefined} foot={t.foot("Enter")} words={t} selected={at} onQuery={(x) => { setQ(x); setAt(0); }} onSelect={setAt} onChoose={choose} onExpand={(i, on) => { const r = rows[i]; if (r?.kind !== "conversation") return; const n = new Set(wide); if (on) n.add(r.conversation.agentId); else n.delete(r.conversation.agentId); setWide(n); }} onClose={() => setOpen(false)} />;
}

/** The walks' way to make the next thing happen by itself. */
let happen: (n: number) => void = noop;

function App({ moment, w, dir, phone }: { dir: Dir; phone: boolean; moment: Moment; w: number }) {
  const [all, setSt] = useState<St>(() => ({ spaces: [...spacesOf(moment)], hidden: [...hiddenOf(moment)], rows: rowsOf(moment), old: oldOf(moment, spacesOf(moment)), part: moment === "part", view: view0, clone: false, only: { yours: null, running: null, quiet: null }, panel: null, refreshed: 0, mark: { read: 0 } }));
  const [draft, setDraft] = useState("");
  const [note, setNote] = useState<{ text: string; undo?: () => void }>();
  const { pathname } = useLocation();
  const nav = useNavigate();
  const root = useRef<HTMLDivElement>(null);
  const timer = useRef(0);
  const seen = useRef(new Set<string>());
  useEffect(() => () => clearTimeout(timer.current), []);
  // What could not be read is not there, neither for the page nor the search.
  const st = useMemo<St>(() => (all.part ? { ...all, old: partly(all.old) } : all), [all]);
  const set = (p: Partial<St>) => setSt((s) => ({ ...s, ...p }));
  const change = (id: string, p: Partial<Row>, mark: Partial<St["mark"]> = {}) => setSt((s) => ({ ...s, rows: s.rows.map((r) => (r.id === id ? { ...r, ...p } : r)), mark: { ...s.mark, ...mark } }));
  const shut = () => root.current?.querySelector<HTMLElement>(".ah-mobile-open .ah-mobile-scrim")?.click();
  const say = (text: string, undo?: () => void) => { setNote({ text, undo }); clearTimeout(timer.current); timer.current = window.setTimeout(() => setNote(undefined), undo ? 6000 : 2600); };
  happen = (n) => { if (n === 0) api.archive("sahko"); else if (n === 1) api.archive("kuitit", "agent"); else set({ rows: [COMES, ...st.rows] }); };
  recaps = st.rows;
  const api: Api = {
    dir, phone, moment, st, set, say, nav,
    go: (path) => {
      // Työtilat pressed on the page itself: a fresh start from its top.
      if (path === "/spaces" && pathname === "/spaces") { setSt((s) => ({ ...s, view: view0, refreshed: s.refreshed + 1 })); scroller()?.scrollTo(0, 0); }
      set({ panel: null }); nav(path); if (phone) shut();
    },
    look: (p) => setSt((s) => ({ ...s, view: { ...s.view, ...p } })),
    open: (id) => { const top = scroller()?.scrollTop ?? 0; setSt((s) => ({ ...s, view: { ...s.view, last: id, top } })); api.go(`/c/${id}`); },
    browser: () => { set({ panel: "browser" }); if (phone) shut(); },
    answer: (id, text) => change(id, { state: "running", answered: text, ask: undefined, min: 0, doing: "Jatkaa vastauksestasi" }, { answered: id }),
    // Reading a reply takes it off the person's turn, as today; a question
    // stays until it is answered.
    read: (id) => { const r = st.rows.find((x) => x.id === id); if (!r || r.state !== "yours" || seen.current.has(id)) return; seen.current.add(id); change(id, r.ask ? {} : { state: "quiet" }, { read: seen.current.size }); },
    archive: (id, by) => {
      const was = st.rows.find((r) => r.id === id);
      if (!was) return;
      const gist = by ? "21 kuittia lisätty, kaikilla on maksu." : was.recapIs ? undefined : was.recap;
      setSt((s) => ({ ...s, rows: s.rows.filter((r) => r.id !== id), old: [{ id, title: was.title, ws: was.ws, at: NOW + 60_000 * (1 + s.refreshed + s.old.length % 50), used: NOW - was.min * 60_000, gist, by, said: was.reply }, ...s.old], mark: { ...s.mark, archived: id } }));
      if (!by) say("Keskustelu on arkistoitu.", () => { setSt((s) => ({ ...s, old: s.old.filter((o) => o.id !== id), rows: [...s.rows, was] })); setNote(undefined); });
    },
    restore: (id) => {
      const o = st.old.find((x) => x.id === id);
      if (!o) return;
      const row: Row = { id, title: o.title, ws: o.ws, min: Math.max(1, Math.round((NOW - o.used) / 60_000)), state: "quiet", recap: o.gist, reply: talkOf(o) };
      setSt((s) => ({ ...s, old: s.old.filter((x) => x.id !== id), rows: [row, ...s.rows], view: { ...s.view, back: [...s.view.back, o] }, mark: { ...s.mark, restored: id } }));
      say("Palautettu. Keskustelu on taas avoimissa.");
    },
    hide: (ws) => { const { spaces, hidden } = st; setSt((s) => ({ ...s, spaces: s.spaces.filter((x) => x !== ws), hidden: [...s.hidden, ws], mark: { ...s.mark, hid: ws } })); say(`${ws} on piilotettu.`, () => { set({ spaces, hidden }); setNote(undefined); }); nav("/spaces"); },
    output: (t) => { setSt((s) => ({ ...s, mark: { ...s.mark, out: t } })); say(`”${t}” aukeaa paneeliin kuten nyt.`); },
  };
  serverBrowserText.fi.ownBrowser = "Palvelimen selain";
  const yours = st.rows.filter((r) => r.state === "yours").length;
  const talk = pathname.startsWith("/c/") || pathname.startsWith("/new/");
  const size = { "--pl-strip": "68px", "--pl-rail": `${68 + Math.max(284, Math.min(356, w - 814 - 68))}px` } as CSSProperties;
  const m = st.mark;
  return (
    <UNSAFE_PortalProvider getContainer={() => root.current}><div className="pl-app" ref={root} style={size} data-dir={dir} data-edge={!phone || undefined} data-phone={phone || undefined} data-answered={m.answered} data-archived={m.archived} data-hid={m.hid} data-read={m.read || undefined} data-out={m.out} data-restored={m.restored} data-at={pathname} data-yours={yours || undefined}>
      <AppShell mobileTitle={[...st.rows, ...st.old].find((r) => pathname === `/c/${r.id}`)?.title ?? (pathname === "/spaces" ? "Työtilat" : wsIn(pathname, st))} navigationBadge={yours} rail={<Rail api={api} path={pathname} />} main={<Main api={api} draft={draft} setDraft={setDraft} />} />
      <Finder api={api} />
      {phone ? <div className="hb-corner"><Plus id="plus-corner" look="square" here={pathname.startsWith("/new/")} onPress={() => api.go(newPath(wsIn(pathname, st) ?? st.spaces[0] ?? "muistiinpanot"))} /></div> : null}
      {note ? <div className="pl-toast" data-low={!talk || undefined} role="status">{note.text}{note.undo ? <button type="button" onClick={note.undo}>Kumoa</button> : null}</div> : null}
    </div></UNSAFE_PortalProvider>
  );
}

/* ---------- The walks ---------- */

const frame = () => new Promise<void>((r) => { let done = false; const end = () => { if (!done) { done = true; r(); } }; requestAnimationFrame(() => requestAnimationFrame(end)); setTimeout(end, 120); });
/** Press a control by its test id, write into a field or let something
 * happen. In 4 a reply is written in the conversation's own field. */
async function take(step: Step): Promise<boolean> {
  if (typeof step === "object" && "event" in step) { happen(step.event); await frame(); return true; }
  if (step === "phone-spaces") { document.querySelector<HTMLElement>('.pl-app [data-testid="navigation-open"]')?.click(); await frame(); step = "place-spaces"; }
  // On a phone the search is behind the drawer.
  if (step === "place-search" && !document.querySelector('.pl-app [data-testid="place-search"]')) { openSearch(); await frame(); return true; }
  const id = typeof step === "string" ? step : step.into;
  for (let i = 0; i < 40; i++) {
    const own = document.querySelector<HTMLElement>(`.pl-app [data-testid="${id}"]`);
    const talk = document.querySelector<HTMLElement>('.pl-app [data-testid="send"]');
    if (typeof step === "object" && "pick" in step) {
      if (!own) { await frame(); continue; }
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!.call(own, step.pick); own.dispatchEvent(new Event("change", { bubbles: true }));
      await frame();
      return true;
    }
    if (typeof step === "object" && (own || talk)) {
      if (own) { own.focus({ preventScroll: true }); Object.getOwnPropertyDescriptor(own.tagName === "INPUT" ? HTMLInputElement.prototype : HTMLTextAreaElement.prototype, "value")!.set!.call(own, step.type); own.dispatchEvent(new Event("input", { bubbles: true })); }
      else talkField.write(step.type);
      await frame();
      return true;
    }
    const card = document.querySelector<HTMLElement>(`.pl-app [data-testid="conversation-card-${id.replace("archive-", "")}"] [data-testid="archive-conversation"]`);
    const past = id.startsWith("old-") ? document.querySelector<HTMLElement>(`.pl-app [data-testid="archive-row-open"][href$="/c/${CSS.escape(id.slice(4))}"]`) : null;
    const el = (id.startsWith("agent-item-") ? own?.querySelector<HTMLElement>(".ah-nav-link") : own) ?? past ?? (id.startsWith("send-") ? talk : id.startsWith("archive-") ? card : null);
    if (el && !(el as HTMLButtonElement).disabled) {
      el.scrollIntoView({ block: "nearest" });
      if (el.tagName === "INPUT") el.focus({ preventScroll: true });
      el.click(); await frame();
      // The router moves in a transition: the next step waits for the page.
      await new Promise((done) => setTimeout(done, 120)); await frame(); return true;
    }
    await frame();
  }
  return false;
}

/* ---------- The review page ---------- */

/** What is wholly in sight on the page itself, measured from the screen. */
function count(): string {
  const app = document.querySelector<HTMLElement>(".pl-app");
  const page = app?.querySelector<HTMLElement>('[data-testid="spaces-page"]');
  if (!app || !page) return "";
  const box = app.getBoundingClientRect();
  const inSight = (e: Element) => {
    const r = e.getBoundingClientRect();
    let top = box.top, bottom = box.bottom;
    for (let p = e.parentElement; p && p !== app; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowY)) { const b = p.getBoundingClientRect(); top = Math.max(top, b.top); bottom = Math.min(bottom, b.bottom); }
    return r.height > 0 && r.top >= top - 1 && r.bottom <= bottom + 1;
  };
  const names = new Set<string>();
  page.querySelectorAll("[data-space]").forEach((e) => { if (inSight(e)) names.add(e.getAttribute("data-testid")!); });
  const waits = new Set<string>();
  page.querySelectorAll('[data-wait]:not([data-space])').forEach((e) => { if (inSight(e)) waits.add(e.getAttribute("data-matter") ?? e.getAttribute("data-testid")!); });
  const old = [...page.querySelectorAll('.ln[data-state="old"]:not([data-off])')].filter(inSight).length;
  const total = Number(app.dataset.yours ?? 0);
  return `työtiloja näkyvissä ${names.size} · odottavia näkyvissä ${waits.size}${total ? `/${total}` : ""}${old ? ` · arkistoituja näkyvissä ${old}` : ""} · sivu ${page.offsetWidth} px`;
}

// Kept over a switch of version, so the same moment is compared.
const asked = new URLSearchParams(location.search);
const kept = { moment: "day" as Moment, step: undefined as number | undefined, theme: initialTheme(["light", "dark"]) as "light" | "dark" };
if (MOMENTS.some(([m]) => m === asked.get("at"))) kept.moment = asked.get("at") as Moment;
if (asked.has("step")) kept.step = Number(asked.get("step"));
let redo: () => void = noop;

function Review({ dir }: { dir: Dir }) {
  const small = innerWidth < 600;
  const [, redraw] = useState(0);
  const [run, setRun] = useState(0);
  const [seen, setSeen] = useState("");
  const [presses, setPresses] = useState(0);
  const [step, setStep] = useState(0);
  const at = useRef(0);
  const [room, setRoom] = useState(innerWidth);
  const { moment, theme } = kept;
  const phone = small || moment === "phone";
  const change = (p: Partial<typeof kept>, again = false) => { Object.assign(kept, p); if (again) { if (!("step" in p)) kept.step = undefined; setRun((r) => r + 1); } else redraw((r) => r + 1); };
  redo = () => change({ step: kept.step }, true);
  // The window is as wide as the panel gives, within what the product draws
  // as a desktop; a narrower panel shows it a little smaller.
  const w = phone ? 390 : moment === "w900" ? 900 : Math.max(900, Math.min(1280, room));
  const h = phone ? 844 : 800;
  const zoom = phone ? 1 : Math.min(1, room / w);
  pretend(phone && small ? null : { width: w, height: h });
  useLayoutEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  useEffect(() => () => pretend(null), []);
  useEffect(() => { const f = () => setRoom(innerWidth); addEventListener("resize", f); return () => removeEventListener("resize", f); }, []);
  const walk = WALKS[moment][dir];
  const key = `${phone}-${run}-${dir}-${moment}`;
  const next = async () => { const s = at.current; if (s < walk.length) { at.current = s + 1; setStep(s + 1); await take(walk[s]); } };
  // Open the moment: the steps before it are really taken. Arkistoituu plays
  // its three events by itself, unless a step was asked for.
  useEffect(() => {
    let live = true;
    const timers: number[] = [];
    const app = () => document.querySelector(".pl-app");
    const pressed = (e: Event) => { if (app()?.contains(e.target as Node) && !(e.target as HTMLElement).closest(".ah-mobile-scrim, textarea, select")) setPresses((n) => n + 1); };
    const picked = (e: Event) => { if ((e.target as HTMLElement).tagName === "SELECT") setPresses((n) => n + 2); };
    setPresses(0); setStep(0); at.current = 0;
    void (async () => {
      await frame();
      if (!live) return;
      document.addEventListener("click", pressed, true);
      document.addEventListener("change", picked, true);
      for (let i = 0; i < Math.min(walk.length, kept.step ?? OPENS[moment] ?? 0) && live; i++) await next();
      if (!live) return;
      document.documentElement.dataset.ready = key;
      if (moment === "live" && kept.step === undefined) [0, 1, 2].forEach((n) => timers.push(window.setTimeout(() => { if (at.current === n) void next(); }, 2500 + n * 3500)));
    })();
    return () => { live = false; timers.forEach(clearTimeout); document.removeEventListener("click", pressed, true); document.removeEventListener("change", picked, true); };
  }, [key]);
  useEffect(() => { setSeen(""); const id = window.setInterval(() => setSeen(count()), 300); return () => window.clearInterval(id); }, [key]);
  return (
    <div className="pl-review" data-small={small || undefined}>
      <header className="pl-bar">
        <p className="pl-what">{LINES[dir - 1]} <span className="pl-say">{HINTS[moment]}</span></p>
        <div className="pl-ctl"><span role="group" aria-label="Hetki">{MOMENTS.filter(([m]) => !small || m !== "w900").map(([m, l]) => <button key={m} id={`m-${m}`} type="button" aria-pressed={moment === m} onClick={() => change({ moment: m }, true)}>{l}</button>)}</span>
          <span><button id="next" type="button" className="pl-go" disabled={step >= walk.length} onClick={next}>Seuraava askel</button><button id="again" type="button" onClick={() => change({}, true)}>Alusta</button>{small ? null : <button id="theme" type="button" aria-pressed={theme === "dark"} onClick={() => change({ theme: theme === "dark" ? "light" : "dark" })}>Tumma</button>}</span></div>
        <p className="pl-count"><b>Painalluksia {presses}</b>{seen ? ` · ${seen}` : ""}{small ? "" : ` · ikkuna ${w} × ${h}`}</p>
      </header>
      <div className="pl-stage" data-phone={(phone && !small) || undefined} data-fixed={!phone || undefined}>
        <div className="pl-fit" style={phone ? undefined : ({ "--pl-h": `${h}px`, "--pl-w": `${w}px`, zoom } as CSSProperties)}>
          <MemoryRouter key={key} initialEntries={["/spaces"]}>
            <StatusBellProvider items={[]}><App moment={moment} w={w} dir={dir} phone={phone} /></StatusBellProvider>
          </MemoryRouter>
        </div>
      </div>
    </div>
  );
}

// Host stand-in: only what the production shell and cards ask for.
let recaps: Row[] = [];
const realFetch = window.fetch.bind(window);
window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const path = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url, "http://prototype.test/").pathname;
  if (path.endsWith("/recap")) {
    const r = recaps.find((x) => path.includes(`/${x.id}/`));
    const at = new Date(T0 - (r?.min ?? 0) * 60_000).toISOString();
    return Response.json({ schema_version: 1, recap: r?.recap && !r.recapIs ? { recap: r.recap, next: r.next ?? "", through: "m1", generated_at: T0 } : null, latest_message: "m1", latest_message_at: at });
  }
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

/** For the video and the check: open a version in a moment with that many of
 * its walk's steps taken, or take a task's steps from the open page. */
const settled = async () => { for (let i = 0; i < 90; i++) { await frame(); if (document.documentElement.dataset.ready) return; } };
Object.assign(window, {
  round: {
    moments: MOMENTS.map(([m]) => m), walk: (at: Moment, v: Dir) => WALKS[at][v], tasks: TASKS,
    async show(p: { v?: Dir; at?: Moment; step?: number; theme?: "light" | "dark" }) {
      Object.assign(kept, { moment: p.at ?? kept.moment, step: p.step ?? 0, theme: p.theme ?? kept.theme });
      if (p.v) document.querySelectorAll<HTMLElement>(".proto-picker-item")[p.v - 1]?.click();
      delete document.documentElement.dataset.ready;
      flushSync(() => redo());
      await settled();
    },
    next: () => document.getElementById("next")!.click(),
    take, count,
  },
});
