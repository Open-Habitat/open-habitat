import { expect, it, vi } from "vitest";
import {
  firstReadRetryMs,
  maxReadRetryMs,
  readUntilAnswered,
} from "./readRetry";

it("backs off a failed read until it answers", async () => {
  vi.useFakeTimers();
  try {
    const read = vi
      .fn<(signal: AbortSignal) => Promise<string>>()
      .mockRejectedValueOnce(new Error("unavailable"))
      .mockRejectedValueOnce(new Error("unavailable"))
      .mockResolvedValue("answer");
    const controller = new AbortController();
    const answer = readUntilAnswered(read, controller.signal);
    await vi.advanceTimersByTimeAsync(0);
    expect(read).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(firstReadRetryMs - 1);
    expect(read).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(read).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(firstReadRetryMs * 2 - 1);
    expect(read).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(1);
    await expect(answer).resolves.toBe("answer");
    expect(read).toHaveBeenCalledTimes(3);
  } finally {
    vi.useRealTimers();
  }
});

it("reports each failure and pauses retries while the page is hidden", async () => {
  vi.useFakeTimers();
  try {
    const original = Object.getOwnPropertyDescriptor(document, "hidden");
    Object.defineProperty(document, "hidden", {
      configurable: true,
      value: true,
    });
    const failures: number[] = [];
    const read = vi
      .fn<(signal: AbortSignal) => Promise<string>>()
      .mockRejectedValueOnce(new Error("unavailable"))
      .mockResolvedValue("answer");
    const controller = new AbortController();
    const answer = readUntilAnswered(read, controller.signal, (n) =>
      failures.push(n),
    );
    await vi.advanceTimersByTimeAsync(0);
    expect(read).toHaveBeenCalledTimes(1);
    expect(failures).toEqual([1]);
    await vi.advanceTimersByTimeAsync(firstReadRetryMs);
    expect(read).toHaveBeenCalledTimes(1);
    Object.defineProperty(document, "hidden", {
      configurable: true,
      value: false,
    });
    document.dispatchEvent(new Event("visibilitychange"));
    await expect(answer).resolves.toBe("answer");
    expect(read).toHaveBeenCalledTimes(2);
    if (original) Object.defineProperty(document, "hidden", original);
    else Reflect.deleteProperty(document, "hidden");
  } finally {
    vi.useRealTimers();
  }
});

it("caps the wait and stops when the page goes", async () => {
  vi.useFakeTimers();
  try {
    const read = vi.fn().mockRejectedValue(new Error("unavailable"));
    const controller = new AbortController();
    const pending = readUntilAnswered(read, controller.signal);
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(maxReadRetryMs * 2);
    const calls = read.mock.calls.length;
    expect(calls).toBeLessThan(10);
    controller.abort();
    await expect(pending).rejects.toThrow("aborted");
    await vi.advanceTimersByTimeAsync(maxReadRetryMs * 4);
    expect(read).toHaveBeenCalledTimes(calls);
  } finally {
    vi.useRealTimers();
  }
});
