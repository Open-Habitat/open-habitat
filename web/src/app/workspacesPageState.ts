// The page of workspaces' view (how many archive rows are drawn, the query,
// the workspace filter and where the person was) survives a visit to a
// conversation in this tab. Työtilat pressed again starts the page anew.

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

let memory: { binding: string; view: WorkspacesView } | undefined;

export function readWorkspacesView(
  binding: string,
): WorkspacesView | undefined {
  if (!memory || memory.binding !== binding) return undefined;
  return {
    ...memory.view,
    restored: [...memory.view.restored],
    lastRow: memory.view.lastRow ? { ...memory.view.lastRow } : undefined,
  };
}

export function writeWorkspacesView(
  binding: string,
  view: WorkspacesView,
): void {
  memory = {
    binding,
    view: {
      ...view,
      restored: [...view.restored],
      lastRow: view.lastRow ? { ...view.lastRow } : undefined,
    },
  };
}

export function resetWorkspacesView(): void {
  memory = undefined;
}

export function clearWorkspacesViewForTests(): void {
  memory = undefined;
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

/** The short age a workspace row shows when nothing waits or runs there. */
export function workspaceAge(
  changedAt: number | undefined,
  now: number,
):
  | { unit: "new" }
  | { unit: "minutes" | "hours" | "days" | "weeks" | "months"; n: number } {
  if (changedAt === undefined || !Number.isFinite(changedAt))
    return { unit: "new" };
  const minutes = Math.max(0, Math.floor((now - changedAt) / 60_000));
  if (minutes < 60) return { unit: "minutes", n: Math.max(1, minutes) };
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return { unit: "hours", n: hours };
  const days = Math.floor(minutes / 1440);
  if (days < 14) return { unit: "days", n: days };
  if (days < 60) return { unit: "weeks", n: Math.floor(days / 7) };
  return { unit: "months", n: Math.floor(days / 30) };
}
