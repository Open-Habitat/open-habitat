import { afterEach, describe, expect, it } from "vitest";
import { resetLanguageForTests } from "../i18n";
import {
  routeMetered,
  scheduleModelFullName,
  scheduleModelRouteLine,
  scheduleSamePlan,
} from "./scheduleModelText";

afterEach(() => resetLanguageForTests());

describe("schedule model names", () => {
  it("keeps a metered model's route and billing without the server route read", () => {
    resetLanguageForTests("fi");
    expect(routeMetered("anthropic", [])).toBe(true);
    expect(routeMetered("openai-codex", [])).toBe(false);
    const models = [
      {
        provider: "anthropic" as const,
        id: "claude-sonnet-5-5",
        name: "Claude Sonnet 5.5",
      },
    ];
    expect(
      scheduleModelFullName("anthropic/claude-sonnet-5-5", models, []),
    ).toBe("Sonnet 5.5, Anthropic API, maksu käytön mukaan");
    expect(scheduleModelRouteLine("anthropic/claude-sonnet-5-5", [])).toBe(
      "Anthropic API · maksu käytön mukaan",
    );
    resetLanguageForTests("en-GB");
    expect(
      scheduleModelFullName("anthropic/claude-sonnet-5-5", models, []),
    ).toBe("Sonnet 5.5, Anthropic API, pay per use");
  });

  it("names the shared non-metered route only when own and fallback share it", () => {
    resetLanguageForTests("fi");
    expect(
      scheduleSamePlan(
        "openai-codex/gpt-6-astra",
        "openai-codex/gpt-6-luna",
        [],
      ),
    ).toBe("ChatGPT-tilaus");
    expect(
      scheduleSamePlan(
        "openai-codex/gpt-6-astra",
        "anthropic/claude-sonnet-5-5",
        [],
      ),
    ).toBe("");
    expect(
      scheduleSamePlan(
        "anthropic/claude-sonnet-5-5",
        "anthropic/claude-opus-5-5",
        [],
      ),
    ).toBe("");
    expect(scheduleSamePlan(undefined, "openai-codex/gpt-6-luna", [])).toBe("");
  });
});
