import registry from "../../../../runtime/core/providerregistry/routes.json";
import { pickerRoutes } from "../../../../web/src/app/modelPickerRoutes";
import type { ServerAIView } from "../../../../web/src/app/serverAI";
import { routePresentation } from "../../../../web/src/components/aiRoutePresentation";
import { providerRoute } from "../../../../web/src/components/ModelField";
import { type ModelChoice, refused } from "../../../../web/src/components/ModelPicker";
import { type ModelFamily, modelCapabilityRank, modelDescription, modelDisplayName, modelFamily, thinkingDisplayName } from "../../../../web/src/components/modelPresentation";
import catalogFile from "./catalog.json";

export type Pair = { model: string; level: string };
export type Use = "everyday" | "hard" | "small";
export type Item = { model: string; use: Use };
export type Row = ModelChoice & { key: string; provider: string; levels: string[]; label: string };
export const LEVELS = ["off", "low", "medium", "high", "xhigh", "max"];
/** What a level does, first as part of a line, then as a sentence. */
export const LEVEL: Record<string, [string, string]> = {
  off: ["vastaa heti", "Vastaa heti, ei mieti ensin."],
  low: ["miettii hetken", "Miettii hetken. Lyhyet ja tutut tehtävät."],
  medium: ["miettii kohtuullisesti", "Miettii kohtuullisesti. Riittää useimpiin töihin."],
  high: ["miettii perusteellisesti", "Miettii perusteellisesti ja vertaa vaihtoehtoja. Hitaampi."],
  xhigh: ["miettii pitkään", "Miettii pitkään. Vaikeat viat ja isot suunnitelmat."],
  max: ["miettii niin kauan kuin tarvitsee", "Miettii niin kauan kuin tarvitsee. Hitain ja kallein."],
};
export const USES: Record<Use, { name: string; about: string; fits: ModelFamily[] }> = {
  everyday: { name: "Arki", about: "Kirjoittaminen, selvittäminen, tavalliset muutokset", fits: ["sonnet", "sol", "terra"] },
  hard: { name: "Vaativa työ", about: "Suunnittelu, vaikea vika, iso muutos", fits: ["opus", "astra", "fable"] },
  small: { name: "Pikkuasiat", about: "Lyhyt kysymys, tiivistelmä, nimen keksiminen", fits: ["luna", "haiku"] },
};
/** Relative to the same provider's others, as the product's descriptions say. */
const FACT: Record<ModelFamily, [number, number]> = { fable: [1, 4], opus: [2, 3], sonnet: [3, 2], haiku: [4, 1], astra: [1, 4], sol: [2, 3], terra: [3, 2], luna: [4, 1] };
const SPEED = ["", "Hidas", "Kohtalainen", "Nopea", "Nopein"];
const COST = ["", "Pienin", "Pieni", "Melko suuri", "Suurin"];
/** Families a new list starts with. Haiku and Fable are one press away. */
const BASIC: ModelFamily[] = ["astra", "sol", "luna", "opus", "sonnet"];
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
    const known = route(key)?.registered;
    return providerRoute(key.split("/")[0]) ?? (known ? routePresentation(known)[0] : key.split("/")[0]);
  };
  const metered = (key: string) => route(key)?.group === "key";
  const isPaused = (key: string) => paused.includes(key.split("/")[0]);
  const chatOnly = (key: string) => !!route(key)?.registered?.interactive_only;
  const basic = all.filter((m) => {
    if (m.older || refused(m)) return false;
    if (metered(m.key) && all.some((o) => o.id === m.id && !metered(o.key))) return false;
    const f = modelFamily(m.id);
    return f ? BASIC.includes(f) : PI_DEFAULT[m.provider] === m.id;
  }).map((m) => m.key);
  return {
    catalog, all, row, routeName, metered, basic, chatOnly,
    sections: routes.map((r) => ({ provider: r.provider, models: all.filter((m) => m.provider === r.provider) })),
    paused: isPaused,
    payer: (key: string) => (metered(key) ? `${routeName(key)}, maksu käytön mukaan` : routeName(key)),
    about: (key: string) => modelDescription(row(key).id) ?? "Open Habitat ei tunne tätä mallia tarkemmin.",
    facts: (key: string) => {
      const f = modelFamily(row(key).id);
      return f ? { speed: FACT[f][0], cost: FACT[f][1], speedWord: SPEED[FACT[f][0]], costWord: COST[FACT[f][1]] } : undefined;
    },
    fits: (key: string, use: Use) => { const f = modelFamily(row(key).id); return f ? USES[use].fits.includes(f) : use === "everyday"; },
    /** Why the model cannot be used now, anywhere. */
    barred: (key: string) => (isPaused(key) ? "Ylläpitäjä on keskeyttänyt" : refused(row(key)) ? "Palveluntarjoaja torjui mallin" : undefined),
    pairName: (p: Pair) => (row(p.model).levels.length > 1 ? `${row(p.model).label} · ${thinkingDisplayName(p.level)}` : row(p.model).label),
  };
}
/** The model's own level closest to the wanted one; the lower wins a tie. */
export const nearest = (m: Row, level: string) =>
  [...m.levels].sort((a, b) => Math.abs(LEVELS.indexOf(a) - LEVELS.indexOf(level)) - Math.abs(LEVELS.indexOf(b) - LEVELS.indexOf(level)))[0] ?? "off";
