import { useEffect, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useExplainState } from "../../../../web/src/components/explainModeState";
import { Icon } from "../../../../web/src/components/Icon";
import { Surface } from "../../../../web/src/components/Surface";
import { isTouch } from "../2026-12-25-selitan-loytyminen-2/stage";
import { fasten, getHeld, type Mark, release, useTrial } from "./held-state";
import { left as modeLeft, stepInto } from "./mode";
import { T } from "./text";
import { cards, partOf, reduced } from "./wonder";

// The explanation a person asked for in words. It belongs to its control, not
// to the pointer: only what the person does lets it go.

/** The pointer rests this long on what was pointed out: it has been found. */
const FOUND = 300;
const root = document.documentElement;
type R = { left: number; top: number; right: number; bottom: number; width: number; height: number };
/** A box in the product's own coordinates (stage.ts). */
function rect(el: Element): R {
  const r = el.getBoundingClientRect();
  const s = document.body.getBoundingClientRect();
  return { left: r.left - s.left, top: r.top - s.top, right: r.right - s.left, bottom: r.bottom - s.top, width: r.width, height: r.height };
}
const size = () => { const s = document.body.getBoundingClientRect(); return { w: s.width, h: s.height }; };
/** Still in sight: on the page and inside everything that scrolls it. */
function inSight(el: HTMLElement) {
  if (!el.isConnected || !el.offsetWidth) return false;
  const r = el.getBoundingClientRect();
  const mid = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  for (let p: HTMLElement | null = el.parentElement; p; p = p.parentElement) {
    if (p !== document.body && !/(auto|scroll|hidden|clip)/.test(getComputedStyle(p).overflow)) continue;
    const q = p.getBoundingClientRect();
    if (mid.x < q.left || mid.x > q.right || mid.y < q.top || mid.y > q.bottom) return false;
    if (p === document.body) break;
  }
  return true;
}
const openMenu = () => document.querySelector('[role="menu"], [role="listbox"], [role="dialog"]');
const inComposer = (el: Element) => el.closest<HTMLElement>(".ah-composer-stack");

export function Held({ dir }: { dir: number }) {
  const { held } = useTrial();
  const { on } = useExplainState();
  // What lets go, the same for the box and for pointing unless said.
  useEffect(() => {
    const own = (t: EventTarget | null) => t instanceof Element && !!t.closest(".ex-own, .ex-place");
    let foundT = 0;
    let over: Mark | undefined;
    const now = () => { const h = getHeld(); return h && h.kind !== "lock" ? h : undefined; };
    const markOf = (t: EventTarget | null) => now()?.marks.find((m) => t instanceof Node && m.el.contains(t));
    const onKey = (e: KeyboardEvent) => {
      const h = now();
      if (!h || e.isComposing) return;
      if (e.key === "Escape") {
        // A menu that is open takes its own Esc first, except the one that
        // was opened to show the place.
        const menu = openMenu();
        if (menu && !h.marks.some((m) => menu.contains(m.el))) return;
        // Taken here: the page's Esc would stop the agent's work.
        e.preventDefault();
        e.stopImmediatePropagation();
        release("esc");
      } else if (h.kind === "point" && document.activeElement?.matches('[data-testid="message-input"]') && (e.key.length === 1 || e.key === "Backspace")) release("write");
    };
    const onClick = (e: MouseEvent) => {
      const h = now();
      if (!h || !(e.target instanceof Node) || !document.body.contains(e.target) || !e.isTrusted) return;
      const mark = markOf(e.target);
      if (mark) return release("press", h.kind === "point" ? mark : undefined);
      // A phone has no pointer to wander with and no room to leave it open.
      if (isTouch() && !own(e.target)) release("tap");
    };
    const onMove = (e: PointerEvent) => {
      const h = now();
      if (h?.kind !== "point" || e.pointerType === "touch") return;
      const mark = markOf(e.target);
      if (mark === over) return;
      clearTimeout(foundT);
      over = mark;
      if (mark) foundT = window.setTimeout(() => { over = undefined; release("found", mark); }, FOUND);
    };
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("click", onClick, true);
    window.addEventListener("pointermove", onMove, true);
    return () => {
      clearTimeout(foundT);
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("click", onClick, true);
      window.removeEventListener("pointermove", onMove, true);
    };
  }, []);
  const was = useRef(false);
  useEffect(() => {
    if (was.current && !on) { if (getHeld()?.kind === "lock") release("stop"); modeLeft(); }
    was.current = on;
  }, [on]);

  const first = held?.marks[0];
  const said = !first ? "" : held.kind === "pin" ? T.saidPin(cards[first.id].name, cards[first.id].lead) : held.kind === "point" ? T.saidPoint(held.marks.map((m) => cards[m.id].name)) : T.saidLock(cards[first.id].name);
  return createPortal(
    <>
      <div className="ah-visually-hidden ex-own" role="status" data-testid="held-said">{said}</div>
      {held?.kind === "pin" && !on ? <Pin key={held.key} mark={held.marks[0]} from={held.from} dir={dir} /> : null}
      {held?.kind === "point" ? <Point key={held.key} marks={held.marks} /> : null}
    </>,
    document.body,
  );
}

/** Runs before every frame while the control is in sight; lets go when it is not. */
function useFollow(marks: Mark[], draw: () => void) {
  const latest = useRef({ marks, draw });
  latest.current = { marks, draw };
  useLayoutEffect(() => {
    let id = 0;
    const step = () => {
      const { marks: all, draw: run } = latest.current;
      const lost = all.find((m) => !inSight(m.el));
      if (lost) return release(lost.el.isConnected && lost.el.offsetWidth ? "away" : "gone");
      run();
      id = requestAnimationFrame(step);
    };
    step();
    return () => cancelAnimationFrame(id);
  }, []);
}
function putRing(ring: HTMLElement | null, r: R) {
  if (ring) Object.assign(ring.style, { left: `${r.left - 4}px`, top: `${r.top - 4}px`, width: `${r.width + 8}px`, height: `${r.height + 8}px` });
}

/* ---------- 1: the fastened box ---------- */

/** The bar a control sits in. The box goes outside it, so that the control's
 * neighbours stay free to use, and a line ties the two together. */
const barOf = (el: Element) => el.closest<HTMLElement>('[role="menu"]') ?? inComposer(el) ?? el.closest<HTMLElement>(".ah-agent-header, .ah-rail");

function Pin({ mark, from, dir }: { mark: Mark; from?: { left: number; top: number }; dir: number }) {
  const box = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLElement>(null);
  const line = useRef<SVGPathElement>(null);
  const side = useRef<{ dx: number; dy: number; how: "right" | "below" | "above" }>(undefined);
  const touch = isTouch();
  const menu = !!mark.el.closest('[role="menu"]');
  useFollow([mark], () => {
    const el = box.current;
    if (!el) return;
    const r = rect(mark.el);
    const s = size();
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const bar = barOf(mark.el);
    const b = bar ? rect(bar) : r;
    if (!side.current) {
      let how: "right" | "below" | "above" = "below";
      let x = r.left + r.width / 2 - 28;
      let y = r.bottom + 12;
      if (from) { x = from.left; y = from.top; how = y >= r.bottom ? "below" : y + h <= r.top ? "above" : "right"; }
      else if (bar && b.right + w + 16 < s.w && !bar.matches(".ah-agent-header, .ah-composer-stack")) { how = "right"; x = b.right + 14; y = r.top - 4; }
      else if (bar?.matches(".ah-agent-header, .ah-composer-stack, [role=menu]")) y = b.bottom + 12;
      if (how === "below" && y + h > s.h - 8) { how = "above"; y = (bar && !bar.matches(".ah-rail") ? b.top : r.top) - h - 12; }
      x = Math.max(8, Math.min(x, s.w - w - 8));
      y = Math.max(8, Math.min(y, s.h - h - 8));
      side.current = { dx: x - r.left, dy: y - r.top, how };
      el.dataset.side = how;
      if (!reduced()) {
        const inset = how === "right" ? "0 100% 40% 0" : how === "below" ? "0 40% 100% 0" : "100% 40% 0 0";
        el.animate([{ clipPath: `inset(${inset} round 8px)`, opacity: 0 }, { clipPath: "inset(-24px round 8px)", opacity: 1 }], { duration: from ? 0 : 200, easing: "cubic-bezier(.2, .7, .3, 1)" });
      }
    }
    const { dx, dy, how } = side.current;
    const x = Math.max(8, Math.min(r.left + dx, s.w - w - 8));
    const y = Math.max(8, Math.min(r.top + dy, s.h - h - 8));
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    putRing(ring.current, r);
    const cx = Math.max(x + 14, Math.min(r.left + r.width / 2, x + w - 14));
    let d = "";
    // Only in the free gap: a line over the bar's other row would strike it.
    if (how === "below") d = `M${cx} ${Math.min(Math.max(r.bottom + 4, y - 12), y)}V${y}`;
    else if (how === "above") d = `M${cx} ${Math.max(Math.min(r.top - 4, y + h + 12), y + h)}V${y + h}`;
    else if (x - r.right < 20) d = `M${r.right + 4} ${Math.max(y + 12, r.top + r.height / 2)}H${x}`;
    // Under the neighbours, never across them.
    else d = `M${r.left + r.width / 2} ${r.bottom + 4}V${r.bottom + 4}H${x}`;
    // In a menu the ring alone says it.
    line.current?.setAttribute("d", menu ? "" : d);
  });
  // Above the message field the newest words would be under the box: the
  // conversation makes room, as it does when the field grows.
  useLayoutEffect(() => {
    if (!inComposer(mark.el) || !box.current) return;
    root.style.setProperty("--ex-room", `${box.current.offsetHeight + 32}px`);
    window.dispatchEvent(new Event("ex-room"));
    return () => { root.style.removeProperty("--ex-room"); };
  }, [mark.el]);
  // Closed from within by keyboard: the focus goes back to where it was.
  const back = useRef<Element | null>(null);
  useLayoutEffect(() => {
    const el = box.current;
    const enter = (e: FocusEvent) => { if (e.relatedTarget instanceof Element && !el?.contains(e.relatedTarget)) back.current = e.relatedTarget; };
    el?.addEventListener("focusin", enter);
    return () => {
      el?.removeEventListener("focusin", enter);
      const to = back.current;
      if (el?.contains(document.activeElement) && to instanceof HTMLElement && to.isConnected) to.focus({ preventScroll: true });
    };
  }, []);
  const card = cards[mark.id];
  return (
    <div className="ex-pin ex-own" data-menu={menu || undefined} data-touch={touch || undefined} data-react-aria-top-layer="true">
      <i className="ex-ring" ref={ring} data-testid="pin-ring" />
      <svg className="ex-line" aria-hidden="true"><path ref={line} /></svg>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: a press in the box keeps the caret in the message. */}
      <div ref={box} className="ex-box ex-pinned" id="ex-pinned" role="note" aria-label={card.name} data-told data-touch={touch || undefined} data-testid="pin-box" onMouseDown={(e) => e.preventDefault()}>
        <Surface level="floating" pad="none" size="small" className="ex-surface">
          <div className="ex-in">
            <div className="ex-head"><b>{card.name}</b>{touch ? null : <button type="button" className="ex-x" data-testid="pin-close" aria-label={T.closeThis(card.name)} title="Esc" onClick={() => release("close")}><Icon name="cross" /></button>}</div>
            <p>{card.lead}</p>
            <div className="ex-row">
              <button type="button" data-testid="pin-others" onClick={() => { const el = mark.el; release("others"); stepInto(el, dir === 2); }}>{T.others}</button>
              {touch ? <button type="button" data-testid="pin-close" onClick={() => release("close")}>{T.close}</button> : null}
            </div>
          </div>
        </Surface>
      </div>
    </div>
  );
}

/* ---------- 2: pointing ---------- */

const DRAW = 650;
const REST = 1500;
/** Draws the way from the reply's line to its control once more. */
export const retrace = (row: string) => window.dispatchEvent(new CustomEvent("ex-retrace", { detail: row }));

function Point({ marks }: { marks: Mark[] }) {
  return <div className="ex-point ex-own" aria-hidden="true">{marks.map((m, i) => <PointOne key={m.row ?? m.id} mark={m} delay={i * 350} />)}</div>;
}
function PointOne({ mark, delay }: { mark: Mark; delay: number }) {
  const ring = useRef<HTMLElement>(null);
  const path = useRef<SVGPathElement>(null);
  const dot = useRef<SVGCircleElement>(null);
  const began = useRef<number>(undefined);
  began.current ??= performance.now() + delay;
  useEffect(() => {
    const again = (e: Event) => { if ((e as CustomEvent).detail === mark.row && performance.now() - (began.current ?? 0) > DRAW) began.current = performance.now(); };
    window.addEventListener("ex-retrace", again);
    return () => window.removeEventListener("ex-retrace", again);
  }, [mark.row]);
  useFollow([mark], () => {
    const r = rect(mark.el);
    putRing(ring.current, r);
    const p = path.current;
    const c = dot.current;
    const row = mark.row ? document.querySelector<HTMLElement>(`[data-row="${mark.row}"]`) : null;
    if (!p || !c) return;
    const t = performance.now() - (began.current ?? 0);
    // Not across a drawer or a menu that lies over the reply.
    const covered = !row || !inSight(row) || mark.el.closest('[role="menu"], .ah-mobile-open');
    if (covered || t < 0 || t > DRAW + REST + 300) { p.style.opacity = c.style.opacity = "0"; return; }
    const a = rect(row);
    // From the reply's edge that is nearer, to the ring's edge that is nearer.
    const from = { x: r.left + r.width / 2 < a.left + a.width / 2 ? a.left : a.right, y: a.top + a.height / 2 };
    const mid = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    const up = from.y > r.bottom;
    const to = { x: mid.x, y: up ? r.bottom + 7 : r.top - 7 };
    p.setAttribute("d", `M${from.x} ${from.y}C${from.x + (mid.x < from.x ? -60 : 60)} ${from.y} ${to.x} ${to.y + (up ? 110 : -110)} ${to.x} ${to.y}`);
    const long = p.getTotalLength();
    const k = reduced() ? 1 : 1 - (1 - Math.min(1, t / DRAW)) ** 3;
    p.style.strokeDasharray = `${long * k} ${long}`;
    const tip = p.getPointAtLength(long * k);
    c.setAttribute("cx", String(tip.x));
    c.setAttribute("cy", String(tip.y));
    const fade = t > DRAW + REST ? (reduced() ? 0 : 1 - (t - DRAW - REST) / 300) : 1;
    p.style.opacity = c.style.opacity = String(fade);
  });
  return (
    <>
      <svg className="ex-line ex-trace"><path ref={path} data-testid="trace" /><circle ref={dot} r="4" /></svg>
      <i className="ex-ring ex-ring-point" ref={ring} data-testid="point-ring">{mark.n ? <b>{mark.n}</b> : null}</i>
    </>
  );
}

/** Opens what the agent named, by the direction's own way. */
export function openMarks(dir: number, marks: Mark[], after?: () => void) {
  if (dir === 2) stepInto(marks[0].el, true, marks[0].row, after);
  else fasten(dir === 0 ? "pin" : "point", marks, { after });
}
export { partOf };
