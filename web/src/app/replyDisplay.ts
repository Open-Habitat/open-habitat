import { type RefObject, useEffect, useLayoutEffect, useRef } from "react";
import type { HistoryEntry } from "./history";
import { rowEndDwellMs, rowEndVisible } from "./useNewSinceAway";
import { isReadingIntro } from "./useReadingPosition";

export type ReplyDisplayHint = {
  tip: string;
  window: number;
  trailing_unshown: number;
};

type Ending = { key: string; version: string; row: string };

export function replyDisplayWindow(
  tracked: readonly (Ending | undefined)[],
  shown: ReadonlySet<string>,
  tip: string,
): ReplyDisplayHint | undefined {
  const window = tracked.slice(-5);
  if (!tip || window.at(-1)?.key !== tip) return;
  let unseen = 0;
  for (const ending of window) {
    if (!ending) return; // A native ending without a unique rendered row.
    if (!shown.has(ending.version)) unseen++;
    else if (unseen) return; // A shown ending cannot fill an earlier hole.
  }
  return { tip, window: window.length, trailing_unshown: unseen };
}

type Row = {
  awayEntry?: string;
  awayThrough?: string;
  displayReply?: string;
};

type Progress = {
  scope: string;
  baseline: string;
  tail: string;
  endings: (Ending | undefined)[];
  shown: Set<string>;
};

// The first native tail is a boundary, not a read receipt. This observation
// lives only in the open view: a reload, another device or a lost branch
// starts over without importing the away divider's checkpoint.
export function useReplyDisplay(
  scope: string | undefined,
  entries: readonly HistoryEntry[],
  timeline: readonly Row[],
  feed: RefObject<HTMLElement | null>,
) {
  const progress = useRef<Progress | undefined>(undefined);
  const recheck = useRef<() => void>(() => {});
  useLayoutEffect(() => {
    const tail = entries.at(-1)?.entry_key;
    if (!scope || !tail) {
      progress.current = undefined;
      return;
    }
    const p = progress.current;
    const baseline = p
      ? entries.findIndex((e) => e.entry_key === p.baseline)
      : -1;
    if (
      p?.scope !== scope ||
      baseline < 0 ||
      !entries.some((e) => e.entry_key === p?.tail)
    ) {
      progress.current = {
        scope,
        baseline: tail,
        tail,
        endings: [],
        shown: new Set(),
      };
      return;
    }
    p.tail = tail;
    const rows = new Map<string, Row | undefined>();
    for (const row of timeline) {
      if (!row.displayReply || !row.awayEntry) continue;
      rows.set(row.displayReply, rows.has(row.displayReply) ? undefined : row);
    }
    const endings = entries
      .slice(baseline + 1)
      .filter(
        (e) =>
          e.kind === "assistant" &&
          e.stop_reason === "stop" &&
          (e.content.text.trim() ||
            e.blocks?.some(
              (b) => b.type === "text" && (b.text?.trim() || b.readable),
            )),
      )
      .slice(-5);
    p.endings = endings.map(({ entry_key: key }) => {
      const row = rows.get(key);
      if (!row?.awayEntry) return undefined;
      return {
        key,
        row: row.awayEntry,
        version: JSON.stringify([key, row.awayEntry, row.awayThrough]),
      };
    });
    const current = new Set(p.endings.map((e) => e?.version));
    for (const key of p.shown) if (!current.has(key)) p.shown.delete(key);
    recheck.current();
  }, [scope, entries, timeline]);

  useEffect(() => {
    const viewport = feed.current;
    if (!scope || !viewport) return;
    let last: Progress | undefined;
    const started = new Map<string, number>();
    let timer: number | undefined;
    const check = () => {
      window.clearTimeout(timer);
      const p = progress.current;
      if (p !== last) started.clear();
      last = p;
      if (
        !p?.endings.length ||
        document.hidden ||
        !viewport.getClientRects().length ||
        isReadingIntro(viewport)
      ) {
        started.clear();
        return;
      }
      const now = performance.now();
      const bounds = viewport.getBoundingClientRect();
      const rows = new Map(
        p.endings.flatMap((e) => (e ? [[e.row, e] as const] : [])),
      );
      const visible = new Set<string>();
      let retry = Infinity;
      for (const node of viewport.querySelectorAll<HTMLElement>(
        "[data-away-entry]",
      )) {
        const ending = rows.get(node.dataset.awayEntry ?? "");
        if (
          !ending ||
          p.shown.has(ending.version) ||
          !rowEndVisible(node, bounds)
        )
          continue;
        visible.add(ending.version);
        const since = started.get(ending.version) ?? now;
        started.set(ending.version, since);
        const wait = rowEndDwellMs - (now - since);
        if (wait <= 0) p.shown.add(ending.version);
        else retry = Math.min(retry, wait);
      }
      for (const key of started.keys())
        if (!visible.has(key)) started.delete(key);
      if (retry < Infinity) timer = window.setTimeout(check, retry);
    };
    viewport.addEventListener("scroll", check, { passive: true });
    document.addEventListener("visibilitychange", check);
    const resize = new ResizeObserver(check);
    resize.observe(viewport);
    const list = viewport.querySelector(".ah-feed");
    if (list) resize.observe(list);
    recheck.current = check;
    check();
    return () => {
      recheck.current = () => {};
      window.clearTimeout(timer);
      resize.disconnect();
      viewport.removeEventListener("scroll", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [feed, scope]);

  return (tip: string) => {
    const p = progress.current;
    return p && p.scope === scope
      ? replyDisplayWindow(p.endings, p.shown, tip)
      : undefined;
  };
}
