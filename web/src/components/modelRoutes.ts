import type { SettingsRow } from "../app/settingsRoute";
import type { PiProvider } from "./ModelPicker";

/** How a route is paid: a subscription the person signs in with, or an API
 * key billed by use. Settings › Tekoäly and the one-list picker group by it. */
export type RouteGroup = "subscription" | "key";

/** One Pi provider id as the person meets it: its group, its letter mark and
 * the Settings › Tekoäly row where it is connected. The name is the models
 * catalog's `routes` text. The order of this list is the settings order,
 * which the picker repeats so a person recognises what they connected. A
 * provider the host adds later appears in the picker by adding its row here
 * (and its name), not by changing the picker. */
export type ModelRoute = {
  provider: PiProvider;
  group: RouteGroup;
  mark: string;
  tone: 0 | 1 | 2 | 3;
  settingsRow: SettingsRow;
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

/** A model's route; the catalog leaves the provider out for ChatGPT. */
export const routeOf = (provider?: PiProvider): PiProvider =>
  provider ?? "openai-codex";
