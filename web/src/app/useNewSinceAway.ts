import { type RefObject, useEffect, useLayoutEffect, useState } from "react";
import type { HistoryEntry } from "./history";
import { isReadingIntro, scrollToEnd } from "./useReadingPosition";
import { useViewOfferAvailability } from "./ViewHost";

type TimelineRow = { awayEntry?: string; awayThrough?: string };
type UnreadRow = { key: string; through: string; index: number };

/** Use native history order, not creation timestamps: the checkpoint names
 * an entry on this branch. Return rows in display order for the divider. */
export function unreadAfter(
  entries: readonly Pick<HistoryEntry, "entry_key">[],
  checkpoint: string | null,
  timeline: readonly TimelineRow[],
): UnreadRow[] {
  const mark = entries.findIndex((entry) => entry.entry_key === checkpoint);
  if (mark < 0) return [];
  const newer = new Map(
    entries.slice(mark + 1).map(({ entry_key }, index) => [entry_key, index]),
  );
  return timeline.flatMap(({ awayEntry, awayThrough }) => {
    if (!awayEntry) return [];
    const through = awayThrough ?? awayEntry;
    const index = newer.get(through);
    return index === undefined ? [] : [{ key: awayEntry, through, index }];
  });
}

const readDelay = 1000;
type Batch = { rows: UnreadRow[]; read: ReadonlySet<string>; through: string };

/** Persist only a contiguous read prefix in native order. A displayed row
 * can stand out of that order (e.g. a schedule line after its turn). */
export function readThrough(batch: Batch) {
  let gap = Infinity;
  for (const row of batch.rows)
    if (!batch.read.has(row.key)) gap = Math.min(gap, row.index);
  if (gap === Infinity) return batch.through;
  let last: UnreadRow | undefined;
  for (const row of batch.rows)
    if (row.index < gap && (!last || row.index > last.index)) last = row;
  return last?.through;
}

export function useNewSinceAway({
  scope,
  entries,
  timeline,
  feed,
  following,
  hold,
  skip,
}: {
  scope: string | undefined;
  entries: readonly HistoryEntry[];
  timeline: readonly TimelineRow[];
  feed: RefObject<HTMLElement | null>;
  following: RefObject<boolean>;
  hold: () => void;
  skip: boolean;
}) {
  const [visit, setVisit] = useState<{ scope: string; batch?: Batch }>();
  const [dividerSeen, setDividerSeen] = useState(false);
  const [placed, setPlaced] = useState(false);
  const [belowEnd, setBelowEnd] = useState(false);
  const viewsAvailable = useViewOfferAvailability();
  const storageKey = scope && `nah:since-away:${scope}`;
  const tail = entries.at(-1)?.entry_key;
  const batch = visit?.scope === scope ? visit?.batch : undefined;
  const first = batch?.rows[0].key;
  const remaining =
    batch?.rows.flatMap(({ key }) => (batch.read.has(key) ? [] : [key])) ?? [];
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
    // Wait for the saved timeline rather than spend a stored checkpoint
    // before the rows that could carry its divider have been drawn.
    if (previous && !timeline.some((row) => row.awayEntry)) return;
    let rows = unreadAfter(entries, previous, timeline);
    // Do not mark an invisible offer, or spend the checkpoint while the
    // installation's view capability is still loading on a return.
    if (rows.length && viewsAvailable !== true) {
      const offers = new Set(
        entries.flatMap((entry) =>
          entry.notice?.view ? [entry.entry_key] : [],
        ),
      );
      const visible = rows.filter(({ key }) => !offers.has(key));
      if (viewsAvailable === undefined && visible.length !== rows.length)
        return;
      rows = visible;
    }
    if (!rows.length) save(tail);
    setPlaced(false);
    setDividerSeen(false);
    setVisit({
      scope,
      batch: rows.length ? { rows, read: new Set(), through: tail } : undefined,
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

  // The checkpoint may still have unread rows at (or above) the viewport.
  // Keep their marks, but do not offer a downwards jump at the scroll end.
  useLayoutEffect(() => {
    const viewport = feed.current;
    if (!viewport || !batch || !placed || skip) return;
    const measure = () =>
      setBelowEnd(
        viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight >= 2,
      );
    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    for (const child of viewport.children) observer.observe(child);
    viewport.addEventListener("scroll", measure, { passive: true });
    measure();
    return () => {
      observer.disconnect();
      viewport.removeEventListener("scroll", measure);
    };
  }, [feed, batch, placed, skip]);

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
      batch.read.size === batch.rows.length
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
    total: batch?.rows.length ?? 0,
    remaining,
    dividerSeen,
    showJump: placed && !skip && belowEnd,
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
