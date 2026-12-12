import type {
  RegisteredModelRoute,
  RouteGroup,
} from "../components/modelRoutes";
import { preferredRegion, type ServerAISettings } from "./serverAI";

export const groupOf = (route: RegisteredModelRoute): RouteGroup =>
  route.payment === "api_key" ? "key" : "subscription";

export function placement(
  server: ServerAISettings,
  route: RegisteredModelRoute,
) {
  if (server.region === "mainland_china" && route.us_service)
    return "unavailable";
  if (
    server.world === "both" ||
    !!route.us_service === (server.world === "west")
  )
    return "here";
  return "other";
}

export function connectionPriority(
  server: ServerAISettings,
  route: RegisteredModelRoute,
) {
  const where = placement(server, route);
  if (where === "unavailable") return 2;
  if (where === "other" || (server.world === "both" && !route.us_service))
    return 1;
  return 0;
}

export const canOffer = (route: RegisteredModelRoute) => !route.existing_only;

export function regionFirst(
  server: ServerAISettings,
  choices: RegisteredModelRoute[],
) {
  const preferred = preferredRegion(server);
  return (
    choices.find((r) => r.region === preferred) ??
    choices.find(
      (r) => r.region === (preferred === "world" ? "singapore" : "beijing"),
    ) ??
    choices[0]
  );
}

export function conflictingPlan(
  route: RegisteredModelRoute,
  connected: RegisteredModelRoute[],
) {
  return (
    !!route.exclusive_group &&
    connected.some(
      (r) =>
        r.provider !== route.provider &&
        r.exclusive_group === route.exclusive_group,
    )
  );
}
