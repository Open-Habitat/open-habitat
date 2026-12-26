import { type ReactNode, useId, useLayoutEffect, useRef, useState } from "react";
import { Icon } from "../../../../web/src/components/Icon";
import { type Avoid, type Box, bubble, type Cut, frame, joint, line, type Look, meets, PAD, room, type Side, type Size, settle, surface } from "./place";
import "./pinned.css";

// PinnedNote: an explanation fastened to its control. Three parts: the mark
// on the control, the tie, and the box. `look` is this round's question; the
// rest is the same in each.

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const OWN = ".pn, .ex-own";
const CONTROL = 'button, a[href], input, textarea, select, [role="menuitem"], [role="tab"]';
/** What a person writes in or presses to go on weighs more than the rest. */
const STRONG = "textarea, .ah-button-primary";
const OVERLAY = '[role="menu"], [role="dialog"], .ah-popover';
/** The bar or list a control sits in: a line may take the box past it. */
const BAR = `${OVERLAY}, .ah-composer-stack, .ah-agent-header, .pe-edge, .ah-rail, [data-bar]`;

/** The sides to try, by where the control sits. Beside a list its rows stay
 * free; under a header and over the message field the bar does. */
export function sidesFor(el: Element, t: Box): Side[] {
  if (el.closest(".ah-composer-stack, [data-bar='foot']")) return ["above", "right", "left", "below"];
  const list = el.closest(`${OVERLAY}, .ah-rail, [data-bar='list']`);
  if (list && list !== el) return ["right", "left", "below", "above"];
  if (t.h > 260 && t.h > t.w) return ["left", "right", "below", "above"];
  return ["below", "above", "right", "left"];
}

type Seen = { t: Box; cut: Cut; bounds: Size };
/** The visible part of the control, in the coordinates of `within`. */
export function look(el: HTMLElement, within: HTMLElement): Seen | undefined {
  if (!el.isConnected || !el.getBoundingClientRect().width) return;
  const o = within.getBoundingClientRect();
  const r = el.getBoundingClientRect();
  let [l, t, x, y] = [r.left, r.top, r.right, r.bottom];
  const cut: Cut = {};
  for (let p: HTMLElement | null = el.parentElement; p; p = p.parentElement) {
    if (p === within || /(auto|scroll|hidden|clip)/.test(getComputedStyle(p).overflow)) {
      const q = p.getBoundingClientRect();
      if (q.left > l + 2) { l = q.left; cut.left = true; }
      if (q.top > t + 2) { t = q.top; cut.top = true; }
      if (q.right < x - 2) { x = q.right; cut.right = true; }
      if (q.bottom < y - 2) { y = q.bottom; cut.bottom = true; }
    }
    if (p === within) break;
  }
  // Less than half in sight: the control has gone.
  if ((x - l) * (y - t) < 0.5 * r.width * r.height || x <= l || y <= t) return;
  return { t: { x: l - o.left, y: t - o.top, w: x - l, h: y - t }, cut, bounds: { w: within.clientWidth, h: within.clientHeight } };
}
function neighbours(el: HTMLElement, within: HTMLElement): Avoid[] {
  const o = within.getBoundingClientRect();
  const over = el.closest(".ah-mobile-open, .ah-account-sheet");
  const all: Avoid[] = [];
  for (const c of (over ?? within).querySelectorAll<HTMLElement>(CONTROL)) {
    if (c === el || el.contains(c) || c.contains(el) || c.closest(OWN)) continue;
    const r = c.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) continue;
    all.push({ x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height, weight: c.matches(STRONG) ? 3 : 1 });
  }
  return all;
}

export type PinnedProps = {
  look: Look;
  /** The control, and the window it is shown in. */
  el: HTMLElement;
  within: HTMLElement;
  name: string;
  children: ReactNode;
  /** Under the text: here the way into Explain mode. Steps would put their
   * "next" here, and their count beside the name (`count`). */
  foot?: ReactNode;
  count?: ReactNode;
  /** Follows the control before every frame; else only when sizes change. */
  live?: boolean;
  touch?: boolean;
  leaving?: boolean;
  onClose: () => void;
  /** The control is no longer in sight. */
  onLost?: (gone: boolean) => void;
  onPlaced?: (at: { side: Side; box: Box; covers: number }) => void;
};

export function PinnedNote({ look: kind, el, within, name, children, foot, count, live, touch, leaving, onClose, onLost, onPlaced }: PinnedProps) {
  const layer = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const [long, setLong] = useState(false);
  const [whole, setWhole] = useState(false);
  const id = useId();
  const latest = useRef({ onLost, onPlaced });
  latest.current = { onLost, onPlaced };

  // More than six lines: the rest is one press away.
  useLayoutEffect(() => {
    const p = text.current;
    if (p && !whole) setLong(p.scrollHeight > p.clientHeight + 2);
  }, [children, whole, kind]);

  useLayoutEffect(() => {
    const b = box.current;
    const root = layer.current;
    if (!b || !root || !svg.current) return;
    const [mark, tie, extra] = svg.current.querySelectorAll("path");
    let held: { side: Side; dx: number; dy: number; s: Size; t: Size; w: Size; covers: number } | undefined;
    let last = "";
    let entered = false;
    const draw = () => {
      const seen = look(el, within);
      if (!seen) { root.style.visibility = "hidden"; latest.current.onLost?.(!el.isConnected || !el.getBoundingClientRect().width); return false; }
      const { t, cut, bounds } = seen;
      const now = JSON.stringify([t, cut, bounds, b.offsetWidth, b.offsetHeight]);
      if (now === last) return true;
      last = now;
      root.style.visibility = "";
      const s = { w: b.offsetWidth, h: b.offsetHeight };
      let at = held && { x: t.x + held.dx, y: t.y + held.dy, ...held.s };
      // The side is chosen once. It is chosen again only when the box would
      // leave the screen or something has changed size.
      const stays = held && at && Math.abs(held.s.w - s.w) + Math.abs(held.s.h - s.h) + Math.abs(held.t.w - t.w) + Math.abs(held.t.h - t.h) < 1 && held.w.w === bounds.w && held.w.h === bounds.h && at.x >= 7 && at.y >= 7 && at.x + s.w <= bounds.w - 7 && at.y + s.h <= bounds.h - 7;
      if (!stays) {
        b.style.maxHeight = "";
        delete b.dataset.low;
        s.h = b.offsetHeight;
        const bar = el.closest<HTMLElement>(BAR);
        const o = within.getBoundingClientRect();
        const q = bar && bar !== el ? bar.getBoundingClientRect() : undefined;
        const ask = { target: t, bounds, order: sidesFor(el, t), avoid: neighbours(el, within), look: kind, bar: q && { x: q.left - o.left, y: q.top - o.top, w: q.width, h: q.height } };
        let spot = settle({ ...ask, size: s });
        if (!spot) {
          // Too tall for every side: as tall as the roomiest one, and it scrolls.
          b.style.maxHeight = `${Math.floor(Math.max(96, room(t, bounds, kind)))}px`;
          b.dataset.low = "";
          s.h = b.offsetHeight;
          spot = settle({ ...ask, size: s }) ?? { side: "below", x: 8, y: Math.min(t.y + t.h + PAD[kind], bounds.h - s.h - 8), covers: 99 };
        }
        held = { side: spot.side, dx: spot.x - t.x, dy: spot.y - t.y, s, t: { w: t.w, h: t.h }, w: bounds, covers: spot.covers };
        at = { x: spot.x, y: spot.y, ...s };
      }
      if (!held || !at) return true;
      const side = held.side;
      root.dataset.side = side;
      b.style.left = `${at.x}px`;
      b.style.top = `${at.y}px`;
      if (kind === "line") {
        for (const p of [mark, extra]) p.setAttribute("d", frame(t, cut, bounds));
        const row = el.closest<HTMLElement>(".ah-rail li, .ah-rail a, [data-row]") ?? el;
        const lane = row.getBoundingClientRect().bottom - within.getBoundingClientRect().top + 2;
        tie.setAttribute("d", line(side, t, at, lane));
      } else if (kind === "beak") mark.setAttribute("d", bubble(side, t, at));
      else {
        const shape = surface(side, t, at, cut, bounds);
        mark.setAttribute("d", shape.d);
        extra.setAttribute("d", shape.extra);
      }
      latest.current.onPlaced?.({ side, box: at, covers: held.covers });
      if (!entered) {
        entered = true;
        if (!reduced()) enter(kind, root, b, side, t, at, tie);
      }
      return true;
    };
    draw();
    if (live) {
      let f = 0;
      const step = () => { if (draw()) f = requestAnimationFrame(step); };
      f = requestAnimationFrame(step);
      return () => cancelAnimationFrame(f);
    }
    const again = () => { last = ""; held = undefined; draw(); };
    const o = new ResizeObserver(again);
    o.observe(within);
    o.observe(b);
    o.observe(el);
    const settled = setTimeout(again, 400);
    return () => { o.disconnect(); clearTimeout(settled); };
  }, [el, within, kind, live]);

  // Closed from within by keyboard: the focus goes back to where it was.
  const back = useRef<Element | null>(null);
  useLayoutEffect(() => {
    const b = box.current;
    const enterBox = (e: FocusEvent) => { if (e.relatedTarget instanceof Element && !b?.contains(e.relatedTarget)) back.current = e.relatedTarget; };
    b?.addEventListener("focusin", enterBox);
    // The control tells a screen reader that there is more about it.
    el.setAttribute("aria-details", id);
    return () => {
      el.removeAttribute("aria-details");
      b?.removeEventListener("focusin", enterBox);
      const to = back.current;
      if (b?.contains(document.activeElement) && to instanceof HTMLElement && to.isConnected) to.focus({ preventScroll: true });
    };
  }, [el, id]);

  const top = !!el.closest('[role="menu"], [role="dialog"], .ah-popover, .ah-overlay') && live;
  return (
    <div ref={layer} className="pn" data-look={kind} data-top={top || undefined} data-touch={touch || undefined} data-leaving={leaving || undefined} data-testid="pin" data-react-aria-top-layer="true">
      <svg ref={svg} aria-hidden="true"><path className="pn-mark" fillRule="evenodd" /><path className="pn-tie" pathLength={1} /><path className="pn-extra" /></svg>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: a press in the box keeps the caret in the message. */}
      <div ref={box} className="pn-box" role="note" id={id} aria-label={name} data-testid="pin-box" onMouseDown={(e) => e.preventDefault()}>
        <div className="pn-head">
          <b>{name}</b>{count}
          {touch ? null : <button type="button" className="pn-x" data-testid="pin-close" aria-label={`Sulje selitys: ${name}`} title="Esc" onClick={onClose}><Icon name="cross" /></button>}
        </div>
        <div ref={text} className="pn-text" data-whole={whole || undefined}>{children}</div>
        {foot || long || touch ? (
          <div className="pn-foot">
            {long && !whole ? <button type="button" data-testid="pin-more" onClick={() => setWhole(true)}>Näytä loput</button> : foot}
            {touch ? <button type="button" data-testid="pin-close" onClick={onClose}>Sulje</button> : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

/** The control first, then the way, then the words: the eye is led from what
 * was asked about to its answer. */
function enter(kind: Look, layer: HTMLElement, box: HTMLElement, side: Side, t: Box, at: Box, tie: Element) {
  const ease = "cubic-bezier(.2, .7, .3, 1)";
  if (kind === "line") {
    tie.animate([{ strokeDasharray: "0 1" }, { strokeDasharray: "1 1" }], { duration: 120, delay: 60, fill: "backwards", easing: "ease-out" });
    const to = { below: "0 0 100% 0", above: "100% 0 0 0", right: "0 100% 0 0", left: "0 0 0 100%", inside: "0 0 100% 0" }[side];
    box.animate([{ clipPath: `inset(${to} round 8px)`, opacity: 0 }, { clipPath: "inset(-24px round 8px)", opacity: 1 }], { duration: 180, delay: 120, fill: "backwards", easing: ease });
    return;
  }
  const { from } = joint(side, t, at);
  if (kind === "beak") {
    layer.style.transformOrigin = `${from.x}px ${from.y}px`;
    layer.animate([{ transform: "scale(.9)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 170, easing: ease });
    return;
  }
  const w = layer.clientWidth;
  const h = layer.clientHeight;
  const p = PAD.raised + 2;
  layer.animate([
    { clipPath: `inset(${t.y - p}px ${w - t.x - t.w - p}px ${h - t.y - t.h - p}px ${t.x - p}px round 8px)` },
    { clipPath: "inset(-24px round 8px)" },
  ], { duration: 220, easing: ease });
}
export { meets };
