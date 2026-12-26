import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MemoryRouter } from "react-router";
import { ControlButton, LinkRow } from "../../../../web/src/components/ControlElements";
import { AssistantMessage, ConversationTimeline, UserMessage } from "../../../../web/src/components/Conversation";
import { ConversationFrame, ConversationStream } from "../../../../web/src/components/ConversationFrame";
import { ExplainMode } from "../../../../web/src/components/ExplainMode";
import { stop, useExplainState } from "../../../../web/src/components/explainModeState";
import type { CardId } from "../../../../web/src/components/explainParts";
import { Icon, type IconName } from "../../../../web/src/components/Icon";
import { Markdown } from "../../../../web/src/components/Markdown";
import { ModelChip } from "../../../../web/src/components/ModelChip";
import { AgentHeader, AppShell, NowSections, WorkspaceNavRow, WorkspaceRail } from "../../../../web/src/components/Navigation";
import { Menu } from "../../../../web/src/components/Overlays";
import { QuietSection } from "../../../../web/src/components/QuietSection";
import { StatusBellProvider } from "../../../../web/src/components/StatusBell";
import { Surface } from "../../../../web/src/components/Surface";
import { SearchDoor } from "../../../../web/src/components/Switcher";
import { ViewSplit } from "../../../../web/src/components/ViewPanel";
import { useText } from "../../../../web/src/i18n";
import { statusText } from "../../../../web/src/text/status";
import { Shelf } from "../2026-12-25-selitan-loytyminen-2/shelf";
import { fasten, getHeld, release, useTrial } from "../2026-12-26-selitan-loytyminen-3/held-state";
import { stepInto } from "../2026-12-26-selitan-loytyminen-3/mode";
import { partOf, Wonder } from "../2026-12-26-selitan-loytyminen-3/wonder";
import { Browser, Edge, EditorButton, Field, FileTabs, MODEL, navRow, navRows, noop, Offer, Question, Ring, SoundRow, TerminalButton } from "./pieces";
import { PinnedNote } from "./pinned";
import type { Look } from "./place";
import { isPhone, isTouch } from "./stage";
import { CONVERSATIONS, type Kind, type Prep, SAID, SPACES, T, TITLE, words } from "./text";

// The product around one pinned control. What holds and releases is round
// 3's Kiinnitetty: its state and its reasons are imported, not redrawn.

type View = "talk" | "home" | "workspace" | "settings";
const test = (t: string) => `[data-testid="${t}"]`;
const seen = (sel: string) => [...document.body.querySelectorAll<HTMLElement>(sel)].find((n) => n.getBoundingClientRect().width > 2 && !n.closest(".ex-own"));

/** The menus that a kind sits in. */
const DOORS: Partial<Record<Prep, string>> = { account: test("account-menu-trigger"), filter: test("rail-quiet-menu"), drawer: test("navigation-open"), more: test("conversation-menu") };

function Filtered() {
  const [ws, setWs] = useState<string | null>(null);
  return <QuietSection rows={navRows("quiet")} choice={{ workspace: ws, sort: "newest", onWorkspace: setWs, onSort: noop } as never} folded={false} onFold={noop} />;
}

export function Product({ look, kind, hover }: { look: Look; kind: Kind; hover: boolean }) {
  const status = useText(statusText);
  const prep = (p: Prep) => !!kind.prep?.includes(p);
  const [phone] = useState(isPhone);
  const [view, setView] = useState<View>(prep("workspace") ? "workspace" : prep("home") ? "home" : prep("settings") ? "settings" : "talk");
  const [panel, setPanel] = useState<"browser" | "file" | null>(prep("browser") ? "browser" : prep("file") ? "file" : null);
  const [current, setCurrent] = useState("retki");
  const [collapsed, setCollapsed] = useState(false);
  const [total, setTotal] = useState(700);
  const [width, setWidth] = useState<number>();
  const [toast, setToast] = useState<string>();
  const say = useCallback((t: string) => setToast(t), []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(undefined), 2400);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => () => stop(), []);
  const at = `${view}/${current}`;
  const was = useRef(at);
  useEffect(() => { if (was.current !== at) { was.current = at; if (getHeld()) release("page"); stop(); } }, [at]);

  // Brings the control into view as a person would, then pins it.
  useEffect(() => {
    const again = () => pin();
    let timer = 0;
    const wait = (ms: number, run: () => void) => { timer = window.setTimeout(run, ms); };
    function pin() {
      const seek = (tries: number) => {
        const door = (Object.keys(DOORS) as Prep[]).find((p) => kind.prep?.includes(p));
        if (door && !seen(kind.sel)) {
          const d = seen(DOORS[door] as string);
          if (d && tries % 4 === 0) d.click();
        }
        const el = seen(kind.sel);
        if (!el) { if (tries) wait(90, () => seek(tries - 1)); else say("Kohta ei ole nyt näkyvissä."); return; }
        if (kind.prep?.includes("half")) {
          let s = el.parentElement;
          while (s && !(s.scrollHeight > s.clientHeight + 4 && /(auto|scroll)/.test(getComputedStyle(s).overflowY))) s = s.parentElement;
          if (s) s.scrollTop += el.getBoundingClientRect().top - s.getBoundingClientRect().top + el.offsetHeight * 0.38;
        } else el.scrollIntoView({ block: "nearest" });
        if (el.closest('[role="menu"]') || kind.prep?.includes("focus")) el.focus({ preventScroll: true });
        if (kind.prep?.includes("focus")) el.setAttribute("data-ah-state", "focus");
        if (!hover) wait(door ? 260 : 60, () => { if (el.isConnected) { fasten("pin", [{ id: kind.card, el }]); show(el); } });
      };
      seek(24);
    }
    window.addEventListener("pn-again", again);
    wait(80, pin);
    return () => { clearTimeout(timer); window.removeEventListener("pn-again", again); };
  }, [kind, hover, say]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const href = e.target instanceof Element && document.body.contains(e.target) ? e.target.closest("a[href]")?.getAttribute("href") : undefined;
      if (!href) return;
      e.preventDefault();
      if (href === "/workspaces") setView("home");
      else if (SPACES.some((s) => href === `/workspaces/${s}`)) setView("workspace");
      else if (href.startsWith("/c/")) { setCurrent(href.slice(3)); setView("talk"); }
      else say(T.notHere);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [say]);

  const go = (id: string) => { if (id === "home") setView("home"); else if (id === "browser") setPanel((p) => (p === "browser" ? null : "browser")); else say(T.notHere); };
  const rail = (
    <WorkspaceRail
      collapsed={collapsed} phoneLayout={phone} serverLabel="Habitat" connectionLabel={status.connected} connectionTone="success"
      homeCurrent={view === "home"} filterValue="" resultSummary={String(SPACES.length)} listState="ready"
      search={phone ? <SearchDoor label="Hae keskusteluista" keyHint="" onOpen={() => say(T.notHere)} /> : undefined}
      pages={phone ? <>{([["rail-shares", "outputs", "Tuotokset"], ["rail-schedules", "clock", "Ajastukset"], ["browser-rail-row", "browser", "Oma selain"], ["rail-resources", "access", "Agentin käytössä"]] as [string, IconName, string][]).map(([id, icon, label]) => <div key={id} className="ah-rail-home-row"><LinkRow href={`/${id}`} data-testid={id} kind="home" className="ah-rail-home ar-rail-link"><Icon name={icon} /><span className="ah-rail-home-label">{label}</span></LinkRow></div>)}</> : <Edge current={view === "home" ? "home" : panel === "browser" ? "browser" : ""} go={go} />}
      adaptive={{ places: [{ id: "home", testId: "rail-home-hidden", label: "Etusivu", href: "/workspaces" }], search: { label: "Hae keskusteluista", keyHint: "Ctrl+K", onOpen: () => say(T.notHere) }, filter: false }}
      onToggle={() => setCollapsed((c) => !c)} onFilter={noop} onRefresh={noop} onCreateWorkspace={() => say(T.notHere)}
      sessionActions={<Shelf phone={phone} onAction={(id) => (id === "explain" ? stepInto() : id === "settings" ? setView("settings") : say(T.notHere))} />}
      now={<NowSections collapsed={collapsed} yours={navRows("waiting", current)} running={navRows("working", current)} quiet={<Filtered />} />}
    >
      {SPACES.map((n) => <WorkspaceNavRow key={n} name={n} href={`/workspaces/${n}`} />)}
    </WorkspaceRail>
  );

  const act = (id: string) => say(({ archive: "Keskustelu siirtyisi arkistoon.", rename: "Keskustelun nimi muuttuisi kentäksi.", details: "Tiedot avautuisivat.", "toggle-editor": "Editori avautuisi.", "toggle-terminal": "Pääte avautuisi keskustelun alle." } as Record<string, string>)[id] ?? T.notHere);
  const items = SAID.map((s) => ({
    id: s.id, kind: s.who === "you" ? ("user" as const) : ("assistant" as const),
    content: s.who === "you"
      ? <UserMessage sourceText={s.text} onCopy={noop} time={s.time}><Markdown text={s.text} /></UserMessage>
      : <div data-reply={s.id === "a1" && kind.id === "reply" ? "" : s.id === "a2" && kind.id !== "reply" ? "" : undefined}><AssistantMessage streamState="complete" time={s.time} onCopy={noop}><Markdown text={s.text} />{s.id === "a2" && prep("offer") ? <Offer say={say} /> : null}</AssistantMessage></div>,
  }));
  const talk = (
    <ConversationFrame>
      <AgentHeader
        title={CONVERSATIONS.find((c) => c.id === current)?.title ?? TITLE} workspaceLabel={navRow(CONVERSATIONS.find((c) => c.id === current) ?? CONVERSATIONS[0]).workspaceName ?? ""} workspaceHref="/workspaces/kevatretki"
        activityLabel={prep("busy") ? "Työskentelee" : "Odottaa sinua"} activityKind={prep("busy") ? "working" : "neutral"} controlLabel="" detailsExpanded={false} onToggleDetails={() => act("details")}
        contextIndicator={<Ring say={say} />} modelPicker={<ModelChip compact model={MODEL} thinking="medium" />}
        editorControl={<span className="ah-editor-controls"><EditorButton say={say} /></span>}
        terminal={<><TerminalButton on={prep("terminal")} say={say} />{phone ? <Menu label="Keskustelun toiminnot" trigger={<Icon name="more" />} triggerPresentation="icon" triggerClassName="ah-header-more em-more" triggerTestId="conversation-menu" popoverClassName="ah-header-menu em-menu" placement="bottom end" isNonModal items={[["toggle-editor", "Editori"], ["toggle-terminal", "Pääte"], ["details", "Tiedot"], ["rename", "Nimeä uudelleen"], ["archive", "Arkistoi"]].map(([id, label]) => ({ id, label }))} onAction={act} /> : null}</>}
        rename={{ availability: { state: "enabled" }, onSave: async () => {} }}
        archive={{ state: "active", eligible: !prep("busy"), busy: false, onArchive: () => act("archive"), onRestore: noop } as never}
      />
      <ConversationStream label={TITLE}><ConversationTimeline state="ready" onJumpToLatest={noop} items={items} /></ConversationStream>
      {prep("question") ? <div className="ah-composer-stack"><Question say={say} /></div> : <Field start={prep("draft") ? "Monelta bussi lähtee?" : ""} say={say} />}
    </ConversationFrame>
  );
  const pages: Record<Exclude<View, "talk">, () => React.ReactNode> = {
    home: () => (
      <div className="pe-page"><header><h1>Työtilat</h1><ControlButton size="row" variant="primary" data-testid="workspace-create" onPress={() => say(T.notHere)}>Uusi työtila</ControlButton></header>
        <div className="pe-cards">{CONVERSATIONS.filter((c) => c.state !== "quiet").map((c) => <Surface key={c.id} level="card"><b>{c.title}</b><p>{c.state === "waiting" ? "Odottaa sinua" : "Työskentelee"}</p><ControlButton size="row" variant="quiet" data-testid="open-conversation" onPress={() => { setCurrent(c.id); setView("talk"); }}>Avaa →</ControlButton></Surface>)}</div></div>
    ),
    workspace: () => (
      <div className="pe-page ah-workspace-page"><header><h1 className="pe-mono">kevatretki</h1><ControlButton size="row" variant="primary" data-testid="conversation-start" onPress={() => say(T.notHere)}>Uusi keskustelu</ControlButton></header>
        <h2>Avoimet keskustelut</h2>
        <div className="pe-cards">{CONVERSATIONS.filter((c) => c.ws === "kevatretki" && c.state !== "quiet").map((c) => <Surface key={c.id} level="card"><b>{c.title}</b><p>Odottaa sinua</p><ControlButton size="row" variant="quiet" data-testid="open-conversation" onPress={() => { setCurrent(c.id); setView("talk"); }}>Avaa →</ControlButton></Surface>)}</div>
        <h2>Työtila</h2>
        <div className="ps-actions"><ControlButton size="row" data-testid="rename-workspace" onPress={() => say(T.notHere)}>Muuta näyttönimeä…</ControlButton><ControlButton size="row" data-testid="workspace-archive" onPress={() => say(T.notHere)}>Piilota työtila</ControlButton><ControlButton size="row" data-testid="delete-workspace" onPress={() => say(T.notHere)}>Poista työtila…</ControlButton></div></div>
    ),
    settings: () => (
      <div className="pe-page s-main"><header><h1>Äänet</h1><ControlButton size="row" variant="quiet" onPress={() => setView("talk")}>Sulje asetukset</ControlButton></header><SoundRow /><h3 className="s-h3">Ääni</h3><p className="s-desc">Äänet näkyvät tässä, kun ne ovat päällä.</p></div>
    ),
  };
  const max = Math.max(320, total - 340);
  const side = panel === "browser" ? <Browser onClose={() => setPanel(null)} /> : panel === "file" ? <section className="ah-view-pane pe-file" aria-label="Retken ohjelma"><header><b>ohjelma.html</b><ControlButton size="row" variant="quiet" aria-label="Sulje" onPress={() => setPanel(null)}><Icon name="cross" /></ControlButton></header><FileTabs /></section> : null;
  return (
    <MemoryRouter initialEntries={["/c/retki"]}>
      <StatusBellProvider items={[]}>
        <div className="em-product" data-view={view}><i hidden data-half={prep("half") || undefined} />
          <AppShell modeBar={<ExplainMode />} mobileTitle={view === "talk" ? TITLE : view === "home" ? "Etusivu" : view === "settings" ? "Asetukset" : "kevatretki"} navigationBadge={2} rail={rail}
            main={view !== "talk" ? pages[view]() : phone ? talk : <ViewSplit open={!!panel} expanded={false} width={Math.min(max, width ?? 380)} min={320} max={max} panel={side} onMeasure={setTotal} measureWhenClosed onResize={setWidth} onReset={() => setWidth(undefined)} onShowConversation={() => setPanel(null)}>{talk}</ViewSplit>} />
          {/* Direction 0 of round 3: a press on the hovering box fastens it. */}
          <Wonder dir={hover ? 9 : 0} />
          <HeldNote look={look} kind={kind} />
          {toast ? <div className="em-toast ex-own" role="status">{toast}</div> : null}
        </div>
      </StatusBellProvider>
    </MemoryRouter>
  );
}

/** A view narrower than the desktop scrolls sideways to what was pinned. */
function show(el: HTMLElement) {
  const page = document.scrollingElement;
  if (!page || page.scrollWidth <= page.clientWidth) return;
  requestAnimationFrame(() => {
    const r = el.getBoundingClientRect();
    const b = document.querySelector(".pn-box")?.getBoundingClientRect() ?? r;
    const left = Math.min(r.left, b.left) - 12;
    const right = Math.max(r.right, b.right) + 12;
    // Both when they fit; the words come first when they do not.
    if (right > innerWidth) page.scrollLeft += Math.min(right - innerWidth, Math.max(left, b.left - 12));
    else if (left < 0) page.scrollLeft += left;
  });
}

function HeldNote({ look, kind }: { look: Look; kind: Kind }) {
  const { held } = useTrial();
  const { on } = useExplainState();
  const [going, setGoing] = useState<typeof held>();
  const last = useRef<typeof held>(undefined);
  // It fades where it was, unless its control has gone.
  useEffect(() => {
    const old = last.current;
    last.current = held;
    if (held || !old || !old.marks[0].el.isConnected) return setGoing(undefined);
    setGoing(old);
    const t = setTimeout(() => setGoing(undefined), 120);
    return () => clearTimeout(t);
  }, [held]);
  // Round 3's reasons to let go.
  useEffect(() => {
    const el = () => getHeld()?.marks[0].el;
    const onKey = (e: KeyboardEvent) => {
      const c = el();
      if (!c || e.key !== "Escape" || e.isComposing) return;
      const menu = document.querySelector('[role="menu"], [role="listbox"], .ah-popover');
      if (menu && !menu.contains(c)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      release("esc");
    };
    const onClick = (e: MouseEvent) => {
      const c = el();
      if (!c || !(e.target instanceof Element) || !document.body.contains(e.target) || !e.isTrusted) return;
      // A thing with buttons of its own is not used by a press beside them.
      if (c.contains(e.target)) { if (c.matches('button, a, textarea, [role="menuitem"], [role="tab"]') ? !c.matches("textarea") : !!e.target.closest("button, a")) release("press"); }
      else if (e.target.closest('[data-testid="send"]')) release("send");
      else if (isTouch() && !e.target.closest(".pn, .ex-own")) release("tap");
    };
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("click", onClick, true);
    return () => { window.removeEventListener("keydown", onKey, true); window.removeEventListener("click", onClick, true); };
  }, []);
  const shown = on ? undefined : (held ?? going);
  const mark = shown?.marks[0];
  const el = mark?.el;
  const own = mark && mark.id === kind.card ? kind : undefined;
  const said = mark && words(own ?? ({ card: mark.id } as Kind), !!el?.matches(":disabled, [aria-disabled=true]"));
  // Over the message field the conversation makes room, as when it grows.
  useEffect(() => {
    if (!held?.marks[0].el.closest(".ah-composer-stack")) return;
    const box = document.querySelector<HTMLElement>(".pn-box");
    document.documentElement.style.setProperty("--ex-room", `${(box?.offsetHeight ?? 120) + 24}px`);
    const s = document.querySelector<HTMLElement>(".ah-conversation-stream");
    let p: HTMLElement | null = s;
    while (p && !(p.scrollHeight > p.clientHeight + 1 && /(auto|scroll)/.test(getComputedStyle(p).overflowY))) p = p.parentElement;
    if (p) p.scrollTop = p.scrollHeight;
    return () => { document.documentElement.style.removeProperty("--ex-room"); };
  }, [held]);
  return createPortal(
    <>
      <div className="ah-visually-hidden ex-own" role="status" data-testid="held-said">{held && said ? T.said(said.name, said.lead) : ""}</div>
      {shown && el && said ? (
        <PinnedNote key={shown.key} look={look} el={el} within={document.body} live touch={isTouch()} leaving={!held} name={said.name} onClose={() => release("close")} onLost={(gone) => release(gone ? "gone" : "away")}
          foot={<button type="button" data-testid="pin-others" onClick={() => { release("others"); stepInto(partOf(el) ? el : undefined); }}>{T.others}</button>}>
          <span>{said.lead}</span>
        </PinnedNote>
      ) : null}
    </>,
    document.body,
  );
}
export type { CardId };
