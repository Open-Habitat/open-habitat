import { liveText } from "../i18n";
import { modelsText } from "../text/models";
import type { ModelChoice } from "./ModelPicker";
import { routeOf } from "./modelRoutes";

const txt = liveText(modelsText);

// Product capability order within a provider, not provider response order or
// lexical model ids. OpenAI's order follows the Pi catalog's declared prices
// (Astra above Sol above Terra above Luna), as the families carry no rank.
const familyTier: Record<ModelFamily, number> = {
  fable: 0,
  opus: 1,
  sonnet: 2,
  haiku: 3,
  astra: 0,
  sol: 1,
  terra: 2,
  luna: 3,
};
export type ModelFamily = keyof typeof modelsText.fi.families;

/** The product family a model id names, or undefined for one we do not know:
 * an unknown model gets no description rather than a guess. */
export function modelFamily(id?: string): ModelFamily | undefined {
  const bare = id?.replace(/^[^/]+\//, "") ?? "";
  return (/^claude-(fable|opus|sonnet|haiku)-/.exec(bare)?.[1] ??
    /^gpt-[\d.]+-(astra|sol|terra|luna)(?:-|$)/.exec(bare)?.[1]) as
    | ModelFamily
    | undefined;
}

const routeProviders = {
  "claude-bridge": "anthropic",
  anthropic: "anthropic",
  "openai-codex": "openai",
  openai: "openai",
  google: "google",
  "google-ai-ultra": "google",
  deepseek: "deepseek",
  "kimi-coding": "moonshot",
  moonshotai: "moonshot",
  "moonshotai-cn": "moonshot",
  zai: "zai",
  "zai-coding-cn": "zai",
  minimax: "minimax",
  "minimax-cn": "minimax",
  "qwen-token-plan": "qwen",
  "qwen-token-plan-cn": "qwen",
  "qwen-token-plan-individual": "qwen",
  "qwen-token-plan-individual-cn": "qwen",
  xai: "xai",
} as const;

export type BrandedProvider =
  (typeof routeProviders)[keyof typeof routeProviders];

export function routeGlyphProvider(route: string): BrandedProvider | "unknown" {
  return Object.hasOwn(routeProviders, route)
    ? routeProviders[route as keyof typeof routeProviders]
    : "unknown";
}

/** The route wins over the model's name. Bare ids may outlive their catalog,
 * so keep recognizing the legacy families when no catalog entry remains. */
export function modelGlyphProvider(
  model?: string,
  models: readonly ModelChoice[] = [],
): BrandedProvider | "unknown" {
  const qualified = /^([^/]+)\//.exec(model ?? "")?.[1];
  if (qualified) return routeGlyphProvider(qualified);
  const listed = models.find((m) => m.id === model);
  if (listed) return routeGlyphProvider(routeOf(listed.provider));
  const bare = model ?? "";
  if (/^claude-/.test(bare)) return "anthropic";
  if (/^gpt-/.test(bare)) return "openai";
  if (/^gemini-/.test(bare)) return "google";
  if (/^deepseek-/.test(bare)) return "deepseek";
  return "unknown";
}

/** The number of sides of the tier polygon: the most capable family of its
 * provider is a hexagon, the lightest a triangle. A model whose family the
 * product ranks no tiers for has none (0: a circle), which claims no tier. */
export type GlyphSides = 0 | 3 | 4 | 5 | 6;
export function modelGlyphSides(model?: string): GlyphSides {
  const family = modelFamily(model);
  return family ? ((6 - familyTier[family]) as GlyphSides) : 0;
}

export function modelCapabilityRank(model: ModelChoice) {
  const family = modelFamily(model.id);
  return family ? familyTier[family] : 4;
}

/** What the model is good for compared with the provider's others; the same
 * words wherever a model is shown or chosen. */
export function modelDescription(id?: string) {
  const family = modelFamily(id);
  return family ? txt.families[family] : undefined;
}

function knownModelName(model?: string, models: ModelChoice[] = []) {
  const id = model?.replace(/^[^/]+\//, "");
  const provider = model?.includes("/") ? model.split("/")[0] : undefined;
  const metadata = models.find(
    (m) =>
      m.id === id && (!provider || (m.provider ?? "openai-codex") === provider),
  );
  // A model listed by its bare id has no name of its own there; the id is
  // then shown only if no name can be read from it.
  const listed = metadata?.name.trim() ? metadata.name : undefined;
  if (listed && listed !== id)
    return listed.replace(/^Claude\s+/, "").replace(/\s+1M$/, "");
  // Native history may outlive its catalog. Recognized ids retain readable names.
  // A site names its multiplayer model itself, often by its dated id.
  const claude =
    /^claude-(fable|opus|sonnet|haiku)-(\d+)(?:[.-](\d{1,2}))?(?:-latest|-\d{8})?$/.exec(
      id ?? "",
    );
  if (claude)
    return `${claude[1][0].toUpperCase()}${claude[1].slice(1)} ${claude[2]}${claude[3] ? `.${claude[3]}` : ""}`;
  // Pi's own names for OpenAI's models: "GPT-6.1 Terra", "GPT-5.4 mini",
  // "GPT-4o (2024-08-06)", so a model reads the same before its catalog does.
  const gpt = /^gpt-(\d[\da-z.]*)((?:-[a-z]+)*)(?:-(\d{4}-\d\d-\d\d))?$/.exec(
    id ?? "",
  );
  if (gpt) {
    const words = gpt[2]
      .split("-")
      .filter(Boolean)
      .map((w) =>
        w === "mini" || w === "nano" ? w : `${w[0].toUpperCase()}${w.slice(1)}`,
      );
    return [`GPT-${gpt[1]}`, ...words, ...(gpt[3] ? [`(${gpt[3]})`] : [])].join(
      " ",
    );
  }
  if (id && /^gpt-/i.test(id)) return id.replace(/^gpt-/i, "GPT-");
  return listed;
}

export function modelDisplayName(model?: string, models: ModelChoice[] = []) {
  return knownModelName(model, models) ?? txt.modelUnknown;
}

/** The name of a model that was chosen by its id: one we have no name for
 * keeps its bare id, because the choice itself is known. */
export function chosenModelName(model: string, models: ModelChoice[] = []) {
  return knownModelName(model, models) ?? model.replace(/^[^/]+\//, "");
}

/** In explanatory prose, omit a route whose only name is its identifier. */
export function modelProseName(model: string, models: ModelChoice[] = []) {
  const name = knownModelName(model, models);
  return name === model || name === model.replace(/^[^/]+\//, "")
    ? undefined
    : name;
}

export function thinkingDisplayName(level?: string) {
  return level ? level[0].toUpperCase() + level.slice(1) : txt.unknown;
}
