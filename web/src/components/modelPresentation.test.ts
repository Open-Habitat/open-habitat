import { expect, it } from "vitest";
import type { ModelChoice } from "./ModelPicker";
import {
  chosenModelName,
  modelCapabilityRank,
  modelDescription,
  modelDisplayName,
} from "./modelPresentation";

it("ranks capabilities independently of input order and keeps unranked entries stable", () => {
  const ids = [
    "claude-opus-5-5",
    "custom-z",
    "claude-haiku-4-5",
    "claude-fable-5-2",
    "custom-a",
    "claude-sonnet-5",
  ];
  const models = ids.map((id) => ({ id, name: id }));
  expect(
    [...models]
      .sort((a, b) => modelCapabilityRank(a) - modelCapabilityRank(b))
      .map((m) => m.id),
  ).toEqual([
    "claude-fable-5-2",
    "claude-opus-5-5",
    "claude-sonnet-5",
    "claude-haiku-4-5",
    "custom-z",
    "custom-a",
  ]);
  expect(models.map((m) => m.id)).toEqual(ids);
});
it("uses the matching provider's metadata rather than guessing from the id", () => {
  const models: ModelChoice[] = [
    { provider: "openai", id: "custom-model", name: "Different provider" },
    {
      provider: "claude-bridge",
      id: "custom-model",
      name: "Claude Fable 5.2 1M",
    },
  ];
  expect(modelDisplayName("claude-bridge/custom-model", models)).toBe(
    "Fable 5.2",
  );
  expect(modelDisplayName("openai/custom-model", models)).toBe(
    "Different provider",
  );
  expect(modelDisplayName("claude-bridge/claude-fable-5-2")).toBe("Fable 5.2");
  // History may outlive the catalog that named its model.
  expect(modelDisplayName("claude-bridge/claude-fable-5-1")).toBe("Fable 5.1");
  expect(modelDisplayName("openai-codex/gpt-6.1-terra")).toBe("GPT-6.1 Terra");
  expect(modelDisplayName("openai-codex/gpt-6-astra")).toBe("GPT-6 Astra");
  // A site may name its multiplayer model by the dated id.
  expect(modelDisplayName("anthropic/claude-haiku-4-5-20251001")).toBe(
    "Haiku 4.5",
  );
  expect(modelDisplayName("anthropic/claude-sonnet-4-20250514")).toBe(
    "Sonnet 4",
  );
  expect(modelDisplayName("custom/unknown-id")).not.toContain("unknown-id");
});
it("gives an OpenAI model the same name with and without its catalog entry", () => {
  // Pi's own names, as its catalogs of OpenAI's routes give them.
  for (const [id, name] of [
    ["gpt-4o", "GPT-4o"],
    ["gpt-4o-2024-08-06", "GPT-4o (2024-08-06)"],
    ["gpt-5.3-codex", "GPT-5.3 Codex"],
    ["gpt-5.4-mini", "GPT-5.4 mini"],
    ["gpt-5.4-nano", "GPT-5.4 nano"],
    ["gpt-5.5", "GPT-5.5"],
    ["gpt-5.5-pro", "GPT-5.5 Pro"],
    ["gpt-6.1-terra", "GPT-6.1 Terra"],
    ["gpt-6.3-astra-healthcare", "GPT-6.3 Astra Healthcare"],
  ]) {
    const listed = [{ provider: "openai", id, name }];
    expect(modelDisplayName(`openai/${id}`, listed)).toBe(name);
    expect(modelDisplayName(`openai/${id}`)).toBe(name);
    // Without a readable catalog the daemon lists a used model by its id.
    expect(
      modelDisplayName(`openai/${id}`, [{ provider: "openai", id, name: id }]),
    ).toBe(name);
  }
  expect(
    modelDisplayName("own/my-model", [
      { provider: "own", id: "my-model", name: "my-model" },
    ]),
  ).toBe("my-model");
});
it("ranks OpenAI families by capability and describes only known families", () => {
  const ids = ["gpt-6-luna", "gpt-6.1-terra", "gpt-6-astra", "gpt-6.1-sol"];
  expect(
    ids
      .map((id) => ({ id, name: id }))
      .sort((a, b) => modelCapabilityRank(a) - modelCapabilityRank(b))
      .map((m) => m.id),
  ).toEqual(["gpt-6-astra", "gpt-6.1-sol", "gpt-6.1-terra", "gpt-6-luna"]);
  expect(modelDescription("claude-bridge/claude-opus-5-5")).toMatch(/\S/);
  expect(modelDescription("gpt-6-luna-preview")).toBe(
    modelDescription("gpt-6-luna"),
  );
  expect(modelDescription("gpt-5.5")).toBeUndefined();
  expect(modelDescription("custom-model")).toBeUndefined();
});

it("names a chosen model, or keeps its bare id when the name is unknown", () => {
  expect(chosenModelName("openai/gpt-6-luna")).toBe("GPT-6 Luna");
  expect(
    chosenModelName("example/vendor/model", [
      { id: "vendor/model", name: "Listed name", provider: "example" },
    ]),
  ).toBe("Listed name");
  expect(chosenModelName("example/unlisted")).toBe("unlisted");
});
