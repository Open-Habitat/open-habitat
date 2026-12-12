import { describe, expect, it } from "vitest";
import example from "../../../contracts/v1/examples/pi-models-registered-routes.json";
import { presentedRoutes } from "../components/modelRoutes";
import { readModels } from "./PiModels";

const read = (body: unknown) =>
  readModels(
    new Response(JSON.stringify(body), {
      headers: { "content-type": "application/json" },
    }),
  );

describe("registered model routes", () => {
  it("keeps new routes and their models while rendering existing picker links only", async () => {
    const catalog = await read(example);
    expect(catalog.models[0].provider).toBe("zai-coding-cn");
    expect(
      catalog.routes?.find((r) => r.provider === "qwen-token-plan-cn"),
    ).toMatchObject({
      exclusive_group: "qwen-beijing",
      interactive_only: true,
      plan: "team",
    });
    expect(presentedRoutes(catalog.routes).map((r) => r.provider)).toEqual([
      "openai-codex",
    ]);
  });

  it("rejects duplicate or unregistered routes and internal proxy bindings", async () => {
    const route = example.routes[0];
    await expect(
      read({ ...example, routes: [...example.routes, route] }),
    ).rejects.toThrow();
    await expect(read({ ...example, routes: [route] })).rejects.toThrow();
    await expect(
      read({ ...example, routes: [{ ...route, host: "provider.example" }] }),
    ).rejects.toThrow();
  });
});
