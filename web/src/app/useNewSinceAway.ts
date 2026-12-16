import {
  type RefObject,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { HistoryEntry } from "./history";
import { isReadingIntro } from "./useReadingPosition";
import { useViewOfferAvailability } from "./ViewHost";

type TimelineRow = {
  awayEntry?: string;
  awayThrough?: string;
  awayMembers?: readonly string[];
};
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
    entries
      .slice(mark + 1)
      .map(({ entry_key }, index) => [entry_key, mark + 1 + index]),
  );
  return timeline.flatMap(({ awayEntry, awayThrough }) => {
    if (!awayEntry) return [];
    const through = awayThrough ?? awayEntry;
    const index = newer.get(through);
    return index === undefined ? [] : [{ key: awayEntry, through, index }];
  });
}

export const rowEndDwellMs = 1000;
const rowEndSlop = 1;

export function rowEndVisible(row: Element, bounds: DOMRect) {
  const bottom = row.getBoundingClientRect().bottom;
  return bottom > bounds.top && bottom <= bounds.bottom + rowEndSlop;
}

function unreadBelow(viewport: HTMLElement, bottom: number) {
  return Array.from(
    viewport.querySelectorAll<HTMLElement>("[data-away-unread]"),
  ).filter((row) => row.getBoundingClientRect().bottom > bottom + rowEndSlop);
}

type RowVersion = readonly [key: string, through: string];
type Progress = { checkpoint: string; seen: RowVersion[]; end?: string };
type Visit = {
  scope: string;
  visibility: number;
  batch: ReadonlyMap<string, string>;
  read: ReadonlySet<string>;
  openingEntry?: string;
};

// Several opening rows can now belong to one turn. Match actual members,
// not the native range between the turn's first and last entries.
export function projectVisit(
  batch: ReadonlyMap<string, string> | undefined,
  timeline: readonly TimelineRow[],
) {
  const projected = new Map<string, string[]>();
  if (!batch?.size) return projected;
  const owners = new Map<string, string>();
  for (const { awayEntry, awayMembers } of timeline) {
    if (!awayEntry) continue;
    for (const key of awayMembers ?? [awayEntry]) owners.set(key, awayEntry);
  }
  for (const [key, through] of batch) {
    // Keep the row's start when a live refresh drops its trailing result.
    const owner = owners.get(key) ?? owners.get(through);
    if (!owner) continue;
    const members = projected.get(owner);
    if (members) members.push(key);
    else projected.set(owner, [key]);
  }
  return projected;
}

// Both boundaries matter: an older page can regroup an orphan result
// into a turn, and new results can extend a turn without changing its key.
const versionOf = ({ key, through }: UnreadRow): RowVersion => [key, through];
const versionKey = (version: RowVersion) => JSON.stringify(version);
const seenKeys = (seen: RowVersion[]) => new Set(seen.map(versionKey));

// Compact the read prefix in native order, without discarding rows seen
// beyond the first gap.
export function advanceProgress(
  progress: Progress,
  rows: UnreadRow[],
  seen: RowVersion[],
  entries: readonly Pick<HistoryEntry, "entry_key">[],
): Progress {
  const keys = seenKeys(seen);
  let gap = Infinity;
  for (const row of rows)
    if (!keys.has(versionKey(versionOf(row)))) gap = Math.min(gap, row.index);
  let last: UnreadRow | undefined;
  for (const row of rows)
    if (row.index < gap && (!last || row.index > last.index)) last = row;
  if (gap === Infinity)
    return {
      ...progress,
      checkpoint: entries.at(-1)?.entry_key ?? progress.checkpoint,
      seen: [],
    };
  const cutoff =
    last?.index ??
    entries.findIndex(({ entry_key }) => entry_key === progress.checkpoint);
  const newer = new Set(
    entries.slice(cutoff + 1).map(({ entry_key }) => entry_key),
  );
  return {
    ...progress,
    checkpoint: last?.through ?? progress.checkpoint,
    // Older paging can merge an orphan into a turn temporarily. Keep its
    // read version even when no current row matches it, until compacted.
    seen: seen.filter(([, through]) => newer.has(through)),
  };
}

function loadProgress(key: string): Progress | undefined {
  try {
    const stored = sessionStorage.getItem(key);
    if (!stored) return;
    if (!stored.startsWith("{")) return { checkpoint: stored, seen: [] };
    const record = JSON.parse(stored);
    if (
      typeof record.checkpoint === "string" &&
      Array.isArray(record.seen) &&
      record.seen.every(
        (version: unknown) =>
          Array.isArray(version) &&
          version.length === 2 &&
          version.every((boundary) => typeof boundary === "string"),
      )
    )
      return record;
  } catch {
    // An unavailable checkpoint behaves like a first visit.
  }
}

function storeProgress(key: string, progress: Progress) {
  try {
    sessionStorage.setItem(key, JSON.stringify(progress));
  } catch {
    // Storage is optional; there is no server-side fallback.
  }
}

function candidates(
  entries: readonly HistoryEntry[],
  checkpoint: string,
  timeline: readonly TimelineRow[],
  viewsAvailable: boolean | undefined,
) {
  const rows = unreadAfter(entries, checkpoint, timeline);
  if (viewsAvailable === true || !rows.length) return rows;
  const offers = new Set(
    entries
      .filter((entry) => entry.notice?.view)
      .map((entry) => entry.entry_key),
  );
  const visible = rows.filter(({ key }) => !offers.has(key));
  // Wait rather than compact past a view offer until its capability is known.
  return viewsAvailable === undefined && visible.length !== rows.length
    ? undefined
    : visible;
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
  const [opened, setOpened] = useState<Visit>();
  const [visibility, setVisibility] = useState(0);
  const [deferredViews, setDeferredViews] = useState<{
    scope: string;
    visibility: number;
  }>();
  const waitingForViews =
    deferredViews?.scope === scope && deferredViews?.visibility === visibility;
  const progress = useRef<Progress | undefined>(undefined);
  // Live rerenders rebuild the timeline array; they should not restart dwell.
  const committedTimeline = useRef(timeline);
  const committedVisit = useRef<ReturnType<typeof projectVisit>>(new Map());
  const [dividerSeen, setDividerSeen] = useState(false);
  const [placed, setPlaced] = useState(false);
  const [belowCount, setBelowCount] = useState(0);
  const viewsAvailable = useViewOfferAvailability();
  const storageKey = scope && `nah:since-away:${scope}`;
  const oldest = entries[0]?.entry_key;
  const tail = entries.at(-1)?.entry_key;
  const visit =
    opened?.scope === scope && opened?.visibility === visibility
      ? opened
      : undefined;
  const batch = visit?.batch;
  const projected = projectVisit(batch, timeline);
  const first = projected.size
    ? timeline.find(({ awayEntry }) => awayEntry && projected.has(awayEntry))
        ?.awayEntry
    : undefined;
  const unreadRows = new Set<string>();
  if (visit)
    for (const [key, members] of projected)
      if (members.some((entry) => !visit.read.has(entry))) unreadRows.add(key);
  useLayoutEffect(() => {
    committedTimeline.current = timeline;
    committedVisit.current = projected;
  });
  // Synchronously establish the checkpoint before any scrolling can mark
  // the newest rows as visited. On a first visit, nothing is marked new.
  useLayoutEffect(() => {
    const viewport = feed.current;
    if (!scope || !storageKey) {
      if (opened) setOpened(undefined);
      return;
    }
    if (!tail || !viewport || isReadingIntro(viewport)) return;
    if (visit || document.hidden || skip) return;
    const previous = loadProgress(storageKey);
    // Wait until the rendered timeline belongs to this history. A timeline
    // with only automation rows is ready too, even though none can be unread.
    if (previous && !timeline.length) return;
    const current =
      previous &&
      entries.some(({ entry_key }) => entry_key === previous.checkpoint)
        ? previous
        : { checkpoint: tail, seen: [] };
    const pending = candidates(
      entries,
      current.checkpoint,
      timeline,
      viewsAvailable,
    );
    if (!pending) {
      // A separate view-catalog read may not finish with history. Let the
      // transcript open; place this batch once its offers can be counted.
      if (!waitingForViews) setDeferredViews({ scope, visibility });
      return;
    }
    const seen = seenKeys(current.seen);
    const rows = pending.filter((row) => !seen.has(versionKey(versionOf(row))));
    const end = entries.findIndex(({ entry_key }) => entry_key === current.end);
    // A gap above an end the reader already reached remains unread, but
    // cannot pull a following view back there on its own.
    const fresh = rows.find(({ index }) => index > end);
    const next = advanceProgress(current, pending, current.seen, entries);
    progress.current = next;
    storeProgress(storageKey, next);
    setPlaced(false);
    setDividerSeen(false);
    setOpened({
      scope,
      visibility,
      batch: new Map(rows.map(({ key, through }) => [key, through])),
      read: new Set(),
      openingEntry: fresh?.key,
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
  // The opening coordinator calls this after a saved place has had its
  // chance. Compare against the tail without first writing the tail offset.
  const place = () => {
    if (!visit || placed || skip || document.hidden) return;
    const viewport = feed.current;
    if (!viewport) return;
    const openingRow = Array.from(projected).find(([, members]) =>
      members.includes(visit.openingEntry ?? ""),
    )?.[0];
    const target =
      openingRow && openingRow === first
        ? viewport.querySelector<HTMLElement>(
            '[data-testid="new-since-away-divider"]',
          )
        : openingRow && rowFor(openingRow);
    if (following.current && target) {
      const top =
        viewport.scrollTop +
        target.getBoundingClientRect().top -
        viewport.getBoundingClientRect().top;
      if (top < viewport.scrollHeight - viewport.clientHeight - 1)
        align(target);
    }
    setPlaced(true);
  };

  // Use the row's end, as dwell does: a tall row can start above the
  // viewport and still have unread content below it. Gaps above keep their
  // unread marks without contributing to the downward action. Remeasure
  // after older paging even if regrouping didn't resize the feed.
  useLayoutEffect(() => {
    const viewport = feed.current;
    if (!viewport || !oldest || !visit?.batch.size || !placed || skip) return;
    const measure = () =>
      setBelowCount(
        unreadBelow(viewport, viewport.getBoundingClientRect().bottom).length,
      );
    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    const list = viewport.querySelector(".ah-feed");
    if (list) observer.observe(list);
    viewport.addEventListener("scroll", measure, { passive: true });
    measure();
    return () => {
      observer.disconnect();
      viewport.removeEventListener("scroll", measure);
    };
  }, [feed, oldest, placed, skip, visit]);

  // A renewed visible visit can discover native rows that arrived while the
  // page was hidden. A hidden tab cannot advance its checkpoint.
  useEffect(() => {
    const visible = () => {
      // Initial history may have loaded while hidden, before any visit existed.
      if (!document.hidden) setVisibility((number) => number + 1);
    };
    document.addEventListener("visibilitychange", visible);
    return () => document.removeEventListener("visibilitychange", visible);
  }, []);

  // Observe both the fixed return batch and newer rows that arrive while
  // reading. Live rows don't change the divider, but must not be recounted.
  useEffect(() => {
    const viewport = feed.current;
    const initial = progress.current;
    if (
      !viewport ||
      !storageKey ||
      !placed ||
      !batch ||
      skip ||
      !tail ||
      !initial
    )
      return;
    let pending = candidates(
      entries,
      initial.checkpoint,
      committedTimeline.current,
      viewsAvailable,
    );
    let unread = new Map<string, RowVersion>();
    const indexUnread = (current: Progress) => {
      const seen = seenKeys(current.seen);
      unread = new Map(
        pending
          ?.map((row) => [row.key, versionOf(row)] as const)
          .filter(([, version]) => !seen.has(versionKey(version))),
      );
    };
    indexUnread(initial);
    const started = new Map<string, number>();
    let timer: number | undefined;
    let interrupted = false;
    const check = () => {
      window.clearTimeout(timer);
      const current = progress.current;
      if (
        !current ||
        interrupted ||
        document.hidden ||
        isReadingIntro(viewport) ||
        !viewport.getClientRects().length
      ) {
        started.clear();
        return;
      }
      const bounds = viewport.getBoundingClientRect();
      const divider =
        first &&
        viewport
          .querySelector('[data-testid="new-since-away-divider"]')
          ?.getBoundingClientRect();
      if (divider && divider.bottom > bounds.top && divider.top < bounds.bottom)
        setDividerSeen(true);
      const end =
        viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight < 2
          ? tail
          : current.end;
      const now = performance.now();
      let retry = Infinity;
      const seen = [...current.seen];
      const read: string[] = [];
      for (const row of unread.size
        ? viewport.querySelectorAll<HTMLElement>("[data-away-entry]")
        : []) {
        const key = row.dataset.awayEntry;
        const version = key && unread.get(key);
        if (!key || !version) continue;
        const identity = versionKey(version);
        if (!rowEndVisible(row, bounds)) {
          started.delete(identity);
          continue;
        }
        const since = started.get(identity) ?? now;
        started.set(identity, since);
        const wait = rowEndDwellMs - (now - since);
        if (wait <= 0) {
          started.delete(identity);
          seen.push(version);
          read.push(key);
        } else retry = Math.min(retry, wait);
      }
      if (pending && read.length) {
        const next = advanceProgress(
          { ...current, end },
          pending,
          seen,
          entries,
        );
        progress.current = next;
        storeProgress(storageKey, next);
        pending = candidates(
          entries,
          next.checkpoint,
          committedTimeline.current,
          viewsAvailable,
        );
        indexUnread(next);
        const acknowledged = read.flatMap(
          (key) => committedVisit.current.get(key) ?? [],
        );
        if (acknowledged.length)
          setOpened((value) =>
            value?.batch === batch
              ? { ...value, read: new Set([...value.read, ...acknowledged]) }
              : value,
          );
      } else if (end !== current.end) {
        progress.current = { ...current, end };
        storeProgress(storageKey, progress.current);
      }
      if (retry < Infinity) timer = window.setTimeout(check, retry);
    };
    // A resumed tab must form its new batch before observing its new end.
    const interrupt = () => {
      interrupted = true;
      window.clearTimeout(timer);
    };
    viewport.addEventListener("scroll", check, { passive: true });
    document.addEventListener("visibilitychange", interrupt);
    const observer = new ResizeObserver(check);
    observer.observe(viewport);
    const timeline = viewport.querySelector(".ah-feed");
    if (timeline) observer.observe(timeline);
    check();
    return () => {
      window.clearTimeout(timer);
      viewport.removeEventListener("scroll", check);
      document.removeEventListener("visibilitychange", interrupt);
      observer.disconnect();
    };
  }, [
    batch,
    entries,
    feed,
    first,
    placed,
    skip,
    storageKey,
    tail,
    viewsAvailable,
  ]);

  return {
    ready:
      !!visit || !tail || !scope || skip || document.hidden || waitingForViews,
    place,
    first,
    total: batch?.size ?? 0,
    remaining: visit ? visit.batch.size - visit.read.size : 0,
    unreadRows,
    dividerSeen,
    belowCount: first && placed && !skip ? belowCount : 0,
    jump: () => {
      const viewport = feed.current;
      if (!viewport || !visit || !placed || skip) return;
      // Scroll and layout may have moved since the chip was rendered.
      const bounds = viewport.getBoundingClientRect();
      const [target] = unreadBelow(viewport, bounds.bottom);
      if (!target) return;
      const divider =
        !dividerSeen && target.dataset.awayEntry === first
          ? viewport.querySelector<HTMLElement>(
              '[data-testid="new-since-away-divider"]',
            )
          : undefined;
      const dividerTop = divider?.getBoundingClientRect().top;
      const row = target.getBoundingClientRect();
      viewport.scrollTop +=
        dividerTop !== undefined && dividerTop > bounds.top + rowEndSlop
          ? dividerTop - bounds.top
          : row.top > bounds.top + rowEndSlop
            ? row.top - bounds.top
            : row.bottom - bounds.bottom;
      hold();
    },
  };
}
