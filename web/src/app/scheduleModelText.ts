import { routePresentation } from "../components/aiRoutePresentation";
import { providerRoute } from "../components/ModelField";
import type { ModelChoice, PiProvider } from "../components/ModelPicker";
import { chosenModelName } from "../components/modelPresentation";
import { legacyRoute, type ModelRoute } from "../components/modelRoutes";
import { liveText } from "../i18n";
import { schedulesText } from "../text/schedules";

// How a schedule names its own and fallback model on the page, list row and
// run list. A model billed by use reads the same everywhere and never appears
// by its bare name, because the same model id can come from a subscription or
// an API key.
const scheduleText = liveText(schedulesText);

export function scheduleRouteName(
  provider: string,
  routes: readonly ModelRoute[],
): string {
  const legacyName = providerRoute(provider);
  if (legacyName) return legacyName;
  const route = routes.find((r) => r.provider === provider);
  if (!route) return "";
  return route.registered
    ? routePresentation(route.registered)[0]
    : route.provider;
}

export function routeMetered(
  provider: string,
  routes: readonly ModelRoute[],
): boolean {
  const route =
    routes.find((r) => r.provider === provider) ??
    legacyRoute(provider as PiProvider);
  return route?.group === "key" || route?.registered?.payment === "api_key";
}

export function scheduleModelName(
  pair: string | undefined,
  models: readonly ModelChoice[],
): string {
  return pair ? chosenModelName(pair, [...models]) : scheduleText.defaultModel;
}

/** A model's name, route and billing where the schedule shows it. */
export function scheduleModelFullName(
  pair: string | undefined,
  models: readonly ModelChoice[],
  routes: readonly ModelRoute[],
): string {
  if (!pair) return scheduleText.defaultModel;
  const name = chosenModelName(pair, [...models]);
  const provider = pair.includes("/") ? pair.split("/")[0] : "";
  const route = provider ? scheduleRouteName(provider, routes) : "";
  if (provider && routeMetered(provider, routes))
    return scheduleText.meteredFull(name, route);
  return name;
}

/** The route and billing line beside a model name on the Model/Fallback rows. */
export function scheduleModelRouteLine(
  pair: string | undefined,
  routes: readonly ModelRoute[],
): string {
  if (!pair) return "";
  const provider = pair.includes("/") ? pair.split("/")[0] : "";
  if (!provider) return "";
  const route = scheduleRouteName(provider, routes);
  if (!route) return "";
  return routeMetered(provider, routes)
    ? scheduleText.meteredRoute(route)
    : route;
}

/** The shared subscription name when the fallback uses the schedule's own
 * non-metered route, otherwise empty. */
export function scheduleSamePlan(
  own: string | undefined,
  fallback: string | undefined,
  routes: readonly ModelRoute[],
): string {
  const provider = own?.includes("/") ? own.split("/")[0] : "";
  const fallbackProvider = fallback?.includes("/")
    ? fallback.split("/")[0]
    : "";
  if (!provider || fallbackProvider !== provider) return "";
  if (routeMetered(provider, routes)) return "";
  return scheduleRouteName(provider, routes);
}
