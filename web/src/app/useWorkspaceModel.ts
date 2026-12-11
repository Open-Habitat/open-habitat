import { useEffect } from "react";
import type { ModelChoice } from "../components/ModelPicker";
import { useSessionPreferences } from "./accountPreferences";
import { usePiModels } from "./PiModels";

/** The model a new conversation in this workspace starts with, as the header
 * shows it in two places (the Malli tile and the New conversation button):
 * the workspace's own choice, or the person's default. `model` is qualified
 * (`provider/id`) when the provider is known, so the glyph can draw it. */
export function useWorkspaceModel(workspace: string, identity?: string) {
  const prefs = useSessionPreferences();
  const choice = prefs.workspaceModels[workspace];
  const { data, refresh } = usePiModels();
  useEffect(() => {
    if (!data && identity) refresh();
  }, [data, identity, refresh]);
  const provider = choice ? choice.provider : data?.default_provider;
  const id = choice?.model ?? data?.default_model ?? undefined;
  return {
    prefs,
    choice,
    data,
    own: !!choice,
    model: id ? (provider ? `${provider}/${id}` : id) : undefined,
    thinking: choice ? choice.thinking : data?.default_thinking,
    models: data?.models as ModelChoice[] | undefined,
  };
}
