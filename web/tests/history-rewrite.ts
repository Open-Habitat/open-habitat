import type { Route } from "@playwright/test";

// A projection installed or changed by a test is not part of the native
// revision. Fetch the page even if the caller already holds that revision:
// a 304 has no body to rewrite and would keep the caller's old projection.
export function fetchHistoryForRewrite(route: Route) {
  const url = new URL(route.request().url());
  url.searchParams.delete("if_revision");
  return route.fetch({ url: url.toString() });
}
