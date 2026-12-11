import { describe, expect, it } from "vitest";
import { modelGlyphProvider, modelGlyphSides } from "./modelPresentation";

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
    expect(modelGlyphProvider("x/old")).toBe("unknown");
    expect(modelGlyphProvider(undefined)).toBe("unknown");
  });
});
