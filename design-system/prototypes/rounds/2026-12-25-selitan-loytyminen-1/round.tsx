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
import { hideState, start, stop, useExplainState } from "../../../../web/src/components/explainModeState";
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
import { explainModeText } from "../../../../web/src/text/explainMode";
import { statusText } from "../../../../web/src/text/status";
import { Shelf } from "./shelf";
import { isPhone, isTouch, setPhone } from "./stage";
import { ASK, ASK_2, CONVERSATIONS, LINES, type Moment, MOMENTS, NAMES, QUIET, REPLY, REPLY_2, START, T, type Tour, TOUR, TRY } from "./text";
import "./round.css";

// explain-mode-unnoticed, round 1. The axis is when a person meets Explain
// mode:
// 1 Näkyvissä: always in sight, one place on every page, recognisable.
// 2 Ihmetellessä: where the pointer rests or a finger stays, the part tells
//   what it does and offers the rest.
// 3 Katselemalla: a page of things to do, each opening its real place with
//   its explanation.
// The mode itself, its cards and its bar are production's.

export const title = "Selitän löytyminen · milloin ihminen kohtaa sen";
export const check = {
  ready: ".ah-app-shell",
  clicks: [
    ["#m-later", "#m-knows", "#m-first", "[data-testid=what-is-this]:visible", "#m-later"],
    ["#m-later", "#m-knows", "#m-first", "#m-later"],
    ["#m-first", "[data-testid=tour-link]", "[data-testid=tour-0-0]", "#m-first", "[data-testid=tour-link]", "[data-testid=tour-1-1]", "#m-first", "[data-testid=tour-link]", "[data-testid=tour-no]", "#m-later", "#m-knows"],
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
const cards = explainModeText.fi.cards as Record<CardId, { name: string; lead: string }>;

type View = "talk" | "home" | "tour";
/** What the product would remember of this person in this browser. */
type Memory = { uses: number; rows: number; seen: Record<string, number>; tour: string[]; tourHome: boolean };
const remembered = (m: Moment): Memory =>
  m === "knows"
    ? { uses: 3, rows: 5, seen: Object.fromEntries(Object.keys(parts).map((id) => [id, 2])), tour: TOUR.flatMap((g, i) => g.items.map((_, j) => `${i}-${j}`)), tourHome: false }
    : { uses: 0, rows: 0, seen: {}, tour: [], tourHome: true };

const CONTROL = 'button, a, textarea, [role="button"], [role="menuitem"]';
/** The control under `el` that production has a card for. */
function partOf(el: EventTarget | null): { id: CardId; el: HTMLElement } | undefined {
  if (!(el instanceof Element) || el.closest(".em-own")) return;
  const control = el.closest<HTMLElement>(CONTROL);
  if (!control || !document.body.contains(control)) return;
  for (let n: HTMLElement | null = control; n && n !== document.body; n = n.parentElement) {
    if (n !== control && n.offsetWidth * n.offsetHeight > 30_000) return;
    for (const [id, part] of Object.entries(parts) as [CardId, { sel: string }][]) if (n.matches(part.sel)) return { id, el: control };
  }
}

/** Points the mode at one element, as the person's own pointer or tap would. */
function pointAt(el: Element) {
  const box = el.getBoundingClientRect();
  const at = { bubbles: true, cancelable: true, clientX: box.left + box.width / 2, clientY: box.top + box.height / 2 };
  if (isTouch()) {
    // On the page, not the part: the mode finds the part by place, and one
    // that is still sliding in must not take this as a press.
    const page = document.documentElement;
    page.dispatchEvent(new PointerEvent("pointerdown", { ...at, pointerType: "touch" }));
    page.dispatchEvent(new PointerEvent("pointerup", { ...at, pointerType: "touch" }));
    page.dispatchEvent(new PointerEvent("pointercancel", { ...at, pointerType: "touch" }));
  } else window.dispatchEvent(new PointerEvent("pointermove", { ...at, pointerType: "mouse" }));
}
const frames = (n: number, run: () => void) => { if (n) requestAnimationFrame(() => frames(n - 1, run)); else run(); };
function explainPart(el: Element) {
  if (!el.isConnected) return;
  start();
  // The mode listens only once it has painted, which a slow phone takes a
  // moment over; ask again until the card is there.
  const ask = (tries: number) => {
    if (document.querySelector(".ah-explain-card:not(.ah-explain-state)") || !tries || !el.isConnected) return;
    hideState();
    pointAt(el);
    setTimeout(() => ask(tries - 1), 150);
  };
  setTimeout(() => ask(8), 100);
}

function QuestionMark() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" className="em-q">
      <circle cx="8" cy="8" r="6.6" />
      <path d="M6.2 6.3a1.85 1.85 0 1 1 2.6 1.7c-.5.25-.8.6-.8 1.2" />
      <path d="M8 11.4h.01" />
    </svg>
  );
}

/* ---------- 1 Näkyvissä ---------- */

function WhatButton({ words }: { words: boolean }) {
  const { on } = useExplainState();
  return (
    <ControlButton data-testid="what-is-this" size="row" variant="secondary" className="em-what" data-words={words || undefined} aria-label={T.what} tooltip={words ? undefined : T.what} aria-pressed={on} onPress={() => (on ? stop() : start())}>
      <QuestionMark />
      {words ? <span>{T.what}</span> : null}
    </ControlButton>
  );
}

/* ---------- 2 Ihmetellessä ---------- */

type Rest = { id: CardId; el: HTMLElement; row: boolean; touch: boolean };
const REST_MS = 1000;
const PRESS_MS = 500;

function Resting({ memory, remember }: { memory: Memory; remember: (f: (m: Memory) => Memory) => void }) {
  const { on } = useExplainState();
  const [rest, setRest] = useState<Rest>();
  const box = useRef<HTMLDivElement>(null);
  const live = useRef({ memory, on, rest });
  live.current = { memory, on, rest };
  const show = useCallback((part: { id: CardId; el: HTMLElement }, touch: boolean) => {
    const m = live.current.memory;
    // The same part explains itself twice; a long press is asked for, so it always answers.
    if (!touch && (m.seen[part.id] ?? 0) >= 2) return;
    const row = touch || (m.uses === 0 && m.rows < 5);
    setRest({ ...part, row, touch });
    remember((x) => ({ ...x, rows: x.rows + (row && !touch ? 1 : 0), seen: { ...x.seen, [part.id]: (x.seen[part.id] ?? 0) + 1 } }));
  }, [remember]);
  useEffect(() => { if (on) setRest(undefined); }, [on]);
  useEffect(() => {
    let timer = 0;
    let away = 0;
    let over: HTMLElement | undefined;
    let pressed = false;
    let from = { x: 0, y: 0 };
    const clear = () => { clearTimeout(timer); timer = 0; };
    const inBox = (t: EventTarget | null) => t instanceof Node && !!box.current?.contains(t);
    const onOver = (e: PointerEvent) => {
      if (e.pointerType === "touch" || live.current.on) return;
      if (inBox(e.target)) { clearTimeout(away); away = 0; return; }
      const part = partOf(e.target);
      if (part?.el === over && over) { clearTimeout(away); away = 0; return; }
      clear();
      over = part?.el;
      clearTimeout(away);
      away = live.current.rest ? window.setTimeout(() => setRest(undefined), 250) : 0;
      if (part) timer = window.setTimeout(() => { clearTimeout(away); show(part, false); }, REST_MS);
    };
    const onFocus = (e: FocusEvent) => {
      if (live.current.on || isTouch() || inBox(e.target)) return;
      clear();
      const part = partOf(e.target);
      if (part && part.el.tagName !== "TEXTAREA" && part.el.matches(":focus-visible")) timer = window.setTimeout(() => show(part, false), REST_MS);
      else if (!over) setRest(undefined);
    };
    const onDown = (e: PointerEvent) => {
      if (inBox(e.target)) return;
      clear();
      setRest(undefined);
      pressed = false;
      if (live.current.on || e.pointerType !== "touch") return;
      const part = partOf(e.target);
      from = { x: e.clientX, y: e.clientY };
      if (part) timer = window.setTimeout(() => {
        pressed = true;
        show(part, true);
        // The press asked a question; it does not also press the button.
        part.el.dispatchEvent(new PointerEvent("pointercancel", { bubbles: true, pointerId: e.pointerId, pointerType: "touch" }));
      }, PRESS_MS);
    };
    const onMove = (e: PointerEvent) => { if (timer && e.pointerType === "touch" && Math.hypot(e.clientX - from.x, e.clientY - from.y) > 10) clear(); };
    const swallow = (e: Event) => {
      if (e.type === "pointerup") clear();
      if (!pressed || inBox(e.target)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.type === "click") pressed = false;
    };
    const onContext = (e: Event) => { if (isTouch() && partOf(e.target)) e.preventDefault(); };
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement;
      if (e.key === "Escape") { clear(); setRest(undefined); }
      if (e.key !== "?" || typing || live.current.on) return;
      e.preventDefault();
      const at = live.current.rest?.el ?? over;
      if (at?.isConnected) explainPart(at); else start();
    };
    const leave = () => { clear(); over = undefined; };
    window.addEventListener("pointerover", onOver);
    window.addEventListener("focusin", onFocus);
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("pointermove", onMove, true);
    for (const type of ["pointerup", "mousedown", "mouseup", "click"]) window.addEventListener(type, swallow, true);
    window.addEventListener("contextmenu", onContext, true);
    window.addEventListener("keydown", onKey);
    document.documentElement.addEventListener("pointerleave", leave);
    return () => {
      clear();
      clearTimeout(away);
      window.removeEventListener("pointerover", onOver);
      window.removeEventListener("focusin", onFocus);
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("pointermove", onMove, true);
      for (const type of ["pointerup", "mousedown", "mouseup", "click"]) window.removeEventListener(type, swallow, true);
      window.removeEventListener("contextmenu", onContext, true);
      window.removeEventListener("keydown", onKey);
      document.documentElement.removeEventListener("pointerleave", leave);
    };
  }, [show]);
  // Production's name tooltip gives way to the box that says the name too.
  useLayoutEffect(() => {
    document.documentElement.toggleAttribute("data-em-rest", !!rest);
    return () => document.documentElement.removeAttribute("data-em-rest");
  }, [rest]);
  useLayoutEffect(() => {
    const el = box.current;
    if (!rest || !el) return;
    const stage = document.body.getBoundingClientRect();
    const r = rest.el.getBoundingClientRect();
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    let x: number;
    let y: number;
    if (rest.touch) {
      x = 8;
      y = r.bottom - stage.top > stage.height - h - 16 ? r.top - stage.top - h - 10 : stage.height - h - 8;
    } else if (rest.el.closest(".ah-rail")) {
      x = r.right - stage.left + 8;
      y = r.top - stage.top;
    } else {
      x = r.left - stage.left;
      y = r.bottom - stage.top + 8;
      if (y + h > stage.height - 8) y = r.top - stage.top - h - 8;
    }
    el.style.left = `${Math.max(8, Math.min(x, stage.width - w - 8))}px`;
    el.style.top = `${Math.max(8, Math.min(y, stage.height - h - 8))}px`;
  }, [rest]);
  if (!rest || on) return null;
  const card = cards[rest.id];
  return createPortal(
    <div ref={box} className="em-rest em-own" data-touch={rest.touch || undefined} data-testid="rest-box" role={rest.touch ? "dialog" : "note"} aria-label={card.name}>
      <Surface level="floating" pad="row">
        <b>{card.name}</b>
        <p>{card.lead}</p>
        {rest.row ? (
          <div className="em-rest-row">
            <button type="button" data-testid="rest-others" onClick={() => explainPart(rest.el)}>
              {rest.touch ? <QuestionMark /> : <kbd>?</kbd>} {T.others}
            </button>
            {rest.touch ? <button type="button" className="em-rest-close" data-testid="rest-close" onClick={() => setRest(undefined)}>Sulje</button> : null}
          </div>
        ) : null}
      </Surface>
    </div>,
    document.body,
  );
}

/** The phone's ⋯ in direction 2: its last row explains the others in place. */
function PhoneMenu({ heading, run }: { heading: string; run: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const [told, setTold] = useState(false);
  const keep = useRef(false);
  const rows: [string, string, CardId][] = [
    ["toggle-editor", "Editori", "Y07"],
    ["terminal", "Pääte", "Y08"],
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

/* ---------- 3 Katselemalla ---------- */

function TourPage({ memory, onShow, onClose, onNo }: { memory: Memory; onShow: (key: string, item: Tour) => void; onClose: () => void; onNo: () => void }) {
  return (
    <div className="em-page" data-testid="tour-page">
      <PlaceHeader title={T.tour} onClose={onClose}><p className="em-lead">{T.tourLead}</p></PlaceHeader>
      {TOUR.map((group, g) => (
        <section key={group.title} aria-label={group.title}>
          <h2>{group.title}</h2>
          <ul className="em-tour">
            {group.items.map((item, i) => (
              <li key={item.wish}>
                <button type="button" data-testid={`tour-${g}-${i}`} onClick={() => onShow(`${g}-${i}`, item)}>
                  <span><b>{item.wish}</b><small>{item.text}</small></span>
                  <em>{memory.tour.includes(`${g}-${i}`) ? <><Icon name="check" /> {T.seen}</> : "Näytä"}</em>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <div className="em-tour-foot">
        <ControlButton size="row" variant="secondary" data-testid="tour-all" onPress={start}><QuestionMark /> {T.whole}</ControlButton>
        {memory.tourHome
          ? <ControlButton size="row" variant="quiet" data-testid="tour-no" onPress={onNo}>{T.noThanks}</ControlButton>
          : <p data-testid="tour-gone">{T.gone}</p>}
      </div>
    </div>
  );
}

/* ---------- The product around them ---------- */

function Home({ moment, link, open, say }: { moment: Moment; link: ReactNode; open: (id: string) => void; say: (s: string) => void }) {
  const rows = moment === "first" ? [] : CONVERSATIONS;
  const spaces = moment === "first" ? ["kevatretki"] : ["kevatretki", "kesamokki", "yhdistys"];
  return (
    <div className="em-page">
      <header className="em-home-head">
        <div><h1>Työtilat</h1><p>{moment === "first" ? "1 työtila" : "3 työtilaa · 2 odottaa sinua · 1 käynnissä"}</p></div>
        <ControlButton size="row" variant="primary" onPress={() => say(T.notHere)}>Uusi työtila</ControlButton>
      </header>
      {spaces.map((ws) => (
        <section key={ws} aria-label={ws}>
          <h2 className="em-ws">{ws}</h2>
          <div className="em-cards">
            {rows.filter((c) => c.ws === ws && c.state !== "quiet").map((c) => (
              <Surface key={c.id} level="card"><b>{c.title}</b><p>{c.state === "waiting" ? "Odottaa sinua" : "Työskentelee"}</p><ControlButton size="row" variant="quiet" onPress={() => open(c.id)}>Avaa →</ControlButton></Surface>
            ))}
            {rows.some((c) => c.ws === ws && c.state !== "quiet") ? null : <p className="em-none">Ei avoimia keskusteluja.</p>}
          </div>
        </section>
      ))}
      {link}
    </div>
  );
}

/** The start page scrolls itself to the top; what is above it comes along. */
function Empty({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { root.current?.scrollIntoView({ block: "start" }); }, []);
  return <div ref={root} className="em-empty" data-testid="conversation-empty">{children}</div>;
}

type Said = { id: string; who: "you" | "agent"; text: string; time: string };
const SAID: Said[] = [
  { id: "q1", who: "you", text: ASK, time: "10.02" },
  { id: "a1", who: "agent", text: REPLY, time: "10.04" },
  { id: "q2", who: "you", text: ASK_2, time: "10.06" },
  { id: "a2", who: "agent", text: REPLY_2, time: "10.07" },
];

function Product({ v, moment }: { v: number; moment: Moment }) {
  const status = useText(statusText);
  const { on } = useExplainState();
  const [view, setView] = useState<View>("talk");
  const [current, setCurrent] = useState("retki");
  const [memory, setMemory] = useState(() => remembered(moment));
  const [said, setSaid] = useState<Said[]>(moment === "first" ? [] : SAID);
  const [draft, setDraft] = useState("");
  const [toast, setToast] = useState<string>();
  const [collapsed, setCollapsed] = useState(false);
  const [quietFolded, setQuietFolded] = useState(false);
  const [details, setDetails] = useState(false);
  const [phone] = useState(isPhone);
  const say = useCallback((text: string) => setToast(text), []);
  const back = useRef(false);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(undefined), 2600);
    return () => clearTimeout(timer);
  }, [toast]);
  useEffect(() => () => stop(), []);

  useEffect(() => {
    if (on) setMemory((m) => ({ ...m, uses: m.uses + 1 }));
    // Leaving an explanation opened from the page leads back to the page.
    else if (back.current) { back.current = false; closeDrawer(); setView("tour"); }
  }, [on]);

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
      back.current = false;
      if (href === "/workspaces") setView("home");
      else if (href.startsWith("/c/")) { setCurrent(href.slice(3)); setView("talk"); }
      else if (/^https?:/.test(href)) return;
      else say(T.notHere);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [say]);

  const act = (id: string) => {
    if (id === "details") setDetails((d) => !d);
    else if (id === "workspace") setView("home");
    else if (id === "rename") say("Keskustelun nimi muuttuisi kentäksi.");
    else say(id === "archive" ? "Keskustelu siirtyisi arkistoon." : id === "terminal" ? "Pääte avautuisi keskustelun alle." : "Editori avautuisi keskustelun viereen.");
  };
  const showTour = (key: string, item: Tour) => {
    setMemory((m) => {
      const tour = [...new Set([...m.tour, key])];
      return { ...m, tour, tourHome: m.tourHome && tour.length < TOUR.flatMap((g) => g.items).length };
    });
    setView("talk");
    const seek = (tries: number) => {
      const visible = (sel: string) => [...document.querySelectorAll<HTMLElement>(sel)].find((n) => n.offsetWidth > 2);
      if (phone && item.where === "rail" && !document.querySelector(".ah-mobile-open")) document.querySelector<HTMLElement>('[data-testid="navigation-open"]')?.click();
      if (phone && item.menu && !document.querySelector(".ah-header-menu")) press(document.querySelector('[data-testid="conversation-menu"]'));
      const el = visible(phone && item.menu ? item.menu : item.sel);
      if (el) { el.scrollIntoView({ block: "nearest" }); setTimeout(() => { back.current = el.isConnected; explainPart(el); }, phone ? 320 : 60); }
      else if (tries) setTimeout(() => seek(tries - 1), 120);
    };
    frames(2, () => seek(12));
  };

  const words = v === 0 && memory.uses < 3;
  const chosen = CONVERSATIONS.find((c) => c.id === current) ?? CONVERSATIONS[0];
  const talkTitle = moment === "first" ? "Uusi keskustelu" : chosen.title;
  const lines = moment === "first" || chosen.id === "retki" ? said : said.slice(0, 0).concat({ id: "x", who: "agent", text: "Tämän keskustelun sisältö ei ole mukana prototyypissä.", time: "9.40" });
  const tourLink = (
    <button type="button" className="em-tour-link" data-testid="tour-link" onClick={() => setView("tour")}>
      <span>{T.tourLink}</span><span aria-hidden="true">→</span>
    </button>
  );

  const row = (c: (typeof CONVERSATIONS)[number]): AgentNavModel => ({
    agentId: c.id, href: `/c/${c.id}`, title: c.title, workspaceId: c.ws, workspaceName: c.ws, detail: c.ws, controlLabel: "",
    activity: c.state === "working" ? "working" : c.state === "waiting" ? "waiting" : "idle",
    activityLabel: c.state === "working" ? "Työskentelee" : c.state === "waiting" ? "Odottaa sinua" : "Hiljainen",
    changedAt: Date.now() - c.age * 60_000, selected: view === "talk" && c.id === current,
  }) as unknown as AgentNavModel;
  const rows = moment === "first"
    ? [{ ...row(CONVERSATIONS[0]), title: "Uusi keskustelu" }]
    : CONVERSATIONS.map(row);
  const of = (s: string) => rows.filter((r) => CONVERSATIONS.find((c) => c.id === r.agentId)?.state === s);
  const spaces = moment === "first" ? ["kevatretki"] : ["kesamokki", "kevatretki", "yhdistys"];

  const shelf = (
    <Shelf
      phone={phone}
      tour={v === 2}
      onAction={(id) => {
        if (id === "explain") start();
        else if (id === "tour") { closeDrawer(); setView("tour"); }
        else say(T.notHere);
      }}
    />
  );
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
      sessionActions={v === 0 ? <div className="em-foot">{shelf}<WhatButton words={words && !collapsed} /></div> : shelf}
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

  const hint = v === 1 && memory.uses === 0 ? <p className="em-hint" data-testid="rest-hint">{phone ? T.pressHint : T.restHint}</p> : null;
  const send = (text?: unknown) => {
    const words = (typeof text === "string" ? text : draft).trim();
    if (!words) return;
    setSaid((x) => [...x, { id: `n${x.length}`, who: "you", text: words, time: "10.12" }]);
    setDraft("");
  };
  const talk = (
    <ConversationFrame>
      <AgentHeader
        title={talkTitle}
        workspaceLabel={moment === "first" ? "kevatretki" : chosen.ws}
        workspaceHref="/workspaces/kevatretki"
        activityLabel="Odottaa sinua"
        activityKind="neutral"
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
            <ControlButton data-testid="toggle-terminal" size="row" variant="quiet" className="ah-topbar-icon ah-terminal-toggle" aria-label="Pääte" title="Pääte" onPress={() => act("terminal")}><Icon name="terminal" /></ControlButton>
            {phone && v === 0 ? <WhatButton words={false} /> : null}
            {phone && v === 1 ? <PhoneMenu heading={talkTitle} run={act} /> : null}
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
                ? <UserMessage sourceText={s.text} onCopy={noop} time={s.time}><Markdown text={s.text} /></UserMessage>
                : <AssistantMessage streamState="complete" time={s.time} onCopy={noop}><Markdown text={s.text} /></AssistantMessage>,
            }))}
          />
        ) : (
          <Empty>
            {hint}
            {v === 2 && memory.tourHome ? tourLink : null}
            <StartHere page={START as never} state="ready" onRetry={noop} onGoal={(goal) => setDraft(goal.prompt)} />
          </Empty>
        )}
      </ConversationStream>
      <div className="ah-composer-stack"><div className="ah-composer-hold">
        <Composer value={draft} onChange={setDraft} activity="idle" selectedWorkingMode="steer" onModeChange={noop} onSendNow={send} onSteer={send} onFollowUp={send} onInterrupt={noop} sources={SOURCES} csrf="proto" speech={SPEECH as never} modelPicker={<ModelChip compact model={MODEL} thinking="medium" />} />
      </div></div>
    </ConversationFrame>
  );

  return (
    <MemoryRouter initialEntries={["/c/retki"]}>
      <StatusBellProvider items={[]}>
        <div className="em-product" data-direction={v + 1} data-view={view}>
          <AppShell
            modeBar={<ExplainMode />}
            mobileTitle={view === "home" ? "Etusivu" : view === "tour" ? T.tour : talkTitle}
            bell={phone && v === 0 && view !== "talk" ? <WhatButton words={false} /> : undefined}
            navigationBadge={moment === "first" ? 0 : 2}
            rail={rail}
            main={
              view === "home" ? <Home moment={moment} say={say} open={(id) => { setCurrent(id); setView("talk"); }} link={v === 2 && memory.tourHome ? tourLink : null} />
              : view === "tour" ? <TourPage memory={memory} onShow={showTour} onClose={() => setView("talk")} onNo={() => setMemory((m) => ({ ...m, tourHome: false }))} />
              : talk
            }
          />
          {v === 1 ? <Resting memory={memory} remember={setMemory} /> : null}
          {toast ? <div className="em-toast em-own" role="status">{toast}</div> : null}
        </div>
      </StatusBellProvider>
    </MemoryRouter>
  );
}
/** Presses a production control that listens to presses, not clicks. */
function press(el: Element | null) {
  if (!(el instanceof HTMLElement)) return;
  el.click();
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
  const touch = phone || !canChoose;
  const button = (id: string, label: string, pressed: boolean, run: () => void) => <button key={id} id={id} type="button" aria-pressed={pressed} onClick={run}>{label}</button>;
  return (
    <>
      <div className="lab" ref={bar} role="group" aria-label="Kokeilu">
        <p className="lab-line"><b>{NAMES[v]}.</b> {LINES[v]}</p>
        <div className="lab-row">
          {MOMENTS.map((m) => button(`m-${m.id}`, m.label, moment === m.id, () => set({ moment: m.id })))}
          {canChoose ? <><i />{button("d-desk", "Tietokone", !phone, () => set({ phone: false }))}{button("d-phone", "Puhelin", phone, () => set({ phone: true }))}</> : null}
          <i />
          {THEMES.map(([t, l]) => button(`t-${t}`, l, theme === t, () => { document.documentElement.dataset.theme = t; setTheme(t); }))}
          <button id="reset" type="button" onClick={reset}>Alusta</button>
        </div>
        <p className="lab-try"><b>Kokeile:</b> {TRY[v][moment][touch ? 1 : 0]}</p>
        {phone && canChoose ? null : <p className="lab-quiet">{QUIET[v]}</p>}
      </div>
      {phone && canChoose ? (
        <aside className="lab-side"><h2>{NAMES[v]} puhelimessa</h2><p>{LINES[v]}</p><p>{QUIET[v]}</p><p className="lab-faint">Hiiren painallus on tässä sormen napautus.</p></aside>
      ) : null}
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
let shown = 0;
function draw(v: number) {
  shown = v;
  revision++;
  setPhone(choice.phone && wide());
  const set = (next: Partial<typeof choice>) => { choice = { ...choice, ...next }; draw(shown); };
  flushSync(() => labRoot.render(<Lab v={v} moment={choice.moment} phone={choice.phone} set={set} reset={() => draw(shown)} />));
  flushSync(() => productRoot.render(<Product key={revision} v={v} moment={choice.moment} />));
}
window.addEventListener("resize", () => { if (choice.phone && !wide()) { choice = { ...choice, phone: false }; draw(shown); } });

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
