import { afterEach, expect, it } from "vitest";
import { resetLanguageForTests } from "../i18n";
import { providerLimitResetDescription } from "./providerLimitReset";

afterEach(() => resetLanguageForTests());

it.each([
  ["7:00:00 AM", "7.00"],
  ["12:05:59 AM", "0.05"],
  ["12:05:59 PM", "12.05"],
  ["4pm", "16.00"],
  ["23.45.12", "23.45"],
])("localizes the clock %s without assuming a date or zone", (clock, time) => {
  expect(providerLimitResetDescription({ reset_clock: clock })).toBe(
    `Käyttöraja nollautuu klo ${time}. Päivämäärä ja aikavyöhyke eivät ole tiedossa.`,
  );
});

it("retains a supplied zone without converting a clock to browser time", () => {
  expect(
    providerLimitResetDescription({ reset_clock: "12:05 AM (UTC+05:30)" }),
  ).toBe(
    "Käyttöraja nollautuu klo 0.05 (UTC+05:30). Päivämäärä ei ole tiedossa.",
  );
});

it("uses English copy and time notation in an English conversation", () => {
  resetLanguageForTests("en-US");
  expect(providerLimitResetDescription({ reset_clock: "16:30:59" })).toBe(
    "Usage limit resets at 4:30 PM. The date and time zone are unknown.",
  );
  const instant = providerLimitResetDescription({
    resets_at: "2026-12-14T12:15:59Z",
  });
  expect(instant).toMatch(
    /^Usage limit resets: 12\/1[45]\/2026, \d{1,2}:\d{2} [AP]M GMT/,
  );
});

it.each([
  {},
  { resets_at: "invalid" },
  { reset_clock: "unknown" },
  { reset_clock: "13:05 PM" },
])("does not display an unknown or invalid reset (%j)", (limit) =>
  expect(providerLimitResetDescription(limit)).toBeUndefined(),
);
