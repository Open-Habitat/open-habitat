import schema from "../../../contracts/v1/account-resources.schema.json";
import { LazyAjv } from "./lazyAjv";
import { readJSON } from "./readJSON";

// The person's own work rows and one memory remainder (ADR 0060, slice 2).
// Reading starts only while the Server page is open and visible; the gauges
// have their own poller and keep working when this one cannot read.

export type AccountResourceProcess = {
  pid: number;
  program: string;
  age_seconds: number;
  memory_bytes: number | null;
  cpu_bp: number | null;
  disk_bytes_per_second: number | null;
  stop_target?: string;
};
export type AccountResourceGroup = {
  kind: "conversation" | "worker" | "unassociated";
  agent_id: string | null;
  run_id: string | null;
  processes: AccountResourceProcess[];
};
export type AccountResources = {
  schema_version: 1;
  sampled_at: string;
  coverage: "complete" | "partial";
  truncated: boolean;
  remainder_bytes: number | null;
  groups: AccountResourceGroup[];
};

const ajv = new LazyAjv({ strict: false, addFormats: true });
const valid = ajv.compile<AccountResources>(schema);

export const accountResourcesPath = "/api/v1/account/resources";
export const accountResourcesPollMs = 2000;
export const accountResourcesAbortMs = 5000;
const maxReplyBytes = 300 << 10;

export type AccountResourcesOutcome =
  | "idle"
  | "ok"
  | "unavailable"
  | "unreadable"
  | "login"
  | "disabled";

export type AccountResourcesState = {
  outcome: AccountResourcesOutcome;
  /** Latest accepted 200 reply; kept as the last known table through 503. */
  data?: AccountResources;
  /** Wall-clock time of the last actual HTTP reply of any handled status. */
  lastContactAt?: number;
};

export const initialAccountResourcesState: AccountResourcesState = {
  outcome: "idle",
};

const timeNow = () => Date.now();
const monoNow = () => performance.now();

type Timer = ReturnType<typeof setTimeout>;

/** One own-work reader for the open /server visit. It never shares readings
 * between tabs or accounts: a new session builds a new poller. */
export class AccountResourcesPoller {
  private state: AccountResourcesState = initialAccountResourcesState;
  private readonly listeners = new Set<() => void>();
  private running = false;
  private visible =
    typeof document === "undefined"
      ? true
      : document.visibilityState === "visible";
  private stopped: "login" | "disabled" | undefined;
  private interval: ReturnType<typeof setInterval> | undefined;
  private abortController: AbortController | undefined;
  private abortTimer: Timer | undefined;
  private inFlight = false;
  private attemptSeq = 0;
  private currentAttempt = 0;
  private skipUntilMono = 0;
  private acceptedSampledAt = -Infinity;
  private readonly fetchImpl: typeof fetch;
  private readonly onLogin?: () => void;

  constructor(options: { fetch?: typeof fetch; onLogin?: () => void } = {}) {
    this.fetchImpl = options.fetch ?? ((...args) => fetch(...args));
    this.onLogin = options.onLogin;
  }

  getState = () => this.state;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private publish(next: Partial<AccountResourcesState>) {
    this.state = { ...this.state, ...next };
    for (const listener of this.listeners) listener();
  }

  private resetState(outcome: AccountResourcesOutcome) {
    this.state = { outcome };
    for (const listener of this.listeners) listener();
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.stopped = undefined;
    this.acceptedSampledAt = -Infinity;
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
    void this.attempt();
    this.interval = setInterval(
      () => void this.attempt(),
      accountResourcesPollMs,
    );
  }

  private clearTimers() {
    if (this.interval !== undefined) {
      clearInterval(this.interval);
      this.interval = undefined;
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

  private stop(kind: "login" | "disabled") {
    this.stopped = kind;
    this.clearTimers();
    this.abortInFlight();
    this.acceptedSampledAt = -Infinity;
    this.resetState(kind);
  }

  requestNow() {
    if (!this.running || !this.visible || this.stopped) return;
    this.skipUntilMono = 0;
    void this.attempt();
  }

  private markContact() {
    this.publish({ lastContactAt: timeNow() });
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
    let timedOut = false;
    this.abortTimer = setTimeout(() => {
      if (this.abortController === controller) {
        timedOut = true;
        controller.abort();
      }
    }, accountResourcesAbortMs);
    try {
      const response = await this.fetchImpl(accountResourcesPath, {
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
        this.markContact();
        const raw = response.headers.get("Retry-After");
        const seconds = raw && /^\d+$/.test(raw) ? Number(raw) : 2;
        this.skipUntilMono =
          monoNow() + Math.min(60, Math.max(1, seconds)) * 1000;
        return;
      }
      if (response.status !== 200) {
        this.markContact();
        this.publish({ outcome: "unavailable" });
        return;
      }
      let body: unknown;
      try {
        body = await readJSON(response, maxReplyBytes);
      } catch {
        if (
          (timedOut || !controller.signal.aborted) &&
          this.currentAttempt === id &&
          this.running &&
          this.visible &&
          !this.stopped
        ) {
          if (timedOut) this.publish({ outcome: "unavailable" });
          else {
            this.markContact();
            this.publish({ outcome: "unreadable" });
          }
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
      this.markContact();
      if (!valid(body)) {
        this.publish({ outcome: "unreadable" });
        return;
      }
      const sampledAt = Date.parse(body.sampled_at);
      if (!Number.isFinite(sampledAt) || sampledAt < this.acceptedSampledAt) {
        this.publish({ outcome: "unreadable" });
        return;
      }
      this.acceptedSampledAt = sampledAt;
      this.publish({ outcome: "ok", data: body });
    } catch {
      if (
        (timedOut || !controller.signal.aborted) &&
        this.currentAttempt === id &&
        this.running &&
        this.visible &&
        !this.stopped
      )
        this.publish({ outcome: "unavailable" });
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
