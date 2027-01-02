import {
  Fragment,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useLanguage, useText } from "../i18n";
import { serverBrowserText } from "../text/serverBrowser";
import {
  backwards,
  both,
  type Dot,
  ease,
  end,
  home,
  keyed,
  type Look,
  type Pace,
  type Part,
  pace,
  parts,
  waitWords,
} from "./browserWait";
import { ControlButton } from "./ControlElements";
import { Icon } from "./Icon";
import "./BrowserWait.css";

const reduced = () =>
  typeof window !== "undefined" &&
  !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

function canAnimate(el: Element | null | undefined): el is HTMLElement {
  return !!el && typeof (el as HTMLElement).animate === "function";
}

/** A keyframe set on the real element, holding its first frame while delayed. */
function animate(
  el: Element | null | undefined,
  frames: Keyframe[],
  delay: number,
  duration: number,
  name: string,
  easing = ease,
  pseudo?: string,
) {
  if (!canAnimate(el) || !duration) return undefined;
  return el.animate(frames, {
    id: `wait-${name}`,
    delay,
    duration,
    fill: "backwards",
    easing,
    pseudoElement: pseudo,
  });
}

export function WindowMark({
  waiting = false,
  dot,
  size = 20,
  className,
}: {
  waiting?: boolean;
  dot?: Dot;
  size?: number;
  className?: string;
}) {
  const table = parts(pace, dot);
  const at = (name: string) => {
    const { frames, origin } = table[name];
    const {
      easing: _easing,
      offset: _offset,
      ...style
    } = frames[waiting ? frames.length - 1 : 0];
    return {
      className: name,
      style: { ...style, transformOrigin: origin },
    };
  };
  return (
    <svg
      className={`window-mark${className ? ` ${className}` : ""}`}
      data-wait={waiting || undefined}
      data-dot={dot}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <g {...at("window")}>
        <rect x="3" y="4.5" width="18" height="15" rx="2.5" />
        <path {...at("bar")} d="M3 9.5h18" />
      </g>
      <path {...at("stem")} d="M12 14v-4" />
      <path {...at("point")} d="M12 17.7h.01" />
      <g {...at("run")} stroke="none">
        <circle className="halo" cx={22.8} cy={21.6} r={7.2} />
        <circle className="light" cx={22.8} cy={21.6} r={4.8} />
      </g>
    </svg>
  );
}

/** The whole text is laid out from the start and its letters are only unseen,
 * so nothing slides under the eye as it is typed. A caret stands ready at every
 * stop; being out of the flow, it takes no room and needs no measuring. */
export function Typed({ keys }: { keys: readonly string[] }) {
  const positions: { key: string; letter: string }[] = [];
  let prefix = "";
  for (const letter of keys) {
    prefix += letter;
    positions.push({ key: prefix, letter });
  }
  return (
    <span className="w">
      <i className="caret" />
      {positions.map(({ key, letter }) => (
        <Fragment key={key}>
          <span className="letter">{letter}</span>
          <i className="caret" />
        </Fragment>
      ))}
    </span>
  );
}

type Run = {
  clock: Animation;
  to: boolean;
  total: number;
  pace: Pace;
  animations: Animation[];
  cleanup?: () => void;
};
const runs = new WeakMap<Element, Run>();

function cancelRun(el: Element) {
  const run = runs.get(el);
  if (!run) return;
  runs.delete(el);
  for (const a of run.animations) a.cancel();
  run.cleanup?.();
}

function momentOf(el: Element) {
  const run = runs.get(el);
  if (!run) return undefined;
  const clock = run.clock;
  if (clock.playState === "finished" || clock.playState === "idle")
    return undefined;
  const t = Math.min(
    1,
    Math.max(0, Number(clock.currentTime ?? 0) / run.total),
  );
  const tile = getComputedStyle(el, "::before");
  return {
    p: run.to ? t : 1 - t,
    pace: run.pace,
    ink: getComputedStyle(el).color,
    ground: tile.backgroundColor,
    line: tile.boxShadow,
  };
}

function clearReturn(el: Element, word: HTMLElement | null) {
  el.removeAttribute("data-wait-returning");
  if (!word) return;
  for (const key of [
    "position",
    "left",
    "top",
    "right",
    "bottom",
    "width",
    "height",
    "margin",
  ])
    word.style.removeProperty(key);
}

function neighbours(el: Element) {
  const list: HTMLElement[] = [];
  for (let n = el.nextElementSibling; n; n = n.nextElementSibling)
    list.push(n as HTMLElement);
  return list;
}

/** The layout position, without a movement that is still on its way. */
function layoutY(node: Element) {
  const y = node.getBoundingClientRect().y;
  const transform = getComputedStyle(node).transform;
  if (!transform || transform === "none") return y;
  try {
    return y - new DOMMatrixReadOnly(transform).m42;
  } catch {
    return y;
  }
}

const simple = (
  span: readonly [number, number],
  from: Look,
  to: Look,
  easing = both,
): Part => ({
  at: span[0],
  ms: span[1],
  frames: [{ ...from, easing }, { ...to }],
});

export type BrowserWaitPlace = {
  testId: string;
  label: string;
  shortLabel: string;
  count?: string;
  alert?: string;
  state?: string;
  stateText?: ReactNode;
  wait: { flag: string; name: string; restored?: boolean };
};

/** The browser's place in the strip, collapsed rail or phone drawer. The same
 * elements stay mounted in both states, so the way back runs the table
 * backwards without a copy of the word. */
export function BrowserWaitPlaceButton({
  place: p,
  layout,
  said,
  className,
  onClick,
}: {
  place: BrowserWaitPlace;
  layout: "strip" | "flow" | "rows";
  said: string;
  className: string;
  onClick: () => void;
}) {
  const language = useLanguage();
  const rows = layout === "rows";
  const waiting = p.state === "ask";
  const wait = p.wait;
  const words = waitWords(wait.name, wait.flag, language, rows);
  const button = useRef<HTMLButtonElement>(null);
  const pic = useRef<HTMLSpanElement>(null);
  const name = useRef<HTMLSpanElement>(null);
  const state = useRef<HTMLSpanElement>(null);
  const word = useRef<HTMLSpanElement>(null);
  const ordinary = useRef<ReactNode>(p.stateText);
  if (!waiting) ordinary.current = p.stateText;
  const ordinaryText = waiting ? ordinary.current : p.stateText;

  const renderedWaiting = useRef(waiting);
  const pending = useRef<
    | {
        oldWaiting: boolean;
        rect: DOMRect;
        pic: number;
        name: number;
        below: number[];
        wordRect?: DOMRect;
        now: ReturnType<typeof momentOf>;
      }
    | undefined
  >(undefined);
  if (renderedWaiting.current !== waiting) {
    const el = button.current;
    if (el) {
      const picEl = pic.current;
      const nameEl = rows
        ? name.current
        : (el.querySelector<HTMLElement>(".wait-name") ?? name.current);
      pending.current = {
        oldWaiting: renderedWaiting.current,
        rect: el.getBoundingClientRect(),
        pic: picEl ? layoutY(picEl) : 0,
        name: nameEl ? layoutY(nameEl) : 0,
        below: neighbours(el).map(layoutY),
        wordRect: word.current?.getBoundingClientRect(),
        now: momentOf(el),
      };
    }
    renderedWaiting.current = waiting;
  }

  useLayoutEffect(() => {
    const before = pending.current;
    pending.current = undefined;
    const el = button.current;
    const wordEl = word.current;
    if (!before || !el) return;
    cancelRun(el);
    clearReturn(el, wordEl);
    // A page opened while the request already waits shows the finished state.
    if (waiting && !before.oldWaiting && wait.restored) return;
    if (reduced() || before.oldWaiting === waiting) return;
    const to = waiting;
    if (!to && before.wordRect && wordEl) {
      const rect = el.getBoundingClientRect();
      el.setAttribute("data-wait-returning", "");
      Object.assign(wordEl.style, {
        position: "absolute",
        left: `${before.wordRect.left - rect.left}px`,
        top: `${before.wordRect.top - rect.top}px`,
        right: "auto",
        bottom: "auto",
        width: `${before.wordRect.width}px`,
        height: `${before.wordRect.height}px`,
        margin: "0",
      });
    }
    const n = (rows ? words.wholeKeys : words.restKeys).length;
    const current = before.now?.pace ?? (to ? pace : home);
    const total = end(current, n);
    const k = to ? 1 : current.back / total;
    const from =
      (before.now ? (to ? before.now.p : 1 - before.now.p) : 0) * total * k;
    const animations: Animation[] = [];
    const add = (a: Animation | undefined) => {
      if (a) animations.push(a);
      return a;
    };
    const clock = add(animate(el, [{}, {}], 0, total * k, "clock", "linear"));
    if (!clock) {
      clearReturn(el, wordEl);
      return;
    }
    const run: Run = {
      clock,
      to,
      total: total * k,
      pace: current,
      animations,
      cleanup: to ? undefined : () => clearReturn(el, wordEl),
    };
    runs.set(el, run);
    clock.currentTime = from;
    clock.onfinish = () => {
      if (runs.get(el) !== run) return;
      runs.delete(el);
      run.cleanup?.();
    };
    const runPart = (
      target: Element | null | undefined,
      part: Part | undefined,
      partName: string,
      pseudo?: string,
    ) => {
      if (!target || !part) return;
      const t = to ? part : backwards(part, total);
      const a = add(
        animate(
          target,
          t.frames,
          t.at * k,
          t.ms * k,
          partName,
          "linear",
          pseudo,
        ),
      );
      if (a) a.currentTime = from;
    };

    const svg = el.querySelector<SVGElement>(".window-mark");
    if (svg) {
      const table = parts(current, svg.dataset.dot as Dot);
      for (const [partName, part] of Object.entries(table))
        runPart(svg.querySelector(`.${partName}`), part, partName);
    }

    const plain = {
      ink: "var(--ah-ink-2)",
      ground: "transparent",
      line: "inset 3px 0 transparent",
    };
    const blue = {
      ink: "var(--ah-turn)",
      ground: "var(--ah-turn-soft)",
      line: "inset 3px 0 var(--ah-turn)",
    };
    const aInk = before.now?.ink ?? (to ? plain.ink : blue.ink);
    const bInk = to ? blue.ink : plain.ink;
    const aGround = before.now?.ground ?? (to ? plain.ground : blue.ground);
    const bGround = to ? blue.ground : plain.ground;
    const aLine = before.now?.line ?? (to ? plain.line : blue.line);
    const bLine = to ? blue.line : plain.line;
    const [colourAt, colourMs] = to
      ? current.colour
      : ([0, total * 0.8] as const);
    const colourStart = before.now ? 0 : colourAt * k;
    add(
      animate(
        el,
        [{ color: aInk }, { color: bInk }],
        colourStart,
        colourMs * k,
        "colour",
        ease,
      ),
    );
    add(
      animate(
        el,
        [
          { backgroundColor: aGround, boxShadow: aLine },
          { backgroundColor: bGround, boxShadow: bLine },
        ],
        colourStart,
        colourMs * k,
        "ground",
        ease,
        "::before",
      ),
    );

    const rect = el.getBoundingClientRect();
    const scale = rect.width / el.offsetWidth;
    const shift = (beforeY: number, afterY: number, here = true) => {
      const d = (beforeY - afterY) / scale;
      if (Math.abs(d) < 0.3) return undefined;
      const span = to ? d : -d;
      const [a, b] = here === to ? [span, 0] : [0, -span];
      return simple(
        current.room,
        { transform: `translateY(${a}px)` },
        { transform: `translateY(${b}px)` },
      );
    };
    const picEl = pic.current;
    if (picEl) runPart(picEl, shift(before.pic, layoutY(picEl)), "room");
    if (!rows) {
      // Move only the name text, not the box that holds the returning word:
      // a transformed ancestor would become the word's containing block.
      const nameEl =
        el.querySelector<HTMLElement>(".wait-name") ?? name.current;
      if (nameEl) runPart(nameEl, shift(before.name, layoutY(nameEl)), "room");
    }
    neighbours(el).forEach((n, i) => {
      if (before.below[i] !== undefined)
        runPart(n, shift(before.below[i], layoutY(n)), "room");
    });
    if (!rows) {
      const top = (before.rect.top - rect.top) / scale;
      const bottom = (rect.bottom - before.rect.bottom) / scale;
      if (Math.abs(top) + Math.abs(bottom) > 0.3) {
        if (to) {
          const cut = (a: number, b: number) => ({
            clipPath: `inset(${a}px 0px ${b}px 0px round 0px var(--ah-r-md) var(--ah-r-md) 0px)`,
          });
          runPart(el, simple(current.room, cut(top, bottom), cut(0, 0)), "box");
        } else
          runPart(
            el,
            simple(
              current.room,
              { top: "0px", bottom: "0px" },
              { top: `${top}px`, bottom: `${bottom}px` },
            ),
            "box",
            "::before",
          );
      }
    }

    const keys = keyed(n, current, { type: current.word });
    const typed = (
      root: Element | null | undefined,
      kk: ReturnType<typeof keyed>,
    ) => {
      root?.querySelectorAll(".letter").forEach((node, i) => {
        runPart(node, kk.letter(i), "key");
      });
      root?.querySelectorAll(".caret").forEach((node, i) => {
        runPart(node, kk.caret(i), "caret");
      });
    };
    if (rows) {
      const at = current.caret?.from ?? current.word.at;
      runPart(
        el.querySelector(".wait-state-ordinary"),
        simple(
          [Math.max(0, at - 180), 180],
          { opacity: 1 },
          { opacity: 0 },
          ease,
        ),
        "prior",
      );
    }
    typed(el.querySelector(".wait-word .w"), keys);
  }, [waiting, wait.restored, words.wholeKeys, words.restKeys, rows]);

  useEffect(
    () => () => {
      if (button.current) cancelRun(button.current);
    },
    [],
  );
  useEffect(() => {
    const media = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!media) return;
    const stop = () => {
      if (!media.matches) return;
      const el = button.current;
      if (el) {
        cancelRun(el);
        clearReturn(el, word.current);
      }
    };
    media.addEventListener?.("change", stop);
    return () => media.removeEventListener?.("change", stop);
  }, []);

  const dot: Dot =
    p.state === "person"
      ? "person"
      : p.state === "agent" || p.state === "ask"
        ? "agent"
        : undefined;
  return (
    <button
      ref={button}
      type="button"
      className={className}
      data-testid={p.testId}
      aria-label={said}
      title={rows ? undefined : said}
      data-state={p.state}
      data-wait-label=""
      onClick={onClick}
    >
      <span className="ah-nsp-pic" ref={pic}>
        <WindowMark waiting={waiting} dot={dot} />
        {p.count ? <span className="ah-nsp-count">{p.count}</span> : null}
        {p.alert ? <span className="alarm-dot" aria-hidden="true" /> : null}
      </span>
      {rows ? (
        <>
          <span className="ah-nsp-name" ref={name}>
            {p.label}
          </span>
          <span className="ah-nsp-state" ref={state}>
            <span className="wait-state-ordinary" aria-hidden="true">
              {ordinaryText}
            </span>
            <span className="wait-word" ref={word} aria-hidden="true">
              <Typed keys={words.wholeKeys} />
            </span>
          </span>
        </>
      ) : (
        <span className="ah-nsp-name" ref={name}>
          <span className="wait-name" aria-hidden="true">
            <Typed keys={words.nameKeys} />
          </span>
          <span className="wait-word" ref={word} aria-hidden="true">
            <Typed keys={words.restKeys} />
          </span>
        </span>
      )}
    </button>
  );
}

// ---------------------------------------------------------------------------
// The header's mark: Siirto, with the icon already finished.

type HeaderSnap = {
  oldWaiting: boolean;
  headerRect?: DOMRect;
  headerOpacity?: number;
  headerTransform?: string;
  title?: { rect: DOMRect; copy: HTMLElement; width: number };
  activity?: { rect: DOMRect };
  frame?: HTMLElement | null;
};

export function BrowserWaitHeader({
  open,
  waiting = true,
  restored = false,
}: {
  open: () => void;
  waiting?: boolean;
  restored?: boolean;
}) {
  const txt = useText(serverBrowserText);
  const anchor = useRef<HTMLSpanElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const renderedWaiting = useRef(waiting);
  const pending = useRef<HeaderSnap | undefined>(undefined);
  const leaving = useRef(false);
  const [, refresh] = useState(0);
  const animations = useRef(new Set<Animation>());
  const ghosts = useRef(new Set<HTMLElement>());

  if (renderedWaiting.current !== waiting) {
    const anchorEl = anchor.current;
    const frame =
      anchorEl?.closest<HTMLElement>(".ah-agent-header") ??
      anchorEl?.parentElement ??
      null;
    const title = frame?.querySelector<HTMLElement>(".ah-title-row") ?? null;
    const activity =
      frame?.querySelector<HTMLElement>(".ah-header-activity") ?? null;
    const btn = button.current;
    const titleRect = title?.offsetWidth
      ? title.getBoundingClientRect()
      : undefined;
    const opacity = btn
      ? Number.parseFloat(getComputedStyle(btn).opacity)
      : undefined;
    const transform = btn ? getComputedStyle(btn).transform : undefined;
    pending.current = {
      oldWaiting: renderedWaiting.current,
      headerRect: btn?.getBoundingClientRect(),
      headerOpacity:
        opacity !== undefined && Number.isFinite(opacity) ? opacity : 1,
      headerTransform:
        transform && transform !== "none" ? transform : undefined,
      title:
        title && titleRect
          ? {
              rect: titleRect,
              copy: title.cloneNode(true) as HTMLElement,
              width: titleRect.width,
            }
          : undefined,
      activity: activity?.offsetWidth
        ? { rect: activity.getBoundingClientRect() }
        : undefined,
      frame,
    };
    renderedWaiting.current = waiting;
  }
  const show =
    waiting ||
    leaving.current ||
    (pending.current?.oldWaiting && !waiting) ||
    false;

  useLayoutEffect(() => {
    const snap = pending.current;
    pending.current = undefined;
    if (!snap) return;
    const btn = button.current;
    const stop = () => {
      for (const a of animations.current) a.cancel();
      animations.current.clear();
      for (const g of ghosts.current) g.remove();
      ghosts.current.clear();
    };
    stop();
    if (waiting && !snap.oldWaiting && restored) {
      leaving.current = false;
      if (btn) {
        btn.style.removeProperty("position");
        btn.style.removeProperty("left");
        btn.style.removeProperty("top");
        btn.style.removeProperty("width");
        btn.style.removeProperty("height");
        btn.style.removeProperty("margin");
        btn.style.removeProperty("z-index");
        btn.style.removeProperty("pointer-events");
      }
      return;
    }
    if (reduced()) {
      leaving.current = false;
      if (!waiting) refresh((n) => n + 1);
      return;
    }
    const to = waiting;
    if (to) {
      leaving.current = false;
      if (btn) {
        for (const key of [
          "position",
          "left",
          "top",
          "width",
          "height",
          "margin",
          "z-index",
          "pointer-events",
        ])
          btn.style.removeProperty(key);
        const continuing = !!snap.headerRect;
        const a = animate(
          btn,
          [
            {
              opacity: continuing ? (snap.headerOpacity ?? 1) : 0,
              transform: continuing
                ? (snap.headerTransform ?? "none")
                : "translateX(18px)",
            },
            { opacity: 1, transform: "none" },
          ],
          continuing ? 0 : 260,
          310,
          "header-slide",
        );
        if (a) animations.current.add(a);
      }
    } else {
      leaving.current = true;
      if (btn && snap.headerRect) {
        const r = snap.headerRect;
        Object.assign(btn.style, {
          position: "fixed",
          left: `${r.left}px`,
          top: `${r.top}px`,
          width: `${r.width}px`,
          height: `${r.height}px`,
          margin: "0",
          zIndex: "3",
          pointerEvents: "none",
        });
        const a = animate(
          btn,
          [
            {
              opacity: snap.headerOpacity ?? 1,
              transform: snap.headerTransform ?? "none",
            },
            { opacity: 0, transform: "translateY(-8px)" },
          ],
          0,
          190,
          "header-leave",
        );
        if (a) {
          animations.current.add(a);
          a.onfinish = () => {
            if (animations.current.has(a)) animations.current.delete(a);
            const el = button.current;
            if (el) {
              for (const key of [
                "position",
                "left",
                "top",
                "width",
                "height",
                "margin",
                "z-index",
                "pointer-events",
              ])
                el.style.removeProperty(key);
            }
            leaving.current = false;
            refresh((n) => n + 1);
          };
        } else {
          leaving.current = false;
          refresh((n) => n + 1);
        }
      } else {
        leaving.current = false;
      }
    }
    const frame = snap.frame;
    if (!frame) return;
    const titleNode = frame.querySelector<HTMLElement>(".ah-title-row");
    const titleRect = titleNode?.offsetWidth
      ? titleNode.getBoundingClientRect()
      : undefined;
    const titleChanged =
      !!snap.title &&
      !!titleNode &&
      !!titleRect &&
      Math.abs(snap.title.width - titleRect.width) > 1;
    const delay = to ? 200 : 0;
    const cut = (width: number) => `inset(0 ${width}px 0 0)`;
    const titleParent = titleNode?.parentElement ?? frame;
    if (titleChanged && snap.title && titleNode && titleRect) {
      const phone =
        typeof window !== "undefined" &&
        !!window.matchMedia?.("(max-width: 800px)").matches;
      const prior = snap.title.copy;
      prior.inert = true;
      prior.setAttribute("aria-hidden", "true");
      prior.classList.add("sb-wait-title-ghost");
      for (const node of [prior, ...prior.querySelectorAll("*")]) {
        node.removeAttribute("id");
        node.removeAttribute("data-testid");
        node.removeAttribute("href");
      }
      Object.assign(prior.style, {
        position: "fixed",
        left: `${snap.title.rect.left}px`,
        top: `${snap.title.rect.top}px`,
        width: `${snap.title.rect.width}px`,
        height: `${snap.title.rect.height}px`,
        margin: "0",
        zIndex: "3",
        pointerEvents: "none",
      });
      titleParent.append(prior);
      ghosts.current.add(prior);
      const removePrior = () => {
        prior.remove();
        ghosts.current.delete(prior);
      };
      const diff = Math.abs(prior.offsetWidth - titleNode.offsetWidth);
      if (!phone) {
        const a = animate(
          prior,
          [
            { clipPath: cut(0) },
            { clipPath: cut(to ? diff + 32 : 32), opacity: 0 },
          ],
          delay,
          230,
          "shorten",
          ease,
        );
        if (a) {
          animations.current.add(a);
          a.onfinish = removePrior;
        }
        const b = animate(
          titleNode,
          [{ clipPath: cut(to ? 32 : diff + 32) }, { clipPath: cut(0) }],
          delay + 80,
          200,
          "title",
          ease,
        );
        if (b) animations.current.add(b);
      } else {
        const a = animate(
          prior,
          [{ opacity: 1 }, { opacity: 0 }],
          delay,
          160,
          "shorten",
          ease,
        );
        if (a) {
          animations.current.add(a);
          a.onfinish = removePrior;
        }
        const b = animate(
          titleNode,
          [{ opacity: 0 }, { opacity: 1 }],
          delay + 50,
          160,
          "title",
          ease,
        );
        if (b) animations.current.add(b);
      }
    }
    const activityNode = frame.querySelector<HTMLElement>(
      ".ah-header-activity",
    );
    if (snap.activity && activityNode?.offsetWidth) {
      const r = activityNode.getBoundingClientRect();
      const x = snap.activity.rect.left - r.left;
      const y = snap.activity.rect.top - r.top;
      if (Math.abs(x) + Math.abs(y) > 0.5) {
        const a = animate(
          activityNode,
          [{ transform: `translate(${x}px,${y}px)` }, { transform: "none" }],
          delay,
          260,
          "shift",
          ease,
        );
        if (a) animations.current.add(a);
      }
    }
  }, [waiting, restored]);

  useEffect(
    () => () => {
      for (const a of animations.current) a.cancel();
      animations.current.clear();
      for (const g of ghosts.current) g.remove();
      ghosts.current.clear();
    },
    [],
  );
  useEffect(() => {
    const media = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!media) return;
    const stop = () => {
      if (!media.matches) return;
      for (const a of animations.current) a.cancel();
      animations.current.clear();
      for (const g of ghosts.current) g.remove();
      ghosts.current.clear();
      if (!waiting && leaving.current) {
        leaving.current = false;
        refresh((n) => n + 1);
      }
    };
    media.addEventListener?.("change", stop);
    return () => media.removeEventListener?.("change", stop);
  }, [waiting]);

  return (
    <>
      <span hidden ref={anchor} />
      {show ? (
        <ControlButton
          ref={button}
          variant="quiet"
          size="row"
          presentation="pill"
          className="sb-wait-header"
          data-testid="browser-wait-header"
          aria-label={txt.rail.said.askUnknown}
          onPress={() => open()}
        >
          <span className="sb-wait-flag" aria-hidden="true">
            <WindowMark waiting size={16} />
            <span className="sb-wait-words">{txt.waitFlag}</span>
          </span>
        </ControlButton>
      ) : null}
    </>
  );
}

/** The row's mark appears with Siirto, already finished. */
export function BrowserRowMark({
  state,
  restored,
}: {
  state: "working" | "ask" | "control";
  restored?: boolean;
}) {
  const txt = useText(serverBrowserText);
  const ref = useRef<HTMLSpanElement>(null);
  const previous = useRef<typeof state | undefined>(undefined);
  useLayoutEffect(() => {
    const was = previous.current;
    previous.current = state;
    const el = ref.current;
    if (!el || state !== "ask" || was === "ask" || restored) return;
    if (reduced() || !canAnimate(el)) return;
    const animation = animate(
      el,
      [
        { opacity: 0, transform: "translateX(18px)" },
        { opacity: 1, transform: "none" },
      ],
      220,
      310,
      "row-slide",
      ease,
    );
    return () => animation?.cancel();
  }, [state, restored]);
  return (
    <span
      ref={ref}
      className="sb-rowmark"
      data-testid="row-browser"
      data-state={state}
      aria-hidden="true"
    >
      {state === "ask" ? (
        <span className="sb-wait-flag">
          <WindowMark waiting size={16} />
        </span>
      ) : (
        <>
          <Icon name={state === "control" ? "user" : "browser"} />
          {state === "control" ? txt.row.control : null}
        </>
      )}
    </span>
  );
}
