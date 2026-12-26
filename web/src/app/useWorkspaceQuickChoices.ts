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
};

/** Reads the daemon's quick choices once per identity and keeps the last
 * confirmed reply. A failed save keeps the previous list; the caller says so. */
export function useWorkspaceQuickChoices(
  identity: string | undefined,
  csrf: string | undefined,
  enabled: boolean,
  loadOn: string,
) {
  const [state, setState] = useState<QuickChoicesState>({
    loading: false,
    saving: false,
  });
  const identityRef = useRef(identity);
  identityRef.current = identity;
  const generation = useRef(0);

  const reload = useCallback(() => {
    if (!enabled || !identity) return;
    const controller = new AbortController();
    const owner = identity;
    const gen = ++generation.current;
    setState((old) => ({ ...old, loading: true, error: undefined }));
    void loadWorkspaceQuickChoices(controller.signal)
      .then((choices) => {
        if (identityRef.current !== owner || generation.current !== gen) return;
        setState({ choices, loading: false, saving: false });
      })
      .catch(() => {
        if (identityRef.current !== owner || generation.current !== gen) return;
        setState((old) => ({
          ...old,
          loading: false,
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
      setState({ loading: false, saving: false });
      return;
    }
    const controller = new AbortController();
    const gen = ++generation.current;
    setState((old) => ({ ...old, loading: true, error: undefined }));
    void loadWorkspaceQuickChoices(controller.signal)
      .then((choices) => {
        if (generation.current !== gen) return;
        setState({ choices, loading: false, saving: false });
      })
      .catch(() => {
        if (generation.current !== gen) return;
        setState((old) => ({
          ...old,
          loading: false,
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
        setState({ choices: next, loading: false, saving: false });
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

  return { ...state, reload, saveList, answerOffer };
}
