// A failed read is not an answer. Read again quietly, waiting longer between
// attempts so retrying does not add to the load that failed the read, until a
// read answers or the caller's signal aborts with the page or identity.
export const firstReadRetryMs = 1_000;
export const maxReadRetryMs = 30_000;

function wait(signal: AbortSignal, ms: number): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new Error("aborted"));
      return;
    }
    const abort = () => {
      window.clearTimeout(timer);
      reject(new Error("aborted"));
    };
    const timer = window.setTimeout(() => {
      signal.removeEventListener("abort", abort);
      resolve();
    }, ms);
    signal.addEventListener("abort", abort, { once: true });
  });
}

function visible(signal: AbortSignal): Promise<void> {
  if (!document.hidden) return Promise.resolve();
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new Error("aborted"));
      return;
    }
    const abort = () => {
      document.removeEventListener("visibilitychange", change);
      reject(new Error("aborted"));
    };
    const change = () => {
      if (document.hidden) return;
      signal.removeEventListener("abort", abort);
      resolve();
    };
    document.addEventListener("visibilitychange", change);
    signal.addEventListener("abort", abort, { once: true });
  });
}

export async function readUntilAnswered<T>(
  read: (signal: AbortSignal) => Promise<T>,
  signal: AbortSignal,
  onFailure?: (failures: number) => void,
): Promise<T> {
  let delay = firstReadRetryMs;
  let failures = 0;
  for (;;) {
    try {
      return await read(signal);
    } catch (error) {
      if (signal.aborted) throw error;
      onFailure?.(++failures);
      await wait(signal, delay);
      await visible(signal);
      delay = Math.min(delay * 2, maxReadRetryMs);
    }
  }
}
