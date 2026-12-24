import { settingsSection } from "./settingsRoute";

export const sharedRoute = /^\/shared\/(s[a-z2-7]{26})$/;

/** A return page accepted by the gateway; some app routes (such as the
 * new-workspace form) have no meaningful signed-out return. */
export function safeRoute(path: string) {
  return path === "/" ||
    path === "/workspaces" ||
    settingsSection(path) !== undefined ||
    path === "/administration" ||
    path === "/resources" ||
    path === "/shares" ||
    path === "/schedules" ||
    sharedRoute.test(path) ||
    /^\/workspaces\/ws_[A-Za-z0-9_-]{8,80}$/.test(path) ||
    /^\/agents\/pi:[0-9a-fA-F-]{36}$/.test(path)
    ? path
    : "/workspaces";
}
