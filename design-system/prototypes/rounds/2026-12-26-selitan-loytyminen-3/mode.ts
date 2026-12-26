import { flushSync } from "react-dom";
import { hideState, start, stop } from "../../../../web/src/components/explainModeState";
import { type CardId, parts } from "../../../../web/src/components/explainParts";
import { explainModeText } from "../../../../web/src/text/explainMode";
import { isTouch } from "../2026-12-25-selitan-loytyminen-2/stage";
import { fasten, getHeld, release } from "./held-state";
import { T } from "./text";

// Production's Explain mode, entered at one control. `lock` is direction 3:
// its card stays while the pointer moves, and a press asks instead of acting.

const root = document.documentElement;
const bar = explainModeText.fi.bar as { hint: string };
const HINT = bar.hint;
const foot = explainModeText.fi.card as { clickHint: (what: string) => string; clickOpens: string };
const FOOT = { clickHint: foot.clickHint, clickOpens: foot.clickOpens };
const HOLD = 32;
let pointer = { x: -1, y: -1 };
let hold: { x: number; y: number } | undefined;
let locked: HTMLElement | undefined;
let back: HTMLElement | undefined;

/** Points the mode at one place, as the person's own pointer or tap would. */
function pointAt(el: Element, at?: { x: number; y: number }) {
  const box = el.getBoundingClientRect();
  const to = { bubbles: true, cancelable: true, clientX: at?.x ?? box.left + box.width / 2, clientY: at?.y ?? box.top + box.height / 2 };
  if (isTouch()) for (const type of ["pointerdown", "pointerup", "pointercancel"]) root.dispatchEvent(new PointerEvent(type, { ...to, pointerType: "touch" }));
  else window.dispatchEvent(new PointerEvent("pointermove", { ...to, pointerType: "mouse" }));
}

export function stepInto(el?: HTMLElement, lock = false, row?: string, after?: () => void) {
  const was = document.activeElement;
  back = was instanceof HTMLElement && was !== document.body && document.body.contains(was) && !was.closest(".ex-own") ? was : undefined;
  const moving = root.hasAttribute("data-explain-mode");
  root.toggleAttribute("data-ex-locked", lock);
  bar.hint = lock ? T.lockHint : HINT;
  Object.assign(foot, lock ? { clickHint: T.lockAgain, clickOpens: T.lockOpens } : FOOT);
  if (!moving) root.setAttribute("data-ex-entering", "");
  const id = el && idOf(el);
  if (lock && el && id) { locked = el; fasten("lock", [{ id, el, row }], { after }); }
  const landed = () => { window.dispatchEvent(new Event("ex-landed")); setTimeout(() => root.removeAttribute("data-ex-entering"), 260); };
  start();
  if (!el?.isConnected) return landed();
  hideState();
  hold = pointer;
  const ask = (tries: number) => {
    if (!el.isConnected || !tries || (document.querySelector(".ah-explain-card:not(.ah-explain-state)") && (!moving || tries < 19))) return landed();
    // The bar takes its height from the page: the control stays in sight.
    el.scrollIntoView({ block: "nearest" });
    pointAt(el);
    setTimeout(() => ask(tries - 1), 60);
  };
  setTimeout(() => ask(20), 40);
}
function idOf(el: Element): CardId | undefined {
  return (Object.entries(parts) as [CardId, { sel: string }][]).find(([, p]) => el.matches(p.sel))?.[0];
}
/** The mode has ended: the caret is where it was. */
export function left() {
  locked = undefined;
  hold = undefined;
  root.removeAttribute("data-ex-locked");
  drawAim();
  const to = back;
  back = undefined;
  if (to?.isConnected && (document.activeElement === document.body || !document.activeElement)) to.focus({ preventScroll: true });
}
/** Ends the mode before the press or key that ended it reaches the page. */
function endFirst(reason: "write" | "press") {
  release(reason);
  flushSync(stop);
}

/* ---------- Locked ---------- */

const OWN = ".ah-explain-ui, .ah-explain-bar, .ex-own, .ex-place";
const inLock = () => root.hasAttribute("data-ex-locked") && root.hasAttribute("data-explain-mode");
/** The smallest part with a card at the point. */
function partAt(x: number, y: number): { id: CardId; el: HTMLElement } | undefined {
  const top = document.elementsFromPoint(x, y).find((n) => !n.closest(".ah-explain-layer"));
  if (!top || top.closest(OWN)) return;
  let best: { id: CardId; el: HTMLElement; area: number } | undefined;
  for (let n: Element | null = top; n && n !== document.body; n = n.parentElement) {
    const id = n instanceof HTMLElement ? idOf(n) : undefined;
    if (!id) continue;
    const r = n.getBoundingClientRect();
    if (!best || r.width * r.height < best.area) best = { id, el: n as HTMLElement, area: r.width * r.height };
  }
  return best;
}
/** What a press would explain, drawn quietly under the pointer. */
let aim: HTMLElement | undefined;
function drawAim(el?: HTMLElement) {
  const show = el && el !== locked ? el : undefined;
  if (!show) { aim?.remove(); aim = undefined; root.removeAttribute("data-ex-asks"); return; }
  if (!aim) { aim = document.createElement("i"); aim.className = "ex-aim ex-own"; document.body.append(aim); }
  root.setAttribute("data-ex-asks", "");
  const r = show.getBoundingClientRect();
  const s = document.body.getBoundingClientRect();
  Object.assign(aim.style, { left: `${r.left - s.left - 4}px`, top: `${r.top - s.top - 4}px`, width: `${r.width}px`, height: `${r.height}px` });
}

window.addEventListener("pointermove", (e) => {
  if (!e.isTrusted) return;
  pointer = { x: e.clientX, y: e.clientY };
  if (inLock()) {
    if (e.pointerType === "touch") return;
    // The card belongs to its control: the pointer only shows what it could ask.
    e.stopImmediatePropagation();
    const over = e.target instanceof Element && document.body.contains(e.target) && !e.target.closest(OWN);
    drawAim(over ? partAt(e.clientX, e.clientY)?.el : undefined);
    return;
  }
  if (!hold) return;
  if (root.hasAttribute("data-explain-mode") && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) < HOLD) e.stopImmediatePropagation();
  else if (!root.hasAttribute("data-ex-entering")) hold = undefined;
}, true);

let asking = false;
window.addEventListener("pointerdown", (e) => {
  asking = false;
  if (!e.isTrusted || !inLock() || !(e.target instanceof Element) || !document.body.contains(e.target)) return;
  if (e.target.closest(OWN)) return;
  if (e.target.closest("textarea, input")) return endFirst("write");
  if (e.pointerType === "touch") {
    // Production's own rule on a phone: the first tap explains.
    const part = partAt(e.clientX, e.clientY);
    if (part && part.el === locked) endFirst("press");
    else if (part) relock(part);
    return;
  }
  const part = partAt(e.clientX, e.clientY);
  // The same control again: it has been found, and the press is its own.
  if (part && part.el === locked) return endFirst("press");
  asking = true;
  e.preventDefault();
  e.stopImmediatePropagation();
  if (part) { relock(part); drawAim(); pointAt(part.el, { x: e.clientX, y: e.clientY }); }
}, true);
function relock(part: { id: CardId; el: HTMLElement }) {
  locked = part.el;
  if (getHeld()) fasten("lock", [part]);
}
for (const type of ["mousedown", "pointerup", "mouseup", "click"]) window.addEventListener(type, (e) => {
  if (!asking) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  if (type === "click") asking = false;
}, true);
window.addEventListener("keydown", (e) => {
  if (!inLock() || !e.isTrusted || e.isComposing) return;
  // The mode keeps messages from being sent, so writing on ends it.
  const field = document.activeElement?.matches('[data-testid="message-input"]');
  if (field && (e.key.length === 1 || ["Enter", "Backspace", "Delete"].includes(e.key))) endFirst("write");
  else if (e.key === "Escape") { release("esc"); }
}, true);
