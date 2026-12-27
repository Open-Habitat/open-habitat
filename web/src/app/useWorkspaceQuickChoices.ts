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
  const [reloadKey, setReloadKey] = useState(0);
  const identityRef = useRef(identity);
  identityRef.current = identity;
  const generation = useRef(0);
  const orderRef = useRef<string[] | undefined>(undefined);
  const acceptNextRef = useRef(false);
  const previousIdentity = useRef<string | undefined>(identity);

  const reload = useCallback(() => {
    orderRef.current = undefined;
    acceptNextRef.current = true;
    setState((old) => ({ ...old, order: undefined }));
    setReloadKey((n) => n + 1);
  }, []);

  // Read when the switch is on, the person changes, the visible workspaces
  // change, or a new conversation asks for a fresh look.
  // biome-ignore lint/correctness/useExhaustiveDependencies: reload on the named triggers.
  useEffect(() => {
    if (!enabled || !identity) {
      orderRef.current = undefined;
      acceptNextRef.current = false;
      setState({ loading: false, saving: false, loaded: false });
      return;
    }
    if (previousIdentity.current !== identity) {
      previousIdentity.current = identity;
      orderRef.current = undefined;
      acceptNextRef.current = false;
    }
    const controller = new AbortController();
    const gen = ++generation.current;
    const owner = identity;
    setState((old) => ({
      ...old,
      server: old.loadedFor === owner ? old.server : undefined,
      order: old.loadedFor === owner ? old.order : undefined,
      loading: true,
      loaded: false,
      error: undefined,
    }));
    void readUntilAnswered(
      (signal) => loadWorkspaceQuickChoices(signal),
      controller.signal,
      () => {
        if (identityRef.current !== owner || generation.current !== gen) return;
        setState((old) => ({
          ...old,
          loading: false,
          loaded: true,
          loadedFor: owner,
        }));
      },
    )
      .then((choices) => {
        if (identityRef.current !== owner || generation.current !== gen) return;
        let nextOrder: string[] | undefined;
        if (choices.list !== null) {
          nextOrder = [...choices.quick];
        } else if (acceptNextRef.current || orderRef.current === undefined) {
          nextOrder = choices.quick.length ? [...choices.quick] : undefined;
        } else {
          nextOrder = orderRef.current;
        }
        orderRef.current = nextOrder;
        acceptNextRef.current = false;
        setState({
          server: choices,
          order: nextOrder,
          loading: false,
          saving: false,
          loaded: true,
          loadedFor: owner,
        });
      })
      .catch(() => {
        // Aborted by unmount, identity or a newer read; failure was reported
        // by onFailure and the retry lives until this controller aborts.
      });
    return () => controller.abort();
  }, [enabled, identity, loadOn, reloadKey]);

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
      const gen = generation.current;
      setState((old) => ({ ...old, saving: true, error: undefined }));
      try {
        const next = await writeWorkspaceQuickChoices(csrf, change);
        if (generation.current !== gen) return true;
        const order = [...next.quick];
        orderRef.current = order;
        acceptNextRef.current = false;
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
        if (generation.current !== gen) return false;
        setState((old) => ({
          ...old,
          saving: false,
          error: "save",
        }));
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
