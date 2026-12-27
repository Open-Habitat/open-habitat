import { describe, expect, it } from "vitest";
import {
  backgroundExcluded,
  canApplyListPick,
  findListModel,
  refused,
} from "./ModelPicker";

describe("model observations", () => {
  it("blocks a recent refusal, but permits an old refusal and an untried future family", () => {
    const recent = {
      id: "recent",
      name: "Recent",
      outcome: "refused" as const,
      observed_at: new Date().toISOString(),
    };
    const old = {
      id: "old",
      name: "Old",
      outcome: "refused" as const,
      observed_at: "2000-01-01T00:00:00Z",
    };
    const future = { id: "future", name: "Future" };
    expect(refused(recent)).toBe(true);
    expect(refused(old)).toBe(false);
    expect(refused(future)).toBe(false);
    const models = [recent, old, future];
    expect(
      findListModel(models, { provider: "openai-codex", model: "old" }),
    ).toBe(old);
    expect(canApplyListPick(old, () => true)).toBe(true);
    expect(canApplyListPick(recent, () => true)).toBe(false);
    expect(
      canApplyListPick(old, (provider) => provider === "claude-bridge"),
    ).toBe(false);
  });

  it("keeps the same model id distinct under another route", () => {
    const subscription = {
      provider: "openai-codex",
      id: "gpt-6-luna",
      name: "Subscription",
    };
    const key = { provider: "openai", id: "gpt-6-luna", name: "Key" };
    expect(
      findListModel([subscription, key], {
        provider: "openai",
        model: "gpt-6-luna",
      }),
    ).toBe(key);
  });

  it("refuses Fable and Opus classes for background work", () => {
    expect(
      backgroundExcluded({ id: "claude-opus-5-5", name: "Opus 5.5" }),
    ).toBe(true);
    expect(backgroundExcluded({ id: "proxy", name: "Fable via proxy" })).toBe(
      true,
    );
    expect(
      backgroundExcluded({ id: "claude-sonnet-5-5", name: "Sonnet 5.5" }),
    ).toBe(false);
  });
});
