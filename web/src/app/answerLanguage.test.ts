import { describe, expect, it } from "vitest";
import { guessAnswerLanguage } from "./answerLanguage";

const guess = (
  languages: string[],
  timeZone: string | undefined,
  ui: "fi" | "en" | "zh" | "ja" = "fi",
  uiChosen = false,
) => guessAnswerLanguage({ languages, timeZone, ui, uiChosen });

describe("guessAnswerLanguage", () => {
  it("lets the browser pick among the zone's own languages", () => {
    expect(guess(["fi-FI", "en-US"], "Europe/Helsinki")).toBe("fi");
    expect(guess(["en-US", "sv-FI", "fi"], "Europe/Helsinki")).toBe("sv");
    expect(guess(["fi"], "Europe/Stockholm")).toBe("fi");
    expect(guess(["en-GB"], "Europe/Stockholm", "en")).toBe("sv");
  });

  it("takes an English computer in Finland as suomi unless English was chosen here too", () => {
    expect(guess(["en-US"], "Europe/Helsinki", "en", false)).toBe("fi");
    expect(guess(["en-US"], "Europe/Helsinki", "en", true)).toBe("en");
    expect(guess(["en-US"], "Europe/Mariehamn", "en", false)).toBe("sv");
  });

  it("suggests Chinese from the browser, local time zone or interface", () => {
    expect(guess(["zh-Hant"], "Europe/Berlin")).toBe("zh");
    for (const zone of ["Asia/Shanghai", "Asia/Taipei", "Asia/Hong_Kong"]) {
      expect(guess(["en-US"], zone)).toBe("zh");
      expect(guess(["en-US"], zone, "en", true)).toBe("en");
    }
    expect(guess([], undefined, "zh")).toBe("zh");
  });

  it("suggests Japanese from the browser, local time zone or interface", () => {
    expect(guess(["ja-JP", "en"], "Europe/Berlin")).toBe("ja");
    expect(guess(["en-US"], "Asia/Tokyo")).toBe("ja");
    expect(guess(["en-US"], "Asia/Tokyo", "en", true)).toBe("en");
    expect(guess(["en-US"], "Asia/Shanghai", "ja", true)).toBe("ja");
    expect(guess([], undefined, "ja")).toBe("ja");
  });

  it("uses the browser elsewhere and Habitat's language last", () => {
    expect(guess(["de-DE", "sv-SE"], "Europe/Berlin")).toBe("sv");
    expect(guess(["en-US", "fi"], "America/New_York")).toBe("en");
    expect(guess(["de-DE"], "Europe/Berlin", "en")).toBe("en");
    expect(guess([], undefined, "fi")).toBe("fi");
  });
});
