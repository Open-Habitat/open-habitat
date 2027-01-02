// The shared archive's view (query, workspace filter, how many rows are
// drawn and a restored row) survives a visit to a conversation in this tab.
// Työtilat pressed again starts the archive anew.

export const PAGE_STEP = 60;
const DAY = 86_400_000;

/** A conversation the person opened from the archive, kept so that after
 * Palauta it can stay in its place, marked, until the page is opened anew. */
export type SavedArchiveRow = {
  id: string;
  title: string;
  wsId: string;
  wsName: string;
  wsHidden?: boolean;
  archivedAt?: string;
  time: number;
  href: string;
};

export type WorkspacesView = {
  q: string;
  /** A workspace_id, or null for every workspace. */
  ws: string | null;
  more: number;
  /** The conversation last opened from the page, and where the page stood. */
  last: string | null;
  top: number;
  lastRow?: SavedArchiveRow;
  restored: SavedArchiveRow[];
};

export const initialWorkspacesView = (): WorkspacesView => ({
  q: "",
  ws: null,
  more: PAGE_STEP,
  last: null,
  top: 0,
  restored: [],
});

const memories = new Map<string, WorkspacesView>();
const places = new Map<string, { id: string; top: number; archive?: true }>();
const searches = new Map<string, string>();
const expandedSearches = new Map<string, boolean>();
const keyOf = (binding: string, scope = "") => `${binding}\u0000${scope}`;

export function readWorkspacesView(
  binding: string,
  scope = "",
): WorkspacesView | undefined {
  const view = memories.get(keyOf(binding, scope));
  if (!view) return undefined;
  return {
    ...view,
    restored: [...view.restored],
    lastRow: view.lastRow ? { ...view.lastRow } : undefined,
  };
}

export function writeWorkspacesView(
  binding: string,
  view: WorkspacesView,
  scope = "",
): void {
  memories.set(keyOf(binding, scope), {
    ...view,
    restored: [...view.restored],
    lastRow: view.lastRow ? { ...view.lastRow } : undefined,
  });
}

/** Where the person stood before opening a conversation, for the way back. */
export function rememberWorkspacePlace(
  binding: string,
  scope: string,
  id: string,
  top: number,
  archive = false,
): void {
  places.set(
    keyOf(binding, scope),
    archive ? { id, top, archive: true } : { id, top },
  );
}

export function readWorkspacePlace(binding: string, scope: string) {
  return places.get(keyOf(binding, scope));
}

/** The top search's query survives a visit to a conversation in this tab. */
export function rememberWorkspaceSearch(binding: string, query: string): void {
  if (query) searches.set(binding, query);
  else searches.delete(binding);
}

export function readWorkspaceSearch(binding: string): string | undefined {
  return searches.get(binding);
}

export function rememberWorkspaceSearchExpanded(
  binding: string,
  expanded: boolean,
): void {
  if (expanded) expandedSearches.set(binding, true);
  else expandedSearches.delete(binding);
}

export function readWorkspaceSearchExpanded(binding: string): boolean {
  return expandedSearches.get(binding) ?? false;
}

export function resetWorkspacesView(): void {
  memories.clear();
  places.clear();
  searches.clear();
  expandedSearches.clear();
}

export function clearWorkspacesViewForTests(): void {
  memories.clear();
  places.clear();
  searches.clear();
  expandedSearches.clear();
}

const dayStart = (t: number) => new Date(t).setHours(0, 0, 0, 0);
const mondayStart = (t: number) => {
  const d = new Date(dayStart(t));
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.getTime();
};

export type Stretch =
  | { kind: "thisWeek"; key: "thisWeek" }
  | { kind: "lastWeek"; key: "lastWeek" }
  | {
      kind: "month";
      key: string;
      year: number;
      month: number;
    };

/** This week, last week, then one month at a time (local calendar). */
export function stretchOf(time: number, now: number): Stretch {
  const weeks = Math.round((mondayStart(now) - mondayStart(time)) / (7 * DAY));
  if (weeks <= 0) return { kind: "thisWeek", key: "thisWeek" };
  if (weeks === 1) return { kind: "lastWeek", key: "lastWeek" };
  const d = new Date(time);
  return {
    kind: "month",
    key: `month:${d.getFullYear()}-${d.getMonth()}`,
    year: d.getFullYear(),
    month: d.getMonth(),
  };
}

export function daysBack(time: number, now: number): number {
  return Math.round((dayStart(now) - dayStart(time)) / DAY);
}

export type ArchiveGroup<T> = {
  stretch: Stretch;
  days: { day: number; items: T[] }[];
};

/** Groups rows already ordered newest first into stretches and days. */
export function groupArchive<T extends { time: number }>(
  items: readonly T[],
  now: number,
): ArchiveGroup<T>[] {
  const groups: ArchiveGroup<T>[] = [];
  for (const item of items) {
    const stretch = stretchOf(item.time, now);
    let group = groups[groups.length - 1];
    if (!group || group.stretch.key !== stretch.key) {
      group = { stretch, days: [] };
      groups.push(group);
    }
    const day = dayStart(item.time);
    let dayGroup = group.days[group.days.length - 1];
    if (!dayGroup || dayGroup.day !== day) {
      dayGroup = { day, items: [] };
      group.days.push(dayGroup);
    }
    dayGroup.items.push(item);
  }
  return groups;
}

/** Newest archived first; a row without a time sinks to the end. */
export function byArchivedTime(
  a: { time: number },
  b: { time: number },
): number {
  const na = Number.isFinite(a.time) && a.time > 0;
  const nb = Number.isFinite(b.time) && b.time > 0;
  if (!na || !nb) return na === nb ? 0 : na ? -1 : 1;
  return b.time - a.time;
}
