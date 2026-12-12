import { describe, expect, it } from "vitest";
import example from "../../../contracts/v1/examples/pi-models-registered-routes.json";
import { pickerRoutes } from "./modelPickerRoutes";
import { readModels } from "./PiModels";

const read = (body: unknown) =>
  readModels(
    new Response(JSON.stringify(body), {
      headers: { "content-type": "application/json" },
    }),
  );

describe("registered model routes", () => {
  it("offers interactive-only routes in the model picker but not for helpers", async () => {
    const catalog = await read(example);
    expect(catalog.models[0].provider).toBe("zai-coding-cn");
    expect(
      catalog.routes?.find((r) => r.provider === "qwen-token-plan-cn"),
    ).toMatchObject({
      exclusive_group: "qwen-beijing",
      interactive_only: true,
      plan: "team",
    });
    const server = {
      schema_version: 1,
      region: "global",
      world: "both",
      routes: catalog.routes ?? [],
    } as const;
    expect(pickerRoutes(server).map((r) => r.provider)).toEqual([
      "openai-codex",
      "xai",
      "zai-coding-cn",
      "qwen-token-plan-individual-cn",
      "qwen-token-plan-cn",
    ]);
    expect(pickerRoutes(server, true).map((r) => r.provider)).toEqual([
      "openai-codex",
      "xai",
      "zai-coding-cn",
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
