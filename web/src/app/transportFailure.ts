// A read the host never answered (the browser could not reach it) is
// evidence about the connection, not a problem of the view that read. A
// flaky network often leaves the event stream looking open while every read
// fails, so the connection's owner (conversationJournal, through App) is
// told and checks the connection itself; the reading view then says nothing
// of its own about it (one problem, one notice).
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
  try {
    return await fetch(input, init);
  } catch (error) {
    if (!init.signal?.aborted) for (const listener of listeners) listener();
    throw error;
  }
}
