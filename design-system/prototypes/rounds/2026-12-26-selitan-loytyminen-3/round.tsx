import "../2026-12-25-selitan-loytyminen-2/stage";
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
import { start, stop } from "../../../../web/src/components/explainModeState";
import { type CardId, parts } from "../../../../web/src/components/explainParts";
import { Icon, type IconName } from "../../../../web/src/components/Icon";
import { Markdown } from "../../../../web/src/components/Markdown";
import { ModelChip } from "../../../../web/src/components/ModelChip";
import { AgentHeader, type AgentNavModel, AppShell, NowSections, WorkspaceNavRow, WorkspaceRail } from "../../../../web/src/components/Navigation";
import { Menu } from "../../../../web/src/components/Overlays";
import { PlaceHeader } from "../../../../web/src/components/PlaceHeader";
import { QuietSection } from "../../../../web/src/components/QuietSection";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { SearchDoor } from "../../../../web/src/components/Switcher";
import { Surface } from "../../../../web/src/components/Surface";
import { setPersonalLanguage, useText } from "../../../../web/src/i18n";
import { statusText } from "../../../../web/src/text/status";
import { Shelf } from "../2026-12-25-selitan-loytyminen-2/shelf";
import { isPhone, isTouch, setPhone } from "../2026-12-25-selitan-loytyminen-2/stage";
import "../2026-12-25-selitan-loytyminen-2/round.css";
import { Held, openMarks, retrace } from "./held";
import { getHeld, type Mark, release, reset, setPhase, useTrial } from "./held-state";
import { stepInto } from "./mode";
import { advice, CONVERSATIONS, DRAFTS, LATER, LINES, type Moment, MOMENTS, NAMES, type Place, QUESTIONS, type Said, SAID, T, UNKNOWN } from "./text";
import { cards, Wonder } from "./wonder";
import "./round.css";

// explain-mode-unnoticed, round 3: what holds an explanation the agent opens.
// 1 Kiinnitetty: the box is fastened to its control until the person lets go.
// 2 Osoitus: the explanation is in the reply, the screen only shows the place.
// 3 Lukittu tila: Explain mode, whose card stays until another part is pressed.
// What comes from hovering is round 2's Kasvaa in each.

export const title = "Selitän löytyminen 3 · mikä pitää selityksen paikallaan";
export const check = {
  ready: ".ah-app-shell",
  clicks: [
    ["#m-write", "#m-two", "#m-page", "#m-later", "[data-testid=place-B07]", "[data-testid=pin-close]", "#m-hover", "#m-one"],
    ["#m-write", "#m-two", "#m-page", "#m-later", "[data-testid=place-B07]", "#m-hover", "#m-one"],
    ["#m-write", "#m-two", "#m-page", "#m-later", "[data-testid=place-B07]", "[data-testid=explain-stop]", "#m-hover", "#m-one"],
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

const visible = (sel: string) => [...document.querySelectorAll<HTMLElement>(sel)].find((n) => n.offsetWidth > 2 && n.getBoundingClientRect().right > document.body.getBoundingClientRect().left + 8);

/** The reply's own way there: it stays in the conversation and works later.
 * In direction 2 it carries the explanation too. */
function PlaceRow({ v, row, place, n, shown, held, onShow }: { v: number; row: string; place: Place; n?: number; shown: boolean; held: boolean; onShow: () => void }) {
  const hides = v === 0 && held;
  const again = () => { if (v === 1 && held) retrace(row); };
  return (
    <div onPointerEnter={again} data-row={row} data-held={held || undefined} className="ex-place-wrap">
      <Surface level="card" pad="row" className="ex-place" data-testid="place-row">
        {n ? <i className="ex-n" aria-hidden="true">{n}</i> : <QuestionMark />}
        <span className="ex-place-name"><b>{place.name}</b><small>{place.where}</small></span>
        <ControlButton size="row" variant="secondary" data-testid={`place-${place.card}`} aria-label={`${hides ? T.hide : shown ? T.again : place.button}: ${place.name}`} aria-controls={hides ? "ex-pinned" : undefined} onPress={() => (hides ? release("row") : onShow())}>{hides ? T.hide : shown ? T.again : place.button}</ControlButton>
        {v === 1 ? <span className="ex-place-lead" data-testid="place-lead">{cards[place.card].lead}</span> : null}
      </Surface>
    </div>
  );
}

/* ---------- The product around them ---------- */

function Home({ open, say }: { open: (id: string) => void; say: (s: string) => void }) {
  const spaces = ["kevatretki", "kesamokki", "yhdistys"];
  const rows = CONVERSATIONS.filter((c) => c.state !== "quiet");
  return (
    <div className="em-page">
      <header className="em-home-head">
        <div><h1>Työtilat</h1><p>3 työtilaa · 2 odottaa sinua · 1 käynnissä</p></div>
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

function Product({ v, moment }: { v: number; moment: Moment }) {
  const status = useText(statusText);
  const { held } = useTrial();
  const [view, setView] = useState<View>("talk");
  const [current, setCurrent] = useState("retki");
  const [said, setSaid] = useState<Said[]>(moment === "later" ? LATER : SAID);
  const [shown, setShown] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState(() => DRAFTS[moment](isPhone()));
  const [toast, setToast] = useState<string>();
  const [collapsed, setCollapsed] = useState(false);
  const [quietFolded, setQuietFolded] = useState(false);
  const [details, setDetails] = useState(false);
  const [phone] = useState(isPhone);
  const say = useCallback((text: string) => setToast(text), []);
  const touched = useRef(false);
  const timers = useRef<number[]>([]);
  const later = (ms: number, run: () => void) => { timers.current.push(window.setTimeout(run, ms)); };
  const live = useRef({ view, draft, said, shown });
  live.current = { view, draft, said, shown };
  // A new message comes into view, as in production; while it grows, only
  // for one who is reading the end.
  const last = useRef("");
  const toEnd = useCallback((always: boolean) => {
    const el = [...document.querySelectorAll<HTMLElement>("[data-said]")].at(-1);
    let box = el?.parentElement;
    while (box && !(box.scrollHeight > box.clientHeight + 1 && /(auto|scroll)/.test(getComputedStyle(box).overflowY))) box = box.parentElement;
    if (box && (always || box.scrollHeight - box.scrollTop - box.clientHeight < 90)) box.scrollTop = box.scrollHeight;
  }, []);
  useEffect(() => {
    const id = said.at(-1)?.id ?? "";
    const fresh = id !== last.current;
    last.current = id;
    requestAnimationFrame(() => toEnd(fresh));
  }, [said, toEnd]);
  useEffect(() => {
    const room = () => requestAnimationFrame(() => toEnd(true));
    window.addEventListener("ex-room", room);
    return () => window.removeEventListener("ex-room", room);
  }, [toEnd]);
  // The question is ready and the hand is on the keyboard.
  useEffect(() => {
    if (moment === "hover" || moment === "later" || isTouch()) return;
    const field = document.querySelector<HTMLTextAreaElement>('[data-testid="message-input"]');
    field?.focus({ preventScroll: true });
    field?.setSelectionRange(field.value.length, field.value.length);
  }, [moment]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(undefined), 2600);
    return () => clearTimeout(timer);
  }, [toast]);
  useEffect(() => () => { stop(); timers.current.forEach(clearTimeout); }, []);
  // Another page or conversation: one has moved on. A place that was opened
  // for the explanation is held only after the page has changed.
  const at = `${view}/${current}`;
  const wasAt = useRef(at);
  useEffect(() => {
    if (wasAt.current !== at) { wasAt.current = at; if (getHeld()) release("page"); stop(); }
  }, [at]);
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

  /** Opens places because the person asked: by itself just after the answer,
   * or from the answer's button any time later, on the same terms. */
  const showPlaces = (rows: { key: string; place: Place; n?: number }[]) => {
    setShown((s) => [...new Set([...s, ...rows.map((r) => r.key)])]);
    if (getHeld()?.kind !== "lock") release("moved");
    const [{ place }] = rows;
    if (place.view) setView(place.view);
    let drawer = false;
    const seek = (tries: number) => {
      if (phone && place.rail && !document.querySelector(".ah-mobile-open")) { drawer = true; document.querySelector<HTMLElement>('[data-testid="navigation-open"]')?.click(); }
      if (phone && place.menu && !visible(place.sel) && !document.querySelector(".ah-header-menu")) document.querySelector<HTMLElement>('[data-testid="conversation-menu"]')?.click();
      const marks = rows.flatMap((r): Mark[] => {
        const el = visible(r.place.sel) ?? (phone && r.place.menu ? visible(r.place.menu) : undefined);
        return el ? [{ id: r.place.card, el, row: r.key, n: r.n }] : [];
      });
      if (marks.length === rows.length) {
        if (place.view) marks[0].el.scrollIntoView({ block: "nearest" });
        // A menu marks its focused row; only the row that was asked is marked.
        if (marks[0].el.closest('[role="menu"]')) marks[0].el.focus({ preventScroll: true });
        setTimeout(() => openMarks(v, marks, drawer ? closeDrawer : undefined), phone ? 320 : 40);
      } else if (tries) setTimeout(() => seek(tries - 1), 120);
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

  const send = (text: string) => {
    if (!text.trim()) return;
    const q = QUESTIONS.find((x) => x.match.test(text));
    // An answer that was still growing is taken as it is.
    timers.current.forEach(clearTimeout);
    timers.current = [];
    if (getHeld()) release("send");
    const n = live.current.said.length;
    const id = `n${n + 1}`;
    setSaid((x) => [...x, { id: `n${n}`, who: "you", text: text.trim(), time: "10.12" }]);
    setDraft("");
    setBusy(true);
    setPhase("wait");
    later(50, () => { touched.current = false; });
    later(1500, () => {
      setSaid((x) => [...x, { id, who: "agent", text: q?.first ?? UNKNOWN, time: "10.12", places: q?.places }]);
      if (!q) { setBusy(false); setPhase("rows"); return; }
      // The rest of the answer keeps growing after the place has been shown.
      const words = q.rest.split(" ");
      words.forEach((_, i) => later(1300 + i * 130, () => {
        setSaid((x) => x.map((s) => (s.id === id ? { ...s, tail: words.slice(0, i + 1).join(" ") } : s)));
        if (i === words.length - 1) setBusy(false);
      }));
      // Only what the person can see from here, only while they still wait.
      later(700, () => {
        const here = live.current.view === "talk" && !touched.current && !live.current.draft;
        const rows = q.places.map((place, i) => ({ key: `${id}-${i}`, place, n: q.places.length > 1 ? i + 1 : undefined }));
        // Pointing covers nothing, so it may show two at once.
        const few = q.places.length === 1 || v === 1;
        if (here && few && q.places.every((p) => !p.view && visible(p.sel))) showPlaces(rows);
        else setPhase("rows");
      });
    });
  };

  const chosen = CONVERSATIONS.find((c) => c.id === current) ?? CONVERSATIONS[0];
  const talkTitle = chosen.title;
  const lines: Said[] = chosen.id === "retki" ? said : [{ id: "x", who: "agent", text: "Tämän keskustelun sisältö ei ole mukana prototyypissä.", time: "9.40" }];
  const row = (c: (typeof CONVERSATIONS)[number]): AgentNavModel => ({
    agentId: c.id, href: `/c/${c.id}`, title: c.title, workspaceId: c.ws, workspaceName: c.ws, detail: c.ws, controlLabel: "",
    activity: c.state === "working" ? "working" : c.state === "waiting" ? "waiting" : "idle",
    activityLabel: c.state === "working" ? "Työskentelee" : c.state === "waiting" ? "Odottaa sinua" : "Hiljainen",
    changedAt: Date.now() - c.age * 60_000, selected: view === "talk" && c.id === current,
  }) as unknown as AgentNavModel;
  const rows = CONVERSATIONS.map(row);
  const of = (s: string) => rows.filter((r) => CONVERSATIONS.find((c) => c.id === r.agentId)?.state === s);
  const spaces = ["kesamokki", "kevatretki", "yhdistys"];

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
      sessionActions={<Shelf phone={phone} onAction={(id) => (id === "explain" ? stepInto(undefined, v === 2) : say(T.notHere))} />}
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

  const submit = (text?: unknown) => send(typeof text === "string" ? text : draft);
  const talk = (
    <ConversationFrame>
      <AgentHeader
        title={talkTitle}
        workspaceLabel={chosen.ws}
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
                    {s.places?.length ? <div className="ex-places">{s.places.map((p, i) => {
                      const key = `${s.id}-${i}`;
                      const n = (s.places?.length ?? 0) > 1 && v === 1 ? i + 1 : undefined;
                      return <PlaceRow key={key} v={v} row={key} place={p} n={n} shown={shown.includes(key)} held={!!held?.marks.some((m) => m.row === key)} onShow={() => showPlaces([{ key, place: p, n }])} />;
                    })}</div> : null}
                    {s.tail ? <Markdown text={s.tail} /> : null}</div>
                  </AssistantMessage>
                ),
            }))}
          />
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
            navigationBadge={2}
            rail={rail}
            main={view === "home" ? <Home say={say} open={open} /> : view === "workspace" ? <WorkspacePage say={say} open={open} /> : talk}
          />
          <Wonder dir={v} />
          <Held dir={v} />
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
const asked = new URLSearchParams(location.search);
let choice: { moment: Moment; phone: boolean } = { moment: MOMENTS.find((m) => m.id === asked.get("at"))?.id ?? "one", phone: asked.get("device") === "phone" };

function Lab({ v, moment, phone, set, reset }: { v: number; moment: Moment; phone: boolean; set: (next: Partial<typeof choice>) => void; reset: () => void }) {
  const [theme, setTheme] = useState(document.documentElement.dataset.theme ?? "light");
  const { phase, reason } = useTrial();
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
          {button("reset", "Alusta", undefined, reset)}
        </div>
        <p className="lab-try" data-phase={phase}><b>{phase === "let-go" ? "Äsken:" : "Kokeile:"}</b> {advice(v, moment, phone || !canChoose, phase, reason)}</p>
      </div>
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
  stop();
  reset("start");
  const set = (next: Partial<typeof choice>) => {
    choice = { ...choice, ...next };
    draw(shownV);
  };
  flushSync(() => labRoot.render(<Lab v={v} moment={choice.moment} phone={choice.phone} set={set} reset={() => draw(shownV)} />));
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
