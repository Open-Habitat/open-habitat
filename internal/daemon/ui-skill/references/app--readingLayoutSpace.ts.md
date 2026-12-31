# app/readingLayoutSpace.ts

Generated from web/src/app/readingLayoutSpace.ts; do not edit.

```tsx
import { type RefObject, useCallback, useLayoutEffect, useRef } from "react";
import type { SendWindowEvent } from "./nextWaiting";

export const tailReadingSpace = "--ah-reading-space";
const inlineSpace = "--ah-reading-inline-space";

// A visually hidden status node can be the first DOM child even though it
// takes no space in the stream. Its zero rect isn't a reading anchor.
export function readingContentBounds(viewport: HTMLElement) {
  let first: DOMRect | undefined;
  let last: DOMRect | undefined;
  for (
    let node = viewport.firstElementChild;
    node;
    node = node.nextElementSibling
  ) {
    const rect = node.getBoundingClientRect();
    if (rect.height) {
      first = rect;
      break;
    }
  }
  if (!first) return;
  for (
    let node = viewport.lastElementChild;
    node;
    node = node.previousElementSibling
  ) {
    const rect = node.getBoundingClientRect();
    if (rect.height) {
      last = rect;
      break;
    }
  }
  return { top: first.top, bottom: (last ?? first).bottom };
}

type Layout = {
  width: number;
  windowHeight: number;
  top: number;
  height: number;
  content: number;
  maxScroll: number;
  topAligned: boolean;
  reading: boolean;
  contentKey?: string;
  reply?: { node: HTMLElement; text: string; offset: number };
  replyText?: string;
  kept?: Map<string, { space: number; beforeReply: boolean }>;
};

/** Leave a following reader where the last layout put them when space is
 * removed around their text. The actual change in available height and in
 * rendered content is the budget; no footer or status row participates. */
export function useReadingLayoutSpace({
  feed,
  scope,
  following,
  opening,
  live,
  contentKey,
  readingAnchor,
}: {
  feed: RefObject<HTMLElement | null>;
  scope: string;
  following: RefObject<boolean>;
  opening?: RefObject<boolean>;
  live?: boolean;
  contentKey?: string;
  readingAnchor?: RefObject<{ scrollTop?: number } | undefined>;
}) {
  const state = useRef<{
    viewport?: HTMLElement;
    layout?: Layout;
    reading?: boolean;
    held: number;
    inline: number;
    reply?: HTMLElement;
    input?: "action" | "draft";
    frame?: number;
    queueHandoff?: string;
  }>({ held: 0, inline: 0 });
  const latest = useRef({ contentKey, live });
  latest.current = { contentKey, live };
  const setSpace = useCallback(
    (held: number, inline = 0, reply?: HTMLElement) => {
      const s = state.current;
      if (s.held - s.inline !== held - inline) {
        if (held > inline)
          s.viewport?.style.setProperty(tailReadingSpace, `${held - inline}px`);
        else s.viewport?.style.removeProperty(tailReadingSpace);
      }
      if (s.reply !== reply || s.inline !== inline) {
        s.reply?.style.removeProperty(inlineSpace);
        if (inline) reply?.style.setProperty(inlineSpace, `${inline}px`);
        s.reply = reply;
      }
      s.held = held;
      s.inline = inline;
    },
    [],
  );
  const clear = useCallback(() => {
    setSpace(0);
    state.current.layout = undefined;
    state.current.queueHandoff = undefined;
  }, [setSpace]);
  const sendLayoutOutcome = useCallback(
    (event: SendWindowEvent, _command?: string, keptMessage?: string) => {
      if (event !== "pending" && event !== "direct-send") return;
      // A kept bubble still occupies the transcript until this queue send
      // commits. An ordinary send has no such layout to measure against.
      if (keptMessage) state.current.queueHandoff = keptMessage;
      else clear();
    },
    [clear],
  );

  const measure = useCallback(() => {
    const s = state.current;
    const viewport = s.viewport;
    if (
      !viewport ||
      opening?.current ||
      viewport.querySelector("[data-reading-intro]")
    ) {
      clear();
      return;
    }
    const { top, height, width } = viewport.getBoundingClientRect();
    const bounds = height && width ? readingContentBounds(viewport) : undefined;
    if (!bounds) {
      clear();
      return;
    }
    const firstTop = bounds.top;
    const inline = s.reply && viewport.contains(s.reply) ? s.inline : 0;
    const content = bounds.bottom - firstTop - inline;
    // Use the last reply as a second reading anchor. If space vanished before
    // it, keep that part there rather than moving the reply up while keeping
    // everything earlier still. Match its text across the native handoff.
    let reply: Layout["reply"];
    const list = viewport.querySelector(".ah-feed");
    for (
      let row = list?.lastElementChild;
      row;
      row = row.previousElementSibling
    ) {
      const node = Array.from(
        row.querySelectorAll<HTMLElement>("[data-reply-role]"),
      ).at(-1);
      const text = node?.querySelector(".ah-prose")?.textContent;
      if (node && text) {
        reply = {
          node,
          text,
          offset: node.getBoundingClientRect().top - firstTop - inline,
        };
        break;
      }
    }
    let kept: Layout["kept"];
    if (list) {
      const rows = list.querySelectorAll<HTMLElement>(
        ":scope > [data-kept-message]",
      );
      if (rows.length) {
        kept = new Map();
        const gap = Number.parseFloat(getComputedStyle(list).rowGap) || 0;
        for (const row of rows) {
          const key = row.dataset.keptMessage;
          const height = row.getBoundingClientRect().height;
          if (key && height) {
            // The feed can tighten the gap next to an active work row.
            const { marginTop, marginBottom } = getComputedStyle(row);
            kept.set(key, {
              space:
                height +
                gap +
                (parseFloat(marginTop) || 0) +
                (parseFloat(marginBottom) || 0),
              beforeReply: !!(
                reply &&
                row.compareDocumentPosition(reply.node) &
                  Node.DOCUMENT_POSITION_FOLLOWING
              ),
            });
          }
        }
      }
    }
    const previous = s.layout;
    s.reading ||= !opening || !!latest.current.live || !!readingAnchor?.current;
    const next = {
      width,
      height,
      top,
      content,
      reply,
      kept,
      // A stream/native handoff can briefly have no rendered reply at all.
      replyText: reply?.text ?? previous?.replyText,
      windowHeight: window.innerHeight,
      maxScroll: viewport.scrollHeight - viewport.clientHeight,
      topAligned: !!viewport.closest("[data-grow-down]"),
      reading: s.reading,
      contentKey: latest.current.contentKey,
    };
    s.layout = next;
    const handoff = s.queueHandoff;
    const moved =
      handoff && !kept?.has(handoff) ? previous?.kept?.get(handoff) : undefined;
    if (handoff && !kept?.has(handoff)) s.queueHandoff = undefined;
    if (
      !previous ||
      previous.width !== next.width ||
      previous.windowHeight !== next.windowHeight ||
      Math.abs(previous.top - top) >= 1 ||
      previous.contentKey !== next.contentKey
    ) {
      setSpace(0);
      return;
    }
    const growth = height - previous.height;
    // This tab moved its waiting bubble into the composer, not out of the
    // conversation. Ignore only the bubble's loss; other geometry changes in
    // the same layout can still require reading protection.
    const lost = previous.content - content - (moved?.space ?? 0);
    if (
      Math.abs(growth) < 0.1 &&
      Math.abs(lost) < 0.1 &&
      previous.reply?.node === reply?.node &&
      previous.reply?.text === reply?.text
    )
      return;
    if ((next.topAligned && !previous.maxScroll) || s.input === "action") {
      setSpace(0);
    } else if (!following.current) {
      // An scrolled-up reader usually needs no spacer. At the end of the
      // scroll range the browser can still clamp an anchor from under them.
      const savedTop = readingAnchor?.current?.scrollTop;
      if (
        s.input !== "draft" &&
        savedTop !== undefined &&
        (s.held > 0 ||
          (savedTop - viewport.scrollTop >= 1 &&
            next.maxScroll - viewport.scrollTop < 1))
      ) {
        const budget = Math.max(0, s.held + growth + lost);
        setSpace(budget);
        const newEnd = viewport.scrollHeight - viewport.clientHeight;
        setSpace(Math.max(0, budget - Math.max(0, newEnd - savedTop)));
        if (viewport.scrollTop < savedTop && newEnd >= savedTop)
          viewport.scrollTop = savedTop;
      } else {
        setSpace(0);
      }
    } else {
      // A saved work row can still change shape after opening at latest.
      // Its initial height is not a reading place. Preserve geometry inside
      // the transcript only from a layout the reader was already using;
      // a closing footer outside it can still move a settled transcript.
      const readingReply =
        previous.reading && previous.reply?.text === reply?.text
          ? previous.reply
          : undefined;
      const beforeReply =
        readingReply && reply
          ? readingReply.offset -
            reply.offset -
            (moved?.beforeReply ? moved.space : 0)
          : 0;
      // A replacement with different text is content, not a closed row. The
      // regular stream-rebuild guard handles missing intermediate content.
      const retained = next.replyText === previous.replyText ? s.held : 0;
      const available = s.input === "draft" && growth > 0 ? 0 : growth;
      const held = Math.max(
        0,
        retained + available + (readingReply ? lost : Math.min(lost, 0)),
      );
      const local = Math.min(
        held,
        readingReply ? Math.max(0, s.inline + beforeReply) : 0,
      );
      const clampedAtEnd =
        held > s.held &&
        next.maxScroll - viewport.scrollTop < 1 &&
        viewport.scrollTop >= 0;
      setSpace(held, local, local ? reply?.node : undefined);
      if (clampedAtEnd) {
        // Reading the smaller layout can already clamp scrollTop. Restore
        // the end in this same pass, not on the next scroll/resize callback.
        const end = viewport.scrollHeight - viewport.clientHeight;
        if (end - viewport.scrollTop >= 1) viewport.scrollTop = end;
      }
    }
    next.maxScroll = viewport.scrollHeight - viewport.clientHeight;
  }, [clear, following, opening, readingAnchor, setSpace]);

  const noteInput = useCallback(
    (input: "action" | "draft") => {
      const s = state.current;
      s.input = input;
      cancelAnimationFrame(s.frame ?? 0);
      s.frame = requestAnimationFrame(() => {
        measure();
        s.input = undefined;
      });
    },
    [measure],
  );
  const acknowledgeLayoutAction = useCallback(() => {
    // An explicit footer action can take effect in a status update before
    // its acknowledgement arrives. Release any space already held for it.
    clear();
    noteInput("action");
  }, [clear, noteInput]);

  // Create the observer for the actual mounted element, not the turn. Retain
  // the last measurement over React commits, and also cover CSS / DOM changes
  // which do not render this component at all.
  const binding = useRef<
    | {
        viewport: HTMLElement;
        scope: string;
        sync: () => void;
        stop: () => void;
      }
    | undefined
  >(undefined);
  useLayoutEffect(() => {
    const viewport = feed.current;
    if (
      binding.current &&
      (binding.current.viewport !== viewport || binding.current.scope !== scope)
    ) {
      binding.current.stop();
      binding.current = undefined;
    }
    if (!viewport) return;
    if (!binding.current) {
      const s = state.current;
      s.viewport = viewport;
      const observer = new ResizeObserver(measure);
      observer.observe(viewport);
      let children = new Set<Element>();
      const sync = () => {
        const next = new Set(viewport.children);
        for (const child of children)
          if (!next.has(child)) observer.unobserve(child);
        for (const child of next)
          if (!children.has(child)) observer.observe(child);
        children = next;
      };
      const input = new AbortController();
      const noteReading = () => {
        if (s.reading) return;
        s.reading = true;
        measure();
      };
      if (opening)
        for (const event of ["pointerdown", "wheel", "touchmove", "keydown"])
          viewport.addEventListener(event, noteReading, {
            capture: true,
            passive: true,
            signal: input.signal,
          });
      const frame = viewport.parentElement;
      const userAction = (event: Event) => {
        if (
          event.type === "keydown" &&
          !["Enter", " ", "Escape"].includes((event as KeyboardEvent).key)
        )
          return;
        const draft =
          event.type === "input" ||
          event.type === "beforeinput" ||
          event.type === "ah:draft-edit";
        if (
          !draft &&
          (!(event.target instanceof Element) ||
            !event.target.closest(
              'button, a, summary, [role="button"], [role="switch"]',
            ))
        )
          return;
        // A field with native content sizing can have resized by `input`.
        // Sample ahead of edits when possible; classify the input fallback
        // before reading geometry. Never carry intent to a later host update.
        if (event.type !== "input") measure();
        noteInput(draft ? "draft" : "action");
      };
      frame?.addEventListener("beforeinput", userAction, true);
      frame?.addEventListener("input", userAction, true);
      frame?.addEventListener("ah:draft-edit", userAction, true);
      frame?.addEventListener("click", userAction, true);
      frame?.addEventListener("pointerup", userAction, true);
      frame?.addEventListener("keydown", userAction, true);
      binding.current = {
        viewport,
        scope,
        sync,
        stop: () => {
          frame?.removeEventListener("beforeinput", userAction, true);
          frame?.removeEventListener("input", userAction, true);
          frame?.removeEventListener("ah:draft-edit", userAction, true);
          frame?.removeEventListener("click", userAction, true);
          frame?.removeEventListener("pointerup", userAction, true);
          frame?.removeEventListener("keydown", userAction, true);
          cancelAnimationFrame(s.frame ?? 0);
          s.input = undefined;
          input.abort();
          observer.disconnect();
          s.reading = false;
          clear();
          s.viewport = undefined;
        },
      };
    }
    binding.current.sync();
    measure();
  });
  useLayoutEffect(
    () => () => {
      binding.current?.stop();
      binding.current = undefined;
    },
    [],
  );
  const retained = useCallback(() => state.current.held, []);
  return { acknowledgeLayoutAction, clear, retained, sendLayoutOutcome };
}

```
