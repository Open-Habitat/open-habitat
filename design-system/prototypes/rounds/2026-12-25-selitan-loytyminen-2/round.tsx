import "./stage";
import { type ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal, flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";
import pickerSource from "../../lib/picker.js?raw";
import "../../lib/picker.css";
import { initialTheme } from "../../lib/view-theme.js";
import "../../../styles.css";
import "../../../../web/src/app.css";
import "../../../../web/src/components/components.css";

import { ContextRing } from "../../../../web/src/components/ContextRing";
import { ControlButton, LinkRow } from "../../../../web/src/components/ControlElements";
import { AssistantMessage, Composer, ConversationTimeline, UserMessage } from "../../../../web/src/components/Conversation";
import { ConversationFrame, ConversationStream } from "../../../../web/src/components/ConversationFrame";
import { ExplainMode } from "../../../../web/src/components/ExplainMode";
import { start, stop, useExplainState } from "../../../../web/src/components/explainModeState";
import { type CardId, parts } from "../../../../web/src/components/explainParts";
import { Icon, type IconName } from "../../../../web/src/components/Icon";
import { Markdown } from "../../../../web/src/components/Markdown";
import { ModelChip } from "../../../../web/src/components/ModelChip";
import { AgentHeader, type AgentNavModel, AppShell, NowSections, WorkspaceNavRow, WorkspaceRail } from "../../../../web/src/components/Navigation";
import { Menu } from "../../../../web/src/components/Overlays";
import { PlaceHeader } from "../../../../web/src/components/PlaceHeader";
import { QuietSection } from "../../../../web/src/components/QuietSection";
import { StartHere } from "../../../../web/src/components/StartHere";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { SearchDoor } from "../../../../web/src/components/Switcher";
import { Surface } from "../../../../web/src/components/Surface";
import { setPersonalLanguage, useText } from "../../../../web/src/i18n";
import { statusText } from "../../../../web/src/text/status";
import { Shelf } from "./shelf";
import { isPhone, isTouch, setPhone } from "./stage";
import { FRESH, type Memory, WEEKS } from "./memory";
import { Panel } from "./panel";
import { CONVERSATIONS, DRAFT, LINES, type Moment, MOMENTS, NAMES, type Place, QUESTIONS, type Question, SAID, START, T, TRY, UNKNOWN } from "./text";
import { getLab, hear, QUIET, setLab, useLab } from "./store";
import { cards, stepInto, Wonder } from "./wonder";
import "./round.css";

// explain-mode-unnoticed, round 2: direction 2 of round 1, by how it feels.
// 1 Kasvaa: the name, then the same box grows into the explanation.
// 2 Pyydettäessä: the name at once, the explanation only when asked.
// 3 Lämpenee: the first explanation is slow, its neighbours answer at once.
// The step into Explain mode and asking the agent are the same in each.

export const title = "Selitän löytyminen 2 · miltä se tuntuu";
export const check = {
  ready: ".ah-app-shell",
  clicks: [
    ["#m-fast", "#m-wonder", "#m-step", "#m-ask", "#q-unsure", "[data-testid=place-Y08]", "[data-testid=explain-stop]", "#m-first"],
    ["#m-fast", "#m-wonder", "#m-step", "#m-ask", "#q-page", "[data-testid=place-T06]", "[data-testid=explain-stop]", "#m-first"],
    ["#m-fast", "#m-wonder", "#m-step", "#m-ask", "#q-left", "#m-first"],
  ],
};

setPersonalLanguage("fi");
const noop = () => {};
const pending = () => new Promise<never>(() => {});
const SPEECH = {onOpenSettings: noop, deps: {mint: pending, microphone: pending, capture: pending, socket: () => { throw new Error("no stream in a view"); }, now: () => Date.now(), setInterval: (run: () => void, ms: number) => window.setInterval(run, ms), clearInterval: (id: number) => window.clearInterval(id)}} as never;
const SOURCES = {
  commands: async () => ({ answered_by: "running" as const, commands: [] }),
  files: async () => ({ files: [], matched: 0, truncated: false }),
  workspaceName: "kevatretki",
} as never;
const MODEL = "anthropic/claude-opus-5-5";
const USAGE = { phase: "known" as const, tokens: 88_000, window: 200_000, autoCompaction: true, reserve: 16_000, model: "Opus 5.5" };

type View = "talk" | "home" | "workspace";
const frames = (n: number, run: () => void) => { if (n) requestAnimationFrame(() => frames(n - 1, run)); else run(); };

function QuestionMark() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" className="em-q">
      <circle cx="8" cy="8" r="6.6" />
      <path d="M6.2 6.3a1.85 1.85 0 1 1 2.6 1.7c-.5.25-.8.6-.8 1.2" />
      <path d="M8 11.4h.01" />
    </svg>
  );
}

/** The phone's ⋯, as round 1 drew it: its last row explains the others in place. */
function PhoneMenu({ heading, run }: { heading: string; run: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const [told, setTold] = useState(false);
  const keep = useRef(false);
  const rows: [string, string, CardId][] = [
    ["toggle-editor", "Editori", "Y07"],
    ["toggle-terminal", "Pääte", "Y08"],
    ["workspace", "Avaa työtila", partIdOf('[data-testid="menu-workspace"]') ?? "Y14"],
    ["details", "Tiedot", partIdOf('[data-testid="header-details"]') ?? "Y14"],
    ["rename", "Nimeä uudelleen", partIdOf('[data-testid="menu-rename"]') ?? "Y14"],
    ["archive", "Arkistoi", partIdOf('[data-testid="header-archive"]') ?? "Y14"],
  ];
  return (
    <Menu
      label="Keskustelun toiminnot"
      trigger={<Icon name="more" />}
      triggerPresentation="icon"
      triggerClassName="ah-header-more em-more"
      triggerTestId="conversation-menu"
      popoverClassName="ah-header-menu em-menu"
      placement="bottom end"
      heading={<p className="ah-header-full-title">{heading}</p>}
      isNonModal
      isOpen={open}
      onOpenChange={(next) => {
        if (!next && keep.current) { keep.current = false; return; }
        setOpen(next);
        if (!next) setTold(false);
      }}
      items={[
        ...rows.map(([id, label, card]) => ({ id, label, description: told ? cards[card].lead : undefined })),
        { id: "what", label: told ? T.whole : T.menuWhat, icon: <QuestionMark /> },
      ]}
      onAction={(id) => {
        if (id !== "what") return run(id);
        if (told) return start();
        keep.current = true;
        setTold(true);
        // The menu stays: its answer is in the same rows.
        setTimeout(() => { keep.current = false; }, 100);
      }}
    />
  );
}
function partIdOf(sel: string) {
  return (Object.entries(parts) as [CardId, { sel: string }][]).find(([, p]) => p.sel.split(",").some((s) => s.trim() === sel))?.[0];
}

/* ---------- Asking the agent ---------- */

type Said = { id: string; who: "you" | "agent"; text: string; time: string; places?: Place[] };
/** What was said outlives a change of device: the answer is read later. */
let talkKept: { said: Said[]; shown: string[] } = { said: [], shown: [] };
const visible = (sel: string) => [...document.querySelectorAll<HTMLElement>(sel)].find((n) => n.offsetWidth > 2 && n.getBoundingClientRect().right > document.body.getBoundingClientRect().left + 8);

/** The reply's own way there: it stays in the conversation and works later. */
function PlaceRow({ place, shown, onShow }: { place: Place; shown: boolean; onShow: () => void }) {
  return (
    <Surface level="card" pad="row" className="ex-place" data-testid="place-row">
      <QuestionMark />
      <span className="ex-place-name"><b>{place.name}</b><small>{place.where}</small></span>
      <ControlButton size="row" variant="secondary" data-testid={`place-${place.card ?? "mode"}`} onPress={onShow}>{shown ? "Näytä uudelleen" : place.button}</ControlButton>
    </Surface>
  );
}

/* ---------- The product around them ---------- */

function Home({ moment, open, say }: { moment: Moment; open: (id: string) => void; say: (s: string) => void }) {
  const spaces = moment === "first" ? ["kevatretki"] : ["kevatretki", "kesamokki", "yhdistys"];
  const rows = moment === "first" ? [] : CONVERSATIONS.filter((c) => c.state !== "quiet");
  return (
    <div className="em-page">
      <header className="em-home-head">
        <div><h1>Työtilat</h1><p>{moment === "first" ? "1 työtila" : "3 työtilaa · 2 odottaa sinua · 1 käynnissä"}</p></div>
        <ControlButton size="row" variant="primary" data-testid="workspace-create" onPress={() => say(T.notHere)}>Uusi työtila</ControlButton>
      </header>
      {spaces.map((ws) => (
        <section key={ws} aria-label={ws}>
          <h2 className="em-ws">{ws}</h2>
          <div className="em-cards">
            {rows.filter((c) => c.ws === ws).map((c) => (
              <Surface key={c.id} level="card"><b>{c.title}</b><p>{c.state === "waiting" ? "Odottaa sinua" : "Työskentelee"}</p><ControlButton size="row" variant="quiet" data-testid="open-conversation" onPress={() => open(c.id)}>Avaa →</ControlButton></Surface>
            ))}
            {rows.some((c) => c.ws === ws) ? null : <p className="em-none">Ei avoimia keskusteluja.</p>}
          </div>
        </section>
      ))}
    </div>
  );
}

function WorkspacePage({ open, say }: { open: (id: string) => void; say: (s: string) => void }) {
  return (
    <div className="em-page ah-workspace-page">
      <header className="em-home-head">
        <div><h1 data-testid="workspace-title" className="em-ws">kevatretki</h1><p>2 avointa keskustelua</p></div>
        <ControlButton size="row" variant="primary" data-testid="conversation-start" onPress={() => say(T.notHere)}>Uusi keskustelu</ControlButton>
      </header>
      <h2>Avoimet keskustelut</h2>
      <div className="em-cards">
        {CONVERSATIONS.filter((c) => c.ws === "kevatretki").map((c) => <Surface key={c.id} level="card"><b>{c.title}</b><p>Odottaa sinua</p><ControlButton size="row" variant="quiet" data-testid="open-conversation" onPress={() => open(c.id)}>Avaa →</ControlButton></Surface>)}
      </div>
      <h2>Työtila</h2>
      <div className="em-actions">
        <ControlButton size="row" variant="secondary" data-testid="rename-workspace" onPress={() => say(T.notHere)}>Nimeä uudelleen</ControlButton>
        <ControlButton size="row" variant="secondary" data-testid="workspace-archive" onPress={() => say(T.notHere)}>Arkistoi työtila</ControlButton>
        <ControlButton size="row" variant="secondary" data-testid="delete-workspace" onPress={() => say(T.notHere)}>Poista työtila…</ControlButton>
      </div>
    </div>
  );
}

/** The start page scrolls itself to the top; what is above it comes along. */
function Empty({ children }: { children: ReactNode }) {
  const top = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { top.current?.scrollIntoView({ block: "start" }); }, []);
  return <div ref={top} className="em-empty" data-testid="conversation-empty">{children}</div>;
}

let askNow: (q: Question) => void = noop;

function Product({ v, moment }: { v: number; moment: Moment }) {
  const status = useText(statusText);
  const { on } = useExplainState();
  const lab = useLab();
  const [view, setView] = useState<View>("talk");
  const [current, setCurrent] = useState("retki");
  const [memory, setMemory] = useState<Memory>(moment === "first" ? FRESH : WEEKS);
  const [said, setSaid] = useState<Said[]>(moment === "first" ? [] : moment === "ask" && talkKept.said.length ? talkKept.said : SAID);
  const [shown, setShown] = useState<string[]>(moment === "ask" ? talkKept.shown : []);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState(moment === "step" ? DRAFT : "");
  const [toast, setToast] = useState<string>();
  const [collapsed, setCollapsed] = useState(false);
  const [quietFolded, setQuietFolded] = useState(false);
  const [details, setDetails] = useState(false);
  const [phone] = useState(isPhone);
  const say = useCallback((text: string) => setToast(text), []);
  const tidy = useRef(false);
  const touched = useRef(false);
  const timers = useRef<number[]>([]);
  const later = (ms: number, run: () => void) => { timers.current.push(window.setTimeout(run, ms)); };
  const live = useRef({ view, draft, said, shown });
  live.current = { view, draft, said, shown };
  useEffect(() => { if (moment === "ask") talkKept = { said: busy ? said.slice(0, -1) : said, shown }; }, [said, shown, busy, moment]);
  // A new message comes into view, as in production.
  useEffect(() => {
    if (moment === "ask") requestAnimationFrame(() => [...document.querySelectorAll("[data-said]")].at(-1)?.scrollIntoView({ block: "end" }));
  }, [said, moment, on]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(undefined), 2600);
    return () => clearTimeout(timer);
  }, [toast]);
  useEffect(() => () => { stop(); timers.current.forEach(clearTimeout); }, []);
  useEffect(() => {
    if (on) setMemory((m) => ({ ...m, uses: m.uses + 1 }));
    // On a phone the drawer was opened for the explanation; it goes with it.
    else if (tidy.current) { tidy.current = false; closeDrawer(); }
  }, [on]);
  useEffect(() => {
    const mark = (e: Event) => { if (e.isTrusted && e.target instanceof Node && document.body.contains(e.target)) touched.current = true; };
    const types = ["pointerdown", "keydown", "wheel"];
    for (const type of types) window.addEventListener(type, mark, true);
    return () => { for (const type of types) window.removeEventListener(type, mark, true); };
  }, []);
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (!(e.target instanceof Element)) return;
      // An open menu makes the rest of the page inert, Lopeta with it.
      const end = document.querySelector('[data-testid="explain-stop"]')?.getBoundingClientRect();
      if (end && e.clientX >= end.left && e.clientX <= end.right && e.clientY >= end.top && e.clientY <= end.bottom && document.querySelector("#root[inert]")) return stop();
      const href = e.target.closest("a[href]")?.getAttribute("href");
      if (!href || !document.body.contains(e.target)) return;
      e.preventDefault();
      if (href.startsWith("#")) return;
      tidy.current = false;
      closeDrawer();
      if (href === "/workspaces") setView("home");
      else if (href === "/workspaces/kevatretki") setView("workspace");
      else if (href.startsWith("/c/")) { setCurrent(href.slice(3)); setView("talk"); }
      else if (/^https?:/.test(href)) return;
      else say(T.notHere);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [say]);

  /** Opens a place because the person asked: by itself just after the
   * answer, or from the answer's button any time later. */
  const showPlace = (key: string, place: Place) => {
    setShown((s) => [...new Set([...s, key])]);
    if (!place.sel) return stepInto();
    if (place.view) setView(place.view);
    const sel = place.sel;
    const seek = (tries: number) => {
      if (phone && place.rail && !document.querySelector(".ah-mobile-open")) document.querySelector<HTMLElement>('[data-testid="navigation-open"]')?.click();
      if (phone && place.menu && !visible(sel) && !document.querySelector(".ah-header-menu")) document.querySelector<HTMLElement>('[data-testid="conversation-menu"]')?.click();
      const el = visible(sel) ?? (phone && place.menu ? visible(place.menu) : undefined);
      if (el) { el.scrollIntoView({ block: "nearest" }); setTimeout(() => { tidy.current = phone && !!place.rail; stepInto(el); }, phone ? 320 : 40); }
      else if (tries) setTimeout(() => seek(tries - 1), 120);
      else say(T.hidden);
    };
    frames(2, () => seek(12));
  };

  const act = (id: string) => {
    if (id === "details") setDetails((d) => !d);
    else if (id === "workspace") setView("workspace");
    else if (id === "rename") say("Keskustelun nimi muuttuisi kentäksi.");
    else say(id === "archive" ? "Keskustelu siirtyisi arkistoon." : id === "toggle-terminal" ? "Pääte avautuisi keskustelun alle." : "Editori avautuisi keskustelun viereen.");
  };

  const send = (text: string, q = QUESTIONS.find((x) => x.match.test(text))) => {
    if (!text.trim() || busy) return;
    const n = live.current.said.length;
    setSaid((x) => [...x, { id: `n${n}`, who: "you", text: text.trim(), time: "10.12" }]);
    setDraft("");
    setBusy(true);
    setView("talk");
    setCurrent("retki");
    later(50, () => { touched.current = false; });
    if (q?.leaves) later(600, () => setView("home"));
    later(1600, () => {
      const id = `n${n + 1}`;
      setSaid((x) => [...x, { id, who: "agent", text: q?.reply ?? UNKNOWN, time: "10.12", places: q?.places }]);
      setBusy(false);
      const place = q?.places.length === 1 ? q.places[0] : undefined;
      // Only what the person can see from here, only while they still wait.
      later(700, () => {
        const here = live.current.view === "talk" && !touched.current && !live.current.draft && getLab().auto;
        if (here && place && !place.view && (!place.sel || visible(place.sel))) showPlace(`${id}-0`, place);
      });
    });
  };
  askNow = (q) => send(q.ask, q);

  const chosen = CONVERSATIONS.find((c) => c.id === current) ?? CONVERSATIONS[0];
  const talkTitle = moment === "first" ? "Uusi keskustelu" : chosen.title;
  const lines: Said[] = moment === "first" || chosen.id === "retki" ? said : [{ id: "x", who: "agent", text: "Tämän keskustelun sisältö ei ole mukana prototyypissä.", time: "9.40" }];
  const row = (c: (typeof CONVERSATIONS)[number]): AgentNavModel => ({
    agentId: c.id, href: `/c/${c.id}`, title: c.title, workspaceId: c.ws, workspaceName: c.ws, detail: c.ws, controlLabel: "",
    activity: c.state === "working" ? "working" : c.state === "waiting" ? "waiting" : "idle",
    activityLabel: c.state === "working" ? "Työskentelee" : c.state === "waiting" ? "Odottaa sinua" : "Hiljainen",
    changedAt: Date.now() - c.age * 60_000, selected: view === "talk" && c.id === current,
  }) as unknown as AgentNavModel;
  const rows = moment === "first" ? [{ ...row(CONVERSATIONS[0]), title: "Uusi keskustelu" }] : CONVERSATIONS.map(row);
  const of = (s: string) => rows.filter((r) => CONVERSATIONS.find((c) => c.id === r.agentId)?.state === s);
  const spaces = moment === "first" ? ["kevatretki"] : ["kesamokki", "kevatretki", "yhdistys"];

  const rail = (
    <WorkspaceRail
      collapsed={collapsed}
      phoneLayout={phone}
      serverLabel="Habitat"
      connectionLabel={status.connected}
      connectionTone="success"
      homeCurrent={view === "home"}
      filterValue=""
      resultSummary={String(spaces.length)}
      listState="ready"
      search={phone ? <SearchDoor label="Hae keskusteluista" keyHint="" onOpen={() => say(T.notHere)} /> : undefined}
      pages={phone ? (
        <>
          {([["rail-shares", "outputs", "Tuotokset", "/shares"], ["rail-schedules", "clock", "Ajastukset", "/schedules"], ["browser-rail-row", "browser", "Oma selain", "/browser"], ["rail-resources", "access", "Agentin käytössä", "/resources"]] as [string, IconName, string, string][]).map(([id, icon, label, href]) => (
            <div key={id} className="ah-rail-home-row"><LinkRow href={href} data-testid={id} kind="home" className="ah-rail-home ar-rail-link"><Icon name={icon} /><span className="ah-rail-home-label">{label}</span></LinkRow></div>
          ))}
        </>
      ) : undefined}
      adaptive={{
        places: [
          { id: "home", testId: "home-link", label: "Etusivu", href: "/workspaces", current: view === "home" },
          { id: "shares", testId: "rail-shares", label: "Tuotokset", href: "/shares" },
          { id: "schedules", testId: "rail-schedules", label: "Ajastukset", href: "/schedules" },
          { id: "browser", testId: "browser-rail-row", label: "Oma selain", onOpen: () => say(T.notHere) },
          { id: "resources", testId: "rail-resources", label: "Agentin käytössä", href: "/resources" },
        ],
        search: { label: "Hae keskusteluista", keyHint: "Ctrl+K", onOpen: () => say(T.notHere) },
        filter: false,
      }}
      onToggle={() => setCollapsed((c) => !c)}
      onFilter={noop}
      onRefresh={() => say("Lista on ajan tasalla.")}
      onCreateWorkspace={() => say(T.notHere)}
      sessionActions={<Shelf phone={phone} onAction={(id) => (id === "explain" ? stepInto() : say(T.notHere))} />}
      now={
        <NowSections
          collapsed={collapsed}
          yours={of("waiting")}
          running={of("working")}
          quiet={<QuietSection rows={of("quiet")} choice={{ workspace: null, onChoose: noop } as never} folded={quietFolded} onFold={setQuietFolded} />}
        />
      }
    >
      {spaces.map((n) => <WorkspaceNavRow key={n} name={n} href={`/workspaces/${n}`} />)}
    </WorkspaceRail>
  );

  const hint = memory.uses === 0 ? <p className="em-hint" data-testid="rest-hint">{phone ? T.pressHint : T.hints[v]}</p> : null;
  const submit = (text?: unknown) => send(typeof text === "string" ? text : draft);
  const talk = (
    <ConversationFrame>
      <AgentHeader
        title={talkTitle}
        workspaceLabel={moment === "first" ? "kevatretki" : chosen.ws}
        workspaceHref="/workspaces/kevatretki"
        activityLabel={busy ? "Työskentelee" : "Odottaa sinua"}
        activityKind={busy ? "working" : "neutral"}
        controlLabel=""
        detailsExpanded={details}
        onToggleDetails={() => setDetails((d) => !d)}
        contextIndicator={said.length ? <ContextRing usage={USAGE} open={false} onToggle={() => say("Konteksti avautuisi tähän.")} /> : undefined}
        modelPicker={<ModelChip compact model={MODEL} thinking="medium" />}
        editorControl={
          <span className="ah-editor-controls">
            <ControlButton data-testid="toggle-editor" size="row" variant="quiet" className="ah-editor-toggle" aria-label="Editori" title="Editori" onPress={() => act("toggle-editor")}><Icon name="editor" /></ControlButton>
          </span>
        }
        terminal={
          <>
            <ControlButton data-testid="toggle-terminal" size="row" variant="quiet" className="ah-topbar-icon ah-terminal-toggle" aria-label="Pääte" title="Pääte" onPress={() => act("toggle-terminal")}><Icon name="terminal" /></ControlButton>
            {phone ? <PhoneMenu heading={talkTitle} run={act} /> : null}
          </>
        }
        rename={{ availability: { state: "enabled" }, onSave: async () => {} }}
        archive={{ state: "active", eligible: true, busy: false, onArchive: () => act("archive"), onRestore: noop } as never}
      />
      <ConversationStream label={talkTitle}>
        {lines.length ? (
          <ConversationTimeline
            state="ready"
            onJumpToLatest={noop}
            items={lines.map((s) => ({
              id: s.id,
              kind: s.who === "you" ? ("user" as const) : ("assistant" as const),
              content: s.who === "you"
                ? <UserMessage sourceText={s.text} onCopy={noop} time={s.time}><div data-said={s.id}><Markdown text={s.text} /></div></UserMessage>
                : (
                  <AssistantMessage streamState="complete" time={s.time} onCopy={noop}>
                    <div data-said={s.id}><Markdown text={s.text} />
                    {s.places?.length ? <div className="ex-places">{s.places.map((p, i) => <PlaceRow key={p.address} place={p} shown={shown.includes(`${s.id}-${i}`)} onShow={() => showPlace(`${s.id}-${i}`, p)} />)}</div> : null}</div>
                  </AssistantMessage>
                ),
            }))}
          />
        ) : (
          <Empty>
            {hint}
            <StartHere page={START as never} state="ready" onRetry={noop} onGoal={(goal) => setDraft(goal.prompt)} />
          </Empty>
        )}
      </ConversationStream>
      <div className="ah-composer-stack"><div className="ah-composer-hold">
        <Composer value={draft} onChange={setDraft} activity="idle" selectedWorkingMode="steer" onModeChange={noop} onSendNow={submit} onSteer={submit} onFollowUp={submit} onInterrupt={noop} sources={SOURCES} csrf="proto" speech={SPEECH as never} modelPicker={<ModelChip compact model={MODEL} thinking="medium" />} />
      </div></div>
    </ConversationFrame>
  );
  const open = (id: string) => { setCurrent(id); setView("talk"); };
  return (
    <MemoryRouter initialEntries={["/c/retki"]}>
      <StatusBellProvider items={[]}>
        <div className="em-product" data-direction={v + 1} data-view={view}>
          <AppShell
            modeBar={<ExplainMode />}
            mobileTitle={view === "home" ? "Etusivu" : view === "workspace" ? "kevatretki" : talkTitle}
            navigationBadge={moment === "first" ? 0 : 2}
            rail={rail}
            main={view === "home" ? <Home moment={moment} say={say} open={open} /> : view === "workspace" ? <WorkspacePage say={say} open={open} /> : talk}
          />
          <Wonder dir={v} times={lab.times[v]} memory={memory} remember={setMemory} hear={hear} />
          {toast ? <div className="em-toast ex-own" role="status">{toast}</div> : null}
        </div>
      </StatusBellProvider>
    </MemoryRouter>
  );
}
function closeDrawer() {
  frames(1, () => document.querySelector<HTMLElement>(".ah-mobile-open .ah-mobile-close")?.click());
}

/* ---------- The review page ---------- */

const THEMES = [["light", "Päivä"], ["dark", "Yö"]] as const;
const wide = () => document.documentElement.clientWidth > 800;
let choice: { moment: Moment; phone: boolean } = { moment: "first", phone: false };

function Lab({ v, moment, phone, set, reset }: { v: number; moment: Moment; phone: boolean; set: (next: Partial<typeof choice>) => void; reset: () => void }) {
  const [theme, setTheme] = useState(document.documentElement.dataset.theme ?? "light");
  const lab = useLab();
  const bar = useRef<HTMLDivElement>(null);
  const canChoose = useSyncExternalStore((f) => { window.addEventListener("resize", f); return () => window.removeEventListener("resize", f); }, wide);
  useLayoutEffect(() => {
    const el = bar.current;
    if (!el) return;
    const measure = () => document.documentElement.style.setProperty("--lab-h", `${Math.ceil(el.getBoundingClientRect().height)}px`);
    measure();
    const o = new ResizeObserver(measure);
    o.observe(el);
    return () => o.disconnect();
  }, []);
  useLayoutEffect(() => { document.documentElement.toggleAttribute("data-narrow", !canChoose); }, [canChoose]);
  useLayoutEffect(() => { document.documentElement.toggleAttribute("data-panel", lab.open); }, [lab.open]);
  const button = (id: string, label: string, pressed: boolean | undefined, run: () => void) => <button key={id} id={id} type="button" aria-pressed={pressed} onClick={run}>{label}</button>;
  return (
    <>
      <div className="lab" ref={bar} role="group" aria-label="Kokeilu">
        <p className="lab-line"><b>{NAMES[v]}.</b> {LINES[v]}</p>
        <div className="lab-row">
          {MOMENTS.map((m) => button(`m-${m.id}`, m.label, moment === m.id, () => set({ moment: m.id })))}
          {canChoose ? <><i />{button("d-desk", "Tietokone", !phone, () => set({ phone: false }))}{button("d-phone", "Puhelin", phone, () => set({ phone: true }))}</> : null}
          <i />
          {THEMES.map(([t, l]) => button(`t-${t}`, l, theme === t, () => { document.documentElement.dataset.theme = t; setTheme(t); }))}
          {button("panel", "Ajat", lab.open, () => setLab({ open: !lab.open }))}
          {button("reset", "Alusta", undefined, reset)}
        </div>
        {moment === "ask" ? (
          <div className="lab-row">
            {QUESTIONS.map((q) => button(`q-${q.id}`, q.chip, undefined, () => askNow(q)))}
            <i />
            {button("auto-on", "Aukeaa itse", lab.auto, () => setLab({ auto: true }))}
            {button("auto-off", "Vain nappi", !lab.auto, () => setLab({ auto: false }))}
          </div>
        ) : null}
        <p className="lab-try"><b>Kokeile:</b> {TRY[v][moment][phone || !canChoose ? 1 : 0]}</p>
      </div>
      <Panel v={v} />
    </>
  );
}

const realFetch = window.fetch.bind(window);
window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  return url.startsWith("data:") ? realFetch(input, init) : new Response("", { status: 404 });
};

document.documentElement.lang = "fi";
document.documentElement.dataset.theme = initialTheme(["light", "dark"]);
const productRoot = createRoot(document.getElementById("root")!);
const labHost = document.createElement("div");
document.documentElement.append(labHost);
const labRoot = createRoot(labHost);
let revision = 0;
let shownV = 0;
function draw(v: number) {
  shownV = v;
  revision++;
  setPhone(choice.phone && wide());
  setLab({ heard: QUIET });
  const set = (next: Partial<typeof choice>) => {
    if (next.moment) talkKept = { said: [], shown: [] };
    choice = { ...choice, ...next };
    draw(shownV);
  };
  flushSync(() => labRoot.render(<Lab v={v} moment={choice.moment} phone={choice.phone} set={set} reset={() => { talkKept = { said: [], shown: [] }; draw(shownV); }} />));
  flushSync(() => productRoot.render(<Product key={revision} v={v} moment={choice.moment} />));
}
window.addEventListener("resize", () => { if (choice.phone && !wide()) { choice = { ...choice, phone: false }; draw(shownV); } });

const picker = document.createElement("nav");
picker.className = "proto-picker";
picker.setAttribute("aria-label", "Prototype variants");
picker.innerHTML = `<span class="proto-picker-highlight" aria-hidden="true"></span>${NAMES.map((n) => `<button class="proto-picker-item">${n}</button>`).join("")}`;
document.documentElement.append(picker);
const stage = { set innerHTML(view: unknown) { if (view === "") flushSync(() => productRoot.render(null)); else draw(view as number); } };
new Function("stage", "variants", "history", pickerSource)(stage, NAMES.map((_, v) => () => v), {
  replaceState(...args: Parameters<History["replaceState"]>) {
    try { history.replaceState(...args); } catch { /* Opaque preview frame. */ }
  },
});
