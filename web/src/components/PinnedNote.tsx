import {
  type ReactNode,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { closingFrame } from "./closingFrame";
import { setExplainRoom } from "./explainRoom";
import { Icon } from "./Icon";
import {
  type Avoid,
  type Box,
  besideRegion,
  MARGIN,
  meets,
  RAISED_PAD,
  room,
  type Side,
  type Size,
  settle,
  sidesFor,
  surface,
} from "./pinnedPlace";
import type { HeldMotion } from "./pinnedState";
import { seenControl } from "./pinnedVisibility";
import "./PinnedNote.css";
import { useText } from "../i18n";
import { ordinaryExplanationsText } from "../text/ordinaryExplanations";

const reduced = () =>
  window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
const OWN = ".ah-pin, .ah-explain-ui, .ah-explain-bar";
const CONTROL =
  'button, a[href], input, textarea, select, [role="button"], [role="menuitem"], [role="tab"], [role="switch"], [role="option"]';
/** What a person writes in or presses to go on weighs more than the rest. */
const STRONG = "textarea, input, .ah-button-primary";
const OVERLAY = '[role="menu"], [role="dialog"], .ah-popover';
const LIST = `${OVERLAY}, .ah-rail, .ah-account-sheet, [data-bar="list"]`;

function neighbours(el: HTMLElement): Avoid[] {
  const over = el.closest(".ah-mobile-open, .ah-account-sheet");
  const scope: ParentNode = over ?? document;
  const all: Avoid[] = [];
  for (const c of scope.querySelectorAll<HTMLElement>(CONTROL)) {
    if (c === el || el.contains(c) || c.contains(el) || c.closest(OWN))
      continue;
    const r = c.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) continue;
    if (
      r.right < 0 ||
      r.bottom < 0 ||
      r.left > window.innerWidth ||
      r.top > window.innerHeight
    )
      continue;
    all.push({
      x: r.left,
      y: r.top,
      w: r.width,
      h: r.height,
      weight: c.matches(STRONG) ? 3 : 1,
    });
  }
  return all;
}

function contextFor(el: HTMLElement, t: Box) {
  const list = el.closest(LIST);
  return {
    inComposer: !!el.closest(".ah-composer-stack, .ah-composer"),
    inList: !!list && list !== el,
    tall: t.h > 260 && t.h > t.w,
  };
}

export type PinnedNoteProps = {
  /** The control the explanation is fastened to. */
  el: HTMLElement;
  name: string;
  children: ReactNode;
  /** Under the text: here the way into Explain mode. Steps put "next"
   * here, and their count beside the name (`count`). */
  foot?: ReactNode;
  count?: ReactNode;
  touch?: boolean;
  leaving?: boolean;
  /** Leads the eye here when the agent opened the explanation or the person
   * pressed Show; absent for an explanation opened at the pointer. */
  motion?: HeldMotion;
  onClose: () => void;
  /** Guide steps may float the note above this region instead of covering
   * it. The frame still marks the specific control. */
  keepClear?: HTMLElement;
  /** A menu guide prefers the space beside the protected menu. */
  preferBeside?: boolean;
  /** The control is no longer in sight. `gone` says it left the page. */
  onLost?: (gone: boolean) => void;
  onPlaced?: (at: { side: Side; box: Box; covers: number }) => void;
};

/** An explanation held to its control in the raised (Nosto) look: the
 * control and its words are one green surface, with a hole through which
 * the control is still seen and pressed. */
export function PinnedNote({
  el,
  name,
  children,
  foot,
  count,
  touch,
  leaving,
  motion,
  onClose,
  keepClear,
  preferBeside,
  onLost,
  onPlaced,
}: PinnedNoteProps) {
  const t = useText(ordinaryExplanationsText);
  const layer = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const [long, setLong] = useState(false);
  const [whole, setWhole] = useState(false);
  const id = useId();
  const roomOwner = `pin-${id}`;
  const roomHeight = useRef(0);
  const latest = useRef({ onLost, onPlaced });
  latest.current = { onLost, onPlaced };
  const motionLead = useRef(motion);
  motionLead.current = motion;
  const frameStop = useRef<(() => void) | undefined>(undefined);
  const isLeaving = useRef(leaving);
  isLeaving.current = leaving;
  useLayoutEffect(() => {
    if (!leaving) return;
    frameStop.current?.();
    frameStop.current = undefined;
  }, [leaving]);

  // More than six lines: the rest is one press away.
  useLayoutEffect(() => {
    void children;
    const p = text.current;
    if (p && !whole) setLong(p.scrollHeight > p.clientHeight + 2);
  }, [children, whole]);

  useLayoutEffect(() => {
    const b = box.current;
    const root = layer.current;
    if (!b || !root || !svg.current) return;
    const mark = svg.current.querySelector<SVGPathElement>(".ah-pin-mark");
    const extra = svg.current.querySelector<SVGPathElement>(".ah-pin-extra");
    if (!mark || !extra) return;
    let held:
      | {
          side: Side;
          dx: number;
          dy: number;
          s: Size;
          t: Size;
          w: Size;
          covers: number;
          beside: boolean;
        }
      | undefined;
    let last = "";
    let entered = false;
    const endFrame = () => {
      frameStop.current?.();
      frameStop.current = undefined;
    };
    const setRoom = (height: number | null) => {
      const next = height ?? 0;
      if (roomHeight.current === next) return;
      roomHeight.current = next;
      setExplainRoom(roomOwner, height);
    };
    const draw = () => {
      const seen = seenControl(el);
      if (!seen) {
        endFrame();
        root.style.visibility = "hidden";
        setRoom(null);
        latest.current.onLost?.(
          !el.isConnected || !el.getBoundingClientRect().width,
        );
        return false;
      }
      const { t, cut, bounds } = seen;
      const clear = keepClear?.getBoundingClientRect();
      const protectedBox = clear && {
        x: clear.left,
        y: clear.top,
        w: clear.width,
        h: clear.height,
      };
      const now = JSON.stringify([
        t,
        cut,
        bounds,
        b.offsetWidth,
        b.offsetHeight,
        protectedBox,
      ]);
      if (now === last) return true;
      last = now;
      root.style.visibility = "";
      const s = { w: b.offsetWidth, h: b.offsetHeight };
      let at = held && { x: t.x + held.dx, y: t.y + held.dy, ...held.s };
      // The side is chosen once. It is chosen again only when the box would
      // leave the screen or something has changed size.
      const stays =
        held &&
        at &&
        Math.abs(held.s.w - s.w) +
          Math.abs(held.s.h - s.h) +
          Math.abs(held.t.w - t.w) +
          Math.abs(held.t.h - t.h) <
          1 &&
        held.w.w === bounds.w &&
        held.w.h === bounds.h &&
        at.x >= MARGIN - 1 &&
        at.y >= MARGIN - 1 &&
        at.x + s.w <= bounds.w - MARGIN + 1 &&
        at.y + s.h <= bounds.h - MARGIN + 1;
      const preferMenuSide = preferBeside && protectedBox;
      if (!stays || preferMenuSide || held?.beside) {
        b.style.maxHeight = "";
        delete b.dataset.low;
        s.h = b.offsetHeight;
        const order = sidesFor(contextFor(el, t));
        const ask = {
          target: t,
          bounds,
          order,
          avoid: neighbours(el),
        };
        const beside = preferMenuSide
          ? besideRegion(t, s, bounds, preferMenuSide)
          : undefined;
        let spot = beside ?? settle({ ...ask, size: s });
        if (!spot) {
          // Too tall for every side: as tall as the roomiest one, and it scrolls.
          b.style.maxHeight = `${Math.floor(Math.max(96, room(t, bounds)))}px`;
          b.dataset.low = "";
          s.h = b.offsetHeight;
          spot = settle({ ...ask, size: s }) ?? {
            side: "below",
            x: MARGIN,
            y: Math.min(t.y + t.h + RAISED_PAD, bounds.h - s.h - MARGIN),
            covers: 99,
          };
        }
        held = {
          side: spot.side,
          dx: spot.x - t.x,
          dy: spot.y - t.y,
          s,
          t: { w: t.w, h: t.h },
          w: bounds,
          covers: spot.covers,
          beside: !!beside,
        };
        at = { x: spot.x, y: spot.y, ...s };
      }
      if (!held || !at) return true;
      const side = held.side;
      const above = protectedBox && protectedBox.y - at.h - RAISED_PAD;
      const below =
        protectedBox && protectedBox.y + protectedBox.h + RAISED_PAD;
      const outside =
        above !== undefined && above >= MARGIN
          ? above
          : preferBeside &&
              below !== undefined &&
              below + at.h <= bounds.h - MARGIN
            ? below
            : undefined;
      const detached =
        outside !== undefined && !!protectedBox && meets(at, protectedBox);
      if (detached) at = { ...at, y: outside };
      root.dataset.side = side;
      b.style.left = `${at.x}px`;
      b.style.top = `${at.y}px`;
      const shape = surface(side, t, at, cut, bounds, detached);
      mark.setAttribute("d", shape.d);
      extra.setAttribute("d", shape.extra);
      setRoom(
        el.closest(".ah-composer-stack, .ah-composer") &&
          (side === "above" || detached)
          ? at.h
          : null,
      );
      latest.current.onPlaced?.({ side, box: at, covers: held.covers });
      if (!entered) {
        entered = true;
        if (!reduced() && typeof root.animate === "function")
          enter(root, side, t);
        const lead = motionLead.current;
        if (lead && !isLeaving.current)
          frameStop.current = closingFrame(
            t,
            lead.from
              ? { from: lead.from, near: lead.near }
              : { near: lead.near },
          );
      }
      return true;
    };
    draw();
    let f = 0;
    const step = () => {
      if (draw()) f = requestAnimationFrame(step);
    };
    f = requestAnimationFrame(step);
    return () => {
      endFrame();
      cancelAnimationFrame(f);
      if (roomHeight.current) setExplainRoom(roomOwner, null);
    };
  }, [el, roomOwner, keepClear, preferBeside]);

  // Closed from within by keyboard: the focus goes back to where it was.
  // The control tells a screen reader that there is more about it.
  const back = useRef<Element | null>(null);
  useLayoutEffect(() => {
    const b = box.current;
    const enterBox = (e: FocusEvent) => {
      if (e.relatedTarget instanceof Element && !b?.contains(e.relatedTarget))
        back.current = e.relatedTarget;
    };
    el.setAttribute("aria-details", id);
    b?.addEventListener("focusin", enterBox);
    return () => {
      el.removeAttribute("aria-details");
      b?.removeEventListener("focusin", enterBox);
      const to = back.current;
      if (
        b?.contains(document.activeElement) &&
        to instanceof HTMLElement &&
        to.isConnected
      )
        to.focus({ preventScroll: true });
    };
  }, [el, id]);

  return createPortal(
    <div
      ref={layer}
      className="ah-pin"
      data-touch={touch || undefined}
      data-leaving={leaving || undefined}
      data-testid="pin"
      data-react-aria-top-layer="true"
    >
      <svg ref={svg} aria-hidden="true">
        <path className="ah-pin-mark" fillRule="evenodd" />
        <path className="ah-pin-extra" />
      </svg>
      {/* biome-ignore lint/a11y/noNoninteractiveElementInteractions: the box is a note and its press keeps the caret where it was. */}
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: only click propagation is stopped; the box itself has no click action. */}
      <div
        ref={box}
        className="ah-pin-box"
        role="note"
        id={id}
        aria-label={name}
        data-testid="pin-box"
        onMouseDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="ah-pin-head">
          <b>{name}</b>
          {count}
          {touch ? null : (
            <button
              type="button"
              className="ah-pin-x"
              data-testid="pin-close"
              aria-label={t.closeThis(name)}
              title="Esc"
              onClick={onClose}
            >
              <Icon name="cross" />
            </button>
          )}
        </div>
        <div ref={text} className="ah-pin-text" data-whole={whole || undefined}>
          {children}
        </div>
        {foot || long || touch ? (
          <div className="ah-pin-foot">
            {long && !whole ? (
              <button
                type="button"
                data-testid="pin-more"
                onClick={() => setWhole(true)}
              >
                {t.showRest}
              </button>
            ) : (
              foot
            )}
            {touch ? (
              <button type="button" data-testid="pin-close" onClick={onClose}>
                {t.close}
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}

/** The surface spreads from the control's own box, 220 ms, never from the
 * screen's edges. */
function enter(layer: HTMLElement, side: Side, t: Box) {
  const ease = "cubic-bezier(.2, .7, .3, 1)";
  if (side === "inside" && typeof layer.animate !== "function") return;
  const lr = layer.getBoundingClientRect();
  const p = RAISED_PAD + 2;
  const start = {
    top: Math.max(0, t.y - p - lr.top),
    left: Math.max(0, t.x - p - lr.left),
    right: Math.max(0, lr.right - (t.x + t.w + p)),
    bottom: Math.max(0, lr.bottom - (t.y + t.h + p)),
  };
  layer.animate(
    [
      {
        clipPath: `inset(${start.top}px ${start.right}px ${start.bottom}px ${start.left}px round 8px)`,
      },
      { clipPath: "inset(-24px round 8px)" },
    ],
    { duration: 220, easing: ease },
  );
}
