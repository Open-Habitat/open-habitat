import schema from "../../../contracts/v1/server-resources.schema.json";
import { LazyAjv } from "./lazyAjv";
import { readJSON } from "./readJSON";

// The server's machine readings and warning (ADR 0060, slice 1). One poller
// per signed-in shell: a visible page reads every two seconds, aborts at five
// seconds, pauses while hidden and resumes at once. The browser's contact
// timer is its own monotonic count; a 503 is an answer, silence is not.

export type ServerWarningReason = "memory_low" | "disk_low";
export type ServerReason = ServerWarningReason | "cpu_wait";

// v0.5.0 replies and day history may still contain this observation.
export const isWarningReason = (
  reason: ServerReason,
): reason is ServerWarningReason => reason !== "cpu_wait";

export type ServerMemory = {
  observed_at: string;
  total_bytes: number;
  available_bytes: number;
};
export type ServerCpu = {
  observed_at: string;
  busy_bp: number;
  logical_cpus: number;
  per_cpu_bp: number[] | null;
};
export type ServerPressure = {
  observed_at: string;
  some_avg10_bp: number;
};
export type ServerDisk = {
  observed_at: string;
  capacity_bytes: number;
  free_bytes: number;
};
export type ServerReading = {
  schema_version: 1;
  sampled_at: string;
  memory: ServerMemory | null;
  cpu: ServerCpu | null;
  memory_pressure: ServerPressure | null;
  cpu_pressure: ServerPressure | null;
  disk: ServerDisk | null;
  warning: { since: string | null; reasons: ServerReason[] };
};

const ajv = new LazyAjv({ strict: false, addFormats: true });
ajv.addSchema(schema);
const validReading = ajv.compile<ServerReading>(schema);

export const serverResourcesPath = "/api/v1/server/resources";
export const serverPollMs = 2000;
export const serverAbortMs = 5000;
export const serverSilenceMs = 15000;
export const serverHistoryLength = 60;
const maxReplyBytes = 8 << 10;

export type ServerOutcome =
  | "idle"
  | "ok"
  | "unavailable"
  | "unreadable"
  | "silent"
  | "login"
  | "disabled";

/** What this tab observed of its own contact with the server. It lives only
 * in this poller, scoped to the tab and session, and never goes to the host. */
export type ServerContactEvent =
  | { kind: "warning"; at: number; reading: ServerReading }
  | {
      kind: "silent";
      at: number;
      lastContactAt?: number;
      reading?: ServerReading;
    }
  | { kind: "returned"; at: number; reading?: ServerReading };

export type ServerResourcesState = {
  outcome: ServerOutcome;
  /** The latest accepted 200 reply; kept through 503 and silence. */
  reading?: ServerReading;
  /** Wall-clock time of the last actual HTTP reply of any handled status. */
  lastContactAt?: number;
  /** Sixty two-second slots ending now; null where no sample was taken. */
  history: readonly (number | null)[];
  /** This tab's warnings, silence and returns, newest last. */
  contactLog: readonly ServerContactEvent[];
};

export const initialServerResourcesState: ServerResourcesState = {
  outcome: "idle",
  history: [],
  contactLog: [],
};

export const readingReasons = (
  reading: ServerReading | undefined,
): ServerWarningReason[] =>
  reading?.warning.reasons.filter(isWarningReason) ?? [];

export const hasWarning = (state: ServerResourcesState) =>
  readingReasons(state.reading).length > 0;

/** Reasons whose own source is null cannot be confirmed by this reply. */
export function unconfirmedReasons(
  reading: ServerReading | undefined,
): ServerWarningReason[] {
  if (!reading) return [];
  return readingReasons(reading).filter((reason) =>
    reason === "memory_low" ? reading.memory === null : reading.disk === null,
  );
}

export function missingReadings(reading: ServerReading | undefined) {
  if (!reading) return [];
  const missing: ("memory" | "cpu" | "disk")[] = [];
  if (reading.memory === null) missing.push("memory");
  if (reading.cpu === null) missing.push("cpu");
  if (reading.disk === null) missing.push("disk");
  return missing;
}

export type ServerAdviceKey =
  | ServerWarningReason
  | "multiple"
  | "missing"
  | "silent"
  | "unavailable"
  | "unreadable";

/** What the advice beside the message field says, or undefined on a quiet day. */
export function adviceKey(
  state: ServerResourcesState,
): ServerAdviceKey | undefined {
  if (state.outcome === "silent") return "silent";
  if (state.outcome === "unavailable") return "unavailable";
  if (state.outcome === "unreadable") return "unreadable";
  if (state.outcome !== "ok") return undefined;
  const reasons = readingReasons(state.reading);
  if (reasons.length === 1) return reasons[0];
  if (reasons.length > 1) return "multiple";
  if (missingReadings(state.reading).length) return "missing";
  return undefined;
}

/** A stale or malformed 200 never establishes health: keep the last
 * accepted reading and show that no usable reading arrived. */
function freshEnough(
  reading: ServerReading,
  accepted: { sampledAt: number; at: number } | undefined,
  mono: number,
): boolean {
  const sampledAt = Date.parse(reading.sampled_at);
  if (!Number.isFinite(sampledAt)) return false;
  if (!accepted) return true;
  if (sampledAt < accepted.sampledAt) return false;
  if (sampledAt === accepted.sampledAt && mono - accepted.at > 5000)
    return false;
  return true;
}

const timeNow = () => Date.now();
const monoNow = () => performance.now();

type Timer = ReturnType<typeof setTimeout>;
type ServerSample = { at: number; busy_bp: number };

export class ServerResourcesPoller {
  private state = initialServerResourcesState;
  private readonly listeners = new Set<() => void>();
  private running = false;
  private visible =
    typeof document === "undefined"
      ? true
      : document.visibilityState === "visible";
  private stopped: "login" | "disabled" | undefined;
  private interval: ReturnType<typeof setInterval> | undefined;
  private silenceTimer: Timer | undefined;
  private abortController: AbortController | undefined;
  private abortTimer: Timer | undefined;
  private inFlight = false;
  private attemptSeq = 0;
  private currentAttempt = 0;
  private baselineMono: number | undefined;
  private skipUntilMono = 0;
  private accepted: { sampledAt: number; at: number } | undefined;
  private samples: ServerSample[] = [];
  private readonly fetchImpl: typeof fetch;
  private readonly onLogin?: () => void;

  constructor(options: { fetch?: typeof fetch; onLogin?: () => void } = {}) {
    this.fetchImpl = options.fetch ?? ((...args) => fetch(...args));
    this.onLogin = options.onLogin;
  }

  private pruneSamples(now = monoNow()) {
    const oldest = now - serverHistoryLength * serverPollMs;
    this.samples = this.samples.filter((sample) => sample.at >= oldest);
  }

  private historySlots(now = monoNow()): (number | null)[] {
    this.pruneSamples(now);
    const slots: (number | null)[] = Array.from(
      { length: serverHistoryLength },
      () => null,
    );
    for (const sample of this.samples) {
      const slot =
        serverHistoryLength - 1 - Math.floor((now - sample.at) / serverPollMs);
      if (slot >= 0 && slot < serverHistoryLength) slots[slot] = sample.busy_bp;
    }
    return slots;
  }

  getState = () => this.state;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private publish(next: Partial<ServerResourcesState>) {
    this.state = { ...this.state, ...next };
    for (const listener of this.listeners) listener();
  }

  private resetState(outcome: ServerOutcome) {
    this.state = { outcome, history: [], contactLog: [] };
    for (const listener of this.listeners) listener();
  }

  private contactWith(event: ServerContactEvent) {
    const now = timeNow();
    const oldest = now - 24 * 60 * 60 * 1000;
    return [
      ...this.state.contactLog.filter((e) => e.at >= oldest),
      event,
    ].slice(-64);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.stopped = undefined;
    this.accepted = undefined;
    this.samples = [];
    this.resetState("idle");
    this.applyVisibility();
  }

  destroy() {
    this.running = false;
    this.clearTimers();
    this.abortInFlight();
  }

  setVisible(visible: boolean) {
    if (this.visible === visible) return;
    this.visible = visible;
    if (!this.running) return;
    if (!visible) {
      this.clearTimers();
      this.abortInFlight();
      return;
    }
    this.applyVisibility();
  }

  private applyVisibility() {
    if (!this.running || this.stopped || !this.visible) return;
    this.clearTimers();
    this.abortInFlight();
    // Silence is measured in visible time only: hiding a tab is not a gap in
    // the server's answers. Old history slots expire while hidden.
    this.pruneSamples();
    this.publish({ history: this.historySlots() });
    this.baselineMono = monoNow();
    this.scheduleSilence();
    void this.attempt();
    this.interval = setInterval(() => void this.attempt(), serverPollMs);
  }

  private clearTimers() {
    if (this.interval !== undefined) {
      clearInterval(this.interval);
      this.interval = undefined;
    }
    if (this.silenceTimer !== undefined) {
      clearTimeout(this.silenceTimer);
      this.silenceTimer = undefined;
    }
    if (this.abortTimer !== undefined) {
      clearTimeout(this.abortTimer);
      this.abortTimer = undefined;
    }
  }

  private abortInFlight() {
    this.abortController?.abort();
    this.abortController = undefined;
    this.currentAttempt = 0;
    this.inFlight = false;
    if (this.abortTimer !== undefined) {
      clearTimeout(this.abortTimer);
      this.abortTimer = undefined;
    }
  }

  private scheduleSilence() {
    if (this.silenceTimer !== undefined) clearTimeout(this.silenceTimer);
    this.silenceTimer = undefined;
    if (!this.running || !this.visible || this.stopped) return;
    const baseline = this.baselineMono;
    if (baseline === undefined) return;
    const left = serverSilenceMs - (monoNow() - baseline);
    if (left <= 0) {
      this.showSilence();
      return;
    }
    this.silenceTimer = setTimeout(() => {
      this.silenceTimer = undefined;
      if (!this.running || !this.visible || this.stopped) return;
      const from = this.baselineMono ?? monoNow();
      if (monoNow() - from >= serverSilenceMs) this.showSilence();
      else this.scheduleSilence();
    }, left);
  }

  private showSilence() {
    if (!this.running || !this.visible || this.stopped) return;
    if (this.state.outcome === "silent") return;
    const contactLog = this.contactWith({
      kind: "silent",
      at: timeNow(),
      lastContactAt: this.state.lastContactAt,
      reading: this.state.reading,
    });
    this.publish({
      outcome: "silent",
      history: this.historySlots(),
      contactLog,
    });
  }

  private markContact() {
    const now = timeNow();
    const returned = this.state.outcome === "silent";
    this.baselineMono = monoNow();
    this.publish({
      lastContactAt: now,
      ...(returned
        ? {
            contactLog: this.contactWith({
              kind: "returned",
              at: now,
              reading: this.state.reading,
            }),
          }
        : {}),
    });
    this.scheduleSilence();
  }

  private stop(kind: "login" | "disabled") {
    this.stopped = kind;
    this.clearTimers();
    this.abortInFlight();
    this.accepted = undefined;
    this.baselineMono = undefined;
    this.samples = [];
    this.resetState(kind);
  }

  /** Ask again now; a silent page need not wait for the next two-second tick. */
  requestNow() {
    if (!this.running || !this.visible || this.stopped) return;
    this.skipUntilMono = 0;
    void this.attempt();
  }

  private async attempt() {
    if (
      !this.running ||
      !this.visible ||
      this.stopped ||
      this.inFlight ||
      monoNow() < this.skipUntilMono
    )
      return;
    this.inFlight = true;
    const id = ++this.attemptSeq;
    this.currentAttempt = id;
    const controller = new AbortController();
    this.abortController = controller;
    this.abortTimer = setTimeout(() => {
      if (this.abortController === controller) controller.abort();
    }, serverAbortMs);
    try {
      const response = await this.fetchImpl(serverResourcesPath, {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
        signal: controller.signal,
      });
      if (
        controller.signal.aborted ||
        this.currentAttempt !== id ||
        !this.running ||
        this.stopped
      )
        return;
      if (response.status === 401) {
        this.stop("login");
        this.onLogin?.();
        return;
      }
      if (response.status === 403) {
        this.stop("disabled");
        return;
      }
      if (response.status === 429) {
        // A reply, so it counts as contact, but respect its waiting time.
        this.markContact();
        const raw = response.headers.get("Retry-After");
        const seconds = raw && /^\d+$/.test(raw) ? Number(raw) : 2;
        this.skipUntilMono =
          monoNow() + Math.min(60, Math.max(1, seconds)) * 1000;
        if (this.state.outcome === "silent")
          this.publish({
            outcome: "unavailable",
            history: this.historySlots(),
          });
        return;
      }
      if (response.status === 503) {
        this.markContact();
        this.publish({
          outcome: "unavailable",
          history: this.historySlots(),
        });
        return;
      }
      if (response.status !== 200) {
        this.markContact();
        this.publish({
          outcome: "unavailable",
          history: this.historySlots(),
        });
        return;
      }
      let body: unknown;
      try {
        body = await readJSON(response, maxReplyBytes);
      } catch {
        if (
          !controller.signal.aborted &&
          this.currentAttempt === id &&
          this.running &&
          !this.stopped
        ) {
          this.markContact();
          this.publish({
            outcome: "unreadable",
            history: this.historySlots(),
          });
        }
        return;
      }
      if (
        controller.signal.aborted ||
        this.currentAttempt !== id ||
        !this.running ||
        this.stopped
      )
        return;
      // The whole body arrived: this is an actual reply.
      this.markContact();
      if (!validReading(body)) {
        this.publish({
          outcome: "unreadable",
          history: this.historySlots(),
        });
        return;
      }
      const sampledAt = Date.parse(body.sampled_at);
      const mono = monoNow();
      if (!freshEnough(body, this.accepted, mono)) {
        this.publish({
          outcome: "unreadable",
          history: this.historySlots(),
        });
        return;
      }
      const sameSample =
        this.accepted !== undefined && sampledAt === this.accepted.sampledAt;
      if (!sameSample) {
        this.accepted = { sampledAt, at: mono };
        if (body.cpu)
          this.samples.push({ at: mono, busy_bp: body.cpu.busy_bp });
      }
      const hadWarning = readingReasons(this.state.reading).length > 0;
      const hasWarning = readingReasons(body).length > 0;
      this.publish({
        outcome: "ok",
        reading: body,
        history: this.historySlots(mono),
        ...(!hadWarning && hasWarning
          ? {
              contactLog: this.contactWith({
                kind: "warning",
                at: timeNow(),
                reading: body,
              }),
            }
          : {}),
      });
    } catch {
      // A timed-out or broken request is not a reply. The silence timer and
      // the next tick own what happens next.
    } finally {
      if (this.currentAttempt === id) {
        if (this.abortTimer !== undefined) {
          clearTimeout(this.abortTimer);
          this.abortTimer = undefined;
        }
        if (this.abortController === controller)
          this.abortController = undefined;
        this.inFlight = false;
        this.currentAttempt = 0;
      }
    }
  }
}
