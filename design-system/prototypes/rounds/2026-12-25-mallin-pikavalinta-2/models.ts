import registry from "../../../../runtime/core/providerregistry/routes.json";
import { pickerRoutes } from "../../../../web/src/app/modelPickerRoutes";
import type { ServerAIView } from "../../../../web/src/app/serverAI";
import { routePresentation } from "../../../../web/src/components/aiRoutePresentation";
import { providerRoute } from "../../../../web/src/components/ModelField";
import { type ModelChoice, refused } from "../../../../web/src/components/ModelPicker";
import { type ModelFamily, modelCapabilityRank, modelDisplayName, modelFamily, thinkingDisplayName } from "../../../../web/src/components/modelPresentation";
import catalogFile from "./catalog.json";

export type Pair = { model: string; level: string };
/** basic: the product's, follows versions; own: added by hand, exact;
 * pin, recent, seed: direction 3's pairs. */
export type Entry = Pair & { group: "basic" | "own" | "pin" | "recent" | "seed"; when?: string };
export type Row = ModelChoice & { key: string; provider: string; levels: string[]; label: string };
export const LEVELS = ["off", "low", "medium", "high", "xhigh", "max"];

/** The rule for a basic model: one strong, one ordinary and one light family
 * of a service. A service without known families gives Pi's own default. */
const ROLE: Partial<Record<ModelFamily, string>> = { opus: "Vahva", sonnet: "Yleismalli", haiku: "Nopea", astra: "Vahva", sol: "Yleismalli", luna: "Nopea" };
const PI_DEFAULT: Record<string, string> = { "kimi-coding": "k3" };

export type Db = ReturnType<typeof makeDb>;
export function makeDb({ providers, later, paused = [] }: { providers: string[]; later?: boolean; paused?: string[] }) {
  // A refusal counts for a week, so the sample's one is always from today.
  let catalog = (catalogFile as ModelChoice[]).filter((m) => providers.includes(m.provider!)).map((m) => (m.outcome ? { ...m, observed_at: new Date().toISOString() } : m));
  if (later)
    catalog = catalog.flatMap((m) => (m.id === "claude-opus-5-5" ? [{ ...m, id: "claude-opus-5-6", name: "Claude Opus 5.6" }, { ...m, older: true }] : [m]));
  const routes = pickerRoutes({ schema_version: 1, region: "global", world: "both", routes: (registry as ServerAIView["routes"]).filter((r) => providers.includes(r.provider)) } as ServerAIView);
  const all: Row[] = routes.flatMap((r) =>
    catalog.filter((m) => m.provider === r.provider)
      .sort((a, b) => Number(!!a.older) - Number(!!b.older) || modelCapabilityRank(a) - modelCapabilityRank(b))
      .map((m) => ({ ...m, provider: r.provider, key: `${r.provider}/${m.id}`, levels: m.thinking_levels ?? [], label: modelDisplayName(`${r.provider}/${m.id}`, catalog) })),
  );
  const row = (key: string) => all.find((m) => m.key === key)!;
  const route = (key: string) => routes.find((r) => r.provider === key.split("/")[0]);
  const routeName = (key: string) => {
    const provider = key.split("/")[0];
    const known = route(key)?.registered;
    return providerRoute(provider) ?? (known ? routePresentation(known)[0] : provider);
  };
  const metered = (key: string) => route(key)?.group === "key";
  const role = (key: string) => { const f = modelFamily(row(key).id); return f && ROLE[f]; };
  const basic = all.filter((m) => {
    if (m.older || refused(m)) return false;
    // The same model from a subscription already covers the paid key.
    if (metered(m.key) && all.some((o) => o.id === m.id && !metered(o.key))) return false;
    return modelFamily(m.id) ? !!role(m.key) : PI_DEFAULT[m.provider] === m.id;
  }).map((m) => m.key);
  return {
    catalog, all, row, routeName, metered, role, basic,
    sections: routes.map((r) => ({ provider: r.provider, models: all.filter((m) => m.provider === r.provider) })),
    paused: (key: string) => paused.includes(key.split("/")[0]),
    chatOnly: (key: string) => !!route(key)?.registered?.interactive_only,
    routeLine: (key: string) => (metered(key) ? `${routeName(key)} · maksu käytön mukaan` : routeName(key)),
    pairName: (p: Pair) => (row(p.model).levels.length > 1 ? `${row(p.model).label} · ${thinkingDisplayName(p.level)}` : row(p.model).label),
    // An older version keeps its family's place, so a release moves no row.
    order: (key: string) => routes.findIndex((r) => r.provider === row(key).provider) * 1000 + modelCapabilityRank(row(key)) * 100 + all.findIndex((m) => m.key === key),
  };
}
/** The model's own level closest to the wanted one; the lower wins a tie. */
export const nearest = (m: Row, level: string) =>
  [...m.levels].sort((a, b) => Math.abs(LEVELS.indexOf(a) - LEVELS.indexOf(level)) - Math.abs(LEVELS.indexOf(b) - LEVELS.indexOf(level)))[0] ?? "off";
export const samePair = (a?: Pair, b?: Pair) => a?.model === b?.model && a?.level === b?.level;
