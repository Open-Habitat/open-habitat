import schema from "../../../contracts/v1/server-resources-history.schema.json";
import { LazyAjv } from "./lazyAjv";
import { readJSON } from "./readJSON";
import type { ServerReason } from "./serverResources";

// The administrator's machine history (ADR 0060, slice 5). The route is
// administrator-only and its gate is the Server state page's own permission;
// nothing here runs until an administrator opens Historia on /server. One
// reader belongs to one open range and visible visit; a 403 admin_required
// stops it and clears the privileged history at once.

export type ServerHistoryRange = "hour" | "day";
export type ServerHistoryGapReason = "missed" | "stopped" | "clock";

export type ServerHistoryHourMemory = {
  observed_at: string;
  total_bytes: number;
  available_bytes: number;
};
export type ServerHistoryHourCPU = {
  observed_at: string;
  busy_bp: number;
};
export type ServerHistoryHourPressure = {
  observed_at: string;
  some_avg10_bp: number;
};
export type ServerHistoryHourDisk = {
  observed_at: string;
  capacity_bytes: number;
  free_bytes: number;
};

export type ServerHistoryHourBucket = {
  at: string;
  coverage: "complete" | "partial";
  samples: 1;
  memory: ServerHistoryHourMemory | null;
  cpu: ServerHistoryHourCPU | null;
  memory_pressure: ServerHistoryHourPressure | null;
  cpu_pressure: ServerHistoryHourPressure | null;
  disk: ServerHistoryHourDisk | null;
};

export type ServerHistorySummary = {
  observed_at: string;
  last: number;
  min: number;
  max: number;
  samples: number;
};

export type ServerHistoryDayBucket = {
  at: string;
  coverage: "complete" | "partial";
  samples: number;
  memory_total_bytes: number | null;
  memory: ServerHistorySummary | null;
  cpu: ServerHistorySummary | null;
  memory_pressure: ServerHistorySummary | null;
  cpu_pressure: ServerHistorySummary | null;
  disk_capacity_bytes: number | null;
  disk: ServerHistorySummary | null;
};

export type ServerHistoryGap = {
  from: string;
  to: string;
  reason: ServerHistoryGapReason;
};

export type ServerHistoryWarningEdge = {
  at: string;
  since: string | null;
  reasons: ServerReason[];
};

export type ServerHistoryReply = {
  schema_version: 1;
  range: ServerHistoryRange;
  resolution_seconds: 2 | 60;
  from: string;
  to: string;
  collection: "on" | "off";
  buckets: (ServerHistoryHourBucket | ServerHistoryDayBucket)[];
  gaps: ServerHistoryGap[];
  warnings: ServerHistoryWarningEdge[];
};

const ajv = new LazyAjv({ strict: false, addFormats: true });
const validHistory = ajv.compile<ServerHistoryReply>(schema);

export const serverHistoryPath = "/api/v1/server/resources/history";
export const serverHistoryPollMs = 2000;
export const serverHistoryAbortMs = 5000;
const maxReplyBytes = 2 << 20;

export type ServerHistoryOutcome =
  | "idle"
  | "ok"
  | "unavailable"
  | "unreadable"
  | "login"
  | "disabled"
  | "role_lost";

export type ServerHistoryState = {
  outcome: ServerHistoryOutcome;
  /** The latest accepted reply for this range; kept through 503 and silence. */
  data?: ServerHistoryReply;
  /** Wall-clock time of the last actual HTTP reply of any handled status. */
  lastContactAt?: number;
};

export const initialServerHistoryState: ServerHistoryState = {
  outcome: "idle",
};

const timeNow = () => Date.now();
const monoNow = () => performance.now();

type Timer = ReturnType<typeof setTimeout>;

export class ServerHistoryPoller {
  private state: ServerHistoryState = initialServerHistoryState;
  private readonly listeners = new Set<() => void>();
  private running = false;
  private visible =
    typeof document === "undefined"
      ? true
      : document.visibilityState === "visible";
  private stopped: "login" | "disabled" | "role_lost" | undefined;
  private interval: ReturnType<typeof setInterval> | undefined;
  private abortController: AbortController | undefined;
  private abortTimer: Timer | undefined;
  private inFlight = false;
  private attemptSeq = 0;
  private currentAttempt = 0;
  private skipUntilMono = 0;
  private readonly fetchImpl: typeof fetch;
  private readonly onLogin?: () => void;

  constructor(
    private readonly range: ServerHistoryRange,
    options: { fetch?: typeof fetch; onLogin?: () => void } = {},
  ) {
    this.fetchImpl = options.fetch ?? ((...args) => fetch(...args));
    this.onLogin = options.onLogin;
  }

  getState = () => this.state;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private publish(next: Partial<ServerHistoryState>) {
    this.state = { ...this.state, ...next };
    for (const listener of this.listeners) listener();
  }

  private resetState(outcome: ServerHistoryOutcome) {
    this.state = { outcome };
    for (const listener of this.listeners) listener();
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.stopped = undefined;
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
    this.interval = setInterval(() => void this.attempt(), serverHistoryPollMs);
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

  private stop(kind: "login" | "disabled" | "role_lost") {
    this.stopped = kind;
    this.clearTimers();
    this.abortInFlight();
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

  private async refusal(response: Response) {
    try {
      const body = await readJSON(response, 4096);
      const code =
        body &&
        typeof body === "object" &&
        "error" in body &&
        body.error &&
        typeof body.error === "object" &&
        "code" in body.error &&
        typeof body.error.code === "string"
          ? body.error.code
          : "";
      return code;
    } catch {
      return "";
    }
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
    }, serverHistoryAbortMs);
    try {
      const response = await this.fetchImpl(
        `${serverHistoryPath}?range=${this.range}`,
        {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
          signal: controller.signal,
        },
      );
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
        const code = await this.refusal(response);
        if (
          controller.signal.aborted ||
          this.currentAttempt !== id ||
          !this.running ||
          this.stopped
        )
          return;
        this.stop(code === "admin_required" ? "role_lost" : "disabled");
        return;
      }
      if (response.status === 429) {
        this.markContact();
        const raw = response.headers.get("Retry-After");
        const seconds = raw && /^\d+$/.test(raw) ? Number(raw) : 2;
        this.skipUntilMono =
          monoNow() + Math.min(60, Math.max(1, seconds)) * 1000;
        this.publish({ outcome: "unavailable" });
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
        if (this.currentAttempt === id && this.running && !this.stopped) {
          if (timedOut) this.publish({ outcome: "unavailable" });
          else if (!controller.signal.aborted) {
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
      if (!validHistory(body) || body.range !== this.range) {
        this.publish({ outcome: "unreadable" });
        return;
      }
      this.publish({ outcome: "ok", data: body });
    } catch {
      // A timed-out or broken request keeps the last history and says it
      // cannot be read now. Lifecycle aborts clear currentAttempt first, so
      // hiding the page or closing the view stays silent.
      if (
        this.currentAttempt === id &&
        this.running &&
        !this.stopped &&
        (timedOut || !controller.signal.aborted)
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
