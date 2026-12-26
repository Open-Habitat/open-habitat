import type { Progress, SeenRow } from "./readState";

// Old per-device records from before ADR 0054. They are read once to keep what
// this browser had marked unread from turning read, and then never written:
// the shared fact lives in the person's own daemon.
const repliesPrefix = "oh.replies.seen.";
const progressPrefix = "nah:since-away:";
const baselinePrefix = "nah:read-baseline.";

export type LegacyReplies = {
  horizon: number;
  seen: Map<string, string>;
};

export function readLegacyReplies(
  identity: string,
  storage?: Storage,
): LegacyReplies | undefined {
  try {
    const target = storage ?? window.localStorage;
    const raw = target.getItem(repliesPrefix + identity);
    if (raw === null) return undefined;
    const value = JSON.parse(raw) as { horizon?: unknown; seen?: unknown };
    if (typeof value.horizon !== "number" || !Array.isArray(value.seen))
      return undefined;
    return {
      horizon: value.horizon,
      seen: new Map(
        value.seen.filter(
          (pair): pair is [string, string] =>
            Array.isArray(pair) &&
            typeof pair[0] === "string" &&
            typeof pair[1] === "string",
        ),
      ),
    };
  } catch {
    return undefined;
  }
}

export function readLegacyProgress(
  identity: string,
  conversationId: string,
  storage?: Storage,
): Progress | undefined {
  try {
    const target = storage ?? window.sessionStorage;
    const key = `${progressPrefix}${JSON.stringify([identity, conversationId])}`;
    const stored = target.getItem(key);
    if (!stored) return undefined;
    if (!stored.startsWith("{")) return { checkpoint: stored, seen: [] };
    const record = JSON.parse(stored) as {
      checkpoint?: unknown;
      seen?: unknown;
      end?: unknown;
    };
    if (
      typeof record.checkpoint === "string" &&
      Array.isArray(record.seen) &&
      record.seen.every(
        (version): version is SeenRow =>
          Array.isArray(version) &&
          version.length === 2 &&
          version.every((boundary) => typeof boundary === "string"),
      )
    )
      return {
        checkpoint: record.checkpoint,
        seen: record.seen,
        ...(typeof record.end === "string" ? { end: record.end } : {}),
      };
  } catch {
    // Unavailable storage behaves like no old state.
  }
  return undefined;
}

/** The account's first look, kept across reloads so a reply that arrived
 * later in a conversation without a record is still news. An old browser's
 * reply horizon seeds it; a fresh browser starts at the first snapshot. */
export function readBaselineHorizon(
  identity: string,
  snapshotAt: number | undefined,
  replyTimes: readonly number[],
): number {
  let stored: number | undefined;
  try {
    const raw = window.localStorage.getItem(baselinePrefix + identity);
    if (raw !== null) {
      const value = JSON.parse(raw) as { horizon?: unknown };
      if (typeof value.horizon === "number" && Number.isFinite(value.horizon))
        stored = value.horizon;
    }
  } catch {
    // Storage refused: this page still remembers its own horizon below.
  }
  if (stored !== undefined) return stored;
  const legacy = readLegacyReplies(identity);
  const horizon =
    legacy?.horizon ??
    (snapshotAt !== undefined && Number.isFinite(snapshotAt)
      ? snapshotAt
      : Math.max(0, ...replyTimes));
  try {
    window.localStorage.setItem(
      baselinePrefix + identity,
      JSON.stringify({ horizon }),
    );
  } catch {
    // Storage refused: the horizon holds for this page.
  }
  return horizon;
}
