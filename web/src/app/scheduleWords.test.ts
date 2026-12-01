import { afterEach, describe, expect, it } from "vitest";
import { resetLanguageForTests } from "../i18n";
import { needsYou, type Schedule } from "./schedules";
import { cadenceText, health, runsSummary, wallClock } from "./scheduleWords";

const base: Schedule = {
  id: "sch_0123456789abcdef",
  name: "README-tarkistus",
  workspace_id: "ws_example123",
  prompt: "Tarkista README.",
  every: "weekly",
  on: ["thu", "mon"],
  time: "06:00",
  zone: "Europe/Helsinki",
  cadence_text: "every Monday, Thursday at 06:00 Europe/Helsinki",
  notify: "always",
  state: "active",
  next_run_at: "2026-12-07T04:00:00Z",
  new: false,
  run_count: 0,
  created_by: { agent_id: null, at: "2026-12-01T10:00:00Z", what: "created" },
  runs: [],
};

afterEach(() => resetLanguageForTests());

describe("a schedule in words", () => {
  it("says the cadence in the schedule's own wall-clock time", () => {
    resetLanguageForTests("fi");
    expect(wallClock("06:00")).toBe("6.00");
    expect(cadenceText(base)).toBe("Maanantai, torstai klo 6.00");
    expect(cadenceText({ ...base, on: ["mon"] })).toBe(
      "Joka maanantai klo 6.00",
    );
    expect(cadenceText({ ...base, every: "weekdays", time: "07:30" })).toBe(
      "Arkisin klo 7.30",
    );
    expect(
      cadenceText({ ...base, every: "monthly", day: 1, time: "08:00" }),
    ).toBe("Kuukauden 1. päivä klo 8.00");
    resetLanguageForTests("en-GB");
    expect(cadenceText({ ...base, every: "daily", time: "03:00" })).toBe(
      "Every day at 3:00",
    );
  });

  it("counts what needs the person and names the state", () => {
    expect(needsYou(base)).toBe(false);
    expect(needsYou({ ...base, new: true })).toBe(true);
    const failed = {
      ...base,
      runs: [
        {
          n: 2,
          due_at: "2026-11-30T04:00:00Z",
          state: "failed" as const,
          reason: "turn_error" as const,
        },
        {
          due_at: "2026-11-23T04:00:00Z",
          state: "skipped" as const,
          reason: "missed" as const,
        },
      ],
    };
    expect(needsYou(failed)).toBe(true);
    expect(health(failed)).toBe("failed");
    expect(
      health({
        ...base,
        state: "paused_after_failures",
        paused_by: "failures",
      }),
    ).toBe("pausedFailures");
    resetLanguageForTests("fi");
    expect(runsSummary(failed)).toMatch(
      /^1 ajo · viimeisin ma 30\.11\. epäonnistui$/,
    );
    expect(runsSummary(base)).toMatch(
      /^Ei vielä ajoja; ensimmäinen ma 7\.12\. klo/,
    );
  });
});
