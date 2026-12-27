import { useCallback, useEffect, useRef, useState } from "react";
import { readUntilAnswered } from "./readRetry";
import {
  loadWorkspaceQuickChoices,
  type WorkspaceQuickChoices,
  type WorkspaceQuickChoicesChange,
  writeWorkspaceQuickChoices,
} from "./workspaceQuickChoices";
import { withLockedOrder } from "./workspaceQuickChoicesState";

export type QuickChoicesState = {
  choices?: WorkspaceQuickChoices;
  loading: boolean;
  saving: boolean;
  error?: string;
  loaded: boolean;
};

type State = {
  server?: WorkspaceQuickChoices;
  order?: string[];
  loading: boolean;
  saving: boolean;
  error?: string;
  loaded: boolean;
  loadedFor?: string;
};

/** Reads the daemon's quick choices once per identity and keeps the last
 * confirmed reply. A failed read retries quietly and the page keeps its
 * opening button order; a failed save keeps the previous list and says so. */
export function useWorkspaceQuickChoices(
  identity: string | undefined,
  csrf: string | undefined,
  enabled: boolean,
  loadOn: string,
  guess?: WorkspaceQuickChoices,
) {
  const [state, setState] = useState<State>({
    loading: false,
    saving: false,
    loaded: false,
  });
  const [readKey, setReadKey] = useState(0);
  const identityRef = useRef(identity);
  identityRef.current = identity;
  const generation = useRef(0);
  const writeSeq = useRef(0);
  const writing = useRef(false);
  const orderRef = useRef<string[] | undefined>(undefined);
  const previousIdentity = useRef<string | undefined>(identity);
  const readAbortRef = useRef<AbortController | undefined>(undefined);
  const serverRef = useRef<WorkspaceQuickChoices | undefined>(undefined);
  serverRef.current = state.server;
  const guessRef = useRef<WorkspaceQuickChoices | undefined>(undefined);
  guessRef.current = guess;

  const reload = useCallback(() => {
    // Opening a new conversation adopts the best answer already available and
    // locks it; a later read is kept for the next opening.
    const base = serverRef.current ?? guessRef.current;
    let next: string[] | undefined;
    if (base) {
      next =
        base.list !== null || base.quick.length ? [...base.quick] : undefined;
    }
    orderRef.current = next;
    setState((old) => ({ ...old, order: next }));
    setReadKey((n) => n + 1);
  }, []);

  // Read when the switch is on, the person changes, the visible workspaces
  // change, or a new conversation asks for a fresh look.
  // biome-ignore lint/correctness/useExhaustiveDependencies: reload on the named triggers.
  useEffect(() => {
    if (!enabled || !identity) {
      orderRef.current = undefined;
      readAbortRef.current = undefined;
      writing.current = false;
      setState({ loading: false, saving: false, loaded: false });
      return;
    }
    if (previousIdentity.current !== identity) {
      previousIdentity.current = identity;
      orderRef.current = undefined;
    }
    const controller = new AbortController();
    readAbortRef.current = controller;
    const gen = ++generation.current;
    const owner = identity;
    const seqAtStart = writeSeq.current;
    setState((old) => ({
      ...old,
      server: old.loadedFor === owner ? old.server : undefined,
      order: old.loadedFor === owner ? old.order : undefined,
      loading: true,
      loaded: false,
      error: old.loadedFor === owner ? old.error : undefined,
    }));
    void readUntilAnswered(
      (signal) => loadWorkspaceQuickChoices(signal),
      controller.signal,
      () => {
        if (
          identityRef.current !== owner ||
          generation.current !== gen ||
          writing.current ||
          writeSeq.current !== seqAtStart
        )
          return;
        setState((old) => ({
          ...old,
          loading: false,
          loaded: true,
          loadedFor: owner,
        }));
      },
    )
      .then((choices) => {
        if (
          identityRef.current !== owner ||
          generation.current !== gen ||
          writing.current ||
          writeSeq.current !== seqAtStart
        )
          return;
        let nextOrder: string[] | undefined;
        if (choices.list !== null) {
          nextOrder = [...choices.quick];
        } else if (orderRef.current === undefined) {
          nextOrder = choices.quick.length ? [...choices.quick] : undefined;
        } else {
          nextOrder = orderRef.current;
        }
        orderRef.current = nextOrder;
        setState((old) => ({
          server: choices,
          order: nextOrder,
          loading: false,
          saving: old.saving,
          loaded: true,
          loadedFor: owner,
          error: old.loadedFor === owner ? old.error : undefined,
        }));
      })
      .catch(() => {
        // Aborted by unmount, identity, a newer read or a write; failure was
        // reported by onFailure and the retry lives until this aborts.
      });
    return () => {
      controller.abort();
      if (readAbortRef.current === controller) readAbortRef.current = undefined;
    };
  }, [enabled, identity, loadOn, readKey]);

  // Lock the first non-empty buttons the page shows, including the browser's
  // own guess, so a later read cannot move them under the pointer.
  useEffect(() => {
    if (!enabled || !identity || state.order !== undefined) return;
    const base = state.server ?? guess;
    if (!base || base.list !== null || base.quick.length === 0) return;
    const next = [...base.quick];
    orderRef.current = next;
    setState((old) =>
      old.order === undefined ? { ...old, order: next } : old,
    );
  }, [enabled, identity, state.server, state.order, guess]);

  const write = useCallback(
    async (change: WorkspaceQuickChoicesChange): Promise<boolean> => {
      if (!enabled || !identity || !csrf) return false;
      const id = ++writeSeq.current;
      writing.current = true;
      readAbortRef.current?.abort();
      readAbortRef.current = undefined;
      setState((old) => ({ ...old, saving: true, error: undefined }));
      try {
        const next = await writeWorkspaceQuickChoices(csrf, change);
        if (writeSeq.current !== id) return true;
        writing.current = false;
        writeSeq.current++;
        const order = [...next.quick];
        orderRef.current = order;
        setState({
          server: next,
          order,
          loading: false,
          saving: false,
          loaded: true,
          loadedFor: identity,
        });
        return true;
      } catch {
        if (writeSeq.current !== id) return false;
        writing.current = false;
        writeSeq.current++;
        setState((old) => ({
          ...old,
          saving: false,
          error: "save",
        }));
        // A read that was aborted for the save starts again quietly.
        setReadKey((n) => n + 1);
        return false;
      }
    },
    [enabled, identity, csrf],
  );

  const saveList = useCallback(
    (list: string[] | null) => write({ list }),
    [write],
  );
  const answerOffer = useCallback(
    (workspaceId: string, answer: "add" | "no") =>
      write({ offer: { workspace_id: workspaceId, answer } }),
    [write],
  );

  const base = state.server ?? guess;
  const choices = withLockedOrder(base, state.order);
  return {
    choices,
    loading: state.loading,
    saving: state.saving,
    error: state.error,
    loaded: !!identity && state.loaded && state.loadedFor === identity,
    reload,
    saveList,
    answerOffer,
  };
}
