import type { HistoryEntry } from "./history";
import type { ReadPosition, SeenRow } from "./readPositions";

export type { ReadPosition, SeenRow } from "./readPositions";

export type TimelineRow = {
  awayEntry?: string;
  awayThrough?: string;
  awayMembers?: readonly string[];
};
export type UnreadRow = { key: string; through: string; index: number };
export type Progress = {
  checkpoint?: string;
  seen: SeenRow[];
  end?: string;
};

/** Use native history order, not creation timestamps: the checkpoint names
 * an entry on this branch. Return rows in display order for the divider. */
export function unreadAfter(
  entries: readonly Pick<HistoryEntry, "entry_key">[],
  checkpoint: string | null | undefined,
  timeline: readonly TimelineRow[],
): UnreadRow[] {
  if (checkpoint === null || checkpoint === undefined) return [];
  const mark = entries.findIndex((entry) => entry.entry_key === checkpoint);
  // A checkpoint on another branch or older than the loaded page is unresolved
  // reading, not an empty unread set: keep every loaded row unread until a
  // valid boundary is known.
  const start = mark < 0 ? 0 : mark + 1;
  const newer = new Map(
    entries
      .slice(start)
      .map(({ entry_key }, index) => [entry_key, start + index]),
  );
  return timeline.flatMap(({ awayEntry, awayThrough }) => {
    if (!awayEntry) return [];
    const through = awayThrough ?? awayEntry;
    const index = newer.get(through);
    return index === undefined ? [] : [{ key: awayEntry, through, index }];
  });
}

/** Every displayed row after the position's checkpoint, or all rows when a
 * record has no checkpoint (nothing chosen yet on an open conversation). */
export function rowsSince(
  entries: readonly Pick<HistoryEntry, "entry_key">[],
  checkpoint: string | null | undefined,
  timeline: readonly TimelineRow[],
  allIfAbsent = false,
): UnreadRow[] {
  if (checkpoint === null || checkpoint === undefined) {
    if (!allIfAbsent) return [];
    const indexOf = new Map(
      entries.map(({ entry_key }, index) => [entry_key, index]),
    );
    return timeline.flatMap(({ awayEntry, awayThrough }) => {
      if (!awayEntry) return [];
      const through = awayThrough ?? awayEntry;
      const index = indexOf.get(through);
      return index === undefined ? [] : [{ key: awayEntry, through, index }];
    });
  }
  return unreadAfter(entries, checkpoint, timeline);
}

export const rowEndDwellMs = 1000;
const rowEndSlop = 1;

export function rowEndVisible(row: Element, bounds: DOMRect) {
  const bottom = row.getBoundingClientRect().bottom;
  return bottom > bounds.top && bottom <= bounds.bottom + rowEndSlop;
}

export type RowVersion = readonly [key: string, through: string];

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
export const versionOf = ({ key, through }: UnreadRow): RowVersion => [
  key,
  through,
];
export const versionKey = (version: RowVersion) => JSON.stringify(version);
export const seenKeys = (seen: readonly SeenRow[]) =>
  new Set(seen.map(([key, through]) => versionKey([key, through])));

// Compact the read prefix in native order, without discarding rows seen
// beyond the first gap.
export function advanceProgress(
  progress: Progress,
  rows: UnreadRow[],
  seen: RowVersion[],
  entries: readonly Pick<HistoryEntry, "entry_key">[],
): Progress {
  const keys = new Set(seen.map(versionKey));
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
    (progress.checkpoint
      ? entries.findIndex(({ entry_key }) => entry_key === progress.checkpoint)
      : -1);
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

/** Whether a timeline row is covered by a position's read prefix or seen rows. */
export function rowRead(
  entries: readonly Pick<HistoryEntry, "entry_key">[],
  position: Pick<ReadPosition, "checkpoint" | "seen">,
  row: Pick<UnreadRow, "key" | "through">,
): boolean {
  const index = new Map(entries.map(({ entry_key }, at) => [entry_key, at]));
  const checkpointIndex = position.checkpoint
    ? (index.get(position.checkpoint) ?? -1)
    : -1;
  const throughIndex = index.get(row.through);
  if (
    checkpointIndex >= 0 &&
    throughIndex !== undefined &&
    throughIndex <= checkpointIndex
  )
    return true;
  const seen = seenKeys(position.seen ?? []);
  if (seen.has(versionKey([row.key, row.through]))) return true;
  if (throughIndex === undefined) return false;
  for (const [start, through] of position.seen ?? []) {
    const startIndex = index.get(start);
    const endIndex = index.get(through);
    if (startIndex === undefined || endIndex === undefined) continue;
    if (throughIndex >= startIndex && throughIndex <= endIndex) return true;
  }
  return false;
}

/** The rows after a stored position that are still unread. A positioned
 * record with no checkpoint means nothing was read, not a first visit. */
export function unreadForPosition(
  entries: readonly Pick<HistoryEntry, "entry_key">[],
  position: Pick<ReadPosition, "checkpoint" | "seen">,
  timeline: readonly TimelineRow[],
): UnreadRow[] {
  const rows = rowsSince(entries, position.checkpoint, timeline, true);
  const seen = seenKeys(position.seen ?? []);
  return rows.filter((row) => !seen.has(versionKey(versionOf(row))));
}

/** Merge two forward readings in history order, without losing a gap read
 * on either side. The daemon stores no order, so the browser merges. */
export function mergePositions(
  a: Pick<ReadPosition, "checkpoint" | "seen" | "reply_seen">,
  b: Pick<ReadPosition, "checkpoint" | "seen" | "reply_seen">,
  entries: readonly Pick<HistoryEntry, "entry_key">[],
): Pick<ReadPosition, "checkpoint" | "seen" | "reply_seen"> {
  const indexOf = new Map(
    entries.map(({ entry_key }, index) => [entry_key, index]),
  );
  const at = (key: string | undefined) =>
    key === undefined ? -1 : (indexOf.get(key) ?? -1);
  const laterKey = (aKey?: string, bKey?: string) => {
    if (aKey === undefined) return bKey;
    if (bKey === undefined) return aKey;
    if (aKey === bKey) return aKey;
    const ai = at(aKey);
    const bi = at(bKey);
    if (ai >= 0 && bi >= 0) return ai >= bi ? aKey : bKey;
    if (ai >= 0) return aKey;
    if (bi >= 0) return bKey;
    // Neither key is on the loaded page; keep the choice commutative.
    return aKey >= bKey ? aKey : bKey;
  };
  const checkpoint = laterKey(a.checkpoint, b.checkpoint);
  const checkpointIndex = at(checkpoint);
  const seen: SeenRow[] = [];
  const have = new Set<string>();
  for (const row of [...(a.seen ?? []), ...(b.seen ?? [])]) {
    const key = versionKey([row[0], row[1]]);
    if (have.has(key)) continue;
    const throughIndex = at(row[1]);
    if (
      checkpointIndex >= 0 &&
      throughIndex >= 0 &&
      throughIndex <= checkpointIndex
    )
      continue;
    have.add(key);
    seen.push([row[0], row[1]]);
  }
  seen.sort((x, y) => at(x[1]) - at(y[1]));
  const reply_seen = laterKey(a.reply_seen, b.reply_seen);
  return {
    ...(checkpoint === undefined ? {} : { checkpoint }),
    ...(seen.length ? { seen } : {}),
    ...(reply_seen === undefined ? {} : { reply_seen }),
  };
}

/** Fold the oldest read gaps into the checkpoint so `seen` stays within the
 * server's 200 rows. The rest of the gap rows remain unread. */
export function boundSeen(
  position: Pick<ReadPosition, "checkpoint" | "seen" | "reply_seen">,
  entries: readonly Pick<HistoryEntry, "entry_key">[],
): Pick<ReadPosition, "checkpoint" | "seen" | "reply_seen"> {
  const seen = position.seen ?? [];
  if (seen.length <= 200) return position;
  const indexOf = new Map(
    entries.map(({ entry_key }, index) => [entry_key, index]),
  );
  const at = (key: string | undefined) =>
    key === undefined ? -1 : (indexOf.get(key) ?? -1);
  const ordered = [...seen].sort((x, y) => at(x[1]) - at(y[1]));
  let checkpoint = position.checkpoint;
  let checkpointIndex = at(checkpoint);
  let keep = ordered;
  while (keep.length > 200) {
    const fold = keep.shift();
    if (!fold) break;
    const idx = at(fold[1]);
    if (idx > checkpointIndex) {
      checkpointIndex = idx;
      checkpoint = entries[idx].entry_key;
    }
    keep = keep.filter(([, through]) => {
      const throughIndex = at(through);
      return throughIndex < 0 || throughIndex > checkpointIndex;
    });
  }
  return {
    ...(checkpoint === undefined ? {} : { checkpoint }),
    ...(keep.length ? { seen: keep } : {}),
    ...(position.reply_seen === undefined
      ? {}
      : { reply_seen: position.reply_seen }),
  };
}

/** The newest finished assistant message or typed rule refusal represented
 * by a history entry. */
export function messageEntry(entry: HistoryEntry) {
  if (entry.ai_rule !== undefined) return true;
  return (
    entry.kind === "assistant" &&
    (entry.blocks?.some(
      (block) => block.type === "text" && !!block.text?.trim(),
    ) ||
      (!entry.blocks?.length && !!entry.content.text.trim()))
  );
}

/** The newest finished reply covered by a position, for reply_seen. */
export function lastReadReply(
  entries: readonly HistoryEntry[],
  position: Pick<ReadPosition, "checkpoint" | "seen">,
): string | undefined {
  const at = new Map(entries.map(({ entry_key }, index) => [entry_key, index]));
  const checkpointIndex = position.checkpoint
    ? (at.get(position.checkpoint) ?? -1)
    : -1;
  const seenRanges = (position.seen ?? [])
    .map(
      ([start, through]) =>
        [at.get(start) ?? -1, at.get(through) ?? -1] as const,
    )
    .filter(([, through]) => through >= 0);
  let last: { key: string; index: number } | undefined;
  for (let index = 0; index < entries.length; index++) {
    const entry = entries[index];
    if (!messageEntry(entry)) continue;
    const read =
      index <= checkpointIndex ||
      seenRanges.some(([start, through]) =>
        start >= 0 ? index >= start && index <= through : index <= through,
      );
    if (read) last = { key: entry.entry_key, index };
  }
  return last?.key;
}

/** The position after Palauta lukemattomaksi from one entry onward. */
export function resetFrom(
  position: Pick<ReadPosition, "checkpoint" | "seen">,
  entries: readonly HistoryEntry[],
  targetKey: string,
): Pick<ReadPosition, "checkpoint" | "seen" | "reply_seen"> {
  const target = entries.findIndex((entry) => entry.entry_key === targetKey);
  if (target < 0) return position;
  const at = new Map(entries.map(({ entry_key }, index) => [entry_key, index]));
  const oldCheckpoint = position.checkpoint
    ? (at.get(position.checkpoint) ?? -1)
    : -1;
  let checkpoint = position.checkpoint;
  let seen: SeenRow[] = [...(position.seen ?? [])];
  if (oldCheckpoint >= target || oldCheckpoint < 0) {
    // The target was in the read prefix (or nothing read yet): move the
    // prefix back to just before it.
    checkpoint = target > 0 ? entries[target - 1].entry_key : undefined;
    seen = [];
  } else {
    // Keep earlier skipped gaps and read rows, drop those at/after target.
    seen = seen.filter(([, through]) => {
      const index = at.get(through);
      return index !== undefined && index < target;
    });
  }
  const reply_seen = lastReadReply(entries.slice(0, target), {
    checkpoint,
    seen,
  });
  return {
    ...(checkpoint === undefined ? {} : { checkpoint }),
    ...(seen.length ? { seen } : {}),
    ...(reply_seen === undefined ? {} : { reply_seen }),
  };
}
