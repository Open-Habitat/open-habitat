import { jsonWrite } from "./mutations";

export type LoadRead = "session" | "snapshot" | "onboarding" | "identity_pair";
export type LoadReason =
  | "network"
  | "http"
  | "invalid"
  | "timeout"
  | "identity_mismatch"
  | "catalog_missing"
  | "other";
export class LoadReadError extends Error {
  constructor(
    public read: LoadRead,
    public reason: LoadReason,
    public status = 0,
    cause?: unknown,
  ) {
    super("load read failed", { cause });
  }
}
export async function observeLoadRead<T>(
  read: LoadRead,
  operation: () => Promise<T>,
  status = 0,
): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    if (error instanceof LoadReadError) throw error;
    throw new LoadReadError(
      read,
      error instanceof TypeError ? "network" : "invalid",
      status,
      error,
    );
  }
}
const bounded = (n: number, max: number) =>
  Math.min(max, Math.max(0, Math.round(n)));
interface Episode {
  read: LoadRead;
  reason: LoadReason;
  status: number;
  phase: "landing" | "stale" | "live";
  online: boolean;
  read_duration_ms: number;
  started: number;
  attempts: number;
  missing_conversations: number;
}
/** One volatile, content-free episode. A lost diagnostic is never resent. */
export class LoadDiagnostic {
  private episode?: Episode;
  private reportedAt?: number;
  private reportEvery = 30000;
  attempt() {
    if (this.episode) this.episode.attempts++;
  }
  failed(
    read: LoadRead,
    reason: LoadReason,
    status: number,
    phase: Episode["phase"],
    duration: number,
    csrf?: string,
    catalog?: { missing: number; observations: number },
  ) {
    this.episode ??= {
      read,
      reason,
      status,
      phase,
      online: navigator.onLine,
      read_duration_ms: bounded(duration, 86400000),
      started: performance.now(),
      attempts: 1,
      missing_conversations: 0,
    };
    if (catalog) {
      this.episode.missing_conversations = bounded(catalog.missing, 10000);
      this.episode.attempts = bounded(catalog.observations, 10000);
    }
    // Report while the failure is happening, not only after recovery. Keep
    // retries of the actual read from flooding the log; a lost report is
    // never retried, and the next observation after the interval is new evidence.
    if (
      csrf &&
      (this.reportedAt === undefined ||
        performance.now() - this.reportedAt >= this.reportEvery)
    ) {
      if (this.reportedAt !== undefined)
        this.reportEvery = Math.min(this.reportEvery * 2, 900000);
      this.reportedAt = performance.now();
      this.report(csrf, "ongoing");
    }
  }
  clear() {
    this.episode = undefined;
    this.reportedAt = undefined;
    this.reportEvery = 30000;
  }
  recovered(csrf: string, observations?: number) {
    if (this.episode && observations !== undefined)
      this.episode.attempts = bounded(observations, 10000);
    this.report(csrf, "recovered");
    this.clear();
  }
  private report(csrf: string, outcome: "ongoing" | "recovered") {
    if (!this.episode) return;
    const { started, attempts, ...facts } = this.episode;
    void jsonWrite(
      "client.load_failure",
      "/api/v1/client/load-failure",
      {
        schema_version: 1,
        ...facts,
        outcome,
        attempts: bounded(attempts, 10000),
        episode_duration_ms: bounded(performance.now() - started, 86400000),
      },
      csrf,
      { signal: AbortSignal.timeout(10000) },
    ).catch(() => {});
  }
}
