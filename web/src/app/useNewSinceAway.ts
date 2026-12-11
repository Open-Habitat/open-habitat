import { type RefObject, useEffect, useLayoutEffect, useState } from "react";
import type { HistoryEntry } from "./history";
import { isReadingIntro, scrollToEnd } from "./useReadingPosition";

/** Only rows after a known checkpoint can be called new. A first visit or
 * a checkpoint outside the loaded window must not label old history new. */
export function unreadAfter(
  entries: readonly Pick<HistoryEntry, "entry_key">[],
  checkpoint: string | null,
  messageRows: ReadonlySet<string>,
) {
  const index = entries.findIndex((entry) => entry.entry_key === checkpoint);
  return index < 0
    ? []
    : entries
        .slice(index + 1)
        .flatMap(({ entry_key }) =>
          messageRows.has(entry_key) ? [entry_key] : [],
        );
}

const readDelay = 1000;
type Batch = { keys: string[]; read: ReadonlySet<string>; through: string };

/** Do not persist a later read across a gap: the next visit begins at the
 * first unread message, even if the person skimmed the end first. */
export function readThrough(batch: Batch) {
  const gap = batch.keys.findIndex((key) => !batch.read.has(key));
  return gap < 0 ? batch.through : batch.keys[gap - 1];
}

export function useNewSinceAway({
  scope,
  entries,
  messageRows,
  feed,
  following,
  hold,
  skip,
}: {
  scope: string | undefined;
  entries: readonly HistoryEntry[];
  messageRows: ReadonlySet<string>;
  feed: RefObject<HTMLElement | null>;
  following: RefObject<boolean>;
  hold: () => void;
  skip: boolean;
}) {
  const [visit, setVisit] = useState<{ scope: string; batch?: Batch }>();
  const [dividerSeen, setDividerSeen] = useState(false);
  const [placed, setPlaced] = useState(false);
  const storageKey = scope && `nah:since-away:${scope}`;
  const tail = entries.at(-1)?.entry_key;
  const batch = visit?.scope === scope ? visit?.batch : undefined;
  const first = batch?.keys[0];
  const remaining = batch?.keys.filter((key) => !batch.read.has(key)) ?? [];
  const save = (key: string) => {
    if (!storageKey) return;
    try {
      sessionStorage.setItem(storageKey, key);
    } catch {
      // Storage is optional; there is no server-side fallback.
    }
  };
  // Synchronously establish the checkpoint before any scrolling can mark
  // the newest rows as visited. On a first visit, nothing is marked new.
  useLayoutEffect(() => {
    const viewport = feed.current;
    if (!scope || !storageKey) {
      if (visit) setVisit(undefined);
      return;
    }
    if (!tail || !viewport || isReadingIntro(viewport)) return;
    if (visit?.scope === scope || document.hidden || skip) return;
    let previous: string | null = null;
    try {
      previous = sessionStorage.getItem(storageKey);
    } catch {
      // An unavailable checkpoint behaves like a first visit.
    }
    // Before the timeline has drawn its message rows nothing can be told
    // unread; wait for them rather than treat the stored checkpoint as spent.
    if (previous && !messageRows.size) return;
    const keys = unreadAfter(entries, previous, messageRows);
    if (!keys.length) save(tail);
    setPlaced(false);
    setDividerSeen(false);
    setVisit({
      scope,
      batch: keys.length ? { keys, read: new Set(), through: tail } : undefined,
    });
  });

  const rows = () =>
    feed.current?.querySelectorAll<HTMLElement>("[data-away-entry]");
  const rowFor = (key: string) =>
    Array.from(rows() ?? []).find((row) => row.dataset.awayEntry === key);
  const align = (node: HTMLElement) => {
    const viewport = feed.current;
    if (!viewport) return;
    viewport.scrollTop +=
      node.getBoundingClientRect().top - viewport.getBoundingClientRect().top;
    hold();
  };
  useLayoutEffect(() => {
    if (!first || placed || skip || document.hidden) return;
    const viewport = feed.current;
    const divider = viewport?.querySelector<HTMLElement>(
      '[data-testid="new-since-away-divider"]',
    );
    if (!viewport || !divider) return;
    // Existing return-to-place owns a reader's old anchor (Paikallaan).
    if (following.current) {
      scrollToEnd(viewport);
      if (
        divider.getBoundingClientRect().top <
        viewport.getBoundingClientRect().top
      )
        align(divider);
    }
    setPlaced(true);
  });

  // A renewed visible visit can discover native rows that arrived while the
  // page was hidden. A hidden tab cannot advance its checkpoint.
  useEffect(() => {
    const visible = () => {
      if (!document.hidden) setVisit(undefined);
    };
    document.addEventListener("visibilitychange", visible);
    return () => document.removeEventListener("visibilitychange", visible);
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: save only writes the current storageKey; following is consulted after layout.
  useEffect(() => {
    if (!storageKey || visit?.scope !== scope || document.hidden || !tail)
      return;
    if (!batch && following.current && !isReadingIntro(feed.current))
      save(tail);
  }, [batch, feed, following, scope, storageKey, tail, visit]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: save writes under storageKey; changing history or batch rebinds the geometry reader.
  useEffect(() => {
    const viewport = feed.current;
    if (
      !viewport ||
      !storageKey ||
      !batch ||
      !placed ||
      !visit ||
      skip ||
      batch.read.size === batch.keys.length
    )
      return;
    const started = new Map<string, number>();
    let timer: number | undefined;
    const check = () => {
      window.clearTimeout(timer);
      if (
        document.hidden ||
        isReadingIntro(viewport) ||
        !viewport.getClientRects().length
      ) {
        started.clear();
        return;
      }
      const bounds = viewport.getBoundingClientRect();
      const divider = viewport
        .querySelector('[data-testid="new-since-away-divider"]')
        ?.getBoundingClientRect();
      if (divider && divider.bottom > bounds.top && divider.top < bounds.bottom)
        setDividerSeen(true);
      const now = performance.now();
      const read = new Set(batch.read);
      let retry = Infinity;
      for (const row of viewport.querySelectorAll<HTMLElement>(
        "[data-away-unread]",
      )) {
        const key = row.dataset.awayEntry;
        if (!key || read.has(key)) continue;
        const end = row.getBoundingClientRect().bottom;
        if (end <= bounds.top || end > bounds.bottom + 1) {
          started.delete(key);
          continue;
        }
        const since = started.get(key) ?? now;
        started.set(key, since);
        const wait = readDelay - (now - since);
        if (wait <= 0) read.add(key);
        else retry = Math.min(retry, wait);
      }
      if (read.size !== batch.read.size) {
        const next = { ...batch, read };
        const last = readThrough(next);
        if (last) save(last);
        setVisit({ scope: visit.scope, batch: next });
      }
      if (retry < Infinity) timer = window.setTimeout(check, retry);
    };
    viewport.addEventListener("scroll", check, { passive: true });
    document.addEventListener("visibilitychange", check);
    const observer = new ResizeObserver(check);
    observer.observe(viewport);
    const timeline = viewport.querySelector(".ah-feed");
    if (timeline) observer.observe(timeline);
    check();
    return () => {
      window.clearTimeout(timer);
      viewport.removeEventListener("scroll", check);
      document.removeEventListener("visibilitychange", check);
      observer.disconnect();
    };
  }, [batch, placed, skip, storageKey, visit]);

  return {
    first,
    total: batch?.keys.length ?? 0,
    remaining,
    dividerSeen,
    jump: () => {
      const target = !dividerSeen
        ? feed.current?.querySelector<HTMLElement>(
            '[data-testid="new-since-away-divider"]',
          )
        : remaining[0] && rowFor(remaining[0]);
      if (target) align(target);
    },
  };
}
