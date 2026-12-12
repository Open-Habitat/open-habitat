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
};

/** How a route is paid: a subscription the person signs in with, or an API
 * key billed by use. Settings › Tekoäly and the one-list picker group by it. */
export type RouteGroup = "subscription" | "key";

/** One Pi provider id as the person meets it: its group, its letter mark and
 * the Settings › Tekoäly row where it is connected. The name is the models
 * catalog's `routes` text. The order of this list is the settings order,
 * which the picker repeats so a person recognises what they connected. A
 * provider the host adds later is exposed on the contract first; this is only
 * the presentation of the existing picker links until they are redesigned. */
export type ModelRoute = {
  provider: PresentedPiProvider;
  group: RouteGroup;
  mark: string;
  tone: 0 | 1 | 2 | 3;
  settingsRow: SettingsRow;
  existingOnly?: boolean;
};

export const modelRoutes: readonly ModelRoute[] = [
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
    existingOnly: true,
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

/** Preserve today's links and marks; the host supplies membership and order. */
export function presentedRoutes(routes?: readonly RegisteredModelRoute[]) {
  if (!routes) return modelRoutes;
  return routes.flatMap((r) => {
    const presentation = modelRoutes.find((p) => p.provider === r.provider);
    if (!presentation) return [];
    const group: RouteGroup = r.payment === "api_key" ? "key" : "subscription";
    return [
      {
        ...presentation,
        group,
        existingOnly:
          presentation.existingOnly || r.existing_only || r.interactive_only,
      },
    ];
  });
}

/** A model's route; the catalog leaves the provider out for ChatGPT. */
export const routeOf = (provider?: PiProvider): PiProvider =>
  provider ?? "openai-codex";
