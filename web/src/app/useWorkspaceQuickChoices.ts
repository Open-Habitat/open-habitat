import { useCallback, useEffect, useRef, useState } from "react";
import {
  loadWorkspaceQuickChoices,
  type WorkspaceQuickChoices,
  type WorkspaceQuickChoicesChange,
  writeWorkspaceQuickChoices,
} from "./workspaceQuickChoices";

export type QuickChoicesState = {
  choices?: WorkspaceQuickChoices;
  loading: boolean;
  saving: boolean;
  error?: string;
  loaded: boolean;
};

type State = QuickChoicesState & { loadedFor?: string };

/** Reads the daemon's quick choices once per identity and keeps the last
 * confirmed reply. A failed save keeps the previous list; the caller says so. */
export function useWorkspaceQuickChoices(
  identity: string | undefined,
  csrf: string | undefined,
  enabled: boolean,
  loadOn: string,
) {
  const [state, setState] = useState<State>({
    loading: false,
    saving: false,
    loaded: false,
  });
  const identityRef = useRef(identity);
  identityRef.current = identity;
  const generation = useRef(0);

  const reload = useCallback(() => {
    if (!enabled || !identity) return;
    const controller = new AbortController();
    const owner = identity;
    const gen = ++generation.current;
    setState((old) => ({
      ...old,
      loading: true,
      loaded: false,
      error: undefined,
    }));
    void loadWorkspaceQuickChoices(controller.signal)
      .then((choices) => {
        if (identityRef.current !== owner || generation.current !== gen) return;
        setState({
          choices,
          loading: false,
          saving: false,
          loaded: true,
          loadedFor: owner,
        });
      })
      .catch(() => {
        if (identityRef.current !== owner || generation.current !== gen) return;
        setState((old) => ({
          ...old,
          loading: false,
          loaded: true,
          loadedFor: owner,
          error: old.error ?? "load",
        }));
      });
    return () => controller.abort();
  }, [enabled, identity]);

  // Read when the switch is on, the person changes, or the visible
  // workspaces change enough that the daemon would answer differently.
  // biome-ignore lint/correctness/useExhaustiveDependencies: reload when the visible workspaces change.
  useEffect(() => {
    if (!enabled || !identity) {
      setState({ loading: false, saving: false, loaded: false });
      return;
    }
    const controller = new AbortController();
    const gen = ++generation.current;
    const owner = identity;
    setState((old) => ({
      ...old,
      loading: true,
      loaded: false,
      error: undefined,
    }));
    void loadWorkspaceQuickChoices(controller.signal)
      .then((choices) => {
        if (generation.current !== gen) return;
        setState({
          choices,
          loading: false,
          saving: false,
          loaded: true,
          loadedFor: owner,
        });
      })
      .catch(() => {
        if (generation.current !== gen) return;
        setState((old) => ({
          ...old,
          loading: false,
          loaded: true,
          loadedFor: owner,
          error: old.error ?? "load",
        }));
      });
    return () => controller.abort();
  }, [enabled, identity, loadOn]);

  const write = useCallback(
    async (change: WorkspaceQuickChoicesChange): Promise<boolean> => {
      if (!enabled || !identity || !csrf) return false;
      const gen = generation.current;
      setState((old) => ({ ...old, saving: true, error: undefined }));
      try {
        const next = await writeWorkspaceQuickChoices(csrf, change);
        if (generation.current !== gen) return true;
        setState({
          choices: next,
          loading: false,
          saving: false,
          loaded: true,
          loadedFor: identity,
        });
        return true;
      } catch (error) {
        if (generation.current !== gen) return false;
        const login = (error as Error).message === "identity_lost";
        setState((old) => ({
          ...old,
          saving: false,
          error: login ? "login" : "save",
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

  const { loadedFor, ...rest } = state;
  return {
    ...rest,
    loaded: !!identity && rest.loaded && loadedFor === identity,
    reload,
    saveList,
    answerOffer,
  };
}
