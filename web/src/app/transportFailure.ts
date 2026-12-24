// A read the host never answered (the browser could not reach it) is
// evidence about the connection, not a problem of the view that read. A
// flaky network often leaves the event stream looking open while every read
// fails, so the connection's owner (conversationJournal, through App) is
// told and checks the connection itself; the reading view then says nothing
// of its own about it (one problem, one notice).
export class TransportReadFailure extends Error {}

const listeners = new Set<() => void>();

export function onTransportFailure(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** `fetch` for a read, telling the connection's owner when no answer came.
 * A request the caller aborted is not evidence. */
export async function readFetch(
  input: string,
  init: RequestInit,
): Promise<Response> {
  return readTransport(() => fetch(input, init), init.signal);
}

/** A fetch or body read that did not finish, not a received HTTP or JSON error. */
export async function readTransport<T>(
  read: () => Promise<T>,
  signal?: AbortSignal | null,
): Promise<T> {
  try {
    return await read();
  } catch (error) {
    if (signal?.aborted) throw error;
    for (const listener of listeners) listener();
    throw new TransportReadFailure("read did not receive a complete response", {
      cause: error,
    });
  }
}
