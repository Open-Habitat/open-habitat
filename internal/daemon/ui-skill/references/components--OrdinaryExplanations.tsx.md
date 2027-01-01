# components/OrdinaryExplanations.tsx

Generated from web/src/components/OrdinaryExplanations.tsx; do not edit.

```tsx
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { useText } from "../i18n";
import { sentences } from "../i18n/facts";
import { agentShowText } from "../text/agentShow";
import { explainModeText } from "../text/explainMode";
import { ordinaryExplanationsText } from "../text/ordinaryExplanations";
import { startAt, stop, useExplainState } from "./explainModeState";
import { type CardId, parts } from "./explainParts";
import { setExplainRoom } from "./explainRoom";
import { isImeKey } from "./ime";
import { type Box as PlacedBox, placeBox } from "./ordinaryPlace";
import { PinnedNote } from "./PinnedNote";
import {
  getPinnedHeld,
  type Held,
  releaseExplanation,
  setPinnedEnabled,
  usePinned,
} from "./pinnedState";
import { placeKeyOf } from "./placeHint";
import { Surface } from "./Surface";
import "./OrdinaryExplanations.css";

/** The times chosen in round 2: the name, then the explanation. */
export const ORDINARY_TIMES = {
  name: 250,
  tell: 1100,
  leave: 300,
  grow: 180,
} as const;
const NAME_WARM = 500;
const NAME_LEAVE = 100;
const STILL = 150;
const AIM = 120;
const READ = 1000;
const HASTY = 700;
const HASTY_MAX = 5;
const ROW_USES = 3;

type Memory = {
  uses: number;
  seen: Partial<Record<CardId, number>>;
  pressed: Partial<Record<CardId, number>>;
  hasty: number;
  silent: boolean;
};
let memory: Memory = {
  uses: 0,
  seen: {},
  pressed: {},
  hasty: 0,
  silent: false,
};
/** For tests; the tab's own memory starts fresh on every load. */
export function resetOrdinaryMemory() {
  memory = { uses: 0, seen: {}, pressed: {}, hasty: 0, silent: false };
}
const hush = (id: CardId) =>
  memory.silent ||
  (memory.pressed[id] ?? 0) >= 3 ||
  (memory.seen[id] ?? 0) >= 2;

const CONTROL =
  'button, a[href], summary, [role="button"], [role="menuitem"], [role="tab"], [role="switch"], [role="option"]';
const OWN = ".ah-ordinary-box, .ah-explain-ui, .ah-explain-bar, .ah-pin";
const DIALOG = "dialog, [role='dialog'], [role='alertdialog']";
const OBSTACLE =
  'button, a[href], input, textarea, select, summary, [role="button"], [role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"], [role="tab"], [role="switch"], [role="option"], [role="checkbox"], [role="radio"], [contenteditable="true"]';
const entries = Object.entries(parts) as [CardId, (typeof parts)[CardId]][];

/** The control under the pointer or focus, and its card. Text fields do not
 * explain themselves: the pointer rests on them all day. */
export function partOf(
  target: EventTarget | null,
): { id: CardId; el: HTMLElement } | undefined {
  if (
    !(target instanceof Element) ||
    target.closest(OWN) ||
    target.closest("textarea, select, [contenteditable='true']") ||
    (target instanceof HTMLInputElement &&
      !["checkbox", "radio", "range", "button"].includes(target.type))
  )
    return;
  const disabledTrigger = target.closest<HTMLElement>(
    "[data-disabled-tooltip-trigger]",
  );
  const part = disabledTrigger?.querySelector<HTMLElement>(CONTROL);
  const control = disabledTrigger ?? target.closest<HTMLElement>(CONTROL);
  if (
    !control ||
    !document.body.contains(control) ||
    control.closest(".ah-crow-dictating")
  )
    return;
  const start = part ?? control;
  for (
    let n: HTMLElement | null = start;
    n && n !== document.body;
    n = n.parentElement
  ) {
    if (n !== start && n.offsetWidth * n.offsetHeight > 30_000) return;
    for (const [id, part] of entries)
      if (n.matches(part.sel)) return { id, el: control };
  }
  return;
}

const isTyping = (el: Element | null) =>
  el instanceof HTMLTextAreaElement ||
  (el instanceof HTMLInputElement &&
    !["range", "checkbox", "radio"].includes(el.type)) ||
  (el instanceof HTMLElement && el.isContentEditable);

const reduced = () =>
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

const touchScreen = () => window.matchMedia?.("(hover: none)").matches ?? false;

type Point = { x: number; y: number };
let lastPointer: Point | undefined;

const rectOf = (el: Element): PlacedBox => {
  const r = el.getBoundingClientRect();
  return { left: r.left, top: r.top, width: r.width, height: r.height };
};

/** Visible controls other than the one explained, with its own box left
 * out. The trigger itself is added by placeBox, so the help stays off it. */
function obstaclesFor(control: HTMLElement, frame: HTMLElement): PlacedBox[] {
  const out: PlacedBox[] = [];
  for (const c of document.querySelectorAll<HTMLElement>(OBSTACLE)) {
    if (c === control || control.contains(c) || c.contains(control)) continue;
    if (c.closest(".ah-ordinary-box") || frame.contains(c)) continue;
    const r = c.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;
    const style = getComputedStyle(c);
    if (
      style.display === "none" ||
      style.visibility === "hidden" ||
      style.visibility === "collapse"
    )
      continue;
    out.push({ left: r.left, top: r.top, width: r.width, height: r.height });
  }
  return out;
}

/** Turns from the box into Explain mode at the same control. */
export function stepIntoExplain(el?: Element) {
  const root = document.documentElement;
  root.setAttribute("data-ordinary-entering", "");
  startAt(el, lastPointer);
  // The mode's card announces its landing; the timeout only keeps the box
  // from lingering if nothing lands.
  window.setTimeout(() => {
    if (!root.hasAttribute("data-ordinary-entering")) return;
    root.removeAttribute("data-ordinary-entering");
    window.dispatchEvent(new Event("ordinary-landed"));
  }, 800);
}

/** The box at the pointer: its name at 250 ms, its explanation at 1100 ms. */
function PointerHelp() {
  const explain = useText(explainModeText);
  const t = useText(ordinaryExplanationsText);
  const mode = useExplainState();
  const pinned = usePinned();
  const [box, setBox] = useState<{
    id: CardId;
    el: HTMLElement;
    told: boolean;
    asked: boolean;
    focus: boolean;
    at: number;
  }>();
  const frame = useRef<HTMLDivElement>(null);
  const descriptionId = useId();
  // A conversation link already describes its changing row facts. Keep the
  // visual help, without reading the same navigation instructions on every row.
  const descriptionOwner = box?.el.matches('[data-testid="agent-link"]')
    ? undefined
    : box?.el;
  useLayoutEffect(() => {
    if (!descriptionOwner) return;
    const attribute = "aria-describedby";
    const ids = () =>
      (descriptionOwner.getAttribute(attribute) ?? "")
        .split(/\s+/)
        .filter(Boolean);
    const add = () => {
      const current = ids();
      if (!current.includes(descriptionId))
        descriptionOwner.setAttribute(
          attribute,
          [...current, descriptionId].join(" "),
        );
    };
    add();
    // React Aria can attach or detach its own description after the name opens.
    const observer = new MutationObserver(add);
    observer.observe(descriptionOwner, { attributeFilter: [attribute] });
    return () => {
      observer.disconnect();
      const remaining = ids().filter((id) => id !== descriptionId);
      if (remaining.length)
        descriptionOwner.setAttribute(attribute, remaining.join(" "));
      else descriptionOwner.removeAttribute(attribute);
    };
  }, [descriptionOwner, descriptionId]);
  const now = useRef<typeof box>(undefined);
  const live = useRef({ on: mode.on, held: pinned.held });
  live.current = { on: mode.on, held: pinned.held };
  const put = useCallback((next: typeof box) => {
    now.current = next;
    setBox(next);
  }, []);
  const api = useRef<{ ask: () => void; close: (hard?: boolean) => void }>({
    ask: () => {},
    close: () => {},
  });
  const coveredRef = useRef<PlacedBox[]>([]);

  useEffect(() => {
    let over: HTMLElement | undefined;
    let silent: HTMLElement | undefined;
    let cand: HTMLElement | undefined;
    let moved = 0;
    let last = { x: -1, y: -1 };
    let nameUntil = 0;
    let nameT = 0;
    let tellT = 0;
    let leaveT = 0;
    let candT = 0;
    const noHover = window.matchMedia?.("(hover: none)");
    const touch = (event: PointerEvent) =>
      event.pointerType === "touch" || noHover?.matches;
    const clock = () => performance.now();
    const quietTimers = () => {
      clearTimeout(nameT);
      clearTimeout(tellT);
      clearTimeout(candT);
      cand = undefined;
    };
    const stay = () => {
      if (leaveT) {
        clearTimeout(leaveT);
        leaveT = 0;
      }
    };
    const close = (hard = false) => {
      stay();
      const b = now.current;
      if (!b) return;
      const time = clock();
      nameUntil = hard ? 0 : time + NAME_WARM;
      if (b.told && !b.asked) {
        const read = time - b.at;
        const hasty = read < HASTY ? memory.hasty + 1 : 0;
        memory = {
          ...memory,
          hasty,
          silent: memory.silent || hasty >= HASTY_MAX,
          seen:
            read >= READ
              ? { ...memory.seen, [b.id]: (memory.seen[b.id] ?? 0) + 1 }
              : memory.seen,
        };
      }
      put(undefined);
    };
    const leaveIn = (ms: number) => {
      stay();
      if (now.current)
        leaveT = window.setTimeout(() => {
          leaveT = 0;
          close();
        }, ms);
    };
    const name = (
      part: { id: CardId; el: HTMLElement },
      more: Partial<NonNullable<typeof box>> = {},
    ) => {
      if (!part.el.isConnected || live.current.on) return;
      if (now.current) close();
      // Its own short cue shows the live phase and duration, not a card title.
      if (part.id === "Y03") return;
      put({
        ...part,
        told: false,
        asked: false,
        focus: false,
        at: clock(),
        ...more,
      });
    };
    const tell = (
      part: { id: CardId; el: HTMLElement },
      more: Partial<NonNullable<typeof box>> = {},
    ) => {
      if (!part.el.isConnected || live.current.on) return;
      const same = now.current?.el === part.el;
      if (now.current && !same) close();
      stay();
      put({
        ...part,
        ...(same ? now.current : {}),
        told: true,
        asked: false,
        focus: false,
        at: clock(),
        ...more,
      });
    };
    api.current = {
      close,
      ask: () => {
        const b = now.current;
        if (!b) return;
        tell(b, { asked: true });
      },
    };
    const heldHere = (el: HTMLElement) => {
      const held = live.current.held;
      if (!held) return false;
      return held.el === el || held.el.contains(el) || el.contains(held.el);
    };
    const enter = (part: { id: CardId; el: HTMLElement }, focus = false) => {
      quietTimers();
      over = part.el;
      if (part.el === silent) return;
      silent = undefined;
      if (heldHere(part.el)) return;
      if (now.current) {
        if (now.current.el === part.el) {
          stay();
          if (now.current.told) return;
        } else name(part, { focus });
      } else {
        const soon = focus || clock() < nameUntil;
        nameT = window.setTimeout(
          () => name(part, { focus }),
          soon ? 0 : ORDINARY_TIMES.name,
        );
      }
      if (hush(part.id)) return;
      const arm = (ms: number) => {
        tellT = window.setTimeout(() => {
          const still = clock() - moved;
          if (!focus && still < STILL) arm(STILL - still + 1);
          else tell(part, { focus });
        }, ms);
      };
      arm(ORDINARY_TIMES.tell);
    };
    const leave = () => {
      quietTimers();
      over = undefined;
      silent = undefined;
      if (now.current && !leaveT)
        leaveIn(now.current.told ? ORDINARY_TIMES.leave : NAME_LEAVE);
    };
    const away = (x: number, y: number) => {
      const r = frame.current?.getBoundingClientRect();
      return r
        ? Math.hypot(
            Math.max(r.left - x, 0, x - r.right),
            Math.max(r.top - y, 0, y - r.bottom),
          )
        : Infinity;
    };
    const inBox = (target: EventTarget | null) =>
      target instanceof Node && !!frame.current?.contains(target);
    const clearHover = () => {
      quietTimers();
      over = undefined;
      silent = undefined;
      close(true);
    };
    const onHoverChange = () => {
      if (noHover?.matches && !live.current.on) clearHover();
    };
    const onMove = (e: PointerEvent) => {
      if (touch(e)) {
        if (!live.current.on) clearHover();
        return;
      }
      const from = last;
      if (e.clientX === from.x && e.clientY === from.y) return;
      last = { x: e.clientX, y: e.clientY };
      lastPointer = { x: e.clientX, y: e.clientY };
      moved = clock();
      if (live.current.on) {
        // Explain mode owns the pointer; do not keep an earlier hovered
        // control, so ordinary help starts fresh after the mode exits.
        quietTimers();
        over = undefined;
        silent = undefined;
        return;
      }
      let b = now.current;
      const covered = coveredRef.current;
      if (b && covered.length) {
        const r = frame.current?.getBoundingClientRect();
        const overBox =
          !!r &&
          e.clientX >= r.left &&
          e.clientX <= r.right &&
          e.clientY >= r.top &&
          e.clientY <= r.bottom;
        const overCovered = covered.some(
          (c) =>
            e.clientX >= c.left &&
            e.clientX <= c.left + c.width &&
            e.clientY >= c.top &&
            e.clientY <= c.top + c.height,
        );
        // With nowhere clear to stand, the box goes as soon as the pointer
        // turns toward or reaches what it covers, so the control gets its
        // click.
        if (
          overBox ||
          overCovered ||
          away(e.clientX, e.clientY) < away(from.x, from.y) - 0.4
        ) {
          quietTimers();
          over = undefined;
          silent = undefined;
          close(true);
          b = now.current;
        }
      }
      if (inBox(e.target)) {
        stay();
        quietTimers();
        return;
      }
      const part = partOf(e.target);
      if (part && part.el === over) {
        if (cand) {
          clearTimeout(candT);
          cand = undefined;
        }
        if (part.el === b?.el) stay();
        return;
      }
      // On the way to the box nothing closes and nothing in between answers.
      if (b && away(last.x, last.y) < away(from.x, from.y) - 0.4) {
        leaveIn(Math.max(AIM, ORDINARY_TIMES.leave));
        clearTimeout(candT);
        cand = part?.el;
        if (part)
          candT = window.setTimeout(() => {
            cand = undefined;
            enter(part);
          }, AIM);
        return;
      }
      if (part) enter(part);
      else if (over || cand) leave();
    };
    // Keyboard focus names at once, as today, and explains like the pointer.
    const onFocus = (e: FocusEvent) => {
      if (live.current.on || noHover?.matches || inBox(e.target)) return;
      const el = e.target;
      if (!(el instanceof Element)) return;
      const part = partOf(el);
      let visible = false;
      try {
        visible = !!part?.el.matches(":focus-visible");
      } catch {
        visible = false;
      }
      if (part && visible) {
        // A fresh keyboard stop is not the previous pointer press.
        silent = undefined;
        enter(part, true);
      } else if (now.current?.focus) {
        quietTimers();
        over = undefined;
        close();
      }
    };
    const onDown = (e: PointerEvent) => {
      if (live.current.on) return;
      if (touch(e)) {
        clearHover();
        return;
      }
      if (inBox(e.target)) {
        if (coveredRef.current.length) close(true);
        return;
      }
      quietTimers();
      const part = partOf(e.target);
      close(true);
      // The control does its own thing at once and says no more this time.
      silent = part?.el;
      over = part?.el;
      if (part)
        memory = {
          ...memory,
          pressed: {
            ...memory.pressed,
            [part.id]: (memory.pressed[part.id] ?? 0) + 1,
          },
        };
    };
    const onKey = (e: KeyboardEvent) => {
      if (isImeKey(e)) return;
      if (
        e.key === "?" &&
        !isTyping(document.activeElement) &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey
      ) {
        e.preventDefault();
        if (live.current.on) {
          stop();
          return;
        }
        const b = now.current;
        if (b && !b.told) {
          api.current.ask();
          return;
        }
        const at =
          b?.el ??
          over ??
          (document.activeElement instanceof Element
            ? partOf(document.activeElement)?.el
            : undefined);
        quietTimers();
        stepIntoExplain(at);
        return;
      }
      if (
        live.current.on ||
        [
          "Shift",
          "Control",
          "Alt",
          "Meta",
          "AltGraph",
          "Tab",
          "CapsLock",
        ].includes(e.key)
      )
        return;
      const typing = isTyping(document.activeElement);
      if (e.key !== "Escape" && !typing) return;
      // Esc closes the box and still reaches the page; typing means one has
      // moved on. The part stays quiet until the pointer comes back.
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
    const out = () => {
      if (!live.current.on) leave();
    };
    const landed = () => {
      quietTimers();
      stay();
      over = undefined;
      put(undefined);
    };
    const goneObserver = new MutationObserver(() => {
      const b = now.current;
      if (b && (!b.el.isConnected || !b.el.offsetWidth)) {
        over = undefined;
        quietTimers();
        close(true);
      }
    });
    goneObserver.observe(document.body, { childList: true, subtree: true });

    noHover?.addEventListener?.("change", onHoverChange);
    window.addEventListener("pointermove", onMove, true);
    window.addEventListener("focusin", onFocus);
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("ordinary-landed", landed);
    document.documentElement.addEventListener("pointerleave", out);
    return () => {
      quietTimers();
      stay();
      goneObserver.disconnect();
      noHover?.removeEventListener?.("change", onHoverChange);
      window.removeEventListener("pointermove", onMove, true);
      window.removeEventListener("focusin", onFocus);
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("ordinary-landed", landed);
      document.documentElement.removeEventListener("pointerleave", out);
    };
  }, [put]);

  // Turning the mode on elsewhere puts the box away; a step into the mode
  // keeps it until the card lands at its control.
  useEffect(() => {
    if (
      mode.on &&
      !document.documentElement.hasAttribute("data-ordinary-entering")
    )
      put(undefined);
  }, [mode.on, put]);

  // Keep the near corner where it was when there is room. At a viewport
  // edge, move the name with the growing box so it lines up with the lead.
  const place = useRef({ x: 0, y: 0 });
  const before = useRef<
    | {
        el: HTMLElement;
        r: { left: number; top: number; width: number; height: number };
        name: { x: number; y: number };
      }
    | undefined
  >(undefined);
  useLayoutEffect(() => {
    const el = frame.current;
    if (!box || !el) {
      before.current = undefined;
      setExplainRoom("hover", null);
      return;
    }
    const word = el.querySelector<HTMLElement>(".ah-ordinary-head");
    if (!word) return;
    if (typeof el.getAnimations === "function")
      for (const animation of [
        ...el.getAnimations(),
        ...(typeof word.getAnimations === "function"
          ? word.getAnimations()
          : []),
      ])
        animation.cancel();
    const r = box.el.getBoundingClientRect();
    place.current = { x: r.left, y: r.top };
    const bounds = { width: window.innerWidth, height: window.innerHeight };
    const size = { width: el.offsetWidth, height: el.offsetHeight };
    const avoid = obstaclesFor(box.el, el);
    const dialogEl = box.el.closest(DIALOG);
    const dialog = dialogEl ? rectOf(dialogEl) : undefined;
    const was = before.current?.el === box.el ? before.current : undefined;
    const old = was?.r;
    if (dialogEl && dialog) {
      before.current = undefined;
      setExplainRoom("hover", null);
      coveredRef.current = [];
      delete el.dataset.covered;
      // Do not grow across the dialog between two otherwise safe positions:
      // the box stays outside it, or is left out when there is no clear room.
      const align = () => {
        const next = placeBox({
          control: rectOf(box.el),
          dialog: rectOf(dialogEl),
          size: { width: el.offsetWidth, height: el.offsetHeight },
          bounds: { width: window.innerWidth, height: window.innerHeight },
          told: box.told,
          railOrMenu: false,
          old,
          avoid: obstaclesFor(box.el, el),
        });
        el.style.visibility = next ? "" : "hidden";
        if (!next) return;
        el.style.left = `${next.left}px`;
        el.style.top = `${next.top}px`;
      };
      align();
      const observer = new ResizeObserver(align);
      observer.observe(dialogEl);
      observer.observe(el);
      window.addEventListener("resize", align);
      return () => {
        observer.disconnect();
        window.removeEventListener("resize", align);
      };
    }
    const railRowEl = box.el.closest(".ah-rail li");
    const composerEl =
      box.el.closest(".ah-composer-stack") ??
      box.el.closest(".ah-composer") ??
      box.el.closest(".ah-cbox");
    const spot = placeBox({
      control: rectOf(box.el),
      railRow: railRowEl ? rectOf(railRowEl) : undefined,
      above: composerEl ? rectOf(composerEl) : undefined,
      size,
      bounds,
      told: box.told,
      railOrMenu: !!box.el.closest(".ah-rail, [role='menu']"),
      old,
      avoid,
    });
    if (!spot) {
      el.style.visibility = "hidden";
      coveredRef.current = [];
      delete el.dataset.covered;
      return;
    }
    el.style.visibility = "";
    const { left, top, width: w, height: h } = spot;
    el.style.left = `${left}px`;
    el.style.top = `${top}px`;
    const all = [
      ...avoid,
      rectOf(box.el),
      ...(railRowEl ? [rectOf(railRowEl)] : []),
      ...(composerEl ? [rectOf(composerEl)] : []),
    ];
    const covered = spot.covered
      ? all.filter(
          (c) =>
            left < c.left + c.width &&
            left + w > c.left &&
            top < c.top + c.height &&
            top + h > c.top,
        )
      : [];
    coveredRef.current = covered;
    if (covered.length) el.dataset.covered = "";
    else delete el.dataset.covered;
    const r2 = { left, top, width: w, height: h };
    const x = left + word.offsetLeft;
    const y = top + word.offsetTop;
    before.current = { el: box.el, r: r2, name: { x, y } };
    setExplainRoom(
      "hover",
      box.told &&
        box.el.closest(".ah-composer-stack, .ah-composer") &&
        top < r.top
        ? h
        : null,
    );
    const duration = ORDINARY_TIMES.grow;
    if (
      !was ||
      !old ||
      reduced() ||
      !duration ||
      (old.width === w && old.height === h)
    )
      return;
    if (typeof el.animate !== "function") return;
    const timing = { duration, easing: "cubic-bezier(.2, .7, .3, 1)" };
    el.animate(
      [
        {
          clipPath: `inset(${old.top - top}px ${left + w - old.left - old.width}px ${top + h - old.top - old.height}px ${old.left - left}px round 8px)`,
        },
        { clipPath: "inset(-24px round 8px)" },
      ],
      timing,
    );
    word.animate(
      [
        {
          transform: `translate(${was.name.x - x}px, ${was.name.y - y}px)`,
        },
        { transform: "none" },
      ],
      timing,
    );
  }, [box]);

  useEffect(() => () => setExplainRoom("hover", null), []);

  // A control that goes under active dictation (or is otherwise hidden) takes
  // its help with it, while its accessible name stays on the control.
  useEffect(() => {
    if (!box) return;
    const check = () => {
      const el = box.el;
      const style = getComputedStyle(el);
      if (
        !el.isConnected ||
        style.visibility === "hidden" ||
        style.display === "none" ||
        el.closest(".ah-crow-dictating")
      )
        api.current.close(true);
    };
    const observer = new MutationObserver(check);
    for (
      let n: Node | null = box.el;
      n && n !== document.body;
      n = n.parentNode
    )
      observer.observe(n, {
        attributes: true,
        attributeFilter: ["class", "style", "hidden", "inert", "aria-hidden"],
      });
    check();
    return () => observer.disconnect();
  }, [box]);

  // The mode's bar pushes the page down; the box goes with its control until
  // the mode's own card takes its place.
  useEffect(() => {
    if (!box || !mode.on || box.el.closest(DIALOG)) return;
    let id = 0;
    const from = place.current;
    const follow = () => {
      const r = box.el.getBoundingClientRect();
      if (frame.current)
        frame.current.style.translate = `${r.left - from.x}px ${r.top - from.y}px`;
      id = requestAnimationFrame(follow);
    };
    follow();
    return () => cancelAnimationFrame(id);
  }, [box, mode.on]);

  if (!box) return null;
  const card = explain.cards[box.id] as {
    name: string;
    lead: string;
    grey?: string;
  };
  const disabled =
    box.el.matches(
      '[disabled], [aria-disabled="true"], [data-disabled], [data-disabled-tooltip-trigger]',
    ) || !!box.el.closest('[aria-disabled="true"]');
  const grey = disabled ? card.grey : undefined;
  // Ordinary help replaces the badge's tooltip; keep the actual workspace name.
  const name =
    box.id === "S30" && box.el instanceof HTMLButtonElement
      ? box.el.getAttribute("aria-label") || card.name
      : card.name;
  const typing = isTyping(document.activeElement);
  const row = box.told && (memory.uses < ROW_USES || box.asked);
  const lead = grey ? sentences(card.lead, grey) : card.lead;
  return createPortal(
    // biome-ignore lint/a11y/noStaticElementInteractions: the box stops a press from reaching the page beneath it; its buttons are real buttons.
    // biome-ignore lint/a11y/noNoninteractiveElementInteractions: the box is a note and its press keeps the caret where it was.
    // biome-ignore lint/a11y/useKeyWithClickEvents: only click propagation is stopped; the box itself has no click action.
    <div
      ref={frame}
      id={descriptionId}
      className="ah-ordinary-box"
      data-told={box.told || undefined}
      data-card={box.id}
      data-testid="ordinary-box"
      data-react-aria-top-layer="true"
      role={box.told ? "note" : "tooltip"}
      onMouseDown={(e) => e.preventDefault()}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <Surface
        level="floating"
        pad="none"
        size="small"
        className="ah-ordinary-surface"
      >
        <div className="ah-ordinary-in">
          <div className="ah-ordinary-head">
            <b>{name}</b>
          </div>
          {box.told ? <p>{lead}</p> : null}
          {row ? (
            <div className="ah-ordinary-row">
              <button
                type="button"
                tabIndex={-1}
                data-testid="ordinary-others"
                onClick={() => {
                  const at = box.el;
                  const pointer = lastPointer;
                  lastPointer = pointer;
                  stepIntoExplain(at);
                }}
              >
                {t.others}
                {typing ? null : <kbd>?</kbd>}
              </button>
            </div>
          ) : null}
        </div>
      </Surface>
    </div>,
    box.el.closest(
      "main, nav, aside:not([role]), [role='main'], [role='navigation'], [role='complementary']",
    ) ?? document.body,
  );
}

function HeldNote({
  held,
  leaving,
  touch,
}: {
  held: Held;
  leaving: boolean;
  touch: boolean;
}) {
  const t = useText(ordinaryExplanationsText);
  const explain = useText(explainModeText);
  const card = explain.cards[held.id] as {
    name: string;
    lead: string;
    grey?: string;
  };
  const el = held.el;
  const disabled =
    el.matches('[disabled], [aria-disabled="true"], [data-disabled]') ||
    !!el.closest('[aria-disabled="true"]');
  const text =
    disabled && card.grey ? sentences(card.lead, card.grey) : card.lead;
  return (
    <PinnedNote
      el={el}
      name={card.name}
      touch={touch}
      leaving={leaving}
      motion={held.motion}
      onClose={() => releaseExplanation("close")}
      onLost={(gone) => releaseExplanation(gone ? "gone" : "away")}
      foot={
        <button
          type="button"
          data-testid="pin-others"
          onClick={() => {
            const target = held.el;
            releaseExplanation("others");
            stepIntoExplain(target);
          }}
        >
          {t.others}
        </button>
      }
    >
      <span>{text}</span>
    </PinnedNote>
  );
}

/** The browser's part of explanations in ordinary use: the growing box at
 * the pointer, and the one explanation held to a control in this tab. */
export function OrdinaryExplanations({ locationKey }: { locationKey: string }) {
  const mode = useExplainState();
  const t = useText(ordinaryExplanationsText);
  const explain = useText(explainModeText);
  const placeWords = useText(agentShowText);
  const { held } = usePinned();
  const [touch] = useState(touchScreen);
  const [going, setGoing] = useState<Held>();
  const last = useRef<Held | undefined>(undefined);
  const wasOn = useRef(false);
  const announced = useRef<
    | {
        key: number;
        place: ReturnType<typeof placeKeyOf>;
      }
    | undefined
  >(undefined);

  useEffect(() => {
    setPinnedEnabled(true);
    return () => setPinnedEnabled(false);
  }, []);

  useEffect(() => {
    if (mode.on && !wasOn.current) memory.uses += 1;
    wasOn.current = mode.on;
  }, [mode.on]);

  // It fades where it was, unless its control has gone.
  useEffect(() => {
    const old = last.current;
    last.current = held ?? undefined;
    if (held || !old || !old.el.isConnected) {
      setGoing(undefined);
      return;
    }
    setGoing(old);
    const timer = window.setTimeout(() => setGoing(undefined), 120);
    return () => clearTimeout(timer);
  }, [held]);

  // A page or conversation change lets it go.
  const lastLocation = useRef(locationKey);
  useEffect(() => {
    if (lastLocation.current === locationKey) return;
    lastLocation.current = locationKey;
    if (getPinnedHeld()) releaseExplanation("page");
  }, [locationKey]);

  // Entering Explain mode lets the held explanation go unless the step
  // already handed it over.
  useEffect(() => {
    if (mode.on) releaseExplanation("stop");
  }, [mode.on]);

  // Round 3's reasons to let go, and the order of Esc: an open menu takes it
  // first, then the held explanation, then the agent's work.
  useEffect(() => {
    const owns = (target: EventTarget | null) =>
      target instanceof Element && !!target.closest(".ah-pin");
    const onKey = (e: KeyboardEvent) => {
      const held = getPinnedHeld();
      if (!held || isImeKey(e)) return;
      if (e.key === "Escape") {
        const menu = document.querySelector(
          '[role="menu"], [role="listbox"], [role="dialog"], [role="alertdialog"], .ah-popover',
        );
        if (menu && !menu.contains(held.el)) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        releaseExplanation("esc");
        return;
      }
      if (
        e.key === "Enter" &&
        !e.shiftKey &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        e.target instanceof Element &&
        e.target.closest('[data-testid="message-input"]')
      )
        releaseExplanation("send");
    };
    const onClick = (e: MouseEvent) => {
      const held = getPinnedHeld();
      if (
        !held ||
        !(e.target instanceof Node) ||
        !document.body.contains(e.target)
      )
        return;
      if (owns(e.target)) return;
      if (
        held.el.contains(e.target) &&
        !(
          e.target instanceof Element &&
          e.target.closest("textarea, input, [contenteditable='true']")
        )
      ) {
        releaseExplanation("press");
        return;
      }
      if (
        e.target instanceof Element &&
        e.target.closest('[data-testid="send"]')
      ) {
        releaseExplanation("send");
        return;
      }
      if (touchScreen()) releaseExplanation("tap");
    };
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("click", onClick, true);
    };
  }, []);

  const shown = mode.on ? undefined : (held ?? going);
  if (held && announced.current?.key !== held.key)
    announced.current = { key: held.key, place: placeKeyOf(held.el) };
  let said = "";
  if (held) {
    const card = explain.cards[held.id] as {
      name: string;
      lead: string;
      grey?: string;
    };
    const disabled =
      held.el.matches('[disabled], [aria-disabled="true"], [data-disabled]') ||
      !!held.el.closest('[aria-disabled="true"]');
    const text =
      disabled && card.grey ? sentences(card.lead, card.grey) : card.lead;
    said = t.said(
      card.name,
      placeWords.where[announced.current?.place ?? "gone"],
      text,
    );
  }
  return (
    <>
      <div
        className="ah-visually-hidden ah-ordinary-said"
        role="status"
        data-testid="ordinary-said"
      >
        {said}
      </div>
      {shown ? (
        <HeldNote key={shown.key} held={shown} leaving={!held} touch={touch} />
      ) : null}
      <PointerHelp />
    </>
  );
}

```
