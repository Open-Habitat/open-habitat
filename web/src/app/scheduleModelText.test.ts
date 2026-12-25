import { afterEach, describe, expect, it } from "vitest";
import { resetLanguageForTests } from "../i18n";
import {
  routeMetered,
  scheduleModelFullName,
  scheduleModelRouteLine,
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
});
