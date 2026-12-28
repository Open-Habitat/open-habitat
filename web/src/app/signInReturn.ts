import { settingsSection } from "./settingsRoute";

export const sharedRoute = /^\/shared\/(s[a-z2-7]{26})$/;

/** A return page accepted by the gateway; some app routes (such as the
 * new-workspace form) have no meaningful signed-out return. */
export function safeRoute(path: string) {
  return path === "/" ||
    path === "/workspaces" ||
    settingsSection(path) !== undefined ||
    path === "/administration" ||
    path === "/server" ||
    path === "/resources" ||
    path === "/shares" ||
    path === "/schedules" ||
    sharedRoute.test(path) ||
    /^\/workspaces\/ws_[A-Za-z0-9_-]{8,80}$/.test(path) ||
    /^\/agents\/pi:[0-9a-fA-F-]{36}$/.test(path)
    ? path
    : "/workspaces";
}

/** The address of one received share, which a sign-in returns to whole. The
 * gateway accepts this one query and no other (uiReturn in auth.go). */
export function receivedShareRoute({
  pathname,
  search,
}: {
  pathname: string;
  search: string;
}): string | undefined {
  const id = new URLSearchParams(search).get("received") ?? "";
  return pathname === "/shares" && /^a[a-z2-7]{26}$/.test(id)
    ? `/shares?received=${id}`
    : undefined;
}

/** Where a sign-in started at this address returns to. */
export const signInReturn = (at: { pathname: string; search: string }) =>
  receivedShareRoute(at) ?? safeRoute(at.pathname);
