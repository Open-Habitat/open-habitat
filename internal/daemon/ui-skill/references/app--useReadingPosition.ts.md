# app/useReadingPosition.ts

Generated from web/src/app/useReadingPosition.ts; do not edit.

```tsx
import {
  type Dispatch,
  type RefObject,
  type SetStateAction,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { LiveTurn } from "./conversationEvents";
import type { ConversationStore, ReadingPlace } from "./conversationStore";
import type { HistoryEntry } from "./history";
import { historyWork } from "./historyWork";
import { readingContentBounds, tailReadingSpace } from "./readingLayoutSpace";

/** An authored reading page is not a conversation tail. Derive this from the
 * mounted view rather than duplicating its local guide-selection state. */
export function isReadingIntro(viewport: HTMLElement | null) {
  return !!viewport?.querySelector("[data-reading-intro]");
}

/** Assigning scrollTop, even to its current value, can end the browser's
 * momentum scroll or elastic overscroll mid-gesture, which the reader sees as
 * a sudden jump. So follow the end only when the view is really short of it;
 * an overscrolled end (negative gap) is left to the browser. */
export function scrollToEnd(viewport: HTMLElement) {
  if (viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight >= 1)
    viewport.scrollTop = viewport.scrollHeight;
}

/** Safari reports an elastic overscroll as a scrollTop outside its range. */
function overscrolled(viewport: HTMLElement) {
  return (
    viewport.scrollTop < 0 ||
    viewport.scrollTop > viewport.scrollHeight - viewport.clientHeight + 1
  );
}

/** Match the native call/result rows used by timelineItems, including orphan results. */
export function visibleEntryKeys(entries: HistoryEntry[]): string[] {
  return readingRows(entries).keys;
}

function readingRows(entries: HistoryEntry[]) {
  const { calls, results, markers, visible, attachedTo, deferred } =
    historyWork(entries);
  const keys: string[] = [];
  const owners = new Map<string, string>();
  let first: string | undefined;
  let lastText = false;
  const afterTurn: string[] = [];
  const flush = () => {
    if (first) keys.push(first);
    keys.push(...afterTurn);
    afterTurn.length = 0;
    first = undefined;
    lastText = false;
  };
  for (const entry of visible) {
    if (attachedTo.has(entry)) continue;
    if (deferred.has(entry)) {
      afterTurn.push(entry.entry_key);
      if (!first) flush();
      continue;
    }
    if (entry.kind === "assistant" || entry.provider_limit?.warning) {
      if (first && lastText) flush();
      first ??= entry.entry_key;
      owners.set(entry.entry_key, first);
      lastText =
        entry.blocks?.at(-1)?.type === "text" ||
        (!entry.blocks?.length && !!entry.content.text);
    } else {
      if (
        entry.kind === "user" ||
        entry.kind === "bash" ||
        entry.kind === "unknown" ||
        entry.kind === "rewind" ||
        markers.has(entry.entry_key) ||
        entry.conversation_line
      )
        flush();
      if (
        entry.kind !== "tool" ||
        !entry.tool_call_id ||
        !calls.has(entry.tool_call_id)
      )
        keys.push(entry.entry_key);
    }
  }
  flush();
  for (const [entry, call] of attachedTo)
    owners.set(entry.entry_key, owners.get(call.entry_key) ?? call.entry_key);
  for (const [id, result] of results) {
    const call = calls.get(id);
    if (call)
      owners.set(
        result.entry_key,
        owners.get(call.entry_key) ?? call.entry_key,
      );
  }
  return { keys, owners };
}

/** Separators, recaps and a run's heading have no independent message key. */
export function feedRows(viewport: Element) {
  return viewport.querySelectorAll<HTMLElement>(
    '.ah-feed > li:not([data-kind="day"], [data-kind="since-away"], [data-kind="recap"], :has(> [data-testid="schedule-run-line"]))',
  );
}

/** A result or attachment can join its call's row when older pages arrive. */
export function rowIndexOf(entries: HistoryEntry[], key: string): number {
  const { keys, owners } = readingRows(entries);
  return keys.indexOf(owners.get(key) ?? key);
}

export function readingPlaceAt(
  viewport: HTMLElement,
  entries: HistoryEntry[],
): ReadingPlace | undefined {
  const rows = feedRows(viewport);
  const top = viewport.getBoundingClientRect().top;
  const keys = visibleEntryKeys(entries);
  for (let i = 0; i < rows.length; i++) {
    const rect = rows[i].getBoundingClientRect();
    if (rect.bottom > top && keys[i])
      return {
        key: keys[i],
        offset: rect.top - top,
        tail: entries.at(-1)?.entry_key,
      };
  }
}

/** A cancelled or cut page leaves its cursor in place. The journey stops
 * there; that end of the readable window is not necessarily the beginning. */
export async function pageTowardBeginning(
  store: ConversationStore,
  id: string,
  before: string,
) {
  await store.readOlder(id);
  const window = store.read(id);
  if (!window || window.historyCut || window.next === before)
    throw new Error("older history unavailable");
  return window.next;
}

type Anchor = { key: string; offset: number; scrollTop?: number };
export function useReadingPosition(
  entries: HistoryEntry[],
  next: string | undefined,
  id: string | undefined,
  store: ConversationStore,
) {
  const [unseen, updateUnseen] = useState(0);
  const unseenReplies = useRef(new Set<string>());
  const setUnseen = useCallback<Dispatch<SetStateAction<number>>>((value) => {
    // Existing end/jump paths clear both the count and its identities.
    unseenReplies.current.clear();
    updateUnseen(value);
  }, []);
  const [awayFromLatest, setAwayFromLatest] = useState(false);
  const wasAtBottom = useRef(true);
  const previousTail = useRef<{ id?: string; key?: string }>({
    id,
    key: entries.at(-1)?.entry_key,
  });
  useLayoutEffect(() => {
    const previous = previousTail.current;
    previousTail.current = { id, key: entries.at(-1)?.entry_key };
    if (previous.id !== id || !previous.key || wasAtBottom.current) return;
    const index = entries.findIndex(
      (entry) => entry.entry_key === previous.key,
    );
    if (index < 0) return;
    const replies = newReplies(entries.slice(index + 1));
    for (const reply of replies) unseenReplies.current.add(reply.entry_key);
    if (replies.length) updateUnseen(unseenReplies.current.size);
  }, [id, entries]);
  const feed = useRef<HTMLElement>(null);
  const latest = useRef({ entries, next, unseen });
  latest.current = { entries, next, unseen };
  // Follow and restore only after the opening has picked its destination.
  const opening = useRef(!!id);
  const readingAnchor = useRef<Anchor | undefined>(undefined);
  const followingPress = useRef<Element | undefined>(undefined);
  const selected = useRef(id);
  useLayoutEffect(() => {
    if (selected.current === id) return;
    selected.current = id;
    followingPress.current = undefined;
    readingAnchor.current = undefined;
    wasAtBottom.current = true;
    // A conversation created in this view already has a positioned feed.
    opening.current = false;
    setUnseen(0);
    setAwayFromLatest(false);
  }, [id, setUnseen]);
  // Observe the reply text, not its turn row: a tall turn can start with
  // tools well before the answer reaches the viewport. Scroll checks have
  // no intersection-ratio threshold, so even very tall replies are seen.
  // biome-ignore lint/correctness/useExhaustiveDependencies: entries rebinds after the stream and new reply nodes mount.
  useEffect(() => {
    const viewport = feed.current;
    if (!viewport) return;
    const markVisible = () => {
      if (isReadingIntro(viewport) || !unseenReplies.current.size) return;
      const bounds = viewport.getBoundingClientRect();
      for (const node of viewport.querySelectorAll<HTMLElement>(
        "[data-reply-entry]",
      )) {
        const key = node.dataset.replyEntry;
        if (!key || !unseenReplies.current.has(key)) continue;
        const rect = node.getBoundingClientRect();
        if (
          rect.height > 0 &&
          rect.bottom > bounds.top &&
          rect.top < bounds.bottom
        )
          unseenReplies.current.delete(key);
      }
      updateUnseen(unseenReplies.current.size);
    };
    viewport.addEventListener("scroll", markVisible, { passive: true });
    const observer = new ResizeObserver(markVisible);
    observer.observe(viewport);
    for (const child of viewport.children) observer.observe(child);
    markVisible();
    return () => {
      viewport.removeEventListener("scroll", markVisible);
      observer.disconnect();
    };
  }, [id, entries]);
  const captureAnchor = useCallback(() => {
    const viewport = feed.current;
    if (!viewport || wasAtBottom.current || overscrolled(viewport)) return;
    const place = readingPlaceAt(viewport, latest.current.entries);
    if (place) {
      readingAnchor.current = { ...place, scrollTop: viewport.scrollTop };
      if (id) store.savePosition(id, place);
    }
  }, [id, store]);
  const restoreAnchor = useCallback(
    (anchor: Anchor | undefined, pages: HistoryEntry[]) => {
      const viewport = feed.current;
      if (!viewport || !anchor) return false;
      // The reader's own overscroll returns by itself; a write would cut it.
      if (overscrolled(viewport)) return true;
      if (anchor.scrollTop !== undefined) {
        // Layout can see the new scroll offset before onScroll has saved it.
        // Only compensate for layout at the saved offset (or where the
        // browser clamped it after a shrink), never for that newer scroll.
        const clamped = Math.min(
          anchor.scrollTop,
          Math.max(0, viewport.scrollHeight - viewport.clientHeight),
        );
        if (Math.abs(viewport.scrollTop - clamped) >= 1) return true;
      }
      const row = feedRows(viewport)[rowIndexOf(pages, anchor.key)];
      if (!row) return false;
      const shift =
        row.getBoundingClientRect().top -
        viewport.getBoundingClientRect().top -
        anchor.offset;
      if (Math.abs(shift) >= 1) viewport.scrollTop += shift;
      if (
        readingAnchor.current === anchor &&
        viewport.scrollTop !== anchor.scrollTop
      )
        readingAnchor.current = { ...anchor, scrollTop: viewport.scrollTop };
      return true;
    },
    [],
  );
  /** A returning reader takes back the place they left. Replies that
   * arrived after it are new to them: the jump-to-latest control counts
   * them until they are seen. */
  const adoptPlace = useCallback((place: ReadingPlace) => {
    const pages = latest.current.entries;
    const viewport = feed.current;
    const row = viewport && feedRows(viewport)[rowIndexOf(pages, place.key)];
    // Until its row is laid out the view stays an ordinary opening.
    if (!viewport || !row) return false;
    const tail = place.tail
      ? pages.findIndex((entry) => entry.entry_key === place.tail)
      : -1;
    if (tail >= 0)
      for (const reply of newReplies(pages.slice(tail + 1)))
        unseenReplies.current.add(reply.entry_key);
    wasAtBottom.current = false;
    updateUnseen(unseenReplies.current.size);
    setAwayFromLatest(true);
    // Unlike restoreAnchor, an opening is no reader gesture to protect:
    // the view may still sit past its end where the opening put it.
    viewport.scrollTop +=
      row.getBoundingClientRect().top -
      viewport.getBoundingClientRect().top -
      place.offset;
    readingAnchor.current = {
      key: place.key,
      offset: place.offset,
      scrollTop: viewport.scrollTop,
    };
    return true;
  }, []);
  // Protect every pointer press from host renders/resizes until activation.
  // A following view only lends its anchor until click: scroll-into-view may
  // already have moved it from the bottom, but expanding output must still
  // resume following. A reader's press keeps its lasting reading position.
  // biome-ignore lint/correctness/useExhaustiveDependencies: entries binds when history mounts the stream.
  useEffect(() => {
    const viewport = feed.current;
    if (!viewport) return;
    const interact = (event: Event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const control = target.closest(
        "button, a, input, textarea, select, summary, [tabindex]",
      );
      if (!control || control === viewport || !viewport.contains(control))
        return;
      if (event.type === "focusin" && !wasAtBottom.current) {
        // Focus can synchronously finish lazy layout during pointer-down.
        // Repair that shift now: ResizeObserver may arrive after pointer-up.
        restoreAnchor(readingAnchor.current, latest.current.entries);
        return;
      }
      if (
        event.type === "focusin" &&
        viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight < 1
      )
        return;
      if (event.type === "pointerdown")
        followingPress.current = wasAtBottom.current ? control : undefined;
      wasAtBottom.current = false;
      captureAnchor();
    };
    const release = () => {
      if (!followingPress.current) return;
      followingPress.current = undefined;
      readingAnchor.current = undefined;
      wasAtBottom.current = true;
      if (id) store.savePosition(id);
      if (!isReadingIntro(viewport)) scrollToEnd(viewport);
      setAwayFromLatest(false);
      setUnseen(0);
    };
    const releasedOutside = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !followingPress.current?.contains(event.target)
      )
        release();
    };
    viewport.addEventListener("pointerdown", interact, true);
    viewport.addEventListener("focusin", interact);
    // Click has its target and pointer-up has completed. Capture it because
    // React Aria controls can stop click propagation.
    // Cancellation and releasing elsewhere must not leave following paused.
    document.addEventListener("click", release, true);
    document.addEventListener("pointerup", releasedOutside);
    document.addEventListener("pointercancel", release);
    window.addEventListener("blur", release);
    return () => {
      viewport.removeEventListener("pointerdown", interact, true);
      viewport.removeEventListener("focusin", interact);
      document.removeEventListener("click", release, true);
      document.removeEventListener("pointerup", releasedOutside);
      document.removeEventListener("pointercancel", release);
      window.removeEventListener("blur", release);
    };
  }, [id, entries, captureAnchor, restoreAnchor, setUnseen, store]);
  // Nested history content can finish rendering without changing the window's
  // entries (for example a tool summary). Keep the chosen row in place for
  // those resizes too, not only for host-driven parent renders.
  // biome-ignore lint/correctness/useExhaustiveDependencies: entries rebinds when history mounts the stream.
  useEffect(() => {
    const viewport = feed.current;
    if (!viewport) return;
    const observer = new ResizeObserver(() => {
      if (!opening.current && !wasAtBottom.current)
        restoreAnchor(readingAnchor.current, latest.current.entries);
    });
    observer.observe(viewport);
    for (const child of viewport.children) observer.observe(child);
    return () => observer.disconnect();
  }, [id, entries, restoreAnchor]);
  return {
    feed,
    opening,
    wasAtBottom,
    readingAnchor,
    latest,
    unseen,
    setUnseen,
    awayFromLatest,
    setAwayFromLatest,
    captureAnchor,
    restoreAnchor,
    adoptPlace,
  };
}

/** Native replies with text, not tool results or empty assistant steps. */
function newReplies(entries: HistoryEntry[]) {
  return entries.filter(
    (entry) =>
      entry.kind === "assistant" &&
      (entry.blocks?.some((block) => block.type === "text" && !!block.text) ||
        (!entry.blocks?.length && !!entry.content.text)),
  );
}

/** How far back a return reads for its place, as a search hit does. */
const maxReturnPages = 60;

export function isReadingScrollKey(key: string) {
  return [
    "ArrowUp",
    "PageUp",
    "Home",
    "ArrowDown",
    "PageDown",
    "End",
    " ",
  ].includes(key);
}

/**
 * Brings a conversation back to where its reader left it when they return
 * to it, reading older pages first if the place is no longer in the window.
 * A conversation left at its end has no place and opens at latest, still
 * following. An explicit target (a search hit) wins: `skip` holds it.
 * While the place is being read back, following must not choose intermediate
 * tails. The reader's own navigation in that time cancels the return.
 */
export function useReturnToPlace({
  id,
  store,
  entries,
  next,
  feed,
  skip,
  ready,
  adopt,
  onCancel,
}: {
  id: string | undefined;
  store: ConversationStore;
  entries: HistoryEntry[];
  next: string | undefined;
  feed: RefObject<HTMLElement | null>;
  skip: boolean;
  ready: boolean;
  /** Takes the place as the view's reading anchor if its row was rendered. */
  adopt: (place: ReadingPlace) => void;
  onCancel: (viewport: HTMLElement) => void;
}) {
  const pending = useRef<
    | { id: string; place: ReadingPlace; pages: number; stalls: number }
    | undefined
  >(undefined);
  const opened = useRef<string | undefined>(undefined);
  const loading = useRef(false);
  const [retry, setRetry] = useState(0);
  const latestEntries = useRef(entries);
  latestEntries.current = entries;
  const cancelOpening = useRef(onCancel);
  cancelOpening.current = onCancel;
  // Read on every opening of a conversation, including this view's mount.
  useLayoutEffect(() => {
    if (opened.current === id) return;
    opened.current = id;
    const place = id && !skip ? store.position(id) : undefined;
    pending.current =
      id && place ? { id, place, pages: 0, stalls: 0 } : undefined;
  }, [id, skip, store]);
  useLayoutEffect(() => {
    if (skip) pending.current = undefined;
  }, [skip]);
  useLayoutEffect(() => {
    void retry;
    const wanted = pending.current;
    if (!wanted || wanted.id !== id) return;
    if (rowIndexOf(entries, wanted.place.key) >= 0) {
      if (ready && feed.current) {
        adopt(wanted.place);
        // If a committed view does not render this native row, fall back
        // for this visit without erasing the saved place from disk.
        pending.current = undefined;
      }
      return;
    }
    if (!entries.length && !ready) return;
    if (!next || wanted.pages >= maxReturnPages || wanted.stalls >= 3) {
      // The place is gone (a rewritten or cut history): open at latest.
      pending.current = undefined;
      store.savePosition(wanted.id);
      return;
    }
    if (loading.current) return;
    loading.current = true;
    wanted.pages++;
    const before = entries;
    void store
      .older(wanted.id)
      .catch(() => {})
      .finally(() => {
        loading.current = false;
        // A read that changed nothing (one already in flight, a failure)
        // asks again shortly; three in a row end the return.
        window.setTimeout(() => {
          if (pending.current !== wanted) return;
          if (latestEntries.current === before) wanted.stalls++;
          else wanted.stalls = 0;
          setRetry((n) => n + 1);
        }, 250);
      });
  }, [id, entries, next, feed, adopt, store, retry, ready]);
  // The reader's own scroll while the place is read back is their choice.
  // biome-ignore lint/correctness/useExhaustiveDependencies: entries binds when history mounts the stream.
  useEffect(() => {
    const viewport = feed.current;
    if (!viewport || !pending.current) return;
    const cancel = () => {
      if (!pending.current) return;
      pending.current = undefined;
      cancelOpening.current(viewport);
      setRetry((n) => n + 1);
    };
    const keys = (event: KeyboardEvent) => {
      if (isReadingScrollKey(event.key)) cancel();
    };
    const scrollbar = (event: PointerEvent) => {
      if (event.target === viewport) cancel();
    };
    viewport.addEventListener("wheel", cancel, { passive: true });
    viewport.addEventListener("touchmove", cancel, { passive: true });
    viewport.addEventListener("keydown", keys);
    viewport.addEventListener("pointerdown", scrollbar);
    return () => {
      viewport.removeEventListener("wheel", cancel);
      viewport.removeEventListener("touchmove", cancel);
      viewport.removeEventListener("keydown", keys);
      viewport.removeEventListener("pointerdown", scrollbar);
    };
  }, [feed, id, entries]);
  return pending;
}

/** The reader can take over before history has found the saved place. */
export function giveOpeningToReader(
  viewport: HTMLElement,
  opening: RefObject<boolean>,
  following: RefObject<boolean>,
) {
  opening.current = false;
  following.current = false;
  viewport.removeAttribute("data-positioning-history");
}

// Give the first visible tail a short chance to lay out; a slow dependency
// must not keep the words off screen. This is not the live-tail shrink hold.
const initialTailBudget = 220;

function pendingInView(viewport: HTMLElement) {
  const { top, bottom } = viewport.getBoundingClientRect();
  for (const node of viewport.querySelectorAll(
    ".ah-feed [data-opening-layout-pending]",
  )) {
    const rect = node.getBoundingClientRect();
    if (rect.height > 0 && rect.bottom > top && rect.top < bottom) return true;
  }
  return false;
}

/** Pick the first visible position before followers or anchors take over.
 * Returning to a saved native row runs first; only a view still following
 * can be placed at the new-since-away divider instead of the tail. */
export function useOpeningPosition({
  feed,
  opening,
  following,
  historyReady,
  returning,
  findingHit,
  sinceAway,
  settleTail = false,
}: {
  feed: RefObject<HTMLElement | null>;
  opening: RefObject<boolean>;
  following: RefObject<boolean>;
  historyReady: boolean;
  returning: RefObject<unknown>;
  findingHit: boolean;
  sinceAway: { ready: boolean; place: () => void };
  settleTail?: boolean;
}) {
  const cancelSettling = useRef<(() => void) | undefined>(undefined);
  useLayoutEffect(() => () => cancelSettling.current?.(), []);
  useLayoutEffect(() => {
    const viewport = feed.current;
    if (!viewport) {
      cancelSettling.current?.();
      return;
    }
    const waiting =
      !historyReady || !!returning.current || !sinceAway.ready || findingHit;
    const intro = isReadingIntro(viewport);
    if (cancelSettling.current) {
      if (
        settleTail &&
        opening.current &&
        following.current &&
        !waiting &&
        !intro
      )
        return;
      cancelSettling.current();
    }
    // Lay out intermediate pages without painting their unchosen position.
    viewport.toggleAttribute(
      "data-positioning-history",
      opening.current && waiting && !intro,
    );
    if (waiting || intro) return;
    sinceAway.place();
    if (!opening.current) return;
    if (following.current) scrollToEnd(viewport);
    if (!settleTail || !following.current || !pendingInView(viewport)) {
      opening.current = false;
      return;
    }

    viewport.setAttribute("data-positioning-history", "tail");
    // Keep the follower's shrink hold out of the provisional layout. A read
    // whose result moves above the viewport needn't keep the tail hidden.
    let frame = 0;
    const input = new AbortController();
    const reveal = () => {
      cancelSettling.current?.();
      if (following.current) scrollToEnd(viewport);
      opening.current = false;
    };
    const check = () => {
      scrollToEnd(viewport);
      if (pendingInView(viewport)) frame = requestAnimationFrame(check);
      else reveal();
    };
    const timer = window.setTimeout(reveal, initialTailBudget);
    cancelSettling.current = () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      input.abort();
      viewport.removeAttribute("data-positioning-history");
      cancelSettling.current = undefined;
    };
    const options = { signal: input.signal, passive: true };
    viewport.addEventListener("wheel", reveal, options);
    viewport.addEventListener("touchmove", reveal, options);
    viewport.addEventListener("pointerdown", reveal, options);
    viewport.addEventListener(
      "keydown",
      (event) => {
        if (isReadingScrollKey(event.key)) reveal();
      },
      options,
    );
    frame = requestAnimationFrame(check);
  });
}

export function useReadingPositionLayout({
  entries,
  live,
  feed,
  opening,
  wasAtBottom,
  readingAnchor,
  restoreAnchor,
  setUnseen,
}: {
  entries: HistoryEntry[];
  live: LiveTurn | undefined;
  feed: RefObject<HTMLElement | null>;
  opening: RefObject<boolean>;
  wasAtBottom: RefObject<boolean>;
  readingAnchor: RefObject<Anchor | undefined>;
  restoreAnchor: (anchor: Anchor | undefined, pages: HistoryEntry[]) => boolean;
  setUnseen: Dispatch<SetStateAction<number>>;
}) {
  // biome-ignore lint/correctness/useExhaustiveDependencies: a live fragment changes the feed height without changing native entries.
  useLayoutEffect(() => {
    if (opening.current || isReadingIntro(feed.current)) return;
    if (wasAtBottom.current && feed.current) {
      scrollToEnd(feed.current);
      setUnseen(0);
    } else {
      restoreAnchor(readingAnchor.current, entries);
    }
  }, [entries, live, restoreAnchor]);
}

/** How long a reader gesture owns the view before following may move it. */
const intentWindow = 600;
/** How long a following view keeps its height when its tail shrinks. A row
 * being rebuilt is gone for 15–60 ms; a live row that changes its own shape
 * stays shorter, and holding that longer is an empty gap above the composer. */
const holdWindow = 300;

/** Follows the latest turn while the reader is at the end, and lets reader
 * input, and only reader input, suspend it. Layout-induced scrolls (including
 * the browser clamping scrollTop when work collapses) are not reader input. */
export function useFollowLatest({
  feed,
  id,
  opened,
  rows,
  opening,
  wasAtBottom,
  readingAnchor,
  setAwayFromLatest,
  clearLayoutSpace,
  retainedLayoutSpace,
}: {
  feed: RefObject<HTMLElement | null>;
  id: string | undefined;
  opened: boolean;
  rows: number;
  opening: RefObject<boolean>;
  wasAtBottom: RefObject<boolean>;
  readingAnchor: RefObject<Anchor | undefined>;
  setAwayFromLatest: Dispatch<SetStateAction<boolean>>;
  clearLayoutSpace?: () => void;
  retainedLayoutSpace?: () => number;
}) {
  const userScrollIntent = useRef<false | "up" | "other">(false);
  // Growth that arrived during a reader gesture and still has to be followed.
  const missedFollow = useRef(false);
  const lastTop = useRef(0);
  // A live tail is rebuilt in steps: the streamed part goes before the native
  // rows that replace it have rendered, or a row first renders shorter. Taking
  // that dip at face value clamps a following view up and pins it back down a
  // moment later. The stream keeps its height (an empty --ah-stream-hold at
  // the end) until the content regrows or the hold expires. The expiry is
  // set when the hold starts: a live turn resizes its tail all the time, and
  // restarting the expiry on each resize kept the hold for the whole turn.
  const hold = useRef({
    id,
    px: 0,
    floor: 0,
    floorWasScrollable: false,
    retained: 0,
    timer: 0,
    // A late Changes card under the last settled reply arrives after the
    // reader's view is already placed: keep that reply where it is.
    pinned: false,
    tail: undefined as
      | { node: HTMLElement; text: string; top: number; height: number }
      | undefined,
  });
  const seenTailCards = useRef(new WeakSet<Element>());
  // biome-ignore lint/correctness/useExhaustiveDependencies: opened binds listeners when the stream mounts.
  useEffect(() => {
    const viewport = feed.current;
    if (!viewport) return;
    let intentTimer: number | undefined;
    let intentFrame = 0;
    const stopExpiry = () => {
      window.clearTimeout(intentTimer);
      window.cancelAnimationFrame(intentFrame);
    };
    const intent = (up: boolean) => {
      userScrollIntent.current = up ? "up" : "other";
      stopExpiry();
      const expire = () => {
        userScrollIntent.current = false;
        // Only growth skipped during the gesture is followed now. Moving a
        // view that is merely near the end would undo the reader's scroll.
        if (
          missedFollow.current &&
          !opening.current &&
          wasAtBottom.current &&
          !isReadingIntro(viewport)
        )
          scrollToEnd(viewport);
        missedFollow.current = false;
      };
      // A busy page can run this timer before it has dispatched the scroll
      // that the gesture caused. Scroll events come before a frame's
      // callbacks, so the second frame has seen it.
      intentTimer = window.setTimeout(() => {
        intentFrame = window.requestAnimationFrame(() => {
          intentFrame = window.requestAnimationFrame(expire);
        });
      }, intentWindow);
    };
    const atEnd = () =>
      viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight < 1;
    const wheel = (event: WheelEvent) => {
      if (event.deltaY < 0 || !atEnd()) intent(event.deltaY < 0);
      if (event.deltaY) clearLayoutSpace?.();
    };
    let touchY = 0;
    const touchstart = (event: TouchEvent) => {
      touchY = event.touches[0]?.clientY ?? 0;
    };
    const touchmove = (event: TouchEvent) => {
      const y = event.touches[0]?.clientY ?? 0;
      if (y > touchY || !atEnd()) intent(y > touchY);
      if (y !== touchY) clearLayoutSpace?.();
      touchY = y;
    };
    const keys = (event: KeyboardEvent) => {
      // Space pages down, Shift+Space up.
      const up =
        ["ArrowUp", "PageUp", "Home"].includes(event.key) ||
        (event.key === " " && event.shiftKey);
      const down =
        !up && ["ArrowDown", "PageDown", "End", " "].includes(event.key);
      if (up || (down && !atEnd())) intent(up);
      if (up || down) clearLayoutSpace?.();
    };
    const toggle = () => {
      userScrollIntent.current = false;
      wasAtBottom.current = false;
      setAwayFromLatest(
        viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight >
          120,
      );
    };
    const scrollbar = (event: PointerEvent) => {
      if (event.target !== viewport) return;
      intent(false);
      clearLayoutSpace?.();
    };
    viewport.addEventListener("wheel", wheel, { passive: true });
    viewport.addEventListener("touchstart", touchstart, { passive: true });
    viewport.addEventListener("touchmove", touchmove, { passive: true });
    viewport.addEventListener("pointerdown", scrollbar);
    viewport.addEventListener("keydown", keys);
    viewport.addEventListener("ah:work-toggle", toggle);
    return () => {
      stopExpiry();
      userScrollIntent.current = false;
      viewport.removeEventListener("wheel", wheel);
      viewport.removeEventListener("touchstart", touchstart);
      viewport.removeEventListener("touchmove", touchmove);
      viewport.removeEventListener("pointerdown", scrollbar);
      viewport.removeEventListener("keydown", keys);
      viewport.removeEventListener("ah:work-toggle", toggle);
    };
  }, [
    feed,
    id,
    opened,
    opening,
    wasAtBottom,
    setAwayFromLatest,
    clearLayoutSpace,
  ]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: Rebind when native rows mount the stream; the ref itself is stable.
  useEffect(() => {
    const viewport = feed.current;
    if (!viewport) return;
    const state = hold.current;
    const setHold = (px: number, glide = false) => {
      state.px = px;
      viewport.toggleAttribute("data-hold-release", glide);
      viewport.style.setProperty("--ah-stream-hold", `${px}px`);
    };
    // The rendered rows, not scrollHeight: a thread shorter than the view sits
    // on the composer and would move down without changing it, and the
    // message field resizing the stream is not a shrinking tail.
    const content = () => {
      const bounds = readingContentBounds(viewport);
      return bounds
        ? bounds.bottom -
            bounds.top +
            (Number.parseFloat(
              viewport.style.getPropertyValue(tailReadingSpace),
            ) || 0)
        : 0;
    };
    // Without a reader at the end there is nothing to hold; following starts
    // again from the height it then finds.
    const release = () => {
      window.clearTimeout(state.timer);
      state.timer = 0;
      state.floor = 0;
      state.floorWasScrollable = false;
      state.retained = 0;
      state.pinned = false;
      state.tail = undefined;
      if (state.px) setHold(0);
    };
    const replyAtTail = () => {
      const bounds = readingContentBounds(viewport);
      if (!bounds) return undefined;
      const node = Array.from(
        viewport.querySelectorAll<HTMLElement>("[data-reply-role]"),
      ).at(-1);
      if (!node) return undefined;
      const rect = node.getBoundingClientRect();
      return {
        node,
        text:
          node.querySelector(".ah-prose")?.textContent ??
          node.textContent ??
          "",
        top: rect.top - bounds.top,
        height: rect.height,
      };
    };
    if (state.id !== id) {
      state.id = id;
      release();
    }
    const update = () => {
      const arrivedCard = Array.from(
        viewport.querySelectorAll<HTMLElement>("[data-tail-changes]"),
      ).some((card) => {
        if (seenTailCards.current.has(card)) return false;
        seenTailCards.current.add(card);
        return true;
      });
      if (opening.current || isReadingIntro(viewport)) {
        release();
        return;
      }
      // If the thread fit both before and after the change, padding its
      // tail would move the entire bottom-aligned conversation. Still hold
      // when a scrollable tail briefly shrinks enough to fit.
      if (
        !wasAtBottom.current ||
        (!state.floorWasScrollable &&
          viewport.scrollHeight <= viewport.clientHeight)
      )
        release();
      else if (userScrollIntent.current) missedFollow.current = true;
      else {
        const height = content();
        const tail = replyAtTail();
        const previousTail = state.tail;
        // Releasing space already retained by the reading layout is not a
        // disappearing row. Don't give it back as a transient stream hold.
        const retained = retainedLayoutSpace?.() ?? 0;
        const canPin =
          arrivedCard &&
          !state.pinned &&
          state.floor > 0 &&
          !!tail &&
          !!previousTail &&
          previousTail.node === tail.node &&
          previousTail.text === tail.text &&
          Math.abs(previousTail.height - tail.height) < 0.5;
        if (canPin) {
          // Follow growth above the reply (cards arriving in earlier turns)
          // but let this card land below it without moving the reply.
          const delta = tail.top - previousTail.top;
          if (Math.abs(delta) >= 1) viewport.scrollTop += delta;
          window.clearTimeout(state.timer);
          state.timer = 0;
          state.retained = retained;
          state.floor = height;
          state.floorWasScrollable =
            viewport.scrollHeight > viewport.clientHeight;
          if (state.px) setHold(0);
          state.pinned = true;
          state.tail = tail;
          setAwayFromLatest(false);
          return;
        }
        if (state.pinned) {
          if (Math.abs(height - state.floor) < 0.5) {
            state.tail = tail;
            setAwayFromLatest(false);
            return;
          }
          state.pinned = false;
        }
        state.floor -= Math.max(0, state.retained - retained);
        state.retained = retained;
        // A larger drop is the thread being replaced (a paged native window
        // for a long live turn), not a row being rebuilt; follow it at once.
        if (
          height >= state.floor ||
          state.floor - height > viewport.clientHeight / 2
        ) {
          window.clearTimeout(state.timer);
          state.timer = 0;
          state.floor = height;
          if (state.px) setHold(0);
          state.floorWasScrollable =
            viewport.scrollHeight > viewport.clientHeight;
        } else {
          setHold(state.floor - height);
          // A held view that never regrows lets go gently, not with a jump.
          if (!state.timer)
            state.timer = window.setTimeout(() => {
              state.timer = 0;
              state.floor = content();
              state.floorWasScrollable =
                viewport.scrollHeight - viewport.clientHeight > state.px;
              setHold(0, true);
            }, holdWindow);
        }
        scrollToEnd(viewport);
        state.tail = tail;
      }
      setAwayFromLatest(
        viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight >
          120,
      );
    };
    const observer = new ResizeObserver(update);
    observer.observe(viewport);
    for (const child of viewport.children) observer.observe(child);
    update();
    return () => observer.disconnect();
  }, [
    feed,
    id,
    opened,
    rows,
    opening,
    wasAtBottom,
    setAwayFromLatest,
    retainedLayoutSpace,
  ]);
  // Unmounting the conversation drops a pending hold with it.
  useEffect(() => () => window.clearTimeout(hold.current.timer), []);
  /** Tell the caller which scrolls can update the saved reading place. */
  const scrolled = useCallback(
    (viewport: HTMLElement) => {
      const gap =
        viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight;
      const previousTop = lastTop.current;
      const top = viewport.scrollTop;
      lastTop.current = top;
      // A shrinking transcript can clamp to its new end before ResizeObserver
      // repairs the anchor. A return to latest moves *down* from the reading
      // position, even when a scrollbar drag outlasts the intent timer.
      if (
        gap < 2 &&
        !wasAtBottom.current &&
        top <= (readingAnchor.current?.scrollTop ?? previousTop)
      )
        return "layout-end";
      const reader = userScrollIntent.current !== false;
      const down = top >= previousTop;
      if (gap < 2 || (reader && gap < 60 && down)) {
        // A shrinking page can clamp the view up to its end before it
        // dispatches the reader's own move upwards, which is then still to
        // come. Reaching the end downwards (Jump to latest) ends the gesture.
        if (down || userScrollIntent.current !== "up")
          userScrollIntent.current = false;
        return "end";
      }
      if (reader) return "left";
      return undefined;
    },
    [readingAnchor, wasAtBottom],
  );
  return { scrolled };
}

```
