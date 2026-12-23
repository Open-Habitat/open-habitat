import { matchRoutes } from "react-router";
import { expect, it } from "vitest";
import addresses from "../../../internal/uiroutes/testdata/addresses.json";
import { appRoutes, standalonePage } from "./pageRoutes";

// internal/gateway/page_routes_test.go reads the same addresses against the
// gateway: what opens here is what survives a reload there.
it("the browser opens exactly the addresses the gateway answers", () => {
  const routes = appRoutes(null, null);
  const opens = (path: string) =>
    (matchRoutes(routes, path) ? "app" : undefined) ??
    (standalonePage(path) ? "standalone" : "neither");
  for (const [kind, paths] of Object.entries(addresses))
    for (const path of paths) expect(opens(path), path).toBe(kind);
});
