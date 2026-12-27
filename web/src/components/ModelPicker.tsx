import { routeOf } from "./modelRoutes";

/** The Pi id is supplied by the host rather than compiled into the client. */
export type PiProvider = string;
/** Routes with the existing picker and Settings presentation. */
export type PresentedPiProvider =
  | "openai-codex"
  | "openai"
  | "anthropic"
  | "deepseek"
  | "google"
  | "google-ai-ultra"
  | "claude-bridge";
/** Strips a `provider/` prefix from a qualified model id. */
export const providerPrefix = /^([a-z][a-z0-9-]{0,63})\//;
export type ModelChoice = {
  provider?: PiProvider;
  id: string;
  name: string;
  older?: boolean;
  outcome?: "answered" | "refused";
  observed_at?: string;
  thinking_levels?: string[];
  context_window?: number;
  compaction_reserve_tokens?: number;
};
export function refused(model?: ModelChoice) {
  return (
    model?.outcome === "refused" &&
    !!model.observed_at &&
    Date.now() - Date.parse(model.observed_at) < 7 * 86400000
  );
}
/** Fable and Opus class models do no background work: the whole word of
 * the id or name, as background-model.mjs and the daemon decide it. */
export function backgroundExcluded(model: ModelChoice): boolean {
  return `${model.id} ${model.name}`
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .some((word) => word === "fable" || word === "opus");
}
export type ListPick = { provider: PiProvider; model: string };
export function findListModel(models: readonly ModelChoice[], pick?: ListPick) {
  return models.find(
    (m) => routeOf(m.provider) === pick?.provider && m.id === pick.model,
  );
}
export function canApplyListPick(
  chosen: ModelChoice | undefined,
  ready: (provider: PiProvider) => boolean,
) {
  return !!chosen && !refused(chosen) && ready(routeOf(chosen.provider));
}
