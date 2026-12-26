import React, { type CSSProperties, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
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
import { HomeConversationGrid, type HomeConversation } from "../../../../web/src/components/HomeWorkspaces";
import { Icon } from "../../../../web/src/components/Icon";
import { Markdown } from "../../../../web/src/components/Markdown";
import { ModelChip } from "../../../../web/src/components/ModelChip";
import { AgentHeader, type AgentNavModel, AppShell, NowSections, WorkspaceRail } from "../../../../web/src/components/Navigation";
import { QuickTooltip, TooltipSide } from "../../../../web/src/components/QuickTooltip";
import { QuietSection } from "../../../../web/src/components/QuietSection";
import type { SectionChoice } from "../../../../web/src/components/SectionFilter";
import { BrowserBar, BrowserFrame, BrowserPanel } from "../../../../web/src/components/ServerBrowser";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { SearchDoor } from "../../../../web/src/components/Switcher";
import { TerminalToggle } from "../../../../web/src/components/TerminalPanel";
import { ViewSplit } from "../../../../web/src/components/ViewPanel";
import { WorkspaceActions } from "../../../../web/src/components/WorkspaceActions";
import { setPersonalLanguage } from "../../../../web/src/i18n";
import { serverBrowserText } from "../../../../web/src/text/serverBrowser";
import { AROUND, type Dir, DONE, EVENTS, hiddenOf, HINTS, LINES, MAIN, type Moment, MOMENTS, NAMES, type PlaceId, PLACES, type Row, rowsOf, spacesOf, type Step, TASKS, usedOf, walkOf } from "./data";
import { MapPage, OneAtATime, Waiting } from "./pages";
import { type Api, byName, newPath, Nothing, type St, Tile, wsIn, wsPath } from "./shared";
import { SpacesPage } from "./start";
import "./round.css";

// server-browser-hard-to-find, round 5: what the page of workspaces contains.
// The strip and the press on Työtilat are settled (round 4's direction 1);
// the axis is what one comes to the page for: 1 what waits, 2 where things
// are, 3 one workspace at a time, 4 round 4's page as it was. The shell, the
// column and the conversation are production components in all four.
// All content is invented.

export const title = "Työtilojen sivu";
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
const workspace = (ws: string) => ({ workspace_id: ws, name: ws, display_name: ws, visibility: "visible", kind: "directory", mutation_state: "allowed", path: `~/${ws}`, facts: [], git_summary: { branch: "main", dirty_count: AROUND[ws]?.git?.dirty ?? 0 } }) as never;
const conversation = (r: Row): HomeConversation => ({ id: r.id, href: `/c/${r.id}`, title: r.title, workspace: r.ws, workspaceId: r.ws, browserSession: true, process: r.min < 1440 ? "running" : "confirmed_exited", attention: "seen", history: "readable", status: { activity: r.state === "running" ? "working" : r.state === "yours" ? "waiting" : "closed", label: r.state === "running" ? "Työskentelee" : r.state === "yours" ? "Sinun vuorosi" : `Hiljainen · ${usedOf(r.ws, [r])}`, yourTurn: r.state === "yours", newReply: false } }) as never;

/* ---------- The strip, as chosen ---------- */

function Spot({ id, name, said, href, current, pressed, onPress, picture, quiet }: { id: string; name?: string; said: string; href?: string; current?: boolean; pressed?: boolean; onPress: () => void; picture: ReactNode; quiet?: boolean }) {
  const body = <><span className="pl-pic">{picture}</span>{name ? <span className="pl-name">{name}</span> : null}</>;
  const common = { className: "pl-place", "data-testid": `place-${id}`, "aria-label": said, "data-quiet": quiet || undefined };
  const el = href
    ? <Link {...common} href={href} aria-current={current ? "page" : undefined}>{body}</Link>
    : <Button {...common} data-on={pressed || undefined} aria-pressed={pressed} onPress={onPress}>{body}</Button>;
  return <RouterProvider navigate={onPress}>{said !== name ? <QuickTooltip label={said}>{el}</QuickTooltip> : el}</RouterProvider>;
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
  const today: RailPlace[] = [base("home", "home-link", "Etusivu", "/workspaces"), base("shares", "rail-shares", "Tuotokset", "/shares")];
  const inSpaces = path === "/spaces" || path === "/add" || path.startsWith("/w/");
  const press = (id: PlaceId) => () => {
    const p = PLACES.find((x) => x.id === id)!;
    if (p.href) api.go(p.href);
    else if (id === "browser") api.look();
    else api.say("Haku aukeaa ruudun keskelle kuten nyt.");
  };
  // In 3 a workspace's page is this page; elsewhere it is one of its own.
  const links = PLACES.map((p) => <Spot key={p.id} id={p.id} name={p.short} said={p.id === "search" ? `${p.label} · Ctrl+K` : p.label} href={p.href} current={p.id === "spaces" ? path === "/spaces" || (api.dir === 3 && path.startsWith("/w/")) : path === p.href} pressed={p.id === "browser" ? !!st.panel : undefined} picture={<Picture id={p.id} />} onPress={press(p.id)} />);
  const row = (p: (typeof PLACES)[number]) => <div className="ah-rail-home-row" key={p.id}>
    <LinkRow href={p.href ?? "/selain"} onNavigate={press(p.id)} data-testid={`place-${p.id}`} kind="home" current={p.id === "spaces" ? inSpaces : path === p.href} className="ah-rail-home"><Picture id={p.id} /><span className="ah-rail-home-label">{p.label}</span>{p.id === "spaces" ? <span className="pl-end">{st.spaces.length || ""}</span> : null}</LinkRow>
  </div>;
  const doorway = { label: "Hae keskusteluista", keyHint: "Ctrl+K", onOpen: press("search") };
  const fold = <Spot id="fold" quiet said={collapsed ? "Näytä luettelot" : "Piilota luettelot"} picture={<Icon name={collapsed ? "forward" : "back"} />} onPress={() => setNarrow(!narrow)} />;
  const strip = phone ? PLACES.filter((p) => p.id !== "home" && p.id !== "search").map(row)
    : <TooltipSide.Provider value="end"><div className="pl-edge" onKeyDown={arrows}><div className="pl-places" role="group" aria-label="Paikat">{links}</div>{collapsed ? null : fold}</div></TooltipSide.Provider>;
  const account = <button type="button" className="pl-account" aria-label="Aino Testaaja, Tilivalikko" onClick={() => api.say("Tilivalikko aukeaa kuten nyt.")}><span>A</span>{collapsed ? null : <b>Aino Testaaja</b>}</button>;
  const tags = list("yours").map((r) => `[data-testid="rail-yours"] [data-testid="agent-item-${r.agentId}"] .ah-nav-time::before{content:"${r.workspaceName}"}`).join("");
  return <>
    <style>{tags}</style>
    <WorkspaceRail
      phoneLayout={phone} collapsed={collapsed} serverLabel="Habitat" connectionLabel="Yhdistetty" connectionTone="success" homeCurrent={path === "/workspaces"}
      filterValue="" resultSummary="" listState={st.spaces.length ? "ready" : "empty"}
      adaptive={{ places: today, search: doorway, filter: false }}
      search={phone ? <SearchDoor {...doorway} /> : null}
      pages={strip}
      onToggle={() => setNarrow(!narrow)} onFilter={noop} onRefresh={noop} onCreateWorkspace={() => api.go("/add")}
      sessionActions={collapsed ? <>{account}{fold}</> : account}
      now={<NowSections yours={list("yours")} running={list("running")} collapsed={collapsed} yoursChoice={choice("yours")} runningChoice={choice("running")} workspaces={known}
        quiet={collapsed ? undefined : <QuietSection rows={list("quiet")} workspaces={known} choice={{ ...choice("quiet"), sort: "newest" }} folded={folded} onFold={setFolded} />} />}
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
  const working = here?.state === "running";
  talkField.write = setDraft;
  useEffect(() => { if (here) api.read(here.id); }, [here?.id]);
  const user = (text: string, time: string) => <UserMessage sourceText={text} onCopy={noop} time={time}><Markdown text={text} /></UserMessage>;
  const agent = (text: string, time: string, live = false) => <AssistantMessage streamState={live ? "streaming" : "complete"} time={time} onCopy={noop}><Markdown text={text} /></AssistantMessage>;
  const items = !here ? [] : [
    { id: "u", kind: "user" as const, content: user(here.said ?? `${here.title}, kiitos.`, "9.40") },
    ...(working && !here.answered ? [] : [{ id: "a", kind: "assistant" as const, content: agent(`${here.reply ?? DONE}${here.ask ? `\n\n**${here.ask.text}**` : ""}`, "9.44") }]),
    ...(here.answered ? [{ id: "u2", kind: "user" as const, content: user(here.answered, "9.50") }] : []),
    ...(working ? [{ id: "w", kind: "assistant" as const, content: agent(here.answered ? "Selvä, jatkan siitä." : `${here.doing ?? "Aloitan"}.`, "9.50", true) }] : []),
  ];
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
        title={here?.title ?? "Uusi keskustelu"} workspaceLabel={ws} workspaceHref={wsPath(ws)}
        activityLabel={working ? "Työskentelee" : "Ei käynnissä"} activityKind={working ? "working" : "neutral"} controlLabel="" detailsExpanded={details} onToggleDetails={() => setDetails(!details)}
        settings={{ model: MODEL, thinking: "medium" }} modelPicker={<ModelChip compact model={MODEL} thinking="medium" />}
        editorControl={<span className="ah-editor-controls"><ControlButton data-testid="toggle-editor" size="row" variant="quiet" className="ah-editor-toggle" aria-label="Editori" aria-pressed={editor} onPress={() => setEditor(!editor)}><Icon name="editor" /></ControlButton></span>}
        terminal={<TerminalToggle open={term} count={0} onPress={() => setTerm(!term)} />}
        rename={{ availability: { state: "enabled" }, onSave: async () => {} }}
        archive={{ state: "active", eligible: !working, busy: false, onArchive: () => { if (here) { api.archive(here.id); api.go("/spaces"); } }, onRestore: noop }}
      />
      <ConversationStream>{fresh ? <div className="pl-fresh" data-testid="new-talk"><Tile ws={ws} /><h1>Uusi keskustelu</h1><p>Työtila <b>{ws}</b></p></div> : <ConversationTimeline state="ready" onJumpToLatest={noop} emptyLabel={null} items={items} />}
        {here?.ask ? <div className="mt-options pl-ask">{here.ask.options.map((o, i) => <ControlButton key={o} size="row" variant="secondary" data-testid={`opt-${here.id}-${i}`} onPress={() => api.answer(here.id, o)}>{o}</ControlButton>)}</div> : null}</ConversationStream>
      <Composer key={pathname} value={draft} onChange={setDraft} activity={working ? "working" : "idle"} selectedWorkingMode="steer" onModeChange={noop} onSendNow={send} onSteer={send} onFollowUp={send} onInterrupt={noop} sources={SOURCES} csrf="proto" speech={SPEECH} modelPicker={<ModelChip compact model={MODEL} thinking="medium" />} />
    </ConversationFrame>
  );
}

const archiver = (api: Api) => ({ errorId: null, pendingId: null, run: api.archive }) as never;
/** The workspace's own page (1, 2 and 4): production's actions and cards,
 * without its Git, sound and start page. In 3 the page itself is this. */
function SpacePage({ api, ws }: { api: Api; ws: string }) {
  const talks = api.st.rows.filter((r) => r.ws === ws);
  return (
    <div className="pl-page" data-testid="space-page" data-seen={ws} data-whole={ws}>
      <header><Tile ws={ws} /><div><h1 className="pl-mono">{ws}</h1><p>~/{ws}</p></div></header>
      <WorkspaceActions page workspace={workspace(ws)} onNew={() => api.go(newPath(ws))} onHide={() => api.hide(ws)} settingsAvailable onDelete={() => api.say("Poisto kysyy vahvistuksen kuten nyt.")} />
      <section><h2>Avoimet keskustelut</h2>{talks.length ? <HomeConversationGrid conversations={talks.map(conversation)} archiveAction={archiver(api)} /> : <p className="pl-empty">Ei avoimia keskusteluja.</p>}</section>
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
/** Round 4's front page; what it becomes is another round's question. */
function Home({ api }: { api: Api }) {
  const talks = api.st.rows.filter((r) => api.st.spaces.includes(r.ws));
  if (!api.st.spaces.length) return <div className="pl-page" data-testid="home-page"><header><div><h1>Etusivu</h1></div></header><Nothing api={api} /></div>;
  return <div className="pl-page" data-testid="home-page"><header><div><h1>Etusivu</h1><p>Etusivusta on oma kierroksensa. Tässä se on kuten viimeksi.</p></div></header><HomeConversationGrid conversations={talks.filter((r) => r.state !== "quiet").map(conversation)} archiveAction={archiver(api)} /></div>;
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
  const one = api.dir === 3 && (pathname === "/spaces" || pathname.startsWith("/w/"));
  const view = talk ? <Talk api={api} draft={draft} setDraft={setDraft} /> : one ? <OneAtATime api={api} path={pathname} />
    : pathname === "/spaces" ? api.dir === 1 ? <Waiting api={api} /> : api.dir === 2 ? <MapPage api={api} /> : <SpacesPage api={api} />
    : pathname === "/add" ? <AddPage api={api} /> : pathname === "/workspaces" ? <Home api={api} />
    : pathname.startsWith("/w/") ? <SpacePage api={api} ws={wsIn(pathname, api.st)!} /> : <Listed api={api} id={place ?? "shares"} />;
  return (
    <ViewSplit open={!!api.st.panel} expanded={false} width={Math.min(max, Math.round(total * 0.52))} min={320} max={max} panel={api.st.panel ? <Panel api={api} /> : null} onMeasure={setTotal} measureWhenClosed onResize={noop} onReset={noop} onShowConversation={() => api.set({ panel: null })}>
      {talk ? view : <div className="pl-scroll" data-own={one || undefined} key={one ? "one" : pathname}>{view}</div>}
    </ViewSplit>
  );
}

/** The walks' way to make the next thing happen by itself. */
let happen: (n: number) => void = noop;

function App({ moment, w, dir, phone }: { dir: Dir; phone: boolean; moment: Moment; w: number }) {
  const [st, setSt] = useState<St>(() => ({ spaces: [...spacesOf(moment)], hidden: [...hiddenOf(moment)], rows: rowsOf(moment), clone: false, only: { yours: null, running: null, quiet: null }, panel: null, refreshed: 0, mark: { read: 0 } }));
  const [draft, setDraft] = useState("");
  const [note, setNote] = useState<{ text: string; undo?: () => void }>();
  const { pathname } = useLocation();
  const nav = useNavigate();
  const root = useRef<HTMLDivElement>(null);
  const timer = useRef(0);
  const seen = useRef(new Set<string>());
  useEffect(() => () => clearTimeout(timer.current), []);
  const set = (p: Partial<St>) => setSt((s) => ({ ...s, ...p }));
  const change = (id: string, p: Partial<Row>, mark: Partial<St["mark"]> = {}) => setSt((s) => ({ ...s, rows: s.rows.map((r) => (r.id === id ? { ...r, ...p } : r)), mark: { ...s.mark, ...mark } }));
  const shut = () => root.current?.querySelector<HTMLElement>(".ah-mobile-open .ah-mobile-scrim")?.click();
  const say = (text: string, undo?: () => void) => { setNote({ text, undo }); clearTimeout(timer.current); timer.current = window.setTimeout(() => setNote(undefined), undo ? 6000 : 2600); };
  happen = (n) => setSt((s) => ({ ...s, rows: EVENTS[n](s.rows) }));
  recaps = st.rows;
  const api: Api = {
    dir, phone, moment, st, set, say, nav,
    go: (path) => { set({ panel: null }); nav(path); if (phone) shut(); },
    look: () => { set({ panel: "browser" }); if (phone) shut(); },
    answer: (id, text) => change(id, { state: "running", answered: text, ask: undefined, min: 0, doing: "Jatkaa vastauksestasi" }, { answered: id }),
    // Reading a reply takes it off the person's turn, as today; a question
    // stays until it is answered.
    read: (id) => { const r = st.rows.find((x) => x.id === id); if (!r || r.state !== "yours" || seen.current.has(id)) return; seen.current.add(id); change(id, r.ask ? {} : { state: "quiet" }, { read: seen.current.size }); },
    archive: (id) => {
      const was = st.rows;
      setSt((s) => ({ ...s, rows: s.rows.filter((r) => r.id !== id), mark: { ...s.mark, archived: id } }));
      say("Keskustelu on arkistoitu.", () => { setSt((s) => ({ ...s, rows: was.map((r) => s.rows.find((x) => x.id === r.id) ?? r) })); setNote(undefined); });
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
    <div className="pl-app" ref={root} style={size} data-dir={dir} data-edge={!phone || undefined} data-phone={phone || undefined} data-answered={m.answered} data-archived={m.archived} data-hid={m.hid} data-read={m.read || undefined} data-out={m.out} data-yours={yours || undefined}>
      <AppShell mobileTitle={st.rows.find((r) => pathname === `/c/${r.id}`)?.title ?? (pathname === "/spaces" ? "Työtilat" : wsIn(pathname, st))} navigationBadge={yours} rail={<Rail api={api} path={pathname} />} main={<Main api={api} draft={draft} setDraft={setDraft} />} />
      {note ? <div className="pl-toast" data-low={!talk || undefined} role="status">{note.text}{note.undo ? <button type="button" onClick={note.undo}>Kumoa</button> : null}</div> : null}
    </div>
  );
}

/* ---------- The walks ---------- */

const frame = () => new Promise<void>((r) => { let done = false; const end = () => { if (!done) { done = true; r(); } }; requestAnimationFrame(() => requestAnimationFrame(end)); setTimeout(end, 120); });
/** Press a control by its test id, write into a field or let something
 * happen. In 4 a reply is written in the conversation's own field. */
async function take(step: Step): Promise<boolean> {
  if (typeof step === "object" && "event" in step) { happen(step.event); await frame(); return true; }
  const id = typeof step === "string" ? step : step.into;
  for (let i = 0; i < 40; i++) {
    const own = document.querySelector<HTMLElement>(`.pl-app [data-testid="${id}"]`);
    const talk = document.querySelector<HTMLElement>('.pl-app [data-testid="send"]');
    if (typeof step === "object" && (own || talk)) {
      if (own) { Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(own, step.type); own.dispatchEvent(new Event("input", { bubbles: true })); }
      else talkField.write(step.type);
      await frame();
      return true;
    }
    const card = document.querySelector<HTMLElement>(`.pl-app [data-testid="conversation-card-${id.replace("archive-", "")}"] [data-testid="archive-conversation"]`);
    const el = own ?? (id.startsWith("send-") ? talk : id.startsWith("archive-") ? card : null);
    if (el && !(el as HTMLButtonElement).disabled) {
      el.scrollIntoView({ block: "nearest" });
      // What is under something else cannot be pressed, so it is not a step.
      const cover = document.querySelector(".pl-app .mp-peek"), b = el.getBoundingClientRect();
      const top = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
      if (cover && !cover.contains(el) && (cover.contains(top) || top?.matches(".mp-scrim"))) return false;
      el.click(); await frame(); return true;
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
  // A tile names one matter and counts the rest.
  const tiles = [...page.querySelectorAll("[data-space][data-wait]")].filter(inSight).length;
  const total = Number(app.dataset.yours ?? 0);
  return `työtiloja näkyvissä ${names.size} · odottavia näkyvissä ${waits.size + tiles}${total ? `/${total}` : ""} · sivu ${page.offsetWidth} px`;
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
  const walk = walkOf(moment, dir, phone);
  const key = `${phone}-${run}-${dir}-${moment}`;
  const next = async () => { const s = at.current; if (s < walk.length) { at.current = s + 1; setStep(s + 1); await take(walk[s]); } };
  // Open the moment: the steps before it are really taken. Valmistuu plays
  // its two events by itself, unless a step was asked for.
  useEffect(() => {
    let live = true;
    const timers: number[] = [];
    const app = () => document.querySelector(".pl-app");
    const pressed = (e: Event) => { if (app()?.contains(e.target as Node) && !(e.target as HTMLElement).closest(".ah-mobile-scrim, textarea, input")) setPresses((n) => n + 1); };
    setPresses(0); setStep(0); at.current = 0;
    void (async () => {
      await frame();
      if (!live) return;
      document.addEventListener("click", pressed, true);
      for (let i = 0; i < Math.min(walk.length, kept.step ?? 0) && live; i++) await next();
      if (!live) return;
      document.documentElement.dataset.ready = key;
      if (moment === "live" && kept.step === undefined) [0, 1].forEach((n) => timers.push(window.setTimeout(() => { if (at.current === n) void next(); }, 2500 + n * 3500)));
    })();
    return () => { live = false; timers.forEach(clearTimeout); document.removeEventListener("click", pressed, true); };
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
    moments: MOMENTS.map(([m]) => m), walk: (at: Moment, v: Dir) => walkOf(at, v, innerWidth < 600 || at === "phone"), tasks: TASKS,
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
