import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { hideState, start, stop, useExplainState } from "../../../../web/src/components/explainModeState";
import { type CardId, parts } from "../../../../web/src/components/explainParts";
import { Surface } from "../../../../web/src/components/Surface";
import { explainModeText } from "../../../../web/src/text/explainMode";
import { HASTY, HASTY_MAX, hush, type Memory, READ, ROW_USES } from "./memory";
import { isTouch } from "./stage";
import { T } from "./text";
import { AIM, HOT, LABELLED, NAME_LEAVE, NAME_WARM, NEVER, STILL, type Times } from "./times";

export const cards = explainModeText.fi.cards as Record<CardId, { name: string; lead: string; grey?: string }>;
const root = document.documentElement;

const CONTROL = 'button, a, [role="button"], [role="menuitem"]';
/** The control under `el` that production has a card for. A text field has
 * none here: the pointer rests on it all day. */
export function partOf(el: EventTarget | null): { id: CardId; el: HTMLElement } | undefined {
  if (!(el instanceof Element) || el.closest(".ex-own, .ah-explain-ui, .ah-explain-bar")) return;
  const control = el.closest<HTMLElement>(CONTROL);
  if (!control || !document.body.contains(control)) return;
  for (let n: HTMLElement | null = control; n && n !== document.body; n = n.parentElement) {
    if (n !== control && n.offsetWidth * n.offsetHeight > 30_000) return;
    for (const [id, part] of Object.entries(parts) as [CardId, { sel: string }][]) if (n.matches(part.sel)) return { id, el: control };
  }
}
const isTyping = (el: Element | null) => el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && !["range", "checkbox", "radio"].includes(el.type)) || (el instanceof HTMLElement && el.isContentEditable);
/** The control already says its name on the screen. */
const saysName = (el: HTMLElement) => (el.innerText ?? "").replace(/[\d\s]/g, "").length > 2 && el.offsetWidth > 60;
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- The step into Explain mode ---------- */

let pointer = { x: -1, y: -1 };
let hold: { x: number; y: number } | undefined;
let back: HTMLElement | undefined;
const HOLD = 32;

/** Points the mode at one element, as the person's own pointer or tap would. */
function pointAt(el: Element) {
  const box = el.getBoundingClientRect();
  const at = { bubbles: true, cancelable: true, clientX: box.left + box.width / 2, clientY: box.top + box.height / 2 };
  if (isTouch()) for (const type of ["pointerdown", "pointerup", "pointercancel"]) root.dispatchEvent(new PointerEvent(type, { ...at, pointerType: "touch" }));
  else window.dispatchEvent(new PointerEvent("pointermove", { ...at, pointerType: "mouse" }));
}

/** Explain mode opens at the part one was looking at: the part's own card is
 * the first thing drawn, and the box that led here stays until it is. */
export function stepInto(el?: Element) {
  const was = document.activeElement;
  back = was instanceof HTMLElement && was !== document.body && document.body.contains(was) && !was.closest(".ex-own") ? was : undefined;
  root.setAttribute("data-ex-entering", "");
  const landed = () => { window.dispatchEvent(new Event("ex-landed")); setTimeout(() => root.removeAttribute("data-ex-entering"), 260); };
  start();
  if (!el?.isConnected) return landed();
  hideState();
  hold = pointer;
  const ask = (tries: number) => {
    if (document.querySelector(".ah-explain-card:not(.ah-explain-state)") || !tries || !el.isConnected) return landed();
    pointAt(el);
    setTimeout(() => ask(tries - 1), 60);
  };
  setTimeout(() => ask(20), 40);
}

// The mode moves the pointed part with every movement. The pointer is on the
// box when one steps in, so the first small movement must not lose the part.
window.addEventListener("pointermove", (e) => {
  if (!e.isTrusted) return;
  pointer = { x: e.clientX, y: e.clientY };
  if (!hold) return;
  if (root.hasAttribute("data-explain-mode") && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) < HOLD) e.stopImmediatePropagation();
  else if (!root.hasAttribute("data-ex-entering")) hold = undefined;
}, true);

/* ---------- The box ---------- */

type Box = { id: CardId; el: HTMLElement; told: boolean; asked: boolean; warm: boolean; touch: boolean; held: boolean; bare: boolean; focus: boolean; at: number };
export type Heard = { name?: string; named?: number; told?: number; why?: string; names: number; tells: number };

export function Wonder({ dir, times, memory, remember, hear }: { dir: number; times: Times; memory: Memory; remember: (f: (m: Memory) => Memory) => void; hear: (f: (h: Heard) => Heard) => void }) {
  const { on } = useExplainState();
  const [box, setBox] = useState<Box>();
  const frame = useRef<HTMLDivElement>(null);
  const live = useRef({ dir, times, memory, on });
  live.current = { dir, times, memory, on };
  const now = useRef<Box | undefined>(undefined);
  const put = useCallback((b?: Box) => { now.current = b; setBox(b); }, []);
  const api = useRef<{ ask: () => void; close: (hard?: boolean) => void }>({ ask: () => {}, close: () => {} });

  useEffect(() => {
    let over: HTMLElement | undefined;
    let silent: HTMLElement | undefined;
    let cand: HTMLElement | undefined;
    let entered = 0;
    let moved = 0;
    let last = { x: -1, y: -1 };
    let nameUntil = 0;
    let hotUntil = 0;
    let nameT = 0;
    let tellT = 0;
    let leaveT = 0;
    let candT = 0;
    const clock = () => performance.now();
    const quietTimers = () => { clearTimeout(nameT); clearTimeout(tellT); clearTimeout(candT); cand = undefined; };
    const stay = () => { clearTimeout(leaveT); leaveT = 0; };
    const hot = () => live.current.dir === 2 && (!!now.current?.told || clock() < hotUntil);

    const close = (hard = false) => {
      stay();
      const b = now.current;
      if (!b) return;
      const t = clock();
      nameUntil = hard ? 0 : t + NAME_WARM;
      hotUntil = !hard && b.told && live.current.dir === 2 ? t + live.current.times.warm : 0;
      if (b.told && !b.asked && !b.warm) {
        const read = t - b.at;
        remember((m) => {
          const hasty = read < HASTY ? m.hasty + 1 : 0;
          return { ...m, hasty, silent: m.silent || hasty >= HASTY_MAX, seen: read >= READ ? { ...m.seen, [b.id]: (m.seen[b.id] ?? 0) + 1 } : m.seen };
        });
      }
      put(undefined);
    };
    const leaveIn = (ms: number) => { stay(); if (now.current) leaveT = window.setTimeout(() => close(), ms); };

    const name = (part: { id: CardId; el: HTMLElement }, more: Partial<Box> = {}) => {
      if (!part.el.isConnected || live.current.on) return;
      if (now.current) close();
      put({ ...part, told: false, asked: false, warm: false, touch: false, held: false, bare: saysName(part.el), focus: false, at: clock(), ...more });
      const ms = Math.round(clock() - entered);
      hear((h) => ({ ...h, name: cards[part.id].name, named: ms, told: undefined, why: hush(live.current.memory, part.id), names: h.names + 1 }));
    };
    const tell = (part: { id: CardId; el: HTMLElement }, more: Partial<Box> = {}) => {
      if (!part.el.isConnected || live.current.on) return;
      const same = now.current?.el === part.el;
      if (now.current && !same) close();
      stay();
      put({ ...part, touch: false, held: false, bare: false, focus: false, asked: false, warm: false, ...(same ? now.current : {}), told: true, at: clock(), ...more });
      const ms = Math.round(clock() - entered);
      hear((h) => ({ ...h, name: cards[part.id].name, named: same ? h.named : undefined, told: ms, why: undefined, tells: h.tells + (more.asked ? 0 : 1) }));
    };
    api.current = {
      close,
      ask: () => { const b = now.current; if (b) { entered = clock(); tell(b, { asked: true }); } },
    };

    const enter = (part: { id: CardId; el: HTMLElement }, focus = false) => {
      quietTimers();
      over = part.el;
      if (part.el === silent) return;
      silent = undefined;
      entered = clock();
      const { dir: d, times: t, memory: m } = live.current;
      if (now.current) {
        if (now.current.el === part.el) { stay(); if (now.current.told) return; }
        else leaveIn(NAME_LEAVE);
      }
      if (hot()) { tellT = window.setTimeout(() => tell(part, { warm: true, focus }), focus ? 0 : HOT); return; }
      const bare = saysName(part.el);
      const soon = focus || !!now.current || clock() < nameUntil;
      if (now.current?.el !== part.el) {
        if (d === 1) nameT = window.setTimeout(() => name(part, { focus }), bare ? Math.max(LABELLED, t.name) : soon ? 0 : t.name);
        else if (!bare) nameT = window.setTimeout(() => name(part, { focus }), soon ? 0 : t.name);
      }
      const why = hush(m, part.id);
      if (why && bare) hear((h) => ({ ...h, name: cards[part.id].name, named: undefined, told: undefined, why }));
      if (t.tell >= NEVER || why) return;
      const arm = (ms: number) => {
        tellT = window.setTimeout(() => {
          const still = clock() - moved;
          if (!focus && still < STILL) arm(STILL - still + 1);
          else tell(part, { focus });
        }, ms);
      };
      arm(t.tell);
    };
    const leave = () => {
      quietTimers();
      over = undefined;
      silent = undefined;
      if (now.current && !now.current.touch && !leaveT) leaveIn(now.current.told || live.current.dir === 1 ? live.current.times.leave : NAME_LEAVE);
    };

    const away = (x: number, y: number) => {
      const r = frame.current?.getBoundingClientRect();
      return r ? Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom)) : Infinity;
    };
    const inBox = (t: EventTarget | null) => t instanceof Node && !!frame.current?.contains(t);

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return onSlide(e);
      const from = last;
      if (e.clientX === from.x && e.clientY === from.y) return;
      last = { x: e.clientX, y: e.clientY };
      moved = clock();
      if (live.current.on) return;
      const b = now.current;
      if (b?.touch) return;
      if (inBox(e.target)) { stay(); quietTimers(); return; }
      const part = partOf(e.target);
      // The page's own help keeps its place where there is no card.
      root.toggleAttribute("data-ex-part", !!part);
      if (part && part.el === over) { if (cand) { clearTimeout(candT); cand = undefined; } if (part.el === b?.el) stay(); return; }
      // On the way to the box nothing closes and nothing in between answers.
      const worth = b && (b.told || live.current.dir === 1);
      if (worth && away(last.x, last.y) < away(from.x, from.y) - 0.4) {
        leaveIn(Math.max(AIM, live.current.times.leave));
        clearTimeout(candT);
        cand = part?.el;
        if (part) candT = window.setTimeout(() => { cand = undefined; enter(part); }, AIM);
        return;
      }
      if (part) enter(part); else if (over || cand) leave();
    };

    // Keyboard focus names at once, as today, and explains like the pointer.
    const onFocus = (e: FocusEvent) => {
      if (live.current.on || isTouch() || inBox(e.target)) return;
      const part = partOf(e.target);
      if (part?.el.matches(":focus-visible")) { root.setAttribute("data-ex-part", ""); enter(part, true); }
      else if (now.current?.focus) { quietTimers(); over = undefined; close(); }
    };

    /* A finger. */
    let pressT = 0;
    let growT = 0;
    let pressed = false;
    let finger = { x: 0, y: 0 };
    const onDown = (e: PointerEvent) => {
      pressed = false;
      if (inBox(e.target)) { e.stopImmediatePropagation(); return; }
      if (live.current.on) return;
      const part = partOf(e.target);
      quietTimers();
      close(true);
      clearTimeout(pressT); clearTimeout(growT);
      if (e.pointerType !== "touch") {
        // The control does its own thing at once and says no more this time.
        silent = part?.el;
        over = part?.el;
        if (part) remember((m) => ({ ...m, pressed: { ...m.pressed, [part.id]: (m.pressed[part.id] ?? 0) + 1 } }));
        return;
      }
      // A link's long press belongs to the phone (open in a new tab, share).
      if (!part || part.el.closest("a[href]")) return;
      finger = { x: e.clientX, y: e.clientY };
      entered = clock();
      const { dir: d, times: t } = live.current;
      const touch = { touch: true, held: true, asked: true };
      const take = () => {
        pressed = true;
        // The press asked a question; it does not also press the button.
        part.el.dispatchEvent(new PointerEvent("pointercancel", { bubbles: true, pointerId: e.pointerId, pointerType: "touch" }));
      };
      if (d === 0) {
        pressT = window.setTimeout(() => { take(); name(part, { ...touch, bare: false }); }, t.press);
        growT = window.setTimeout(() => tell(part, touch), t.press + 350);
      } else pressT = window.setTimeout(() => { take(); tell(part, touch); }, t.press);
    };
    const onSlide = (e: PointerEvent) => {
      if (!pressed) { if (Math.hypot(e.clientX - finger.x, e.clientY - finger.y) > 10) clearTimeout(pressT), clearTimeout(growT); return; }
      // Warm under the finger too: sliding on explains the next one.
      if (live.current.dir !== 2 || !now.current?.held) return;
      const part = partOf(document.elementFromPoint(e.clientX, e.clientY));
      if (part && part.el !== now.current.el) { entered = clock(); tell(part, { touch: true, held: true, asked: true }); }
    };
    const onTouchMove = (e: TouchEvent) => { if (pressed && now.current?.held) e.preventDefault(); };
    const lift = () => {
      clearTimeout(pressT); clearTimeout(growT);
      const b = now.current;
      if (b?.held) { entered = clock(); put({ ...b, told: true, held: false }); }
    };
    const swallow = (e: Event) => {
      if (inBox(e.target)) {
        // The box is not the page: a press in it neither moves the focus from
        // a half-written message nor closes an open menu.
        e.stopImmediatePropagation();
        if (e.type === "mousedown") e.preventDefault();
        if (e.type === "click") act((e.target as Element).closest("[data-ex]")?.getAttribute("data-ex"));
        return;
      }
      if (e.type === "pointerup") lift();
      if (!pressed) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.type === "click") pressed = false;
    };
    const act = (what?: string | null) => {
      const b = now.current;
      if (!b || !what) return;
      if (what === "ask") api.current.ask();
      else if (what === "close") close(true);
      else stepInto(b.el);
    };
    const onCancel = (e: PointerEvent) => { if (e.isTrusted) { lift(); pressed = false; } };
    const onContext = (e: Event) => { const part = partOf(e.target); if (isTouch() && part && !part.el.closest("a[href]")) e.preventDefault(); };

    const onKey = (e: KeyboardEvent) => {
      const typing = isTyping(document.activeElement);
      if (e.key === "?" && !typing && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        if (live.current.on) return stop();
        const b = now.current;
        if (b && !b.told) return api.current.ask();
        const at = b?.el ?? over;
        quietTimers();
        stepInto(at?.isConnected ? at : undefined);
        return;
      }
      if (live.current.on || ["Shift", "Control", "Alt", "Meta", "AltGraph", "Tab", "CapsLock"].includes(e.key)) return;
      // Esc closes the box and still reaches the page; typing means one has
      // moved on. The part stays quiet until the pointer comes back to it.
      if (e.key !== "Escape" && !typing) return;
      quietTimers();
      silent = over ?? now.current?.el;
      close(true);
    };
    const onScroll = (e: Event) => {
      const at = now.current?.el ?? over;
      if (!at || !(e.target instanceof Node) || !e.target.contains(at)) return;
      quietTimers();
      over = undefined;
      close(true);
    };
    const out = () => { if (!live.current.on) leave(); };
    const landed = () => { quietTimers(); stay(); over = undefined; put(undefined); };

    const ends = ["pointerup", "mousedown", "mouseup", "click"];
    window.addEventListener("pointermove", onMove, true);
    window.addEventListener("focusin", onFocus);
    window.addEventListener("pointerdown", onDown, true);
    for (const type of ends) window.addEventListener(type, swallow, true);
    window.addEventListener("pointercancel", onCancel, true);
    window.addEventListener("touchmove", onTouchMove, { capture: true, passive: false });
    window.addEventListener("contextmenu", onContext, true);
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("ex-landed", landed);
    root.addEventListener("pointerleave", out);
    // What the box spoke of may go away under it, as a menu that closes.
    const gone = new MutationObserver(() => { const b = now.current; if (b && (!b.el.isConnected || !b.el.offsetWidth)) { over = undefined; quietTimers(); close(true); } });
    gone.observe(document.body, { childList: true, subtree: true });
    return () => {
      quietTimers(); stay(); clearTimeout(pressT); clearTimeout(growT);
      gone.disconnect();
      window.removeEventListener("pointermove", onMove, true);
      window.removeEventListener("focusin", onFocus);
      window.removeEventListener("pointerdown", onDown, true);
      for (const type of ends) window.removeEventListener(type, swallow, true);
      window.removeEventListener("pointercancel", onCancel, true);
      window.removeEventListener("touchmove", onTouchMove, true);
      window.removeEventListener("contextmenu", onContext, true);
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("ex-landed", landed);
      root.removeEventListener("pointerleave", out);
      root.removeAttribute("data-ex-part");
    };
  }, [put, remember, hear]);

  // Out of the mode: the focus is where it was, the caret in the message.
  const wasOn = useRef(false);
  useEffect(() => {
    if (wasOn.current && !on) {
      const to = back;
      back = undefined;
      hold = undefined;
      if (to?.isConnected && (document.activeElement === document.body || !document.activeElement)) to.focus({ preventScroll: true });
    }
    wasOn.current = on;
  }, [on]);

  // The box is placed once and grows around the name, which stays where it
  // was: where the box has no room to the right it opens to the left and the
  // name keeps its own place in it. Only a box that opens upward moves it.
  const place = useRef({ x: 0, y: 0 });
  const before = useRef<{ el: HTMLElement; r: { left: number; top: number; width: number; height: number }; name: { x: number; y: number } } | undefined>(undefined);
  useLayoutEffect(() => {
    const el = frame.current;
    if (!box || !el) { before.current = undefined; return; }
    const word = el.querySelector<HTMLElement>(".ex-head");
    if (!word) return;
    for (const a of [...el.getAnimations(), ...word.getAnimations()]) a.cancel();
    word.style.marginLeft = "";
    const stage = document.body.getBoundingClientRect();
    const r = box.el.getBoundingClientRect();
    place.current = { x: r.left, y: r.top };
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const was = before.current?.el === box.el ? before.current : undefined;
    const old = was?.r;
    let left: number;
    let top: number;
    if (!box.touch && box.el.closest(".ah-rail, [role=menu]")) {
      left = r.right - stage.left + 8;
      top = old?.top ?? r.top - stage.top + Math.min(0, (r.height - 34) / 2);
      if (left + w > stage.width - 8) left = r.left - stage.left - w - 8;
    } else {
      // The name sits under the middle of the control; the explanation
      // starts from the same corner.
      left = old?.left ?? r.left - stage.left + (r.width - (box.told ? Math.min(w, 120) : w)) / 2;
      top = r.bottom - stage.top + 8;
      const above = r.top - stage.top - h - (box.touch ? 14 : 8);
      if ((box.touch && above > 8) || top + h > stage.height - 8) top = above;
    }
    left = Math.max(8, Math.min(left, stage.width - w - 8));
    top = Math.max(8, Math.min(top, stage.height - h - 8));
    el.style.left = `${left}px`;
    el.style.top = `${top}px`;
    const r2 = { left, top, width: w, height: h };
    const x = left + word.offsetLeft;
    const y = top + word.offsetTop;
    const wide = word.querySelector("b")?.offsetWidth ?? 0;
    const aside = was ? Math.max(0, Math.min(was.name.x - x, w - 2 * word.offsetLeft - wide)) : 0;
    word.style.marginLeft = `${aside}px`;
    before.current = { el: box.el, r: r2, name: { x: x + aside, y } };
    const duration = live.current.times.grow;
    if (!was || !old || reduced() || !duration || (old.width === w && old.height === h)) return;
    const timing = { duration, easing: "cubic-bezier(.2, .7, .3, 1)" };
    el.animate([
      { clipPath: `inset(${old.top - top}px ${left + w - old.left - old.width}px ${top + h - old.top - old.height}px ${old.left - left}px round 8px)` },
      { clipPath: "inset(-24px round 8px)" },
    ], timing);
    word.animate([{ transform: `translate(${was.name.x - x - aside}px, ${was.name.y - y}px)` }, { transform: "none" }], timing);
  }, [box]);

  // The mode's bar pushes the page down; the box goes with its control until
  // the mode's own card takes its place.
  useEffect(() => {
    if (!box || !on) return;
    let id = 0;
    const from = place.current;
    const follow = () => {
      const r = box.el.getBoundingClientRect();
      if (frame.current) frame.current.style.translate = `${r.left - from.x}px ${r.top - from.y}px`;
      id = requestAnimationFrame(follow);
    };
    follow();
    return () => cancelAnimationFrame(id);
  }, [box, on]);

  if (!box || (on && !root.hasAttribute("data-ex-entering"))) return null;
  const card = cards[box.id];
  const grey = box.el.matches(":disabled, [aria-disabled=true]") ? card.grey : undefined;
  const typing = isTyping(document.activeElement);
  const row = box.told && !box.held && (box.touch || memory.uses < ROW_USES || box.asked);
  return createPortal(
    <div
      ref={frame}
      className="ex-box ex-own"
      data-testid="wonder-box"
      data-told={box.told || undefined}
      data-warm={box.warm || undefined}
      data-touch={box.touch || undefined}
      data-react-aria-top-layer="true"
      role={box.told ? "note" : "tooltip"}
      aria-label={card.name}
      style={{ "--ex-grow": `${times.grow}ms` } as React.CSSProperties}
    >
      <Surface level="floating" pad="none" size="small" className="ex-surface">
        <div className="ex-in">
          <div className="ex-head">
            {box.bare && !box.told ? null : <b>{card.name}</b>}
            {dir === 1 && !box.told ? <button type="button" tabIndex={-1} data-ex="ask" data-testid="wonder-ask" aria-label={T.askThis}>?</button> : null}
          </div>
          {box.told ? <p>{card.lead}{grey ? ` ${grey}` : ""}</p> : null}
          {row ? (
            <div className="ex-row">
              <button type="button" tabIndex={-1} data-ex="others" data-testid="wonder-others">{T.others}{box.touch || typing ? null : <kbd>?</kbd>}</button>
              {box.touch ? <button type="button" tabIndex={-1} data-ex="close" data-testid="wonder-close">{T.close}</button> : null}
            </div>
          ) : null}
        </div>
      </Surface>
    </div>,
    document.body,
  );
}
