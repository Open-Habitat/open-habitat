# components/closingFrame.ts

Generated from web/src/components/closingFrame.ts; do not edit.

```tsx
import type { Box, Point } from "./pinnedPlace";
import "./closingFrame.css";

/** The near frame begins this far from the control and closes in 260 ms;
 * the far one starts at the screen's edges and takes 690 ms. A start point
 * within NEAR_DISTANCE of the control uses the near one. */
export const NEAR_RADIUS = 55;
export const NEAR_MS = 260;
export const FAR_MS = 690;
export const NEAR_DISTANCE = 300;

const EASE = "cubic-bezier(.28, .34, .45, 1)";

const rectOf = (el: HTMLElement): Box => {
  const r = el.getBoundingClientRect();
  return { x: r.left, y: r.top, w: r.width, h: r.height };
};
const centerOf = (b: Box): Point => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
const isElement = (value: unknown): value is HTMLElement =>
  typeof value === "object" &&
  value !== null &&
  "getBoundingClientRect" in value;

export type ClosingFrameOptions = {
  /** Where the person was looking: a control or a point. Without one the
   * near version is used, as when a guide moves from one control to the next. */
  from?: HTMLElement | Point | null;
  near?: boolean;
};

/** Plays the chosen closing frame around a control, once. Returns a function
 * that ends it at its final state. An interruption (key, press, typing,
 * touch, wheel, resize, scroll, hidden tab or reduced motion) also ends it
 * without swallowing the event; the decorations never take events or layout. */
export function closingFrame(
  control: HTMLElement | Box,
  options: ClosingFrameOptions = {},
): () => void {
  const noop = () => {};
  if (
    typeof document === "undefined" ||
    typeof window === "undefined" ||
    document.visibilityState === "hidden" ||
    (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false)
  )
    return noop;
  const target = isElement(control) ? rectOf(control) : control;
  if (target.w <= 0 || target.h <= 0) return noop;
  const from = options.from;
  const origin = isElement(from)
    ? centerOf(rectOf(from))
    : from && "x" in from && "y" in from
      ? from
      : undefined;
  const targetCenter = centerOf(target);
  const near =
    options.near ??
    (!origin ||
      Math.hypot(origin.x - targetCenter.x, origin.y - targetCenter.y) <
        NEAR_DISTANCE);
  if (target.w >= window.innerWidth && target.h >= window.innerHeight)
    return noop;

  const length = near ? NEAR_MS : FAR_MS;
  const stage = document.createElement("div");
  stage.className = "ah-closing-frame";
  stage.dataset.testid = "closing-frame";
  stage.dataset.near = near ? "true" : "false";
  stage.setAttribute("aria-hidden", "true");
  const add = (className: string, styles: Partial<CSSStyleDeclaration>) => {
    const node = document.createElement("div");
    node.className = className;
    Object.assign(node.style, styles);
    stage.append(node);
    return node;
  };
  const pad = 7;
  const w = target.w + 2 * pad;
  const h = target.h + 2 * pad;
  const x = target.x - pad;
  const y = target.y - pad;
  const radius = near ? NEAR_RADIUS : Infinity;
  const l = Math.max(6, x - radius);
  const r = Math.min(window.innerWidth - 6, x + w + radius);
  const top = Math.max(6, y - radius);
  const bottom = Math.min(window.innerHeight - 6, y + h + radius);
  const width = Math.max(1, r - l);
  const height = Math.max(1, bottom - top);
  add("ah-closing-shade", {
    opacity: near ? ".22" : ".62",
    clipPath: `polygon(evenodd,0 0,100% 0,100% 100%,0 100%,0 0,${x}px ${y}px,${x + w}px ${y}px,${x + w}px ${y + h}px,${x}px ${y + h}px,${x}px ${y}px)`,
  });
  const animations: Animation[] = [];
  const run = (node: HTMLElement, frames: Keyframe[]) => {
    if (typeof node.animate !== "function") return;
    try {
      animations.push(
        node.animate(frames, { duration: length, easing: EASE, fill: "both" }),
      );
    } catch {
      /* An environment without animations keeps the page usable. */
    }
  };
  for (const far of [false, true]) {
    const horizontal = add("ah-closing-strip", {
      left: `${l}px`,
      top: `${far ? bottom : top}px`,
      width: `${width}px`,
      height: "3px",
    });
    const vertical = add("ah-closing-strip", {
      left: `${far ? r : l}px`,
      top: `${top}px`,
      height: `${height}px`,
      width: "3px",
    });
    run(horizontal, [
      { transform: "none" },
      {
        transform: `translate(${x - l}px,${far ? y + h - bottom : y - top}px) scaleX(${w / width})`,
      },
    ]);
    run(vertical, [
      { transform: "none" },
      {
        transform: `translate(${far ? x + w - r : x - l}px,${y - top}px) scaleY(${h / height})`,
      },
    ]);
  }
  document.body.append(stage);
  if (!animations.length) {
    stage.remove();
    return noop;
  }

  let done = false;
  const listeners: [EventTarget, string, AddEventListenerOptions][] = [];
  const listen = (
    target: EventTarget,
    type: string,
    options: AddEventListenerOptions,
  ) => {
    target.addEventListener(type, finish, options);
    listeners.push([target, type, options]);
  };
  const media = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const onVisibility = () => {
    if (document.hidden) finish();
  };
  const onMedia = () => {
    if (media?.matches) finish();
  };
  function finish() {
    if (done) return;
    done = true;
    for (const animation of animations) {
      try {
        animation.cancel();
      } catch {
        /* Already cancelled or an environment without animations. */
      }
    }
    stage.remove();
    for (const [target, type, options] of listeners)
      target.removeEventListener(type, finish, options);
    document.removeEventListener("visibilitychange", onVisibility);
    media?.removeEventListener?.("change", onMedia);
  }
  for (const type of [
    "keydown",
    "pointerdown",
    "touchstart",
    "wheel",
    "resize",
    "scroll",
    "beforeinput",
    "input",
    "compositionstart",
  ])
    listen(window, type, { capture: true, passive: true });
  document.addEventListener("visibilitychange", onVisibility);
  media?.addEventListener?.("change", onMedia);
  if (document.hidden) finish();
  const finished = animations.map((animation) => animation.finished);
  if (finished.every((p) => p && typeof p.then === "function"))
    Promise.all(finished).then(finish, finish);
  else window.setTimeout(finish, length + 100);
  return finish;
}

```
