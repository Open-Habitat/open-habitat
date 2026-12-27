import { liveText } from "../i18n";
import { conversationJournalText } from "../text/conversationJournal";
import {
  type ConversationEvent,
  conversationEventKinds,
  parseConversationEvent,
  provisionalItems,
} from "./conversationEvents";
import type { ConversationStore } from "./conversationStore";
import { type ToolReport, toolPath } from "./editorChanges";
import { reconnectDiagnostic, reconnectFetch } from "./reconnectDiagnostic";
import type { Snapshot } from "./snapshot";
import type { HostChange } from "./store";

// Named SSE events have no onmessage fallback. Subscribe to the contract's
// complete set so a new type cannot silently create a sequence gap.
const txt = liveText(conversationJournalText);

import { subscriptionLimitsLearned } from "./subscriptionUsage";

const statusKinds = new Set([
  "process.changed",
  "process.output",
  "process.notification",
  "turn.settled",
  "command.changed",
  "queue.changed",
  "question.requested",
  "question.resolved",
]);
// A running Pi turn rewrites its session file several times a second, and the
// daemon reports each burst as an agent-scoped invalidation; controller state
// changes use the same event. The open conversation follows them through the
// store. The full snapshot behind them is requested at once for the first and
// then at most this often, so a refresh chain can finish before the next one
// replaces it, and the last state of a burst still arrives within this time.
export const agentSnapshotInterval = 1000;
// The daemon sends a heartbeat event every 20 s on an open stream. A proxy
// whose upstream vanished (a host restart) can keep the browser's stream open
// and silent with no error, while every other request works; the page would
// then stop following the host without notice. Missing three heartbeats
// reopens the stream at the validated cursor, which a healthy daemon answers
// at once and a restarted one with 409 and a fresh snapshot.
export const streamSilenceLimit = 65000;
const silenceCheckInterval = 5000;
const cursorParts = (cursor: string) => {
  const match =
    /^ev1:([0-9a-fA-F]{8}-(?:[0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}):(0|[1-9][0-9]*)$/.exec(
      cursor,
    );
  const sequence = Number(match?.[2]);
  if (!match || !Number.isSafeInteger(sequence))
    throw new Error("invalid cursor");
  return { instance: match[1], sequence };
};

/** One journal cursor and transport for one authenticated tab, never a route. */
export class ConversationJournal {
  private toolListeners = new Set<(report: ToolReport) => void>();
  // Tool completions can reach a subscriber early via a snapshot tail. This
  // suppresses only those reports when their events arrive, not other events.
  private toolsAhead = new Set<number>();
  subscribeTools = (listener: (report: ToolReport) => void) => {
    this.toolListeners.add(listener);
    return () => {
      this.toolListeners.delete(listener);
    };
  };
  private cursor = "";
  private instance = "";
  private sequence = 0;
  private lastEventId?: string;
  private seenIds = new Set<string>();
  private source?: EventSource;
  // The source whose open event arrived; every close clears or replaces source.
  private openSource?: EventSource;
  private timer?: number;
  private connectTimer?: ReturnType<typeof setTimeout>;
  private silenceTimer?: ReturnType<typeof setInterval>;
  private heardAt = 0;
  private probe?: AbortController;
  private generation = 0;
  private stopped = true;
  private recovering = false;
  // The lowest snapshot sequence that can end the current recovery.
  private recoverAt = 0;
  private failures = 0;
  private invalidation = 0;
  private reconcileOwed = false;
  private offline = false;
  private agentSnapshotAt = Number.NEGATIVE_INFINITY;
  // Whether every invalidation since the last discharging snapshot was an
  // agent hint, so a retry for it can be paced.
  private agentOnlyInvalidation = false;
  private agentSnapshotTimer?: ReturnType<typeof setTimeout>;
  constructor(
    private readonly store: ConversationStore,
    private readonly callbacks: {
      onSnapshotNeeded: () => void;
      /** A workspace change carries its facts; no snapshot is needed. */
      onWorkspaceChanged?: (change: HostChange & { kind: "workspace" }) => void;
      onStatusChange: (
        id: string,
        kind: string,
        payload?: Record<string, unknown>,
      ) => void;
      activeId: () => string | undefined;
      workspaceForAgent?: (id: string) => string | undefined;
      onLogin: () => void;
      onOffline: (offline: boolean) => void;
      onConnection?: (
        state: "connecting" | "online" | "failed",
        reason?: string,
      ) => void;
    },
  ) {}
  private setOffline(value: boolean) {
    if (this.offline === value) return;
    this.offline = value;
    this.callbacks.onOffline(value);
  }
  private reset(snapshot: Snapshot) {
    const { instance, sequence } = cursorParts(snapshot.event_cursor);
    if (instance !== this.instance) {
      // Another daemon instance's sequence numbers are unordered against
      // this one's, and its snapshot answers everything the old one owed.
      // Kept, an old invalidation would read each new snapshot as stale and
      // request another until the new daemon's sequence passed it. The
      // stale windows it left are still reconciled with that snapshot.
      if (this.invalidation) this.reconcileOwed = true;
      this.invalidation = 0;
      this.agentOnlyInvalidation = false;
    }
    this.cursor = snapshot.event_cursor;
    this.instance = instance;
    this.sequence = sequence;
    this.lastEventId = undefined;
    this.seenIds.clear();
    this.toolsAhead.clear();
  }
  start(snapshot: Snapshot) {
    if (!this.stopped) return;
    this.reset(snapshot);
    this.stopped = false;
    this.connect();
  }
  /** A snapshot received while streaming must never rewind a validated cursor. */
  resume(snapshot: Snapshot) {
    if (
      this.stopped ||
      snapshot.identity.web_identity_id !== this.store.identity
    )
      return;
    const next = cursorParts(snapshot.event_cursor);
    reconnectDiagnostic({
      event: "cursor",
      outcome:
        next.instance !== this.instance
          ? "new-instance"
          : next.sequence < this.sequence
            ? "older"
            : next.sequence === this.sequence
              ? "equal"
              : "newer",
      recovering: this.recovering,
    });
    if (this.recovering) {
      // Never rewind accepted events. An equal cursor is a valid recovery
      // point when an invalid duplicate caused recovery without any new
      // native event. After a gap or an expired cursor it is not proof that
      // the cause has passed: the daemon's head is never expired and always
      // covers a frame it sent, so only a fault (a proxy, a forged frame)
      // leaves the snapshot there. Meanwhile keep reading snapshots at the
      // paced rate, so the page stays current and a newer one ends recovery;
      // accept the unchanged cursor only after transport backoff, never at
      // once, so the fault cannot become a stream loop and its end still
      // restores the stream without a native event.
      if (next.instance === this.instance && next.sequence < this.sequence) {
        this.callbacks.onSnapshotNeeded();
        return;
      }
      if (next.instance === this.instance && next.sequence < this.recoverAt) {
        this.agentSnapshot();
        this.acceptUnchangedLater();
        return;
      }
      clearTimeout(this.timer);
      this.timer = undefined;
      this.store.reseed(snapshot);
      this.reportReseedTools(snapshot);
      this.reset(snapshot);
      this.recovering = false;
      this.connect();
    } else if (next.instance !== this.instance) {
      // Only a daemon restart makes the accepted replay point unusable. A
      // same-instance snapshot can overtake SSE but cannot replace what it
      // doesn't contain, including notices with no native history entry.
      this.source?.close();
      clearInterval(this.silenceTimer);
      if (this.timer !== undefined) clearTimeout(this.timer);
      this.timer = undefined;
      this.probe?.abort();
      ++this.generation;
      this.store.reseed(snapshot);
      this.reportReseedTools(snapshot);
      this.reset(snapshot);
      this.connect();
    } else if (next.sequence > this.sequence) {
      this.reportReseedTools(snapshot, true);
      if (!this.source) {
        // A newer response during transport backoff warrants an early retry,
        // still from the last accepted event. Expiry has its own recovery path.
        this.revive();
      }
    }
    this.store.applySnapshot(snapshot);
    // A stale snapshot taken before an invalidation cannot discharge it, but
    // the windows can still reconcile with what it already shows. A window
    // waiting for a retry must not starve behind writes that always outrun
    // the next snapshot. One left only by agent hints waits its turn like the
    // hints themselves.
    if (this.invalidation || this.reconcileOwed) this.store.reconcileStale();
    if (next.instance === this.instance && next.sequence < this.invalidation)
      if (this.agentOnlyInvalidation) this.agentSnapshot();
      else this.snapshotNow();
    else {
      this.reconcileOwed = false;
      this.invalidation = 0;
      this.agentOnlyInvalidation = false;
    }
  }
  private reportReseedTools(snapshot: Snapshot, retainCursor = false) {
    if (!this.toolListeners.size) return;
    // An overtaking snapshot tail can report a completed tool at once, even
    // when the work begins and ends before React renders the live turn.
    for (const agent of snapshot.agents) {
      const argumentsByCall = new Map<string, string>();
      for (const raw of agent.live_tail) {
        const event = parseConversationEvent(JSON.stringify(raw));
        const call = event.payload.tool_call_id as string;
        const args =
          event.payload.arguments ??
          (event.kind === "assistant.toolcall.end"
            ? event.payload.text
            : undefined);
        if (typeof args === "string") argumentsByCall.set(call, args);
        if (
          event.kind !== "tool.finished" ||
          (event.payload.state !== "succeeded" &&
            event.payload.state !== "failed") ||
          (event.server_instance_id === this.instance &&
            (event.sequence <= this.sequence ||
              this.toolsAhead.has(event.sequence)))
        )
          continue;
        if (retainCursor) {
          this.toolsAhead.add(event.sequence);
          if (this.toolsAhead.size > 1024)
            this.toolsAhead.delete(
              this.toolsAhead.values().next().value as number,
            );
        }
        const report: ToolReport = {
          workspace: agent.workspace_id,
          conversation: agent.agent_id,
          tool: event.payload.tool_name as string,
          path: toolPath(argumentsByCall.get(call)),
          arguments: argumentsByCall.get(call),
          output:
            typeof event.payload.text === "string"
              ? event.payload.text
              : undefined,
        };
        for (const listener of this.toolListeners) listener(report);
      }
    }
  }
  route(event: ConversationEvent, sseId = event.cursor) {
    if (this.stopped || this.recovering) return;
    if (sseId !== event.cursor) return this.recover();
    if (event.server_instance_id !== this.instance) return this.recover();
    if (
      event.sequence === this.sequence &&
      event.cursor === this.cursor &&
      event.event_id === this.lastEventId
    )
      return;
    if (
      event.sequence !== this.sequence + 1 ||
      this.seenIds.has(event.event_id) ||
      event.cursor !== `ev1:${this.instance}:${event.sequence}`
    )
      return this.recover(
        event.sequence > this.sequence + 1 &&
          event.cursor === `ev1:${this.instance}:${event.sequence}`
          ? event.sequence
          : this.sequence,
      );
    this.sequence = event.sequence;
    this.cursor = event.cursor;
    this.lastEventId = event.event_id;
    this.seenIds.add(event.event_id);
    if (this.seenIds.size > 1024)
      this.seenIds.delete(this.seenIds.values().next().value as string);
    this.store.routeEvent(event, this.callbacks.activeId());
    // The existing live Claude warning/hit is a cue to read the report,
    // not a substitute for it. No listener fetches unless Usage is visible.
    if (
      (event.kind === "extension.visible" || event.kind === "history.entry") &&
      (event.payload.provider_limit as { provider?: string } | undefined)
        ?.provider === "claude-bridge"
    )
      subscriptionLimitsLearned.dispatchEvent(new Event("change"));
    // A render may coalesce tool.finished with turn.settled and never show
    // the finished tool. Notify the open document from the accepted event.
    const toolAlreadyReported = this.toolsAhead.delete(event.sequence);
    if (
      !toolAlreadyReported &&
      event.kind === "tool.finished" &&
      (event.payload.state === "succeeded" ||
        event.payload.state === "failed") &&
      event.resource.agent_id &&
      this.toolListeners.size
    ) {
      const id = event.resource.agent_id;
      const workspace =
        this.store.readMetadata().agents.get(id)?.workspace_id ??
        this.callbacks.workspaceForAgent?.(id);
      if (workspace) {
        // Pi sends arguments on tool.started, not necessarily on the end.
        // Read the event accumulator now, before a later event retires it.
        const live = this.store.read(id)?.live;
        const tool =
          live &&
          provisionalItems(live).find(
            (item) =>
              item.kind === "tool" &&
              item.callId === event.payload.tool_call_id,
          );
        const args =
          (event.payload.arguments as string | undefined) ?? tool?.arguments;
        const report: ToolReport = {
          workspace,
          conversation: id,
          tool: event.payload.tool_name as string,
          path: toolPath(args),
          arguments: args,
          output:
            typeof event.payload.text === "string"
              ? event.payload.text
              : undefined,
        };
        for (const listener of this.toolListeners) listener(report);
      }
    }
    if (event.kind === "snapshot.invalidated") {
      if (
        event.payload.reason === "ring_truncated" &&
        event.resource.agent_id
      ) {
        // The store reconciles only this agent’s open window; unopened agents need no read.
      } else if (event.resource.agent_id) {
        if (!this.invalidation) this.agentOnlyInvalidation = true;
        this.invalidation = event.sequence;
        this.agentSnapshot();
      } else {
        this.invalidation = event.sequence;
        this.agentOnlyInvalidation = false;
        this.snapshotNow();
      }
    } else if (
      event.kind === "workspace.changed" &&
      this.callbacks.onWorkspaceChanged
    ) {
      this.callbacks.onWorkspaceChanged({
        kind: "workspace",
        cursor: event.cursor,
        change: event.payload as (HostChange & {
          kind: "workspace";
        })["change"],
      });
    } else if (
      [
        "process.changed",
        "agent.changed",
        "workspace.changed",
        "title.changed",
        "source.warning",
      ].includes(event.kind)
    ) {
      this.invalidation = event.sequence;
      this.agentOnlyInvalidation = false;
      this.snapshotNow();
    }
    const statusAgent =
      event.resource.agent_id ??
      (event.kind === "snapshot.invalidated"
        ? this.callbacks.activeId()
        : undefined);
    if (
      statusAgent &&
      (statusKinds.has(event.kind) || event.kind === "snapshot.invalidated")
    )
      if (event.kind === "process.notification")
        this.callbacks.onStatusChange(statusAgent, event.kind, event.payload);
      else this.callbacks.onStatusChange(statusAgent, event.kind);
  }
  /** Leading and trailing: the first write of a turn refreshes at once. */
  private agentSnapshot() {
    if (this.agentSnapshotTimer !== undefined) return;
    const wait = this.agentSnapshotAt + agentSnapshotInterval - Date.now();
    if (wait <= 0) return this.snapshotNow();
    this.agentSnapshotTimer = setTimeout(() => {
      this.agentSnapshotTimer = undefined;
      if (!this.stopped) this.snapshotNow();
    }, wait);
  }
  /** Any snapshot requested after an invalidation also answers it. */
  private snapshotNow() {
    clearTimeout(this.agentSnapshotTimer);
    this.agentSnapshotTimer = undefined;
    this.agentSnapshotAt = Date.now();
    this.callbacks.onSnapshotNeeded();
  }
  private acceptUnchangedLater() {
    if (this.timer !== undefined) return;
    const epoch = this.generation;
    this.timer = window.setTimeout(
      () => {
        this.timer = undefined;
        if (this.stopped || !this.recovering || epoch !== this.generation)
          return;
        this.recoverAt = this.sequence;
        this.callbacks.onSnapshotNeeded();
      },
      Math.min(3000 * ++this.failures, 30000),
    );
  }
  /** `at` is the snapshot sequence that proves the cause has passed. */
  private recover(at = this.sequence) {
    if (this.stopped || this.recovering) return;
    reconnectDiagnostic({ event: "recover" });
    this.recovering = true;
    this.recoverAt = at;
    this.source?.close();
    this.source = undefined;
    clearTimeout(this.connectTimer);
    clearInterval(this.silenceTimer);
    ++this.generation;
    this.probe?.abort();
    if (this.timer !== undefined) clearTimeout(this.timer);
    this.timer = undefined;
    this.setOffline(true);
    this.store.markAllStale();
    this.callbacks.onSnapshotNeeded();
  }
  private connect() {
    if (this.stopped || this.recovering) return;
    clearTimeout(this.connectTimer);
    reconnectDiagnostic({
      event: "stream",
      path: "/api/v1/events",
      outcome: "connecting",
    });
    this.callbacks.onConnection?.("connecting");
    const epoch = ++this.generation;
    const source = new EventSource(
      `/api/v1/events?after=${encodeURIComponent(this.cursor)}&additions=1`,
    );
    this.source = source;
    let opened = false;
    source.onopen = () => {
      if (this.stopped || epoch !== this.generation || this.source !== source)
        return;
      opened = true;
      this.openSource = source;
      clearTimeout(this.connectTimer);
      this.watchSilence(source, epoch);
      reconnectDiagnostic({
        event: "stream",
        path: "/api/v1/events",
        outcome: "open",
      });
      this.failures = 0;
      this.setOffline(false);
      this.callbacks.onConnection?.("online");
    };
    source.addEventListener("heartbeat", () => {
      if (epoch === this.generation) this.heardAt = Date.now();
    });
    for (const kind of conversationEventKinds)
      source.addEventListener(kind, (message) => {
        if (this.stopped || epoch !== this.generation) return;
        this.heardAt = Date.now();
        try {
          const frame = message as MessageEvent;
          const event = parseConversationEvent(frame.data);
          if (event.kind !== kind) throw new Error("mismatched SSE kind");
          this.route(event, frame.lastEventId);
        } catch {
          this.recover();
        }
      });
    source.onerror = () => {
      if (this.stopped || epoch !== this.generation || this.source !== source)
        return;
      clearTimeout(this.connectTimer);
      reconnectDiagnostic({
        event: "stream",
        path: "/api/v1/events",
        outcome: "error",
      });
      source.close();
      this.source = undefined;
      clearInterval(this.silenceTimer);
      // A stream that had opened and then dropped is announced only once
      // the probe shows the host unreachable or refusing. A reconnect the
      // probe clears would otherwise flash the offline banner for one round
      // trip (on a slow relay, every time a proxy or an HTTP/2 hop ends an
      // idle stream). A stream that never opened is a failure at once: a
      // probe can succeed where the stream itself cannot get through.
      const unreachable = (reason = txt.unreachable) => {
        this.setOffline(true);
        this.callbacks.onConnection?.("failed", reason);
      };
      if (!opened) unreachable();
      const probe = new AbortController();
      this.probe = probe;
      const timeout = setTimeout(() => probe.abort(), 5000);
      void (async () => {
        try {
          const response = await reconnectFetch(
            "/api/v1/events",
            `/api/v1/events?after=${encodeURIComponent(this.cursor)}&additions=1`,
            {
              credentials: "same-origin",
              cache: "no-store",
              signal: probe.signal,
            },
          );
          await response.body?.cancel();
          if (this.stopped || epoch !== this.generation) return;
          if (response.status === 401) {
            this.callbacks.onLogin();
            return;
          }
          if (response.status === 409) {
            this.recover(this.sequence + 1);
            return;
          }
          if (response.ok) {
            this.failures = 0;
            this.connect();
            return;
          }
          if (response.status === 403) unreachable(txt.forbidden);
          else if (response.status >= 500) unreachable(txt.serverDown);
          else unreachable();
        } catch {
          // Offline, or the probe's own timeout; retry with the last
          // validated cursor.
          if (!this.stopped && epoch === this.generation) unreachable();
        } finally {
          clearTimeout(timeout);
          if (this.probe === probe) this.probe = undefined;
        }
        if (!this.stopped && epoch === this.generation)
          this.timer = window.setTimeout(
            () => {
              if (epoch === this.generation) this.connect();
            },
            Math.min(3000 * ++this.failures, 30000),
          );
      })();
    };
    // A proxy can leave EventSource CONNECTING without ever sending headers.
    this.connectTimer = setTimeout(() => {
      reconnectDiagnostic({
        event: "stream",
        path: "/api/v1/events",
        outcome: "timeout",
      });
      source.onerror?.(new Event("error"));
    }, 8000);
  }
  /** Reopen an open stream that has carried nothing for too long. */
  private watchSilence(source: EventSource, epoch: number) {
    clearInterval(this.silenceTimer);
    this.heardAt = Date.now();
    this.silenceTimer = setInterval(() => {
      if (this.stopped || epoch !== this.generation || this.source !== source) {
        clearInterval(this.silenceTimer);
        return;
      }
      if (Date.now() - this.heardAt <= streamSilenceLimit) return;
      reconnectDiagnostic({
        event: "stream",
        path: "/api/v1/events",
        outcome: "silent",
      });
      this.drop();
      this.connect();
    }, silenceCheckInterval);
  }
  /**
   * Whether the event stream is open now and following the daemon. Then the
   * host is reachable and live facts keep arriving, so a failed snapshot read
   * is a failed read, not a lost connection.
   */
  live() {
    return (
      !this.stopped &&
      !this.recovering &&
      !!this.source &&
      this.source === this.openSource
    );
  }
  /** A definite HTTP failure ends recovery progress before its hang watchdog. */
  snapshotFailed() {
    if (this.stopped || !this.recovering) return;
    clearTimeout(this.connectTimer);
    this.callbacks.onConnection?.("failed", txt.recoveryFailed);
  }
  private drop() {
    this.source?.close();
    this.source = undefined;
    clearTimeout(this.connectTimer);
    clearInterval(this.silenceTimer);
    ++this.generation;
    this.probe?.abort();
    if (this.timer !== undefined) clearTimeout(this.timer);
    this.timer = undefined;
  }
  /**
   * A read failed without an answer from the host while the stream looks
   * open: on a flaky network it often stays so while everything else fails.
   * Check it as a dropped stream is checked, one probe at a time; a stream
   * still connecting has its own watchdog. Whether a check started.
   */
  suspect(): boolean {
    const source = this.source;
    if (
      this.stopped ||
      this.recovering ||
      this.offline ||
      this.probe ||
      !source ||
      source !== this.openSource
    )
      return false;
    reconnectDiagnostic({ event: "suspect" });
    source.onerror?.(new Event("error"));
    return true;
  }
  /**
   * The network returned or the machine woke: a stream that looks open may be
   * dead without an error. Reopen it now at the validated cursor.
   */
  revive() {
    if (this.stopped) return;
    reconnectDiagnostic({ event: "revive" });
    if (this.recovering) {
      this.callbacks.onSnapshotNeeded();
      return;
    }
    this.drop();
    // Failures counted before the network returned say nothing about it
    // now: a check the browser's offline event started has just failed, and
    // kept, it would double the wait if this first attempt fails too.
    this.failures = 0;
    this.connect();
  }
  /** Explicit reconnect bypasses transport backoff without rewinding the cursor. */
  retry() {
    if (this.stopped) {
      reconnectDiagnostic({ event: "retry-stopped" });
      return;
    }
    this.drop();
    if (this.recovering) {
      // The person asked now: the unchanged cursor needs no more waiting.
      this.recoverAt = Math.min(this.recoverAt, this.sequence);
      this.callbacks.onConnection?.("connecting");
      this.connectTimer = setTimeout(() => {
        if (!this.stopped)
          this.callbacks.onConnection?.("failed", txt.recoveryFailed);
      }, 8000);
      this.callbacks.onSnapshotNeeded();
    } else this.connect();
  }
  stop() {
    this.stopped = true;
    clearTimeout(this.connectTimer);
    clearInterval(this.silenceTimer);
    clearTimeout(this.agentSnapshotTimer);
    this.agentSnapshotTimer = undefined;
    ++this.generation;
    this.source?.close();
    this.source = undefined;
    this.probe?.abort();
    if (this.timer !== undefined) clearTimeout(this.timer);
    this.timer = undefined;
  }
}
