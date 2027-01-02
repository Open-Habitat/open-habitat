import { useSyncExternalStore } from "react";
import type { AgentNotice } from "../components/AgentNotice";
import {
  type CommandList,
  readStartPage,
  type StartPage,
} from "./composerReads";
import {
  applyTurnEvent,
  type ConversationEvent,
  cursorParts,
  initialTurn,
  keptAfterAnswer,
  type LiveTurn,
  mergeFinishedTools,
  parseConversationEvent,
  retireEndedTurns,
} from "./conversationEvents";
import { ConversationPager } from "./conversationPager";
import { status as readStatus, type Status } from "./conversations";
import type { HistoryEntry, HistoryPage } from "./history";
import { RailPeople } from "./railPeople";
import {
  type LegacyReplies,
  readBaselineHorizon,
  readLegacyProgress,
  readLegacyReplies,
} from "./readBaseline";
import {
  emptyReadPosition,
  loadReadPositions,
  type ReadPosition,
  type ReadPositionWrite,
  writeReadPosition,
} from "./readPositions";
import {
  advanceProgress,
  boundSeen,
  lastReadReply,
  mergePositions,
  messageEntry,
  type Progress,
  resetFrom,
  type SeenRow,
  type UnreadRow,
} from "./readState";
import type { Agent, Snapshot } from "./snapshot";

/** A reading position as native identity, not pixels: the first visible
 * row, its offset from the top of the view, and the newest entry the reader
 * had when it was taken (replies after it are new to them on return). */
export type ReadingPlace = { key: string; offset: number; tail?: string };

const placeKey = (identity: string, id: string) =>
  `nah:${identity}:place:${id}`;

function readStoredPlace(
  identity: string,
  id: string,
): ReadingPlace | undefined {
  try {
    const value: unknown = JSON.parse(
      sessionStorage.getItem(placeKey(identity, id)) ?? "null",
    );
    if (!value || typeof value !== "object") return undefined;
    const { key, offset, tail } = value as Record<string, unknown>;
    if (typeof key !== "string" || !key) return undefined;
    if (typeof offset !== "number" || !Number.isFinite(offset))
      return undefined;
    return typeof tail === "string" ? { key, offset, tail } : { key, offset };
  } catch {
    return undefined;
  }
}

function storePlace(identity: string, id: string, place?: ReadingPlace) {
  try {
    if (place)
      sessionStorage.setItem(placeKey(identity, id), JSON.stringify(place));
    else sessionStorage.removeItem(placeKey(identity, id));
  } catch {
    /* A full or unavailable storage keeps the place for this page only. */
  }
}

export type WindowView = Readonly<{
  entries: HistoryEntry[];
  cutOff?: boolean;
  /** The last read was refused because a full storage quota cut a record
   * of the native history: no re-read will change that. */
  historyCut?: boolean;
  next?: string;
  revision?: string;
  state: "loading" | "ready" | "empty" | "stale" | "error";
  live?: LiveTurn;
}>;
type WindowRecord = {
  value: WindowView;
  startPage?: { read: Promise<StartPage | null>; abort: AbortController };
  commandCatalog?: {
    workspaceId: string;
    list: CommandList;
    freshUntil: number;
  };
  used: number;
  loading: number | false;
  deferred: boolean; // cold controlled open waits for the status proof
  // Streamed native entries win over pages captured before they arrived.
  readEntries: Map<string, { entry: HistoryEntry; appended: boolean }>;
  readAgain?: boolean;
  // Native history changed under a contiguous stream: one quiet read is owed
  // after the snapshot that answers the invalidation.
  sourceChanged?: boolean;
  // The same for a window not shown: it is read once when it is opened,
  // not at every snapshot (see owedRead).
  owedOnView?: boolean;
  // The newest page the window last joined, and the daemon life it was
  // read in: a tail read can ask the daemon whether it is still the newest.
  newestPage?: { page: HistoryPage; instance?: string };
  // The newest read begun before this window's events were missed. Only a
  // later read can show the native entries the missed events carried.
  missedBefore?: number;
  // How far the stream had come when the current newest-page read began.
  readFrom?: { instance: string; sequence: number };
  // The read (readSeq) whose newest page the window last joined, and the
  // status version (statusVersions) current when that read began.
  newestRead?: number;
  newestReadStatus?: number;
  readStatus?: number;
  // A read that reconciliation let run on (see reconcileStale): the read
  // and the epoch it still belongs to.
  carried?: { read: number; epoch: number };
  // Settles when the read under way (loading) has ended, applied or not.
  reading?: Promise<void>;
};
const streamPosition = (live?: LiveTurn) =>
  live && { instance: live.instance, sequence: live.sequence };
// Status proved the native history unwritten and nothing has arrived since.
const confirmedEmpty = (record: WindowRecord) =>
  record.value.state === "empty" && !record.value.entries.length;
// Shown content may be out of date; with nothing shown, the read failed.
const unsettled = (record: WindowRecord): WindowView["state"] =>
  record.value.entries.length ? "stale" : "error";
export function unreadableHistory(
  agent: Agent,
  managed: boolean,
  status?: Status,
): boolean {
  if (agent.history === "corrupt") return true;
  if (agent.history !== "missing") return false;
  if (
    status?.native_history === "present" ||
    status?.native_history === "unavailable"
  )
    return false;
  // A controller has not yet written the first native entry in an empty chat.
  return !managed || !!status?.turn_settled;
}

export type ConversationMetadata = Metadata;
type StatusPosition = { instance: string; sequence: number };

type Metadata = Readonly<{
  agents: ReadonlyMap<string, Agent>;
  statuses: ReadonlyMap<string, Status>;
  staleStatuses: ReadonlySet<string>;
  /** Stale for writes, but the header can still show the last observation
   * during the ordinary reread triggered by an active conversation's send. */
  sendStatusReads: ReadonlySet<string>;
  /** Stale statuses whose re-read failed: no fresh observation is on its
   * way until something reads again. */
  lostStatuses: ReadonlySet<string>;
  historyReadFailures: ReadonlySet<string>;
  attention: ReadonlyMap<string, "new" | "seen">;
  /** Reply attention learned ahead of the snapshot's wait observation. */
  replyAttention?: ReadonlyMap<
    string,
    { id: string; instance: string; sequence: number }
  >;
  /** The journal position of the snapshot behind agents. */
  snapshotCursor?: string;
  /** What the person has read, the same in every window (ADR 0054). */
  readPositions: ReadonlyMap<string, ReadPosition>;
  /** Whether the bounded list from the person's daemon has answered. */
  readPositionsReady: boolean;
  /** Open-question keys with this page's own answers on their way,
   * before the snapshot's projection reaches the rail. */
  questionAnswers?: ReadonlyMap<string, ReadonlySet<string>>;
}>;

type ReadFields = {
  checkpoint?: string;
  seen?: readonly SeenRow[];
  reply_seen?: string;
};
type PendingReadWrite = {
  desired: ReadFields;
  reset: boolean;
  baseline: boolean;
  deferred: boolean;
  entries?: readonly HistoryEntry[];
  version: number;
  sentVersion?: number;
  /** Result counters the last sent reset should produce, so its own SSE
   * acknowledgement can be told from a competing reset. */
  sentReset?: {
    rev: number;
    putBack: number;
    generation?: string;
  };
  writing: boolean;
  inFlight?: Promise<void>;
  timer?: ReturnType<typeof setTimeout>;
  retry: number;
};

const fieldsOf = (position: ReadPosition): ReadFields => ({
  ...(position.checkpoint ? { checkpoint: position.checkpoint } : {}),
  ...(position.seen?.length
    ? { seen: position.seen.map((row) => [row[0], row[1]] as const) }
    : {}),
  ...(position.reply_seen ? { reply_seen: position.reply_seen } : {}),
});

const withFields = (
  counters: Pick<ReadPosition, "rev" | "put_back" | "generation">,
  fields: ReadFields,
): ReadPosition => ({
  ...(counters.generation ? { generation: counters.generation } : {}),
  rev: counters.rev,
  put_back: counters.put_back,
  ...(fields.checkpoint ? { checkpoint: fields.checkpoint } : {}),
  ...(fields.seen?.length
    ? { seen: fields.seen.map((row) => [row[0], row[1]] as const) }
    : {}),
  ...(fields.reply_seen ? { reply_seen: fields.reply_seen } : {}),
});

const mergeForward = (
  base: ReadPosition,
  desired: ReadFields,
  entries?: readonly HistoryEntry[],
): ReadFields =>
  entries
    ? mergePositions(base, desired, entries)
    : {
        ...fieldsOf(base),
        ...(desired.reply_seen ? { reply_seen: desired.reply_seen } : {}),
      };

const sameFields = (a: ReadFields, b: ReadFields) =>
  a.checkpoint === b.checkpoint &&
  a.reply_seen === b.reply_seen &&
  JSON.stringify(a.seen ?? []) === JSON.stringify(b.seen ?? []);

const normalizePosition = (position: ReadPosition): ReadPosition => ({
  ...(position.generation ? { generation: position.generation } : {}),
  rev: position.rev,
  put_back: position.put_back,
  ...(position.checkpoint ? { checkpoint: position.checkpoint } : {}),
  ...(position.seen?.length
    ? {
        seen: position.seen.map(
          (row) => [row[0], row[1]] as readonly [string, string],
        ),
      }
    : {}),
  ...(position.reply_seen ? { reply_seen: position.reply_seen } : {}),
});

const countersOf = (
  position: Pick<ReadPosition, "rev" | "put_back" | "generation">,
): Pick<ReadPosition, "rev" | "put_back" | "generation"> => ({
  rev: position.rev,
  put_back: position.put_back,
  ...(position.generation ? { generation: position.generation } : {}),
});
const journalPosition = (cursor: string | undefined) => {
  const match = /^ev1:([0-9a-fA-F-]{36}):(0|[1-9][0-9]*)$/.exec(cursor ?? "");
  const sequence = Number(match?.[2]);
  return match && Number.isSafeInteger(sequence)
    ? { instance: match[1], sequence }
    : undefined;
};
export function isBehindJournal(cursor?: string, frontier?: string): boolean {
  const at = journalPosition(cursor);
  const latest = journalPosition(frontier);
  return (
    !!at &&
    !!latest &&
    at.instance === latest.instance &&
    at.sequence < latest.sequence
  );
}
/**
 * The conversation's status when it is the newest observation of its turn
 * this tab holds, else undefined and the snapshot's facts apply. A status the
 * journal has invalidated still counts while it was read at or after the
 * snapshot's position in the same daemon life: on the live route a snapshot
 * read takes seconds, while a running turn invalidates the status several
 * times a second. Falling back to the older snapshot on each invalidation
 * moved a conversation whose turn began or ended between the rail's
 * Käynnissä and Sinun vuorosi until the snapshot caught up
 * (rail-section-flicker-background). An invalidated status yields to a
 * snapshot read after it, so a cached turn cannot hide a settled one.
 */
export function replyAheadOfSnapshot(
  metadata: Metadata,
  agent: Agent,
  cursor: string,
) {
  const reply = metadata.replyAttention?.get(agent.agent_id);
  const at = journalPosition(cursor);
  return (
    !!reply &&
    !!at &&
    reply.instance === at.instance &&
    reply.sequence > at.sequence &&
    reply.id !== agent.last_reply?.id
  );
}

export function heldStatus(metadata: Metadata, id: string): Status | undefined {
  const status = metadata.statuses.get(id);
  if (!status || !metadata.staleStatuses.has(id)) return status;
  const read = journalPosition(status.journal_cursor);
  const snapshot = journalPosition(metadata.snapshotCursor);
  return read &&
    snapshot &&
    read.instance === snapshot.instance &&
    read.sequence >= snapshot.sequence
    ? status
    : undefined;
}

/** One tab's native read model. A missing window never implies an empty native history. */
export class ConversationStore {
  readonly identity: string;
  private notices = new Map<string, AgentNotice[]>();
  readNotices = (id: string) => this.notices.get(id) ?? emptyNotices;
  private reconcileNotices(id: string, notices: AgentNotice[]) {
    const current = this.readNotices(id);
    if (!current.length || !notices.length) return;
    const persisted = new Set(notices.map((n) => n.notice_id));
    const remaining = current.filter((n) => !persisted.has(n.notice_id));
    if (remaining.length === current.length) return;
    this.notices.set(id, remaining);
    this.metaListeners.forEach((listener) => {
      listener();
    });
  }
  private readonly pager: ConversationPager;
  private windows = new Map<string, WindowRecord>();
  private positions = new Map<string, ReadingPlace>();
  private toolExpansions = new Map<string, Map<string, boolean>>();
  private metadata: Metadata = {
    agents: new Map(),
    statuses: new Map(),
    staleStatuses: new Set(),
    sendStatusReads: new Set(),
    lostStatuses: new Set(),
    historyReadFailures: new Set(),
    attention: new Map(),
    readPositions: new Map(),
    readPositionsReady: false,
    questionAnswers: new Map(),
  };
  private metaListeners = new Set<() => void>();
  private attentionKeys = new Map<string, string>();
  private visibleId?: string;
  private sharedReadPositions = new Map<string, ReadPosition>();
  private confirmedReadPositions = new Map<string, ReadPosition>();
  private readInitialized = new Set<string>();
  private readPending = new Map<string, PendingReadWrite>();
  private readWriteLast = new Map<string, number>();
  private readPositionsLoaded = false;
  private explicitReadWrites = new Set<string>();
  private readCsrf?: string;
  private readLoadAbort?: AbortController;
  private readLoadTimer?: ReturnType<typeof setTimeout>;
  private readRetryTimer?: ReturnType<typeof setTimeout>;
  private readOnline?: () => void;
  private readHide?: () => void;
  private readVisibility?: () => void;
  private replyHorizon?: number;
  private legacyReplies?: LegacyReplies;
  // A reply seen before its conversation's read position exists is applied
  // to the baseline (or to a record that arrives meanwhile).
  private earlyReplySeen = new Map<string, string>();
  setVisible = (id?: string) => {
    this.visibleId = id;
    if (id) this.readOwed(id);
    if (id && document.visibilityState === "visible") this.markSeen(id);
  };
  /** The window of the conversation the person has open. */
  private shown(id: string, activeId?: string) {
    return id === this.visibleId || id === activeId;
  }
  /** A window opened with a read owed reads now, once. */
  private readOwed(id: string) {
    const record = this.windows.get(id);
    if (!record?.owedOnView || record.deferred) return;
    record.owedOnView = false;
    if (record.loading) record.readAgain = true;
    else if (confirmedEmpty(record)) void this.loadTail(id);
    else void this.reconnect(id);
  }
  /** Mark the newest finished reply read when its message has been seen. */
  noteReplyRead = (
    id: string,
    replyId: string,
    entries?: readonly HistoryEntry[],
  ) => {
    this.setReplySeen(id, replyId, entries);
  };
  markSeen = (id: string) => {
    if (this.attentionKeys.get(id)?.startsWith("reply:")) return;
    if (
      !this.metadata.attention.has(id) ||
      this.metadata.attention.get(id) === "seen"
    )
      return;
    this.metadata = {
      ...this.metadata,
      attention: new Map(this.metadata.attention).set(id, "seen"),
    };
    this.metaListeners.forEach((listener) => {
      listener();
    });
  };
  private markAttention(id: string, key: string) {
    const sameKey = this.attentionKeys.get(id) === key;
    const shown =
      this.visibleId === id && document.visibilityState === "visible";
    const replyKey = key.startsWith("reply:")
      ? key.slice("reply:".length)
      : undefined;
    const seen =
      replyKey !== undefined ? this.replySeenByPosition(id, replyKey) : shown;
    const next = seen ? "seen" : "new";
    const reply = this.latestReplies.get(id);
    const replyAttention = new Map(this.metadata.replyAttention);
    if (
      reply?.instance &&
      reply.sequence !== undefined &&
      key === `reply:${reply.id}`
    )
      replyAttention.set(id, {
        id: reply.id,
        instance: reply.instance,
        sequence: reply.sequence,
      });
    else replyAttention.delete(id);
    if (
      sameKey &&
      this.metadata.attention.get(id) === next &&
      JSON.stringify(this.metadata.replyAttention) ===
        JSON.stringify(replyAttention)
    )
      return;
    this.attentionKeys.set(id, key);
    this.metadata = {
      ...this.metadata,
      replyAttention,
      attention: new Map(this.metadata.attention).set(id, next),
    };
    this.metaListeners.forEach((listener) => {
      listener();
    });
  }
  /** Each conversation's newest reply this tab knows of, and the event that
   * named it, so a snapshot taken before that event cannot name an older one. */
  private latestReplies = new Map<
    string,
    { id: string; instance?: string; sequence?: number; at?: string }
  >();
  private replySeenByPosition(id: string, replyId: string): boolean {
    const early = this.earlyReplySeen.get(id);
    if (early) return early === replyId;
    const position = this.sharedReadPositions.get(id);
    if (position) return position.reply_seen === replyId;
    if (this.confirmedReadPositions.has(id) || this.readPending.has(id))
      return false;
    const legacy = this.legacyReplyState();
    if (legacy?.seen.get(id) === replyId) return true;
    const replyAt =
      this.latestReplies.get(id)?.at ??
      this.metadata.agents.get(id)?.last_reply?.at;
    const at = Date.parse(replyAt ?? "");
    if (this.replyHorizon === undefined) return false;
    return Number.isFinite(at) && at <= this.replyHorizon;
  }
  private legacyReplyState() {
    if (this.legacyReplies === undefined)
      this.legacyReplies = readLegacyReplies(this.identity) ?? {
        horizon: -1,
        seen: new Map(),
      };
    return this.legacyReplies;
  }
  private initialiseHorizon(snapshot?: Snapshot) {
    if (this.replyHorizon !== undefined) return;
    const captured = Date.parse(snapshot?.captured_at ?? "");
    const replyTimes =
      snapshot?.agents.map((agent) =>
        agent.last_reply ? Date.parse(agent.last_reply.at) || 0 : 0,
      ) ?? [];
    this.replyHorizon = readBaselineHorizon(
      this.identity,
      Number.isFinite(captured) ? captured : undefined,
      replyTimes,
    );
  }
  private refreshReplyAttention() {
    for (const [id, reply] of this.latestReplies) {
      const key = `reply:${reply.id}`;
      const current = this.attentionKeys.get(id);
      const seen = this.replySeenByPosition(id, reply.id);
      if (!seen) {
        if (!current || current.startsWith("reply:"))
          this.markAttention(id, key);
      } else if (current === key) {
        this.markAttention(id, key);
      } else if (
        !current &&
        this.metadata.attention.get(id) === "new" &&
        !this.attentionKeys.has(id)
      ) {
        this.metadata = {
          ...this.metadata,
          attention: new Map(this.metadata.attention).set(id, "seen"),
        };
        this.metaListeners.forEach((listener) => {
          listener();
        });
      }
    }
  }
  private noticeReplies(snapshot: Snapshot) {
    this.initialiseHorizon(snapshot);
    const [, instance, sequence] = snapshot.event_cursor.split(":");
    for (const agent of snapshot.agents) {
      const reply = agent.last_reply;
      if (!reply) continue;
      const latest = this.latestReplies.get(agent.agent_id);
      if (
        latest?.sequence !== undefined &&
        latest.instance === instance &&
        latest.sequence > Number(sequence)
      )
        continue;
      this.latestReplies.set(agent.agent_id, { id: reply.id, at: reply.at });
      const key = `reply:${reply.id}`;
      const at = Date.parse(reply.at ?? "");
      if (
        !this.replySeenByPosition(agent.agent_id, reply.id) ||
        (this.replyHorizon !== undefined &&
          Number.isFinite(at) &&
          at > this.replyHorizon) ||
        this.attentionKeys.get(agent.agent_id) === key
      )
        this.markAttention(agent.agent_id, key);
    }
  }
  private publishReadPositions() {
    this.metadata = {
      ...this.metadata,
      readPositions: new Map(this.sharedReadPositions),
      readPositionsReady: this.readPositionsLoaded,
    };
    this.metaListeners.forEach((listener) => {
      listener();
    });
  }
  private readConversationId(id: string) {
    return id.replace(/^pi:/, "");
  }
  private baselineFor(
    id: string,
    entries: readonly HistoryEntry[],
  ): ReadFields {
    this.initialiseHorizon();
    const legacy = readLegacyProgress(this.identity, id);
    const replies = this.legacyReplyState();
    const tail = entries.at(-1)?.entry_key;
    const knownReply = replies?.seen.get(id);
    let checkpoint: string | undefined;
    if (legacy) checkpoint = legacy.checkpoint;
    else if (knownReply) checkpoint = knownReply;
    else {
      checkpoint = tail;
      const horizon = this.replyHorizon;
      const newer = entries.some((entry) => {
        const at = Date.parse(entry.timestamp ?? "");
        return Number.isFinite(at) && horizon !== undefined && at > horizon;
      });
      if (newer) {
        const lastRead = entries.findLastIndex((entry) => {
          const at = Date.parse(entry.timestamp ?? "");
          return Number.isFinite(at) && horizon !== undefined && at <= horizon;
        });
        checkpoint = lastRead >= 0 ? entries[lastRead].entry_key : undefined;
      }
    }
    const seen = legacy ? [...legacy.seen] : [];
    const earlyReply = this.earlyReplySeen.get(id);
    if (earlyReply) this.earlyReplySeen.delete(id);
    let reply_seen: string | undefined = earlyReply;
    if (reply_seen) {
      /* The reply was seen in this window before the baseline existed. */
    } else if (knownReply) reply_seen = knownReply;
    else {
      const metadataReply = this.metadata.agents.get(id)?.last_reply;
      const entryReply = [...entries].reverse().find(messageEntry);
      const reply = metadataReply
        ? { id: metadataReply.id, at: metadataReply.at }
        : entryReply
          ? { id: entryReply.entry_key, at: entryReply.timestamp }
          : undefined;
      if (reply) {
        const at = Date.parse(reply.at ?? "");
        if (
          !Number.isFinite(at) ||
          this.replyHorizon === undefined ||
          at <= this.replyHorizon
        )
          reply_seen = reply.id;
      }
    }
    return {
      ...(checkpoint ? { checkpoint } : {}),
      ...(seen.length ? { seen } : {}),
      ...(reply_seen ? { reply_seen } : {}),
    };
  }
  /** Called by the opening conversation view once the shared list is known.
   * A missing record's first look comes from this browser's old state, or
   * today's first-visit tail, and is written only when the window is used. */
  ensureReadPosition(id: string, entries: readonly HistoryEntry[]) {
    if (
      this.disposed ||
      !this.readPositionsLoaded ||
      this.readInitialized.has(id) ||
      this.confirmedReadPositions.has(id) ||
      this.readPending.has(id) ||
      this.sharedReadPositions.has(id)
    )
      return;
    this.readInitialized.add(id);
    const fields = this.baselineFor(id, entries);
    this.sharedReadPositions.set(
      id,
      withFields({ rev: 0, put_back: 0 }, fields),
    );
    this.readPending.set(id, {
      desired: fields,
      reset: false,
      baseline: true,
      deferred: true,
      entries,
      version: 1,
      writing: false,
      retry: 0,
    });
    this.publishReadPositions();
  }
  private activatePending(id: string, entries?: readonly HistoryEntry[]) {
    const pending = this.readPending.get(id);
    if (!pending) return;
    if (entries) pending.entries = entries;
    if (pending.deferred) pending.deferred = false;
  }
  activateReadPosition(id: string, entries?: readonly HistoryEntry[]) {
    if (this.disposed) return;
    this.activatePending(id, entries);
    // Activation releases a deferred baseline and records later reading, but
    // ordinary activation must still respect the per-window write throttle.
    this.scheduleReadWrite(id);
  }
  private scheduleReadWrite(id: string, immediate = false) {
    const pending = this.readPending.get(id);
    if (
      !pending ||
      pending.deferred ||
      pending.writing ||
      !this.readCsrf ||
      this.explicitReadWrites.has(id)
    )
      return;
    if (pending.timer !== undefined) clearTimeout(pending.timer);
    pending.timer = undefined;
    const now = Date.now();
    const wait = immediate
      ? 0
      : Math.max(0, (this.readWriteLast.get(id) ?? 0) + 2000 - now);
    if (wait > 0) {
      pending.timer = setTimeout(() => {
        const current = this.readPending.get(id);
        if (current) current.timer = undefined;
        void this.sendReadWrite(id);
      }, wait);
    } else void this.sendReadWrite(id);
  }
  private sendReadWrite(id: string, keepalive = false) {
    const pending = this.readPending.get(id);
    if (!pending || pending.writing || this.explicitReadWrites.has(id)) return;
    pending.inFlight = this.flushReadWrite(id, keepalive);
  }
  private async flushReadWrite(id: string, keepalive: boolean) {
    const pending = this.readPending.get(id);
    const csrf = this.readCsrf;
    if (
      this.disposed ||
      !pending ||
      pending.deferred ||
      pending.writing ||
      !csrf
    )
      return;
    const confirmed = this.confirmedReadPositions.get(id) ?? emptyReadPosition;
    const desired = pending.entries
      ? boundSeen(pending.desired, pending.entries)
      : pending.desired;
    if (!sameFields(desired, pending.desired)) {
      pending.desired = desired;
      const shared = this.sharedReadPositions.get(id);
      this.sharedReadPositions.set(
        id,
        withFields(
          {
            ...(confirmed.generation
              ? { generation: confirmed.generation }
              : shared?.generation
                ? { generation: shared.generation }
                : {}),
            rev: confirmed.rev || shared?.rev || 0,
            put_back: Math.max(confirmed.put_back, shared?.put_back ?? 0),
          },
          desired,
        ),
      );
    }
    const write: ReadPositionWrite = {
      base_rev: confirmed.rev,
      base_put_back: confirmed.put_back,
      ...(confirmed.generation
        ? { base_generation: confirmed.generation }
        : {}),
      ...(pending.reset ? { reset: true as const } : {}),
      ...(desired.checkpoint ? { checkpoint: desired.checkpoint } : {}),
      ...(desired.seen?.length
        ? { seen: desired.seen.map((row) => [row[0], row[1]] as const) }
        : {}),
      ...(desired.reply_seen ? { reply_seen: desired.reply_seen } : {}),
    };
    pending.writing = true;
    pending.sentVersion = pending.version;
    pending.sentReset = pending.reset
      ? {
          rev: confirmed.rev + 1,
          putBack: confirmed.put_back + 1,
          ...(confirmed.generation ? { generation: confirmed.generation } : {}),
        }
      : undefined;
    this.readWriteLast.set(id, Date.now());
    if (pending.timer !== undefined) {
      clearTimeout(pending.timer);
      pending.timer = undefined;
    }
    try {
      const result = await writeReadPosition(
        this.readConversationId(id),
        write,
        csrf,
        undefined,
        keepalive,
      );
      if (this.disposed) return;
      const current = this.readPending.get(id);
      if (!current || current !== pending) return;
      current.writing = false;
      const stored = normalizePosition(result.read_position);
      const sentGeneration = write.base_generation ?? "";
      const storedGeneration = stored.generation ?? "";
      if (
        storedGeneration &&
        storedGeneration !== sentGeneration &&
        !(result.applied && !sentGeneration)
      ) {
        // The record was evicted and recreated elsewhere. Its new lifetime
        // wins: drop this old window's unsent reading rather than merging it
        // over a later put-back.
        this.confirmedReadPositions.set(id, stored);
        this.readPending.delete(id);
        if (current.timer !== undefined) clearTimeout(current.timer);
        this.sharedReadPositions.set(id, stored);
        this.publishReadPositions();
        this.refreshReplyAttention();
        return;
      }
      if (!storedGeneration && sentGeneration) {
        // The old record was evicted and not recreated; send the pending
        // position as a new record based on the empty one.
        const fresh = normalizePosition(emptyReadPosition);
        this.confirmedReadPositions.set(id, fresh);
        current.desired = current.entries
          ? boundSeen(current.desired, current.entries)
          : current.desired;
        this.sharedReadPositions.set(
          id,
          withFields(countersOf(fresh), current.desired),
        );
        current.version++;
        this.scheduleReadWrite(id, true);
        this.publishReadPositions();
        this.refreshReplyAttention();
        return;
      }
      const confirmed = this.confirmedReadPositions.get(id);
      const keepConfirmed =
        !!confirmed &&
        (confirmed.rev > stored.rev || confirmed.put_back > stored.put_back);
      if (!keepConfirmed) this.confirmedReadPositions.set(id, stored);
      const base = this.confirmedReadPositions.get(id) ?? stored;
      if (result.applied) {
        current.baseline = false;
        if (current.sentVersion === current.version) {
          this.readPending.delete(id);
          this.sharedReadPositions.set(id, base);
        } else if (current.reset) {
          // A put-back was requested while this read was in flight. Keep it
          // and send it against the counters the acknowledgement returned.
          current.desired = current.entries
            ? boundSeen(current.desired, current.entries)
            : current.desired;
          this.sharedReadPositions.set(
            id,
            withFields(
              {
                ...countersOf(base),
                put_back: Math.max(
                  base.put_back,
                  this.sharedReadPositions.get(id)?.put_back ?? 0,
                ),
              },
              current.desired,
            ),
          );
          this.scheduleReadWrite(id, true);
        } else {
          const merged = mergeForward(base, current.desired, current.entries);
          current.desired = merged;
          this.sharedReadPositions.set(
            id,
            withFields(countersOf(base), merged),
          );
          this.scheduleReadWrite(id);
        }
        this.publishReadPositions();
        this.refreshReplyAttention();
        return;
      }
      if (current.baseline) {
        this.readPending.delete(id);
        if (current.timer !== undefined) clearTimeout(current.timer);
        this.sharedReadPositions.set(id, base);
      } else if (stored.put_back > write.base_put_back) {
        this.readPending.delete(id);
        if (current.timer !== undefined) clearTimeout(current.timer);
        this.sharedReadPositions.set(id, base);
      } else if (current.reset) {
        current.desired = current.entries
          ? boundSeen(current.desired, current.entries)
          : current.desired;
        this.scheduleReadWrite(id, true);
      } else {
        const merged = mergeForward(base, current.desired, current.entries);
        const bounded = current.entries
          ? boundSeen(merged, current.entries)
          : merged;
        this.sharedReadPositions.set(id, withFields(countersOf(base), bounded));
        if (sameFields(bounded, fieldsOf(stored))) {
          this.readPending.delete(id);
          if (current.timer !== undefined) clearTimeout(current.timer);
        } else {
          current.desired = bounded;
          current.version++;
          this.scheduleReadWrite(id, true);
        }
      }
      this.publishReadPositions();
      this.refreshReplyAttention();
    } catch {
      const current = this.readPending.get(id);
      if (!current || this.disposed) return;
      current.writing = false;
      current.retry = Math.min(30000, current.retry ? current.retry * 2 : 3000);
      if (current.timer !== undefined) clearTimeout(current.timer);
      current.timer = setTimeout(() => {
        const again = this.readPending.get(id);
        if (again) again.timer = undefined;
        void this.sendReadWrite(id);
      }, current.retry);
    }
  }
  /** Explicit jumps and their undo wait for confirmation. Neither retries
   * against a newer device's choice, nor publishes optimistic unread marks. */
  async markReadThrough(
    id: string,
    entries: readonly HistoryEntry[],
    reply?: string,
  ) {
    const checkpoint = entries.at(-1)?.entry_key;
    if (!checkpoint) throw new Error("missing read target");
    const { before, after } = await this.writeExplicitRead(id, (prior) => {
      const target = { checkpoint, ...(reply ? { reply_seen: reply } : {}) };
      return mergeForward(prior, target, entries);
    });
    return async () => {
      await this.writeExplicitRead(id, () => before, after);
    };
  }
  private async writeExplicitRead(
    id: string,
    desired: (prior: ReadPosition) => ReadFields,
    undoOf?: ReadPosition,
  ) {
    if (this.disposed || !this.readCsrf || this.explicitReadWrites.has(id))
      throw new Error("read position unavailable");
    this.explicitReadWrites.add(id);
    try {
      const observed = this.confirmedReadPositions.get(id) ?? emptyReadPosition;
      const pending = this.readPending.get(id);
      if (pending?.writing) await pending.inFlight;
      // Settle already-started reading before choosing an undo point. Never
      // discard a reset or a newer read queued while the explicit PUT is out.
      if (!undoOf && this.readPending.get(id)?.deferred === false) {
        await this.flushReadWrite(id, false);
        if (this.readPending.get(id)?.deferred === false)
          throw new Error("previous reading not confirmed");
      }
      if (this.disposed || !this.readCsrf)
        throw new Error("read position unavailable");
      const base = this.confirmedReadPositions.get(id) ?? emptyReadPosition;
      if (
        (observed.rev && base.generation !== observed.generation) ||
        base.put_back !== observed.put_back ||
        (undoOf &&
          (base.rev !== undoOf.rev ||
            base.generation !== undoOf.generation ||
            base.put_back !== undoOf.put_back ||
            this.readPending.has(id)))
      )
        throw new Error("read position changed");
      const prior = this.sharedReadPositions.get(id) ?? base;
      const before = fieldsOf(prior);
      const fields = desired(prior);
      const result = await writeReadPosition(
        this.readConversationId(id),
        {
          base_rev: base.rev,
          base_put_back: base.put_back,
          ...(base.generation ? { base_generation: base.generation } : {}),
          ...(undoOf ? { reset: true as const } : {}),
          ...fields,
        },
        this.readCsrf,
      );
      if (this.disposed) throw new Error("read position unavailable");
      const after = normalizePosition(result.read_position);
      // Do not let an HTTP reply from a former lifetime undo a newer event.
      const current = this.confirmedReadPositions.get(id);
      if (
        !current ||
        current.generation === base.generation ||
        current.generation === after.generation
      )
        this.receiveReadChanged(id, { read_position: after });
      if (!result.applied) throw new Error("read position changed");
      return { before, after };
    } finally {
      this.explicitReadWrites.delete(id);
      if (this.readPending.get(id)?.timer === undefined)
        this.scheduleReadWrite(id);
    }
  }
  attachReadPositions(csrf: string) {
    if (this.disposed) return;
    this.readCsrf = csrf;
    if (!this.readPositionsLoaded) void this.loadSharedReadPositions();
    else void this.loadSharedReadPositions(true);
    if (!this.readOnline) {
      this.readOnline = () => {
        if (!this.readPositionsLoaded) void this.loadSharedReadPositions();
        else void this.loadSharedReadPositions(true);
      };
      window.addEventListener("online", this.readOnline);
    }
    if (!this.readHide) {
      this.readHide = () => this.flushReadWrites(true);
      this.readVisibility = () => {
        if (document.visibilityState === "hidden") this.flushReadWrites(true);
      };
      window.addEventListener("pagehide", this.readHide);
      document.addEventListener("visibilitychange", this.readVisibility);
    }
  }
  private async loadSharedReadPositions(force = false) {
    if (this.disposed || (this.readPositionsLoaded && !force)) return;
    if (this.readLoadTimer !== undefined) {
      clearTimeout(this.readLoadTimer);
      this.readLoadTimer = undefined;
    }
    this.readLoadAbort?.abort();
    const abort = new AbortController();
    this.readLoadAbort = abort;
    try {
      const list = await loadReadPositions(abort.signal);
      if (this.disposed || abort.signal.aborted) return;
      for (const entry of list.positions)
        this.reconcileSharedReadPosition(
          `pi:${entry.conversation_id}`,
          normalizePosition(entry.read_position),
        );
      this.readPositionsLoaded = true;
      this.readLoadAbort = undefined;
      this.publishReadPositions();
      for (const [id, replyId] of [...this.earlyReplySeen]) {
        if (this.sharedReadPositions.has(id)) this.setReplySeen(id, replyId);
      }
      this.refreshReplyAttention();
      this.flushReadWrites();
    } catch {
      if (this.disposed || abort.signal.aborted) return;
      this.readPositionsLoaded = true;
      this.readLoadAbort = undefined;
      this.publishReadPositions();
      this.readLoadTimer = setTimeout(() => {
        this.readLoadTimer = undefined;
        if (this.disposed) return;
        this.readPositionsLoaded = false;
        void this.loadSharedReadPositions();
      }, 5000);
    }
  }
  receiveReadChanged(id: string, payload: unknown) {
    if (this.disposed) return;
    const raw = payload as { read_position?: ReadPosition } | undefined;
    if (!raw?.read_position) return;
    const result = this.reconcileSharedReadPosition(
      id,
      normalizePosition(raw.read_position),
    );
    if (result === "stale") return;
    this.publishReadPositions();
    const early = this.earlyReplySeen.get(id);
    if (result !== "recreated" && early) this.setReplySeen(id, early);
    this.refreshReplyAttention();
  }
  // Reconnect's list and the live event can each observe our in-flight write
  // before its HTTP response. Both must rebase a newer local put-back on it.
  private reconcileSharedReadPosition(id: string, incoming: ReadPosition) {
    const confirmed = this.confirmedReadPositions.get(id);
    const recreated =
      !!incoming.generation &&
      !!confirmed?.generation &&
      incoming.generation !== confirmed.generation;
    if (confirmed && !recreated && confirmed.rev > incoming.rev) return "stale";
    const priorPutBack = confirmed?.put_back ?? 0;
    this.confirmedReadPositions.set(id, incoming);
    const pending = this.readPending.get(id);
    if (recreated) {
      this.readPending.delete(id);
      if (pending?.timer !== undefined) clearTimeout(pending.timer);
      this.sharedReadPositions.set(id, incoming);
      return "recreated";
    }
    if (pending) {
      if (pending.baseline) {
        this.readPending.delete(id);
        if (pending.timer !== undefined) clearTimeout(pending.timer);
        this.sharedReadPositions.set(id, incoming);
      } else if (pending.reset) {
        const sent = pending.sentReset;
        const matchesSentReset =
          !!sent &&
          incoming.rev === sent.rev &&
          incoming.put_back === sent.putBack &&
          (!sent.generation || incoming.generation === sent.generation);
        if (incoming.put_back > priorPutBack) {
          if (
            matchesSentReset &&
            pending.sentVersion !== undefined &&
            pending.version > pending.sentVersion
          ) {
            // Our sent reset landed while a newer local reset is waiting:
            // acknowledge its counters and rebase the newer operation.
            this.sharedReadPositions.set(
              id,
              withFields(
                {
                  ...countersOf(incoming),
                  put_back: Math.max(
                    incoming.put_back,
                    this.sharedReadPositions.get(id)?.put_back ?? 0,
                  ),
                },
                pending.desired,
              ),
            );
          } else {
            // A put-back after our base: drop the unsent forward reading.
            this.readPending.delete(id);
            if (pending.timer !== undefined) clearTimeout(pending.timer);
            this.sharedReadPositions.set(id, incoming);
          }
        } else {
          this.sharedReadPositions.set(
            id,
            withFields(countersOf(incoming), pending.desired),
          );
          this.scheduleReadWrite(id, true);
        }
      } else if (incoming.put_back > priorPutBack) {
        // A put-back after our base: drop the unsent forward reading.
        this.readPending.delete(id);
        if (pending.timer !== undefined) clearTimeout(pending.timer);
        this.sharedReadPositions.set(id, incoming);
      } else {
        const merged = mergeForward(incoming, pending.desired, pending.entries);
        const bounded = pending.entries
          ? boundSeen(merged, pending.entries)
          : merged;
        pending.desired = bounded;
        this.sharedReadPositions.set(
          id,
          withFields(countersOf(incoming), bounded),
        );
        if (sameFields(bounded, fieldsOf(incoming))) {
          this.readPending.delete(id);
          if (pending.timer !== undefined) clearTimeout(pending.timer);
        } else {
          pending.version++;
          this.scheduleReadWrite(id, true);
        }
      }
    } else {
      this.sharedReadPositions.set(id, incoming);
    }
  }
  reportRowsRead(
    id: string,
    rows: readonly UnreadRow[],
    versions: readonly (readonly [string, string])[],
    entries: readonly HistoryEntry[],
  ) {
    if (this.disposed || !this.readPositionsLoaded) return;
    const pending = this.readPending.get(id);
    if (pending?.deferred) this.activatePending(id, entries);
    const current = this.sharedReadPositions.get(id) ?? emptyReadPosition;
    const seen = [...(current.seen ?? []), ...versions];
    const progress: Progress = {
      ...(current.checkpoint ? { checkpoint: current.checkpoint } : {}),
      seen,
    };
    const timed = rows.map((row) => ({ ...row }));
    const next = advanceProgress(progress, timed, seen, entries);
    const fields: ReadFields = {
      ...(next.checkpoint ? { checkpoint: next.checkpoint } : {}),
      ...(next.seen.length ? { seen: next.seen } : {}),
    };
    const candidate = lastReadReply(entries, fields);
    let reply_seen = current.reply_seen;
    if (candidate) {
      const at = entries.findIndex((entry) => entry.entry_key === candidate);
      const prior = reply_seen
        ? entries.findIndex((entry) => entry.entry_key === reply_seen)
        : -1;
      if (!reply_seen || (prior >= 0 && at > prior)) reply_seen = candidate;
    }
    if (reply_seen) fields.reply_seen = reply_seen;
    if (sameFields(fields, fieldsOf(current))) return;
    const bounded = boundSeen(fields, entries);
    this.sharedReadPositions.set(id, withFields(countersOf(current), bounded));
    const existing = this.readPending.get(id);
    if (existing) {
      existing.desired = bounded;
      existing.entries = entries;
      existing.version++;
      this.scheduleReadWrite(id);
    } else if (this.confirmedReadPositions.has(id)) {
      this.readPending.set(id, {
        desired: bounded,
        reset: false,
        baseline: false,
        deferred: false,
        entries,
        version: (this.readPending.get(id)?.version ?? 0) + 1,
        writing: false,
        retry: 0,
      });
      this.scheduleReadWrite(id);
    }
    this.publishReadPositions();
    this.refreshReplyAttention();
  }
  putBackRead(id: string, entries: readonly HistoryEntry[], targetKey: string) {
    if (this.disposed) return;
    const current = this.sharedReadPositions.get(id) ?? emptyReadPosition;
    const fields = resetFrom(current, entries, targetKey);
    const existing = this.readPending.get(id);
    this.sharedReadPositions.set(
      id,
      withFields(
        { ...countersOf(current), put_back: current.put_back + 1 },
        fields,
      ),
    );
    if (existing) {
      existing.desired = fields;
      existing.reset = true;
      existing.baseline = false;
      existing.deferred = false;
      existing.entries = entries;
      existing.version++;
    } else {
      this.readPending.set(id, {
        desired: fields,
        reset: true,
        baseline: false,
        deferred: false,
        entries,
        version: 1,
        writing: false,
        retry: 0,
      });
    }
    this.scheduleReadWrite(id, true);
    this.publishReadPositions();
    this.refreshReplyAttention();
  }
  private setReplySeen(
    id: string,
    replyId: string,
    entries?: readonly HistoryEntry[],
  ) {
    if (
      !this.readInitialized.has(id) &&
      !this.confirmedReadPositions.has(id) &&
      !this.readPending.has(id)
    ) {
      if (this.earlyReplySeen.get(id) === replyId) return;
      this.earlyReplySeen.set(id, replyId);
      this.refreshReplyAttention();
      return;
    }
    this.earlyReplySeen.delete(id);
    const current = this.sharedReadPositions.get(id) ?? emptyReadPosition;
    if (current.reply_seen === replyId) return;
    const fields = { ...fieldsOf(current), reply_seen: replyId };
    this.sharedReadPositions.set(id, withFields(countersOf(current), fields));
    const existing = this.readPending.get(id);
    if (existing) {
      existing.desired = { ...existing.desired, reply_seen: replyId };
      if (entries) existing.entries = entries;
      existing.version++;
    } else if (this.confirmedReadPositions.has(id)) {
      this.readPending.set(id, {
        desired: fields,
        reset: false,
        baseline: false,
        deferred: false,
        entries,
        version: 1,
        writing: false,
        retry: 0,
      });
    }
    this.scheduleReadWrite(id);
    this.publishReadPositions();
    this.refreshReplyAttention();
  }
  flushReadWrites(keepalive = false) {
    for (const id of this.readPending.keys()) {
      const pending = this.readPending.get(id);
      if (!pending) continue;
      if (pending.timer !== undefined) {
        clearTimeout(pending.timer);
        pending.timer = undefined;
      }
      if (!pending.writing && !pending.deferred)
        void this.sendReadWrite(id, keepalive);
    }
  }
  private listeners = new Map<string, Set<() => void>>();
  private clock = 0;
  private readSeq = 0;
  private statusRequests = new Map<string, Promise<void>>();
  private statusVersions = new Map<string, number>();
  // Counts invalidations of the cached status. A pending read compares this
  // to tell a notification that crossed it from a newer status applied by
  // another reader, which is fresher rather than stale.
  private statusInvalidations = new Map<string, { sendAt?: StatusPosition }>();
  private epoch = 0;
  private snapshotCursor?: string;
  private routed?: { cursor: string; instance: string; sequence: number };
  private disposed = false;
  constructor(
    identity: string,
    pager: ConversationPager = new ConversationPager(),
    private readonly capacity = 50,
    private readonly statusReader: (id: string) => Promise<Status> = readStatus,
  ) {
    this.identity = identity;
    this.pager = pager;
  }
  // The empty view's read belongs to its retained window, not the route's
  // component lifetime: switching away must not abort it and force a reread.
  startPage(id: string, workspaceId: string): Promise<StartPage | null> {
    const record = this.windows.get(id);
    if (!record || this.disposed)
      return Promise.reject(new Error("missing window"));
    if (record.startPage) return record.startPage.read;
    const abort = new AbortController();
    const read = readStartPage(workspaceId, abort.signal).catch((error) => {
      if (record.startPage?.read === read) record.startPage = undefined;
      throw error;
    });
    record.startPage = { read, abort };
    return read;
  }
  retainedCommands(id: string, workspaceId: string) {
    const cached = this.windows.get(id)?.commandCatalog;
    return cached?.workspaceId === workspaceId ? cached : undefined;
  }
  retainCommands(
    id: string,
    workspaceId: string,
    list: CommandList,
    freshUntil: number,
  ) {
    const record = this.windows.get(id);
    if (record && !this.disposed)
      record.commandCatalog = { workspaceId, list, freshUntil };
  }
  /** The journal frontier, which can be ahead of the installed snapshot. */
  journalFrontier = () => this.routed?.cursor ?? this.snapshotCursor;
  /** The page's own answers to open questions, projected for the rail. */
  setQuestionAnswers = (id: string, keys: ReadonlySet<string>) => {
    const current = this.metadata.questionAnswers ?? new Map();
    const before = current.get(id);
    const same =
      (before ?? new Set()).size === keys.size &&
      [...keys].every((key) => before?.has(key));
    if (same) return;
    const next = new Map(current);
    if (keys.size) next.set(id, new Set(keys));
    else next.delete(id);
    this.metadata = { ...this.metadata, questionAnswers: next };
    this.metaListeners.forEach((listener) => {
      listener();
    });
  };
  readMetadata = (): Metadata => this.metadata;
  /** The displayed shared read position, including local unsent reading. */
  readPosition = (id: string): ReadPosition | undefined =>
    this.sharedReadPositions.get(id);
  status = (id: string): Status | undefined => this.metadata.statuses.get(id);
  // A native credential change invalidates the cached controller status.
  // The next view must read the daemon again, not replay the pre-login error.
  discardStatus(id: string) {
    this.statusVersions.set(id, (this.statusVersions.get(id) ?? 0) + 1);
    this.statusInvalidations.set(id, {});
    this.statusPositions.delete(id);
    const statuses = new Map(this.metadata.statuses);
    statuses.delete(id);
    const sendStatusReads = new Set(this.metadata.sendStatusReads);
    sendStatusReads.delete(id);
    this.metadata = { ...this.metadata, statuses, sendStatusReads };
    this.metaListeners.forEach((listener) => {
      listener();
    });
  }
  statusStale = (id: string): boolean => this.metadata.staleStatuses.has(id);
  /** Where the reader left this conversation, if not at its end. The place
   * outlives the cached window (a return reads back to it) and, through
   * this tab's session storage, a reload. It holds native identifiers only,
   * never history content. */
  position = (id: string): ReadingPlace | undefined => {
    if (!this.positions.has(id)) {
      const stored = readStoredPlace(this.identity, id);
      if (stored) this.positions.set(id, stored);
    }
    return this.positions.get(id);
  };
  toolExpansion = (id: string, callId: string) => ({
    get: () => this.toolExpansions.get(id)?.get(callId),
    set: (value: boolean) => {
      let calls = this.toolExpansions.get(id);
      if (!calls) {
        calls = new Map();
        this.toolExpansions.set(id, calls);
      }
      calls.set(callId, value);
    },
  });
  savePosition = (id: string, value?: ReadingPlace) => {
    if (value) this.positions.set(id, value);
    else this.positions.delete(id);
    storePlace(this.identity, id, value);
  };
  subscribeMetadata = (listener: () => void) => {
    this.metaListeners.add(listener);
    return () => {
      this.metaListeners.delete(listener);
    };
  };
  read = (id: string): WindowView | undefined => this.windows.get(id)?.value;
  subscribe = (id: string, listener: () => void) => {
    let group = this.listeners.get(id);
    if (!group) {
      group = new Set();
      this.listeners.set(id, group);
    }
    group.add(listener);
    return () => {
      group.delete(listener);
      if (!group.size) this.listeners.delete(id);
    };
  };
  // The value changes at once, so event order, recovery and read() stay
  // synchronous; only window renders are coalesced. A dense run delivers
  // ~160 events/s, and one synchronous render each starved a slow page until
  // fetch replies (status, receipts, Stop) arrived seconds late. A timer
  // rather than requestAnimationFrame keeps hidden tabs flushing.
  private dirty = new Set<string>();
  private flushTimer?: ReturnType<typeof setTimeout>;
  private publish(id: string, value: WindowView) {
    const record = this.windows.get(id);
    if (!record || this.disposed) return;
    record.value = value;
    this.dirty.add(id);
    this.flushTimer ??= setTimeout(this.flushWindows, 16);
  }
  private flushWindows = () => {
    this.flushTimer = undefined;
    const ids = [...this.dirty];
    this.dirty.clear();
    for (const id of ids)
      this.listeners.get(id)?.forEach((listener) => {
        listener();
      });
  };
  private seedLive(
    cursor: string,
    tail: Agent["live_tail"],
    history?: Agent["history"],
  ): LiveTurn {
    let live = initialTurn(
      cursor,
      tail.map((e) => parseConversationEvent(JSON.stringify(e))),
    );
    if (
      this.routed?.instance === live.instance &&
      this.routed.sequence > live.sequence
    )
      // A snapshot behind the stream is normal on a loaded host when a new
      // conversation opens (its creation invalidates the snapshot). With no
      // native history and no live tail there is nothing the gap could have
      // hidden, and its first read finds no history to join, so a missed mark
      // would stay until the first saved entry and flash the notice.
      live =
        history === "missing" && !tail.length
          ? { ...live, ...this.routed, fragments: [] }
          : {
              ...live,
              ...this.routed,
              fragments: [],
              truncated: true,
              missed: true,
            };
    return live;
  }
  /** The owner's shared conversations' people for the rail rows. */
  private railPeople = new RailPeople();
  applySnapshot(snapshot: Snapshot) {
    if (this.disposed || snapshot.identity.web_identity_id !== this.identity)
      return;
    this.initialiseHorizon(snapshot);
    const restarted =
      !!this.snapshotCursor &&
      this.snapshotCursor.split(":")[1] !== snapshot.event_cursor.split(":")[1];
    if (restarted)
      this.retire(
        this.snapshotCursor?.split(":")[1],
        snapshot.event_cursor.split(":")[1],
      );
    this.snapshotCursor = snapshot.event_cursor;
    const cursor = snapshot.event_cursor;
    if (
      [...this.windows.values()].some(
        (record) =>
          record.value.live &&
          !cursor.startsWith(`ev1:${record.value.live.instance}:`),
      )
    ) {
      ++this.epoch;
      this.pager.cancelAll();
      for (const record of this.windows.values()) {
        record.loading = false;
        record.readEntries.clear();
        record.readAgain = false;
        record.readFrom = undefined;
      }
    }
    for (const [id, record] of this.windows) {
      if (
        record.value.live &&
        !cursor.startsWith(`ev1:${record.value.live.instance}:`)
      ) {
        try {
          const agent = snapshot.agents.find((a) => a.agent_id === id);
          const live = this.seedLive(
            cursor,
            agent?.live_tail ?? [],
            agent?.history,
          );
          if (live.missed) record.missedBefore = this.readSeq;
          this.publish(id, {
            ...record.value,
            live,
            state: record.value.entries.length ? "stale" : record.value.state,
          });
          if (record.value.entries.length) void this.reconnect(id);
          else if (record.value.state === "loading" && !record.deferred)
            void this.loadTail(id);
        } catch {
          this.markStale(id);
        }
      }
    }
    // An unwritten history for an open, empty controller is not a read failure.
    for (const agent of snapshot.agents) {
      const previous = this.metadata.agents.get(agent.agent_id);
      // Without the controller catalog, a first missing observation is
      // ambiguous. A readable history disappearing is not.
      const failed =
        agent.history === "corrupt" ||
        (agent.history === "missing" &&
          (previous?.history === "readable" ||
            !!this.metadata.statuses.get(agent.agent_id)?.turn_settled));
      if (failed) {
        if (
          !previous ||
          previous.history !== agent.history ||
          !this.attentionKeys.get(agent.agent_id)?.startsWith("history:")
        )
          this.markAttention(agent.agent_id, `history:${agent.history}`);
      } else if (
        this.attentionKeys.get(agent.agent_id)?.startsWith("history:")
      ) {
        this.attentionKeys.delete(agent.agent_id);
        const attention = new Map(this.metadata.attention);
        attention.delete(agent.agent_id);
        this.metadata = { ...this.metadata, attention };
      }
    }
    this.metadata = {
      ...this.metadata,
      agents: new Map(snapshot.agents.map((agent) => [agent.agent_id, agent])),
      snapshotCursor: snapshot.event_cursor,
    };
    let at = { instance: "", sequence: 0 };
    try {
      at = cursorParts(snapshot.event_cursor);
    } catch {
      // A cursor that does not parse orders nothing: the snapshot stands.
    }
    this.railPeople.seed(snapshot.agents, at);
    this.noticeReplies(snapshot);
    this.metaListeners.forEach((listener) => {
      listener();
    });
    if (restarted)
      for (const id of this.metadata.statuses.keys()) this.notifyStatus(id);
    for (const agent of snapshot.agents) {
      const record = this.windows.get(agent.agent_id);
      if (record && !record.value.live) {
        try {
          const live = this.seedLive(
            snapshot.event_cursor,
            agent.live_tail,
            agent.history,
          );
          this.publish(agent.agent_id, { ...record.value, live });
          // A page read before the first snapshot was read in the daemon
          // life this snapshot comes from, unless the daemon restarted in
          // the second between them.
          if (record.newestPage && !record.newestPage.instance)
            record.newestPage.instance = live.instance;
          // A deferred window reads once its status proves the history.
          if (live.missed && record.deferred)
            record.missedBefore = this.readSeq;
          else if (live.missed) this.readMissed(agent.agent_id, record);
        } catch {
          this.markStale(agent.agent_id);
        }
      } else if (
        record?.value.live?.truncated &&
        at.instance === record.value.live.instance &&
        at.sequence >= record.value.live.sequence &&
        agent.live_tail.length
      ) {
        // The journal can be complete while this window missed the start of
        // the turn (notably a first send that ran before the window opened).
        // Catching up native history cannot recover provisional work. A tail
        // that covers the window's cursor can, without reopening the stream
        // or clearing the separate duty to catch up native history.
        try {
          const previous = record.value.live;
          const live = this.seedLive(cursor, agent.live_tail, agent.history);
          if (!live.truncated)
            this.publish(agent.agent_id, {
              ...record.value,
              live: {
                ...live,
                missed: previous.missed,
                finishedTools: mergeFinishedTools(
                  previous.finishedTools,
                  live.finishedTools,
                ),
              },
            });
        } catch {
          this.markStale(agent.agent_id);
        }
      }
    }
  }
  // Each conversation's status is the newest read: the journal position it
  // was read at (journal_cursor). Two reads in flight come back in either
  // order, and on a slow link the event stream runs ahead of both, so a read
  // applied in arrival order can bring back a turn that has ended.
  private statusPositions = new Map<string, StatusPosition>();
  private statusPosition(status: Status) {
    try {
      return status.journal_cursor
        ? cursorParts(status.journal_cursor)
        : undefined;
    } catch {
      return undefined;
    }
  }
  // Daemon lives this tab has seen replaced, by the stream or a snapshot
  // moving to a new one. A status from any other life is taken: a restart's
  // first sign may be a status read, and two lives have no order of their
  // own, so a status never retires one.
  private retiredInstances = new Set<string>();
  private retire(previous: string | undefined, next: string) {
    if (previous && previous !== next) this.retiredInstances.add(previous);
  }
  /** Whether a status read is older than the one held: read at an earlier
   * position of the same daemon life, or in a life since replaced. */
  private olderStatus(id: string, status: Status) {
    const at = this.statusPosition(status);
    if (!at) return false;
    if (this.retiredInstances.has(at.instance)) return true;
    const held = this.statusPositions.get(id);
    const send = this.statusInvalidations.get(id)?.sendAt;
    return (
      (send?.instance === at.instance && at.sequence < send.sequence) ||
      (held?.instance === at.instance &&
        at.sequence < held.sequence &&
        this.metadata.statuses.has(id))
    );
  }
  /** Applies a status unless it is older than the one held (see
   * statusPositions); returns whether it was applied. */
  applyStatus(id: string, status: Status): boolean {
    if (this.disposed || status.agent_id !== id) return false;
    if (this.olderStatus(id, status)) return false;
    const at = this.statusPosition(status);
    if (at) this.statusPositions.set(id, at);
    else this.statusPositions.delete(id);
    this.statusVersions.set(id, (this.statusVersions.get(id) ?? 0) + 1);
    if (status.pending_question)
      this.markAttention(id, `question:${status.pending_question.request_id}`);
    this.metadata = {
      ...this.metadata,
      statuses: new Map(this.metadata.statuses).set(id, status),
      staleStatuses: new Set(
        [...this.metadata.staleStatuses].filter((key) => key !== id),
      ),
      lostStatuses: new Set(
        [...this.metadata.lostStatuses].filter((key) => key !== id),
      ),
      sendStatusReads: new Set(
        [...this.metadata.sendStatusReads].filter((key) => key !== id),
      ),
    };
    this.metaListeners.forEach((listener) => {
      listener();
    });
    this.listeners.get(id)?.forEach((listener) => {
      listener();
    });
    this.noticeSettled(id, status, at);
    return true;
  }
  /** Whether this tab knows of a reply named later in the same daemon life. */
  private newerReply(id: string, instance: string, sequence: number) {
    const latest = this.latestReplies.get(id);
    return (
      latest?.sequence !== undefined &&
      latest.instance === instance &&
      latest.sequence > sequence
    );
  }
  /** A turn seen ending in a status read is seen like one seen through its
   * event: the stream may bring turn.settled only after the person has seen
   * the answer and left. A status never raises a reply the stream or a
   * snapshot has not. */
  private noticeSettled(
    id: string,
    status: Status,
    at?: { instance: string; sequence: number },
  ) {
    const settled = status.turn_settled;
    if (
      !at ||
      settled?.state !== "settled" ||
      !settled.native_key ||
      this.visibleId !== id ||
      document.visibilityState !== "visible"
    )
      return;
    if (this.newerReply(id, at.instance, at.sequence)) return;
    this.latestReplies.set(id, {
      id: settled.native_key,
      ...at,
      at: settled.observed_at,
    });
    this.markAttention(id, `reply:${settled.native_key}`);
  }
  view(id: string, confirmedMissing = false, deferLoad = false): WindowView {
    if (this.disposed) throw new Error("disposed store");
    let record = this.windows.get(id);
    if (!record) {
      const agent = this.metadata.agents.get(id);
      let live: LiveTurn | undefined;
      try {
        if (agent && this.snapshotCursor)
          live = this.seedLive(
            this.snapshotCursor,
            agent.live_tail,
            agent.history,
          );
      } catch {
        /* A stale snapshot is recovered by the event router. */
      }
      record = {
        value: {
          entries: [],
          state: confirmedMissing ? "empty" : "loading",
          live,
        },
        used: 0,
        loading: false,
        deferred: deferLoad,
        readEntries: new Map(),
        missedBefore: live?.missed ? this.readSeq : undefined,
      };
      this.windows.set(id, record);
      if (!confirmedMissing && !deferLoad) void this.loadTail(id);
    }
    if (!deferLoad) record.deferred = false;
    if (
      confirmedMissing &&
      !record.value.entries.length &&
      record.value.state !== "empty"
    )
      this.confirmMissing(id);
    else if (!deferLoad && record.value.state === "loading" && !record.loading)
      void this.loadTail(id);
    if (!deferLoad) this.readOwed(id);
    record.used = ++this.clock;
    if (this.windows.size > this.capacity) {
      const oldest = [...this.windows]
        .filter(([key]) => key !== id)
        .sort((a, b) => a[1].used - b[1].used)[0];
      if (oldest) {
        oldest[1].startPage?.abort.abort();
        this.windows.delete(oldest[0]);
        this.toolExpansions.delete(oldest[0]);
      }
    }
    return record.value;
  }
  /** Whether a read's result no longer belongs to this window: the window
   * was replaced, or the epoch moved on without carrying the read. */
  private outdated(
    id: string,
    record: WindowRecord,
    read: number,
    epoch: number,
  ) {
    return (
      this.disposed ||
      this.windows.get(id) !== record ||
      (this.epoch !== epoch &&
        (record.carried?.read !== read || record.carried.epoch !== this.epoch))
    );
  }
  // Numbers a read begun now and returns the call that marks it ended, so
  // readNow can wait for it.
  private beginRead(id: string, record: WindowRecord): () => void {
    record.loading = ++this.readSeq;
    record.readStatus = this.statusVersions.get(id) ?? 0;
    let ended!: () => void;
    record.reading = new Promise((resolve) => {
      ended = resolve;
    });
    return ended;
  }
  /** Every history read begun from now on is numbered above this. */
  readsBegun() {
    return this.readSeq;
  }
  /** The number of the read whose newest page the window last joined; a
   * page read begun after `readsBegun()` returned n is numbered above n. */
  newestRead(id: string) {
    return this.windows.get(id)?.newestRead ?? 0;
  }
  /** Counts the statuses applied for one conversation. */
  statusVersion(id: string) {
    return this.statusVersions.get(id) ?? 0;
  }
  /** Whether the window's newest page was read after the status held now
   * was applied: it then shows everything that status could know of. */
  historyFollowsStatus(id: string) {
    const record = this.windows.get(id);
    return (
      record?.newestReadStatus !== undefined &&
      record.newestReadStatus === (this.statusVersions.get(id) ?? 0)
    );
  }
  /** Reads the newest page now, or right after a read already running (an
   * older page, for example), so the request is never lost. */
  readNewest(id: string) {
    const record = this.windows.get(id);
    if (!record) return;
    if (record.loading) record.readAgain = true;
    else void this.reconnect(id);
  }
  async loadTail(id: string, missing = false): Promise<void> {
    const record = this.windows.get(id);
    if (!record || record.loading) return;
    const ended = this.beginRead(id, record);
    record.readFrom = streamPosition(record.value.live);
    record.owedOnView = false;
    const read = record.loading as number;
    const epoch = this.epoch;
    try {
      const page = await this.pager.tail(id, undefined, this.heldPage(record));
      if (this.outdated(id, record, read, epoch)) return;
      this.applyPage(id, page, "tail");
    } catch (error) {
      if (this.outdated(id, record, read, epoch)) return;
      if (
        (error as Error).message === "history_missing" &&
        (missing || record.value.state === "empty")
      )
        this.publish(id, {
          ...record.value,
          entries: [],
          next: undefined,
          state: "empty",
        });
      else {
        this.noteHistoryRead(id, true);
        this.publish(id, {
          ...record.value,
          historyCut: (error as Error).message === "history_cut",
          state: record.value.entries.length ? "stale" : "error",
        });
      }
    } finally {
      if (record.loading === read) this.finishRead(id, record);
      ended();
    }
  }
  /** The caller must confirm a missing native history, not infer it from a 404 alone. */
  confirmMissing(id: string) {
    const record = this.windows.get(id);
    if (record) {
      record.deferred = false;
      this.publish(id, {
        ...record.value,
        entries: [],
        next: undefined,
        state: "empty",
      });
    }
  }
  /** A reader's press survives a concurrent history read. If that read
   * already changed the left edge, don't load another page in its place. */
  async readOlder(id: string): Promise<void> {
    const record = this.windows.get(id);
    const cursor = record?.value.next;
    if (!record || !cursor) return;
    while (
      !this.disposed &&
      this.windows.get(id) === record &&
      record.value.next === cursor
    ) {
      if (!record.loading) return this.older(id);
      await record.reading;
    }
  }
  async older(id: string): Promise<void> {
    const record = this.windows.get(id);
    const cursor = record?.value.next;
    if (!record || !cursor || record.loading) return;
    const ended = this.beginRead(id, record);
    const read = record.loading as number;
    const epoch = this.epoch;
    try {
      const page = await this.pager.older(id, cursor);
      if (this.outdated(id, record, read, epoch)) return;
      this.applyPage(
        id,
        page,
        page.entries.some((entry) => entry.entry_key === cursor)
          ? "older"
          : "tail",
      );
    } catch (error) {
      if (!this.outdated(id, record, read, epoch)) {
        // A cut behind a readable tail is found only here, scrolling back.
        if ((error as Error).message === "history_cut")
          this.publish(id, {
            ...record.value,
            historyCut: true,
            state: unsettled(record),
          });
        else this.markStale(id);
      }
    } finally {
      if (record.loading === read) this.finishRead(id, record);
      ended();
    }
  }
  // Two pages reach back 200 messages of missed activity, a few MiB at most;
  // a gap longer than that reloads the tail instead.
  // A window that holds nothing has no range to reach back to: its newest
  // page replaces it, so a second page would only be read and dropped.
  async reconnect(id: string, maxPages = 2): Promise<void> {
    const record = this.windows.get(id);
    if (!record || record.loading) return;
    const ended = this.beginRead(id, record);
    record.readFrom = streamPosition(record.value.live);
    record.owedOnView = false;
    const read = record.loading as number;
    const epoch = this.epoch;
    try {
      const { pages, met } = await this.pager.reconnect(
        id,
        new Set(record.value.entries.map((e) => e.entry_key)),
        record.value.entries.length ? maxPages : 1,
        undefined,
        this.heldPage(record),
      );
      if (this.outdated(id, record, read, epoch)) return;
      // Join the complete range before releasing the read overlay.
      if (!met) this.applyPage(id, pages[0], "tail", false);
      else {
        for (const page of [...pages].reverse()) {
          if (
            !this.applyPage(id, page, "reconnect", false, page === pages[0])
          ) {
            // A shared key is not proof of a contiguous range: the stream
            // can have carried entries on both sides of a native-only row.
            // Use the tail already read rather than retrying the same join.
            this.applyPage(id, pages[0], "tail", false);
            break;
          }
        }
      }
      if (record.loading === read) this.finishRead(id, record);
    } catch (error) {
      if (!this.outdated(id, record, read, epoch)) {
        // Still no native file behind a confirmed empty window is no failure.
        if (
          (error as Error).message === "history_missing" &&
          confirmedEmpty(record)
        )
          return;
        this.noteHistoryRead(id, true);
        if (!record.deferred)
          this.publish(id, {
            ...record.value,
            historyCut: (error as Error).message === "history_cut",
            state: unsettled(record),
          });
      }
    } finally {
      if (record.loading === read) this.finishRead(id, record);
      ended();
    }
  }
  /** The newest page to revalidate: one read in the daemon life the stream
   * follows now, since another life's projection of the same file may differ. */
  private heldPage(record: WindowRecord): HistoryPage | undefined {
    const held = record.newestPage;
    return held?.instance && held.instance === record.value.live?.instance
      ? held.page
      : undefined;
  }
  /** An explicit check: waits for the read under way, which reconciliation
   * lets the visible window finish, and reads again if the window is still
   * stale or unreadable after it. Settles when that read has ended. */
  async readNow(id: string): Promise<void> {
    for (let waited = 0; ; waited++) {
      const record = this.windows.get(id);
      if (!record || this.disposed) return;
      if (record.loading && waited < 2) {
        await record.reading;
        continue;
      }
      if (
        !record.loading &&
        (record.value.state === "stale" || record.value.state === "error")
      )
        await this.reconnect(id);
      return;
    }
  }
  applyPage(
    id: string,
    page: HistoryPage,
    mode: "tail" | "older" | "reconnect" = "tail",
    flush = true,
    /** The page ends at the native leaf (a tail read, or a reconnect's
     * newest page). */
    newest = mode === "tail",
  ) {
    const record = this.windows.get(id);
    if (!record || this.disposed || page.agent_id !== id) return false;
    this.reconcileNotices(
      id,
      page.entries.flatMap((entry) => (entry.notice ? [entry.notice] : [])),
    );
    const old = record.value;
    // Streamed appends are not witnesses for joining a page to the held range:
    // native entries omitted from the stream may lie between them and that range.
    const base = old.entries.filter(
      (entry) => !record.readEntries.get(entry.entry_key)?.appended,
    );
    const incoming = page.entries.map(
      (entry) => record.readEntries.get(entry.entry_key)?.entry ?? entry,
    );
    const known = new Map(base.map((entry, index) => [entry.entry_key, index]));
    const shared = incoming
      .map((entry) => known.get(entry.entry_key))
      .filter((index): index is number => index !== undefined);
    const ordered = shared.every(
      (index, i) => i === 0 || index > shared[i - 1],
    );
    const contiguous =
      shared.length > 0 &&
      ordered &&
      shared.every((index, i) => i === 0 || index === shared[i - 1] + 1) &&
      incoming.filter((e) => known.has(e.entry_key)).length ===
        incoming.slice(
          incoming.findIndex((e) => known.has(e.entry_key)),
          incoming.findLastIndex((e) => known.has(e.entry_key)) + 1,
        ).length;
    // An older page must contain the boundary as its last entry. Never join guesses.
    const validOlder =
      mode !== "older" ||
      (base.length > 0 && incoming.at(-1)?.entry_key === base[0].entry_key);
    if (mode === "older" && !validOlder) {
      this.markStale(id);
      record.loading = false;
      void this.loadTail(id);
      return false;
    }
    let entries: HistoryEntry[];
    if (contiguous && validOlder) {
      const first = shared[0];
      const last = shared[shared.length - 1];
      // A newest page that goes on past its last shared entry, where the
      // held range also goes on, shows Pi on another branch of its tree
      // (Palaa tähän): what the held range had after it is no longer the
      // conversation. The stream's own deliveries are added back below.
      const lastIncoming = incoming.at(-1)?.entry_key;
      const diverged =
        newest &&
        last < base.length - 1 &&
        lastIncoming !== undefined &&
        !known.has(lastIncoming);
      entries = [
        ...base.slice(0, first),
        ...incoming,
        ...(diverged ? [] : base.slice(last + 1)),
      ];
    } else if (
      mode === "older" ||
      (mode === "reconnect" && base.length) ||
      (shared.length > 0 && !ordered)
    ) {
      if (mode !== "reconnect") this.markStale(id);
      return false;
    } else entries = [...incoming];
    const seen = new Set<string>();
    entries = entries.filter((entry) => {
      if (seen.has(entry.entry_key)) return false;
      seen.add(entry.entry_key);
      return true;
    });
    // Keep entries appended while reading, and update any retained keys.
    // An update to a key the replacement left behind is not a new tail row.
    for (const { entry, appended } of record.readEntries.values()) {
      const index = entries.findIndex((e) => e.entry_key === entry.entry_key);
      if (index >= 0) entries[index] = entry;
      else if (appended) entries.push(entry);
    }
    // The older cursor belongs to the left edge, not the newest tail page.
    // In particular, undefined at a retained edge means exhausted, not unknown.
    const next =
      entries[0]?.entry_key === incoming[0]?.entry_key
        ? page.older_complete
          ? undefined
          : page.next_before
        : old.next;
    // A cached settlement from an earlier turn cannot supersede newer live
    // fragments while its status is awaiting a fresh observation.
    const settledKey = this.statusStale(id)
      ? undefined
      : this.metadata.statuses.get(id)?.turn_settled?.native_key;
    let live =
      old.live &&
      settledKey &&
      incoming.some((entry) => entry.entry_key === settledKey)
        ? {
            ...old.live,
            fragments: keptAfterAnswer(old.live.fragments),
            truncated: false,
          }
        : old.live;
    // Native history has every message of the model turns that had ended
    // when this read began: the newest ones on this page, any older ones
    // on the pages before it.
    if (live && newest && mode !== "older" && record.readFrom)
      live = retireEndedTurns(live, record.readFrom);
    // A read begun after events were missed has joined what they carried.
    if (
      live?.missed &&
      mode !== "older" &&
      record.loading !== false &&
      record.missedBefore !== undefined &&
      record.loading > record.missedBefore
    ) {
      live = { ...live, missed: false };
      record.missedBefore = undefined;
    }
    if (newest && record.loading !== false) {
      record.newestRead = record.loading;
      record.newestReadStatus = record.readStatus;
      // A read begun before the stream had a daemon life (a cold open
      // ahead of the first snapshot) takes the life known when it lands.
      record.newestPage = {
        page,
        instance: record.readFrom?.instance ?? old.live?.instance,
      };
    }
    this.noteHistoryRead(id, false);
    this.publish(id, {
      entries,
      next,
      revision: page.native_revision,
      cutOff: page.cut_off,
      state: entries.length ? "ready" : "empty",
      live,
    });
    if (flush) this.finishRead(id, record);
    return true;
  }
  private noteHistoryRead(id: string, failed: boolean) {
    if (this.metadata.historyReadFailures.has(id) === failed) return;
    const historyReadFailures = new Set(this.metadata.historyReadFailures);
    if (failed) historyReadFailures.add(id);
    else historyReadFailures.delete(id);
    this.metadata = { ...this.metadata, historyReadFailures };
    this.metaListeners.forEach((listener) => {
      listener();
    });
  }
  private finishRead(id: string, record: WindowRecord) {
    const carried = record.carried;
    record.loading = false;
    record.carried = undefined;
    record.readFrom = undefined;
    record.readEntries.clear();
    if (record.readAgain) {
      record.readAgain = false;
      // A carried read may have landed long after the daemon read the file,
      // and an entry the stream never carried can lie between its page and
      // the entries streamed since. A catch-up cannot join across that and
      // would leave the window stale for good. A tail read joins what it
      // can and otherwise replaces the window with the newest page.
      if (carried) void this.loadTail(id);
      else void this.reconnect(id);
    }
  }
  setLive(id: string, live: LiveTurn) {
    const record = this.windows.get(id);
    if (record) this.publish(id, { ...record.value, live });
  }
  private notifyStatus(id: string, sendAt?: StatusPosition) {
    if (!this.metadata.statuses.has(id)) return;
    const stale = this.metadata.staleStatuses.has(id);
    const invalidation = { sendAt };
    this.statusInvalidations.set(id, invalidation);
    this.statusVersions.set(id, (this.statusVersions.get(id) ?? 0) + 1);
    const wasSendRead = this.metadata.sendStatusReads.has(id);
    // A send cannot make a status already lost for another reason displayable.
    const showWhileReading = !!sendAt && (!stale || wasSendRead);
    if (!stale || wasSendRead !== showWhileReading) {
      const sendStatusReads = new Set(this.metadata.sendStatusReads);
      if (showWhileReading) sendStatusReads.add(id);
      else sendStatusReads.delete(id);
      this.metadata = {
        ...this.metadata,
        sendStatusReads,
        staleStatuses: new Set(this.metadata.staleStatuses).add(id),
      };
      this.metaListeners.forEach((listener) => {
        listener();
      });
    }
    if (this.statusRequests.has(id)) return;
    this.markStatusLost(id, false);
    const epoch = this.epoch;
    const fetchStatus = async () => {
      try {
        const value = await this.statusReader(id);
        if (this.disposed || this.epoch !== epoch) return;
        const latest = this.statusInvalidations.get(id);
        if (latest !== invalidation) {
          // The view's independent read may already cover the crossed send.
          // Don't invalidate that fresh observation just to repeat our read.
          const held = this.statusPositions.get(id);
          const send = latest?.sendAt;
          if (
            !this.metadata.staleStatuses.has(id) &&
            send &&
            held?.instance === send.instance &&
            held.sequence >= send.sequence
          )
            return;
          this.statusRequests.delete(id);
          this.notifyStatus(id, send);
          return;
        }
        if (
          !this.applyStatus(id, value) &&
          this.metadata.sendStatusReads.has(id)
        )
          this.markStatusLost(id, true);
      } catch {
        // Keep the cached status explicitly stale; an explicit check can retry.
        // A failure a successful status has since replaced loses nothing.
        if (
          !this.disposed &&
          this.epoch === epoch &&
          this.metadata.staleStatuses.has(id)
        )
          this.markStatusLost(id, true);
      } finally {
        if (this.statusRequests.get(id) === request)
          this.statusRequests.delete(id);
      }
    };
    const request = fetchStatus();
    this.statusRequests.set(id, request);
  }
  /** A stale status is either being read again, and a write can wait for it,
   * or its read failed, and a write is refused until a check reads again. */
  private markStatusLost(id: string, lost: boolean) {
    if (this.metadata.lostStatuses.has(id) === lost) return;
    const lostStatuses = new Set(this.metadata.lostStatuses);
    if (lost) lostStatuses.add(id);
    else lostStatuses.delete(id);
    const sendStatusReads = new Set(this.metadata.sendStatusReads);
    if (lost) sendStatusReads.delete(id);
    this.metadata = { ...this.metadata, lostStatuses, sendStatusReads };
    this.metaListeners.forEach((listener) => {
      listener();
    });
  }
  routeEvent(event: ConversationEvent, activeId?: string) {
    if (this.disposed) return;
    this.routeRailPeople(event);
    if (event.kind === "read.changed" && event.resource.agent_id)
      this.receiveReadChanged(event.resource.agent_id, event.payload);
    if (
      event.kind === "history.entry" &&
      event.resource.agent_id &&
      event.payload.notice
    ) {
      this.reconcileNotices(event.resource.agent_id, [
        event.payload.notice as AgentNotice,
      ]);
    }
    if (event.kind === "notice.created" && event.resource.agent_id) {
      const id = event.resource.agent_id;
      const notice = event.payload.notice as AgentNotice;
      const native = this.read(id)?.entries.some(
        (entry) => entry.notice?.notice_id === notice.notice_id,
      );
      if (notice.persistence !== "persisted" && !native) {
        this.notices.set(
          id,
          [
            ...this.readNotices(id).filter(
              (n) => n.notice_id !== notice.notice_id,
            ),
            notice,
          ].slice(-20),
        );
        if (this.notices.size > 100)
          this.notices.delete(this.notices.keys().next().value as string);
      } else {
        this.notices.set(
          id,
          this.readNotices(id).filter((n) => n.notice_id !== notice.notice_id),
        );
      }
      this.metaListeners.forEach((listener) => {
        listener();
      });
    }
    if (event.resource.agent_id && event.kind === "question.resolved") {
      const id = event.resource.agent_id;
      this.attentionKeys.delete(id);
      if (this.metadata.attention.has(id)) {
        const attention = new Map(this.metadata.attention);
        attention.delete(id);
        this.metadata = { ...this.metadata, attention };
        this.metaListeners.forEach((listener) => {
          listener();
        });
      }
    }
    if (event.resource.agent_id && event.kind === "question.requested")
      this.markAttention(
        event.resource.agent_id,
        `question:${event.payload.request_id}`,
      );
    else if (
      event.resource.agent_id &&
      event.kind === "turn.settled" &&
      !this.newerReply(
        event.resource.agent_id,
        event.server_instance_id,
        event.sequence,
      )
    ) {
      // The agent let the message pass without a reply: nothing new asks
      // for the person, and what asked before (a reply not yet seen, which
      // the next snapshot names again) still does.
      if (event.payload.state !== "no_reply") {
        // Keyed by the reply the snapshot will name, so a later snapshot does
        // not raise a turn already seen here again. A lagging stream's older
        // turn does not replace a newer one a status already named.
        const reply =
          event.payload.state === "settled" &&
          typeof event.payload.native_key === "string" &&
          event.payload.native_key;
        if (reply)
          this.latestReplies.set(event.resource.agent_id, {
            id: reply,
            instance: event.server_instance_id,
            sequence: event.sequence,
            at: event.emitted_at,
          });
        this.markAttention(
          event.resource.agent_id,
          reply ? `reply:${reply}` : event.event_id,
        );
      }
    }
    if (event.kind === "snapshot.invalidated" && !event.resource.agent_id)
      for (const id of this.metadata.statuses.keys())
        if (id !== activeId) this.notifyStatus(id);
    if (
      event.resource.agent_id &&
      event.kind === "command.changed" &&
      event.payload.acceptance === "pending"
    )
      this.notifyStatus(
        event.resource.agent_id,
        event.resource.agent_id === activeId
          ? { instance: event.server_instance_id, sequence: event.sequence }
          : undefined,
      );
    else if (
      event.resource.agent_id &&
      event.resource.agent_id !== activeId &&
      [
        "turn.settled",
        "snapshot.invalidated",
        "command.changed",
        "queue.changed",
        "question.requested",
        "question.resolved",
      ].includes(event.kind)
    )
      this.notifyStatus(event.resource.agent_id);
    this.retire(this.routed?.instance, event.server_instance_id);
    if (
      !this.routed ||
      this.routed.instance !== event.server_instance_id ||
      event.sequence > this.routed.sequence
    )
      this.routed = {
        cursor: event.cursor,
        instance: event.server_instance_id,
        sequence: event.sequence,
      };
    for (const [id, record] of this.windows)
      this.advanceWindow(id, record, event, activeId);
  }
  private advanceWindow(
    id: string,
    record: WindowRecord,
    event: ConversationEvent,
    activeId?: string,
  ) {
    if (!record.value.live) return;
    if (
      record.value.live.instance === event.server_instance_id &&
      record.value.live.sequence >= event.sequence
    )
      return;
    if (id === event.resource.agent_id) {
      this.applyEvent(event, activeId);
      return;
    }
    const result = applyTurnEvent(record.value.live, event, id);
    if (
      result.recover &&
      event.kind === "snapshot.invalidated" &&
      event.payload.reason !== "ring_truncated" &&
      result.turn.sequence === event.sequence
    )
      this.owedRead(id, record, result.turn, activeId);
    else if (
      result.recover &&
      event.kind === "snapshot.invalidated" &&
      event.payload.reason !== "ring_truncated"
    )
      this.publish(id, {
        ...record.value,
        live: result.turn,
        state: record.value.entries.length ? "stale" : record.value.state,
      });
    else if (result.recover === "history")
      this.catchUpHistory(id, record, result.turn);
    else if (result.recover) this.recoverWindow(id, record, event);
    else this.publish(id, { ...record.value, live: result.turn });
  }
  applyEvent(event: ConversationEvent, activeId?: string) {
    if (this.disposed) return;
    const id = event.resource.agent_id;
    if (!id) return;
    const record = this.windows.get(id);
    if (!record) return;
    const live = record.value.live;
    if (!live) {
      this.markStale(id);
      return;
    }
    const result = applyTurnEvent(live, event, id);
    if (
      result.recover &&
      event.kind === "snapshot.invalidated" &&
      event.payload.reason !== "ring_truncated" &&
      result.turn.sequence === event.sequence
    ) {
      this.owedRead(id, record, result.turn, activeId);
      return;
    }
    if (
      result.recover &&
      event.kind === "snapshot.invalidated" &&
      event.payload.reason !== "ring_truncated"
    ) {
      this.publish(id, {
        ...record.value,
        live: result.turn,
        state: record.value.entries.length ? "stale" : record.value.state,
      });
      return;
    }
    if (result.recover === "history") {
      this.catchUpHistory(id, record, result.turn);
      return;
    }
    if (result.recover) {
      this.recoverWindow(id, record, event);
      return;
    }
    if (result.entry) {
      const old = record.value;
      const index = old.entries.findIndex(
        (e) => e.entry_key === result.entry?.entry_key,
      );
      if (record.loading)
        record.readEntries.set(result.entry.entry_key, {
          entry: result.entry,
          appended:
            record.readEntries.get(result.entry.entry_key)?.appended ??
            index < 0,
        });
      const entries =
        index >= 0
          ? old.entries.map((e, i) =>
              i === index ? (result.entry as HistoryEntry) : e,
            )
          : [...old.entries, result.entry];
      this.publish(id, {
        ...old,
        entries,
        state: old.state === "loading" ? "loading" : "ready",
        live: result.turn,
      });
    } else {
      this.publish(id, { ...record.value, live: result.turn });
    }
  }
  // The stream is contiguous; native history only has entries the events did
  // not carry (a process notification, an oversized entry, a turn whose live
  // tail outgrew its bound). What is shown stays shown and current while one
  // read joins them; only a failed read marks the window stale.
  private catchUpHistory(id: string, record: WindowRecord, turn: LiveTurn) {
    this.publish(id, { ...record.value, live: turn });
    if (record.loading) record.readAgain = true;
    else void this.reconnect(id);
  }
  // A native write (usually Pi's own) is announced as an invalidation. With
  // the stream contiguous, the view is not known to be wrong: keep it as it is
  // and read once the snapshot has answered, so a slow host shows no warning.
  // Only the open conversation's window reads then. Every other window held
  // reads once when it is opened, showing its entries first as it always
  // does: read at every snapshot, up to 50 windows were read again about
  // once a second while any agent of the person worked, and the read of the
  // conversation being opened waited behind them.
  private owedRead(
    id: string,
    record: WindowRecord,
    turn: LiveTurn,
    activeId?: string,
  ) {
    if (this.shown(id, activeId)) record.sourceChanged = true;
    else record.owedOnView = true;
    this.publish(id, { ...record.value, live: turn });
  }
  private recoverWindow(
    id: string,
    record: WindowRecord,
    event: ConversationEvent,
  ) {
    this.publish(id, {
      ...record.value,
      live: {
        cursor: event.cursor,
        instance: event.server_instance_id,
        sequence: event.sequence,
        fragments: [],
        truncated: true,
        missed: true,
      },
      state: confirmedEmpty(record) ? "empty" : unsettled(record),
    });
    this.readMissed(id, record);
  }
  // Events for this window were missed. Only a native read begun after that
  // can show what they carried; until it joins, the turn is not complete.
  private readMissed(id: string, record: WindowRecord) {
    record.missedBefore = this.readSeq;
    if (record.loading) record.readAgain = true;
    else void this.reconnect(id);
  }
  reseed(snapshot: Snapshot, activeId?: string) {
    if (this.disposed || snapshot.identity.web_identity_id !== this.identity)
      return;
    if (this.readCsrf) void this.loadSharedReadPositions(true);
    ++this.epoch;
    this.pager.cancelAll();
    const instance = snapshot.event_cursor.split(":")[1];
    this.retire(this.snapshotCursor?.split(":")[1], instance);
    this.retire(this.routed?.instance, instance);
    this.snapshotCursor = snapshot.event_cursor;
    this.routed = undefined;
    for (const id of this.metadata.statuses.keys())
      if (id !== activeId) this.notifyStatus(id);
    for (const [id, record] of this.windows) {
      record.readEntries.clear();
      record.readAgain = false;
      record.loading = false;
      record.readFrom = undefined;
      try {
        const agent = snapshot.agents.find((a) => a.agent_id === id);
        const live = initialTurn(
          snapshot.event_cursor,
          agent?.live_tail.map((e) =>
            parseConversationEvent(JSON.stringify(e)),
          ) ?? [],
        );
        const previous = record.value.live;
        if (previous?.instance === live.instance)
          live.finishedTools = mergeFinishedTools(
            previous.finishedTools,
            live.finishedTools,
          );
        this.publish(id, {
          ...record.value,
          live,
          state: record.value.entries.length ? "stale" : record.value.state,
        });
        if (record.value.entries.length) void this.reconnect(id);
        else if (record.value.state === "loading" && !record.deferred)
          void this.loadTail(id);
        else if (record.sourceChanged) {
          record.sourceChanged = false;
          void this.loadTail(id);
        }
      } catch {
        this.markStale(id);
      }
    }
  }
  reconcileStale() {
    // A read begun before the authoritative snapshot must not turn a stale
    // window back into a ready one after reconciliation has been scheduled.
    ++this.epoch;
    // A window still loading has nothing on screen to turn back: its first
    // read runs on and is read again after it. Cancelled and begun again
    // instead, a read slower than the invalidations of a running turn (a
    // loaded host, several a second) never ended, and a new conversation's
    // first turn stayed behind the loading notice until the turn was over.
    // The read after it is a tail read (finishRead).
    // A window that failed to read shows nothing either, and the visible
    // window is the one the person waits for: their reads run on too. While
    // background windows were read again at every snapshot (about once a
    // second when agents work), a read longer than that was cancelled each
    // time, and a window that once failed stayed "history unavailable" with
    // its retry waiting on the read that was being cancelled. Such a read
    // can land after the invalidation; the read owed after it catches up.
    const carried = new Set<string>();
    for (const [id, record] of this.windows)
      if (
        record.loading &&
        !record.deferred &&
        (!record.value.entries.length || id === this.visibleId)
      ) {
        record.carried = { read: record.loading, epoch: this.epoch };
        record.readAgain = true;
        carried.add(id);
      }
    this.pager.cancelAll(carried);
    for (const [id, record] of this.windows) {
      if (carried.has(id)) continue;
      const stale =
        record.value.state === "stale" || record.value.state === "error";
      // A quiet catch-up cancelled above is owed again.
      const interrupted = record.loading !== false;
      if (record.loading) {
        record.readAgain = false;
        this.finishRead(id, record);
      }
      if (record.deferred) continue;
      if (record.value.state === "loading") void this.loadTail(id);
      else if (
        stale ||
        record.value.state === "stale" ||
        record.value.state === "error"
      ) {
        record.sourceChanged = false;
        this.markStale(id);
        void this.reconnect(id);
      } else if (record.sourceChanged || interrupted) {
        record.sourceChanged = false;
        // A window not shown, or one whose quiet catch-up was cancelled,
        // reads when it is opened (owedRead).
        if (!this.shown(id)) record.owedOnView = true;
        else if (confirmedEmpty(record)) void this.loadTail(id);
        else void this.reconnect(id);
      }
    }
  }
  markAllStale() {
    for (const id of this.windows.keys()) this.markStale(id);
  }
  markStale(id: string) {
    const record = this.windows.get(id);
    if (record?.deferred) return; // Status must first prove whether history exists.
    if (!record) return;
    // A confirmed empty window shows nothing that could be out of date and
    // nothing failed to read; it owes one quiet read in case Pi wrote since.
    if (confirmedEmpty(record)) record.sourceChanged = true;
    else this.publish(id, { ...record.value, state: unsettled(record) });
  }
  private routeRailPeople(event: ConversationEvent) {
    const id = event.resource.agent_id;
    if (!id) return;
    const at = {
      instance: event.server_instance_id,
      sequence: event.sequence,
    };
    if (event.kind === "members.changed")
      this.railPeople.members(
        id,
        event.payload.members as Parameters<RailPeople["members"]>[1],
        at,
      );
    else if (event.kind === "presence.changed")
      this.railPeople.presence(
        id,
        event.payload.present as Parameters<RailPeople["presence"]>[1],
        at,
      );
  }
  dispose() {
    this.disposed = true;
    this.railPeople.clear();
    clearTimeout(this.flushTimer);
    this.flushTimer = undefined;
    clearTimeout(this.readLoadTimer);
    clearTimeout(this.readRetryTimer);
    this.readLoadAbort?.abort();
    if (this.readOnline) {
      window.removeEventListener("online", this.readOnline);
      this.readOnline = undefined;
    }
    if (this.readHide) {
      window.removeEventListener("pagehide", this.readHide);
      this.readHide = undefined;
    }
    if (this.readVisibility) {
      document.removeEventListener("visibilitychange", this.readVisibility);
      this.readVisibility = undefined;
    }
    for (const pending of this.readPending.values()) {
      if (pending.timer !== undefined) clearTimeout(pending.timer);
    }
    this.readPending.clear();
    this.sharedReadPositions.clear();
    this.confirmedReadPositions.clear();
    this.earlyReplySeen.clear();
    this.readInitialized.clear();
    this.readWriteLast.clear();
    this.readPositionsLoaded = false;
    this.readCsrf = undefined;
    this.dirty.clear();
    this.latestReplies.clear();
    ++this.epoch;
    this.pager.cancelAll();
    for (const record of this.windows.values()) record.startPage?.abort.abort();
    this.windows.clear();
    this.positions.clear();
    this.toolExpansions.clear();
    this.attentionKeys.clear();
    this.visibleId = undefined;
    this.routed = undefined;
    this.metadata = {
      agents: new Map(),
      statuses: new Map(),
      staleStatuses: new Set(),
      sendStatusReads: new Set(),
      lostStatuses: new Set(),
      historyReadFailures: new Set(),
      attention: new Map(),
      readPositions: new Map(),
      readPositionsReady: false,
      questionAnswers: new Map(),
    };
    this.notices.clear();
    this.statusRequests.clear();
    this.statusVersions.clear();
    this.statusInvalidations.clear();
    this.statusPositions.clear();
    this.retiredInstances.clear();
    this.metaListeners.forEach((listener) => {
      listener();
    });
    this.listeners.forEach((group) => {
      group.forEach((listener) => {
        listener();
      });
    });
  }
}
export function useWindow(store: ConversationStore, id: string) {
  return useSyncExternalStore(
    (listener) => store.subscribe(id, listener),
    () => store.read(id),
  );
}
const emptyMetadata: Metadata = {
  agents: new Map(),
  statuses: new Map(),
  staleStatuses: new Set(),
  sendStatusReads: new Set(),
  lostStatuses: new Set(),
  historyReadFailures: new Set(),
  attention: new Map(),
  readPositions: new Map(),
  readPositionsReady: false,
  questionAnswers: new Map(),
};
const noSubscribe = () => () => {};
const readEmpty = () => emptyMetadata;
export function useConversationMetadata(store?: ConversationStore) {
  return useSyncExternalStore(
    store?.subscribeMetadata ?? noSubscribe,
    store?.readMetadata ?? readEmpty,
  );
}

const emptyNotices: AgentNotice[] = [];
export function useAgentNotices(store: ConversationStore, id: string) {
  return useSyncExternalStore(store.subscribeMetadata, () =>
    store.readNotices(id),
  );
}
