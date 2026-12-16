import { describe, expect, it } from "vitest";
import registry from "../../../runtime/core/providerregistry/routes.json";
import {
  modelGlyphProvider,
  modelGlyphSides,
  routeGlyphProvider,
} from "./modelPresentation";

describe("model glyph facts", () => {
  it("ranks tiers inside a provider, hexagon the most capable", () => {
    const sides = (id: string) => modelGlyphSides(id);
    expect(sides("claude-bridge/claude-fable-5-2")).toBe(6);
    expect(sides("claude-opus-5-5")).toBe(5);
    expect(sides("claude-sonnet-5-5")).toBe(4);
    expect(sides("claude-haiku-4-5")).toBe(3);
    expect(sides("openai-codex/gpt-6-astra")).toBe(6);
    expect(sides("gpt-6-luna")).toBe(3);
  });
  it("gives a model the product ranks no tiers for a circle", () => {
    expect(modelGlyphSides("google-ai-ultra/gemini-3-pro")).toBe(0);
    expect(modelGlyphSides(undefined)).toBe(0);
  });
  it("takes the provider from the route, the catalog, then the id", () => {
    expect(modelGlyphProvider("claude-bridge/claude-opus-5-5")).toBe(
      "anthropic",
    );
    expect(modelGlyphProvider("openai/gpt-6-sol")).toBe("openai");
    // A bare id that the catalog lists under a route takes that route.
    expect(
      modelGlyphProvider("foo-1", [
        { id: "foo-1", name: "Foo", provider: "deepseek" },
      ]),
    ).toBe("deepseek");
    expect(modelGlyphProvider("gpt-6-sol")).toBe("openai");
    expect(modelGlyphProvider("gemini-3-pro")).toBe("google");
    expect(modelGlyphProvider("x/gpt-6-sol")).toBe("unknown");
    expect(modelGlyphProvider("constructor/old")).toBe("unknown");
    expect(modelGlyphProvider(undefined)).toBe("unknown");
  });
  it("maps regional and plan variants to each of the nine brands", () => {
    const providers = {
      anthropic: ["anthropic", "claude-bridge"],
      openai: ["openai", "openai-codex"],
      google: ["google", "google-ai-ultra"],
      deepseek: ["deepseek"],
      moonshot: ["kimi-coding", "moonshotai", "moonshotai-cn"],
      zai: ["zai", "zai-coding-cn"],
      minimax: ["minimax", "minimax-cn"],
      qwen: [
        "qwen-token-plan",
        "qwen-token-plan-cn",
        "qwen-token-plan-individual",
        "qwen-token-plan-individual-cn",
      ],
      xai: ["xai"],
    };
    expect(Object.values(providers).flat().sort()).toEqual(
      registry.map(({ provider }) => provider).sort(),
    );
    for (const [brand, routes] of Object.entries(providers)) {
      for (const route of routes) {
        expect(routeGlyphProvider(route)).toBe(brand);
        expect(modelGlyphProvider(`${route}/synthetic`)).toBe(brand);
      }
    }
  });
});
