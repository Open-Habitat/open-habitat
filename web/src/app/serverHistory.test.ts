import { afterEach, describe, expect, it, vi } from "vitest";
import {
  initialServerHistoryState,
  ServerHistoryPoller,
  type ServerHistoryReply,
} from "./serverHistory";

const hour: ServerHistoryReply = {
  schema_version: 1,
  range: "hour",
  resolution_seconds: 2,
  from: "2026-01-01T12:00:00.000Z",
  to: "2026-01-01T13:00:00.000Z",
  collection: "on",
  buckets: [],
  gaps: [],
  warnings: [],
};

const json = (body: unknown) =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

afterEach(() => {
  vi.useRealTimers();
});

describe("ServerHistoryPoller", () => {
  it("marks a timed-out first read unavailable instead of staying loading", async () => {
    vi.useFakeTimers();
    const poller = new ServerHistoryPoller("hour", {
      fetch: (_input, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () =>
            reject(new DOMException("aborted", "AbortError")),
          );
        }),
    });
    poller.start();
    expect(poller.getState().outcome).toBe("idle");
    await vi.advanceTimersByTimeAsync(5000);
    expect(poller.getState().outcome).toBe("unavailable");
    poller.destroy();
  });

  it("keeps the last history through a timed-out poll and reports unavailable", async () => {
    vi.useFakeTimers();
    let calls = 0;
    const poller = new ServerHistoryPoller("hour", {
      fetch: (_input, init) => {
        calls++;
        if (calls === 1) return Promise.resolve(json(hour));
        return new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () =>
            reject(new DOMException("aborted", "AbortError")),
          );
        });
      },
    });
    poller.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(poller.getState().outcome).toBe("ok");
    expect(poller.getState().data?.range).toBe("hour");
    await vi.advanceTimersByTimeAsync(2000);
    expect(calls).toBe(2);
    await vi.advanceTimersByTimeAsync(5000);
    expect(poller.getState().outcome).toBe("unavailable");
    expect(poller.getState().data?.range).toBe("hour");
    poller.destroy();
  });

  it("does not report a hidden tab's aborted read as unavailable", async () => {
    vi.useFakeTimers();
    let rejectAbort: ((reason: unknown) => void) | undefined;
    const poller = new ServerHistoryPoller("hour", {
      fetch: (_input, init) =>
        new Promise((_resolve, reject) => {
          rejectAbort = reject;
          init?.signal?.addEventListener("abort", () =>
            reject(new DOMException("aborted", "AbortError")),
          );
        }),
    });
    const initial = initialServerHistoryState;
    expect(initial.outcome).toBe("idle");
    poller.start();
    await vi.advanceTimersByTimeAsync(0);
    poller.setVisible(false);
    rejectAbort?.(new DOMException("aborted", "AbortError"));
    await vi.advanceTimersByTimeAsync(5000);
    expect(poller.getState().outcome).toBe("idle");
    poller.destroy();
  });
});
