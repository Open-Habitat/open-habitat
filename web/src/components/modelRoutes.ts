import type { SettingsRow } from "../app/settingsRoute";
import type { PiProvider, PresentedPiProvider } from "./ModelPicker";

/** A host route, independently of whether it has a legacy presentation. */
export type RegisteredModelRoute = {
  provider: PiProvider;
  service: string;
  payment: "subscription" | "subscription_key" | "api_key";
  region: "world" | "mainland-china" | "singapore" | "beijing";
  plan?: "personal" | "team";
  key_shape?: string;
  interactive_only?: boolean;
  us_service?: boolean;
  existing_only?: boolean;
  exclusive_group?: string;
  exclusive_reason?: string;
  /** Why a site rule pauses the route; own_key spares the site's own key. */
  rule_off?: "provider" | "own_key" | "unavailable";
};

/** How a route is paid: a subscription the person signs in with, or an API
 * key billed by use. Settings › Tekoäly and the one-list picker group by it. */
export type RouteGroup = "subscription" | "key";

/** A registry route as shown in the picker. Marks and Settings links are
 * presentation; the registry owns membership, payment and region. */
export type ModelRoute = {
  provider: PiProvider;
  group: RouteGroup;
  registered?: RegisteredModelRoute;
  unavailable?: boolean;
  mark: string;
  tone: 0 | 1 | 2 | 3;
  settingsRow?: SettingsRow;
  existingOnly?: boolean;
};

type LegacyRoute = ModelRoute & { provider: PresentedPiProvider };

// Story fixtures and the names/links kept for established Settings rows.
export const modelRoutes: readonly LegacyRoute[] = [
  {
    provider: "openai-codex",
    group: "subscription",
    mark: "Ch",
    tone: 1,
    settingsRow: "chatgpt",
  },
  {
    provider: "claude-bridge",
    group: "subscription",
    mark: "Cl",
    tone: 2,
    settingsRow: "claude",
  },
  {
    provider: "google-ai-ultra",
    group: "subscription",
    mark: "Gu",
    tone: 3,
    settingsRow: "google-ai",
  },
  {
    provider: "openai",
    group: "key",
    mark: "OA",
    tone: 1,
    settingsRow: "api-keys",
  },
  {
    provider: "anthropic",
    group: "key",
    mark: "An",
    tone: 2,
    settingsRow: "api-keys",
  },
  {
    provider: "deepseek",
    group: "key",
    mark: "DS",
    tone: 3,
    settingsRow: "api-keys",
  },
  {
    provider: "google",
    group: "key",
    mark: "G",
    tone: 1,
    settingsRow: "api-keys",
  },
];

export const routeGroups: readonly RouteGroup[] = ["subscription", "key"];

/** Localized legacy names apply only to these known provider IDs. */
export const legacyRoute = (provider: PiProvider) =>
  modelRoutes.find((r) => r.provider === provider);

/** A model's route; the catalog leaves the provider out for ChatGPT. */
export const routeOf = (provider?: PiProvider): PiProvider =>
  provider ?? "openai-codex";
