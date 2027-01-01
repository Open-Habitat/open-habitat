import {
  type RefObject,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  type ConversationStore,
  useConversationMetadata,
} from "./conversationStore";
import type { HistoryEntry } from "./history";
import type { ReadPosition } from "./readPositions";
import {
  messageEntry,
  projectVisit,
  type RowVersion,
  readRowMatcher,
  rowEndDwellMs,
  rowEndVisible,
  rowsSince,
  seenKeys,
  type TimelineRow,
  type UnreadRow,
  unreadForPosition,
  versionKey,
  versionOf,
} from "./readState";
import type { ReadThrough } from "./useConversationEnds";
import { isReadingIntro } from "./useReadingPosition";
import { useViewOfferAvailability } from "./ViewHost";
import {
  lastWindowUse,
  subscribeWindowUse,
  type WindowUse,
  windowUsedWithin,
} from "./windowUse";

export {
  advanceProgress,
  projectVisit,
  rowEndDwellMs,
  rowEndVisible,
  unreadAfter,
} from "./readState";

type Visit = {
  scope: string;
  visibility: number;
  batch: Map<string, string>;
  openingEntry?: string;
  openPosition: ReadPosition;
};

// Home and the menu that leads to it are navigation, not a reading gesture.
const isArrivalNavigation = (use: Readonly<WindowUse>) =>
  use.target instanceof Element &&
  !!use.target.closest(
    'a[href="/"], [data-testid="account-menu-trigger"], .ah-account-menu',
  );

function candidates(
  entries: readonly HistoryEntry[],
  position: ReadPosition,
  timeline: readonly TimelineRow[],
  viewsAvailable: boolean | undefined,
): UnreadRow[] | undefined {
  const rows = unreadForPosition(entries, position, timeline);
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

const endKey = (scope: string) => `nah:read-end:${scope}`;
function readEnd(scope: string | undefined): string | undefined {
  if (!scope) return undefined;
  try {
    return sessionStorage.getItem(endKey(scope)) ?? undefined;
  } catch {
    return undefined;
  }
}
function storeEnd(scope: string | undefined, end: string | undefined) {
  if (!scope) return;
  try {
    if (end) sessionStorage.setItem(endKey(scope), end);
    else sessionStorage.removeItem(endKey(scope));
  } catch {
    // Window state stays in memory for this page only.
  }
}

function unreadBelow(viewport: HTMLElement, bottom: number) {
  return Array.from(
    viewport.querySelectorAll<HTMLElement>("[data-away-unread]"),
  ).filter((row) => row.getBoundingClientRect().bottom > bottom + 1);
}

export function useNewSinceAway({
  scope,
  id,
  store,
  entries,
  timeline,
  feed,
  following,
  hold,
  skip,
  fromCreation = false,
}: {
  scope: string | undefined;
  id: string | undefined;
  store: ConversationStore;
  entries: readonly HistoryEntry[];
  timeline: readonly TimelineRow[];
  feed: RefObject<HTMLElement | null>;
  following: RefObject<boolean>;
  hold: () => void;
  skip: boolean;
  fromCreation?: boolean;
}) {
  const metadata = useConversationMetadata(store);
  const position = id ? metadata.readPositions.get(id) : undefined;
  const readReady = metadata.readPositionsReady;
  const latestReplyId = id
    ? metadata.agents.get(id)?.last_reply?.id
    : undefined;
  const [opened, setOpened] = useState<Visit>();
  const [visibility, setVisibility] = useState(0);
  const [deferredViews, setDeferredViews] = useState<{
    scope: string;
    visibility: number;
  }>();
  const waitingForViews =
    deferredViews?.scope === scope && deferredViews?.visibility === visibility;
  const committedTimeline = useRef(timeline);
  committedTimeline.current = timeline;
  const started = useRef(new Map<string, number>());
  const explicitReading = useRef<object | undefined>(undefined);
  const [readingResumed, resumeReading] = useState(0);
  const held = useRef(new Set<string>());
  const localRead = useRef(new Set<string>());
  const lastPutBack = useRef(0);
  const putBackAt = useRef(0);
  const putBackShown = useRef(false);
  const openedEmpty = useRef(false);
  const [dividerSeen, setDividerSeen] = useState(false);
  const [placed, setPlaced] = useState(false);
  const [belowCount, setBelowCount] = useState(0);
  const [belowRead, setBelowRead] = useState(false);
  const viewsAvailable = useViewOfferAvailability();
  const oldest = entries[0]?.entry_key;
  const tail = entries.at(-1)?.entry_key;
  const visit =
    opened?.scope === scope && opened?.visibility === visibility
      ? opened
      : undefined;
  const positionKey = position
    ? JSON.stringify([
        position.rev,
        position.put_back,
        position.checkpoint,
        position.seen,
        position.reply_seen,
      ])
    : "";
  const unreadCurrent =
    position && id ? unreadForPosition(entries, position, timeline) : [];
  const unreadKeys = new Set(unreadCurrent.map((row) => row.key));
  const stretch = (() => {
    if (!visit || !position) return [];
    const readNow = readRowMatcher(entries, position);
    const readAtOpening = readRowMatcher(entries, visit.openPosition);
    return rowsSince(entries, undefined, timeline, true).filter(
      (row) =>
        !localRead.current.has(versionKey(versionOf(row))) &&
        readNow(row) &&
        !readAtOpening(row),
    );
  })();
  const readElsewhere = stretch.length > 0;
  const effectiveBatch = new Map<string, string>();
  let total = 0;
  let remaining = 0;
  if (visit) {
    const owners = new Map<string, string>();
    const rowKeys = new Set(
      timeline.flatMap(({ awayEntry }) => (awayEntry ? [awayEntry] : [])),
    );
    for (const { awayEntry, awayMembers } of timeline) {
      if (!awayEntry) continue;
      for (const key of awayMembers ?? [awayEntry]) {
        if (key === awayEntry) owners.set(key, awayEntry);
        else if (!rowKeys.has(key)) owners.set(key, awayEntry);
      }
    }
    const unreadByKey = new Map(unreadCurrent.map((row) => [row.key, row]));
    const rowVersions = new Map(
      timeline.flatMap(({ awayEntry, awayThrough }) =>
        awayEntry
          ? [
              [
                awayEntry,
                [awayEntry, awayThrough ?? awayEntry] as const,
              ] as const,
            ]
          : [],
      ),
    );
    const covered = new Set<string>();
    for (const [key, through] of visit.batch) {
      const owner = owners.get(key) ?? owners.get(through);
      if (!owner) continue;
      covered.add(owner);
      const row = unreadByKey.get(owner);
      const currentVersion = rowVersions.get(owner);
      const locally =
        localRead.current.has(versionKey([key, through])) ||
        (!!currentVersion &&
          localRead.current.has(versionKey(currentVersion))) ||
        (!!row && localRead.current.has(versionKey(versionOf(row))));
      if (row) {
        effectiveBatch.set(owner, row.through);
        total++;
        remaining++;
      } else if (locally) {
        effectiveBatch.set(owner, through);
        total++;
      }
    }
    for (const row of unreadCurrent) {
      if (covered.has(row.key)) continue;
      if (!readElsewhere && !putBackShown.current) continue;
      effectiveBatch.set(row.key, row.through);
      total++;
      remaining++;
    }
  }
  const projected = projectVisit(effectiveBatch, timeline);
  const first = projected.size
    ? timeline.find(({ awayEntry }) => awayEntry && projected.has(awayEntry))
        ?.awayEntry
    : undefined;
  const stretchKeys = new Set(stretch.map((row) => row.key));
  const stretchKey = [...stretchKeys].sort().join(",");
  const lastStretch = stretch.at(-1);
  const lastStretchEntry = lastStretch
    ? (entries.find((entry) => entry.entry_key === lastStretch.through) ??
      entries.find((entry) => entry.entry_key === lastStretch.key))
    : undefined;
  const readElsewhereAt = lastStretchEntry?.timestamp
    ? Date.parse(lastStretchEntry.timestamp)
    : undefined;
  const readElsewhereUntil = Number.isFinite(readElsewhereAt)
    ? readElsewhereAt
    : undefined;

  // biome-ignore lint/correctness/useExhaustiveDependencies: reset window state when the conversation scope changes.
  useLayoutEffect(() => {
    explicitReading.current = undefined;
    started.current.clear();
    held.current.clear();
    localRead.current.clear();
    lastPutBack.current = id ? (store.readPosition(id)?.put_back ?? 0) : 0;
    putBackAt.current = 0;
    openedEmpty.current = false;
  }, [id, scope, store]);

  useLayoutEffect(() => {
    const viewport = feed.current;
    if (!scope || !id) {
      if (opened) setOpened(undefined);
      return;
    }
    if (!readReady) return;
    if (!viewport || isReadingIntro(viewport)) return;
    if (visit || document.hidden || skip) return;
    const windowState = store.read(id)?.state;
    if (!tail && windowState !== "empty" && windowState !== "ready") return;
    store.ensureReadPosition(id, entries);
    const current = store.readPosition(id);
    if (!current) return;
    if (!tail) {
      openedEmpty.current = true;
      return;
    }
    const pending = candidates(
      entries,
      current,
      committedTimeline.current,
      viewsAvailable,
    );
    if (!pending) {
      if (!waitingForViews) setDeferredViews({ scope, visibility });
      return;
    }
    lastPutBack.current = current.put_back;
    putBackShown.current = false;
    const previousEnd = readEnd(scope);
    const endIndex = previousEnd
      ? entries.findIndex((entry) => entry.entry_key === previousEnd)
      : -1;
    // A window opened empty has no return batch; rows that arrive while it is
    // open are followed by the ordinary new-reply control, not the divider.
    // A populated conversation with no checkpoint is all unread, not empty.
    // A creation already showed its opening composer in this window. A
    // fast first history read must not turn that first visit into a return.
    const firstVisitFromCreation = fromCreation && opened?.scope !== scope;
    const batchRows =
      openedEmpty.current || firstVisitFromCreation ? [] : pending;
    openedEmpty.current = false;
    const fresh = batchRows.find(({ index }) => index > endIndex);
    setPlaced(false);
    setDividerSeen(false);
    setOpened({
      scope,
      visibility,
      batch: new Map(batchRows.map(({ key, through }) => [key, through])),
      openingEntry: fresh?.key,
      openPosition: {
        ...current,
        ...(current.seen
          ? { seen: current.seen.map((row) => [row[0], row[1]] as const) }
          : {}),
      },
    });
  });

  // A renewed visible visit can discover native rows that arrived while the
  // page was hidden. A hidden tab cannot advance its checkpoint.
  useEffect(() => {
    const visible = () => {
      if (!document.hidden) setVisibility((number) => number + 1);
    };
    document.addEventListener("visibilitychange", visible);
    return () => document.removeEventListener("visibilitychange", visible);
  }, []);

  // Put back: hold the rows it moved unread until the next use of this window,
  // so a window left open does not read them back at once.
  useEffect(() => {
    if (!visit || !id || !position) return;
    if (position.put_back === lastPutBack.current) return;
    if (position.put_back < lastPutBack.current) {
      lastPutBack.current = position.put_back;
      return;
    }
    lastPutBack.current = position.put_back;
    putBackShown.current = true;
    for (const row of unreadForPosition(
      entries,
      position,
      committedTimeline.current,
    ))
      held.current.add(versionKey(versionOf(row)));
    started.current.clear();
    putBackAt.current = Date.now();
  }, [visit, id, position, entries]);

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

  // Use the row's end, as dwell does: a tall row can start above the
  // viewport and still have unread content below it. Gaps above keep their
  // unread marks without contributing to the downward action.
  // biome-ignore lint/correctness/useExhaustiveDependencies: positionKey and stretchKey restart measuring; stretchKeys is their current value.
  useLayoutEffect(() => {
    const viewport = feed.current;
    if (!viewport || !oldest || !visit || !placed || skip) return;
    const measure = () => {
      const bottom = viewport.getBoundingClientRect().bottom;
      setBelowCount(unreadBelow(viewport, bottom).length);
      setBelowRead(
        Array.from(
          viewport.querySelectorAll<HTMLElement>("[data-away-entry]"),
        ).some(
          (row) =>
            !!row.dataset.awayEntry &&
            stretchKeys.has(row.dataset.awayEntry) &&
            row.getBoundingClientRect().bottom > bottom + 1,
        ),
      );
    };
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
  }, [feed, oldest, placed, skip, visit, positionKey, stretchKey]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: reset when the divider moves to another row.
  useLayoutEffect(() => {
    setDividerSeen(false);
  }, [first]);

  // Read rows whose end has been on screen for a second, but only in a window
  // the person has used within the last minute or at its next use.
  // biome-ignore lint/correctness/useExhaustiveDependencies: positionKey is the shared position change; feed.current is a stable ref used at check time.
  useEffect(() => {
    const viewport = feed.current;
    if (
      !viewport ||
      !scope ||
      !id ||
      !position ||
      !visit ||
      !placed ||
      skip ||
      !tail ||
      !readReady
    )
      return;
    let timer: number | undefined;
    let interrupted = false;
    const check = () => {
      window.clearTimeout(timer);
      const current = store.readPosition(id);
      if (!current) return;
      if (
        explicitReading.current ||
        interrupted ||
        document.hidden ||
        isReadingIntro(viewport) ||
        !viewport.getClientRects().length
      ) {
        started.current.clear();
        return;
      }
      const bounds = viewport.getBoundingClientRect();
      if (
        viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight <
        2
      )
        storeEnd(scope, tail);
      const divider =
        first &&
        viewport
          .querySelector('[data-testid="new-since-away-divider"]')
          ?.getBoundingClientRect();
      if (divider && divider.bottom > bounds.top && divider.top < bounds.bottom)
        setDividerSeen(true);
      const allRows = rowsSince(
        entries,
        current.checkpoint,
        committedTimeline.current,
        true,
      );
      const seen = seenKeys(current.seen ?? []);
      const unreadMap = new Map(
        allRows
          .filter((row) => !seen.has(versionKey(versionOf(row))))
          .map((row) => [row.key, versionOf(row)] as const),
      );
      const using = windowUsedWithin() && !isArrivalNavigation(lastWindowUse());
      const now = performance.now();
      let retry = Infinity;
      const readVersions: RowVersion[] = [];
      let replyRead: string | undefined;
      for (const row of viewport.querySelectorAll<HTMLElement>(
        "[data-away-entry]",
      )) {
        const key = row.dataset.awayEntry;
        const version = key && unreadMap.get(key);
        if (!key || !version) continue;
        const identity = versionKey(version);
        if (held.current.has(identity)) {
          started.current.delete(identity);
          continue;
        }
        if (!rowEndVisible(row, bounds)) {
          started.current.delete(identity);
          continue;
        }
        const since = started.current.get(identity) ?? now;
        started.current.set(identity, since);
        const wait = rowEndDwellMs - (now - since);
        if (wait <= 0) {
          if (using) {
            started.current.delete(identity);
            readVersions.push(version);
          }
        } else retry = Math.min(retry, wait);
      }
      if (latestReplyId && current.reply_seen !== latestReplyId) {
        const replyNode = Array.from(
          viewport.querySelectorAll<HTMLElement>("[data-reply-entry]"),
        ).find((node) => node.dataset.replyEntry === latestReplyId);
        const row = replyNode?.closest<HTMLElement>("[data-away-entry]");
        const identity = `reply:${latestReplyId}`;
        const rowKey = row?.dataset.awayEntry;
        const rowVersion = rowKey ? unreadMap.get(rowKey) : undefined;
        const rowHeld =
          !!rowVersion && held.current.has(versionKey(rowVersion));
        if (row && !rowHeld && rowEndVisible(row, bounds)) {
          const since = started.current.get(identity) ?? now;
          started.current.set(identity, since);
          const wait = rowEndDwellMs - (now - since);
          if (wait <= 0) {
            if (using) {
              started.current.delete(identity);
              replyRead = latestReplyId;
            }
          } else retry = Math.min(retry, wait);
        } else started.current.delete(identity);
      }
      if (readVersions.length) {
        const before = store.readPosition(id);
        store.activateReadPosition(id, entries);
        for (const version of readVersions)
          localRead.current.add(versionKey(version));
        store.reportRowsRead(id, allRows, readVersions, entries);
        // A checkpoint that moves over several rows read them in this
        // window too; none of those is another window's reading.
        const after = store.readPosition(id);
        if (before && after) {
          const readBefore = readRowMatcher(entries, before);
          const readAfter = readRowMatcher(entries, after);
          for (const row of allRows) {
            if (readAfter(row) && !readBefore(row))
              localRead.current.add(versionKey(versionOf(row)));
          }
        }
      } else if (using) {
        store.activateReadPosition(id, entries);
      }
      if (replyRead) store.noteReplyRead(id, replyRead, entries);
      if (retry < Infinity) timer = window.setTimeout(check, retry + 15);
    };
    const onUse = (use: WindowUse) => {
      if (isArrivalNavigation(use)) return;
      if (held.current.size && Date.now() > putBackAt.current)
        held.current.clear();
      interrupted = false;
      check();
    };
    const interrupt = () => {
      interrupted = true;
      started.current.clear();
      window.clearTimeout(timer);
    };
    viewport.addEventListener("scroll", check, { passive: true });
    document.addEventListener("visibilitychange", interrupt);
    const observer = new ResizeObserver(check);
    observer.observe(viewport);
    const list = viewport.querySelector(".ah-feed");
    if (list) observer.observe(list);
    const unsubscribe = subscribeWindowUse(onUse);
    check();
    return () => {
      window.clearTimeout(timer);
      viewport.removeEventListener("scroll", check);
      document.removeEventListener("visibilitychange", interrupt);
      observer.disconnect();
      unsubscribe();
    };
  }, [
    first,
    placed,
    skip,
    id,
    store,
    scope,
    positionKey,
    entries,
    tail,
    readReady,
    visit,
    latestReplyId,
    readingResumed,
  ]);

  const markRead = (): ReadThrough | undefined => {
    const current = id && store.readPosition(id);
    if (!id || !current || skip || explicitReading.current) return;
    const unread = unreadForPosition(
      entries,
      current,
      committedTimeline.current,
    );
    if (!unread.length) return;
    const token = {};
    explicitReading.current = token;
    started.current.clear();
    const localVersions = unread
      .map((row) => versionKey(versionOf(row)))
      .filter((version) => !localRead.current.has(version));
    for (const version of localVersions) localRead.current.add(version);
    const reply = latestReplyId
      ? entries.find((entry) => entry.entry_key === latestReplyId)?.entry_key
      : entries.findLast(messageEntry)?.entry_key;
    return {
      undo: store
        .markReadThrough(id, entries, reply)
        .catch((error: unknown) => {
          if (explicitReading.current === token)
            for (const version of localVersions)
              localRead.current.delete(version);
          throw error;
        }),
      finish: (holdUnread = false) => {
        if (explicitReading.current !== token) return;
        explicitReading.current = undefined;
        const saved = store.readPosition(id);
        if (holdUnread && saved) {
          for (const row of unreadForPosition(
            entries,
            saved,
            committedTimeline.current,
          ))
            held.current.add(versionKey(versionOf(row)));
          for (const version of localVersions)
            if (held.current.has(version)) localRead.current.delete(version);
          putBackAt.current = Date.now();
        }
        resumeReading((n) => n + 1);
      },
    };
  };

  return {
    markRead,
    canMarkRead: !skip && unreadCurrent.length > 0,
    ready:
      !scope ||
      (readReady &&
        (!!visit || !tail || skip || document.hidden || waitingForViews)),
    place,
    first,
    total,
    remaining,
    unreadRows: new Set(
      [...effectiveBatch.keys()].filter((key) => unreadKeys.has(key)),
    ),
    dividerSeen,
    belowCount: first && placed && !skip ? belowCount : 0,
    readElsewhereUntil,
    readElsewhereBelow: belowRead,
    jump: () => {
      const viewport = feed.current;
      if (!viewport || !visit || !placed || skip) return;
      const bounds = viewport.getBoundingClientRect();
      const [target] = unreadBelow(viewport, bounds.bottom);
      if (!target) {
        if (!belowRead) return;
        viewport.scrollTop = viewport.scrollHeight;
        if (tail) storeEnd(scope, tail);
        hold();
        return;
      }
      const divider =
        !dividerSeen && target.dataset.awayEntry === first
          ? viewport.querySelector<HTMLElement>(
              '[data-testid="new-since-away-divider"]',
            )
          : undefined;
      const dividerTop = divider?.getBoundingClientRect().top;
      const row = target.getBoundingClientRect();
      viewport.scrollTop +=
        dividerTop !== undefined && dividerTop > bounds.top + 1
          ? dividerTop - bounds.top
          : row.top > bounds.top + 1
            ? row.top - bounds.top
            : row.bottom - bounds.bottom;
      hold();
    },
  };
}
