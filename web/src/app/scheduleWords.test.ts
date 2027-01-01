import { afterEach, describe, expect, it, vi } from "vitest";
import { loadLanguage, resetLanguageForTests } from "../i18n";
import {
  failedRunNeedingAttention,
  needsYou,
  type Schedule,
  type ScheduleRun,
} from "./schedules";
import {
  cadenceText,
  failureTimeline,
  failureTitle,
  fallbackBothModelsFailed,
  fallbackCause,
  fallbackFailureCause,
  health,
  inlineCause,
  runsSummary,
  shortDay,
  wallClock,
} from "./scheduleWords";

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

afterEach(() => {
  vi.useRealTimers();
  resetLanguageForTests();
});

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
    vi.setSystemTime(new Date(2026, 11, 6, 12));
    expect(runsSummary(failed)).toMatch(
      /^1 ajo · viimeisin ma 30\.11\. epäonnistui$/,
    );
  });

  it("includes the previous run's year even while a new run is running", () => {
    vi.setSystemTime(new Date(2027, 0, 1, 12));
    const failed: ScheduleRun = {
      n: 1,
      due_at: new Date(2026, 11, 31, 10).toISOString(),
      state: "failed",
    };
    const running: ScheduleRun = {
      n: 2,
      due_at: new Date(2027, 0, 1, 10).toISOString(),
      state: "running",
    };
    expect(runsSummary({ ...base, runs: [failed] })).toBe(
      "1 ajo · viimeisin to 31.12.2026 epäonnistui",
    );
    expect(runsSummary({ ...base, runs: [running, failed] })).toContain(
      "to 31.12.2026 epäonnistui",
    );
  });

  it.each([
    ["fi", "to 31.12.", "to 31.12.2026"],
    ["en-GB", "Thu 31/12", "Thu 31/12/2026"],
    ["en-US", "Thu 12/31", "Thu 12/31/2026"],
    ["ja", "12/31（木）", "2026/12/31（木）"],
    ["zh-CN", "12/31（周四）", "2026/12/31（周四）"],
    ["zh-TW", "12/31（週四）", "2026/12/31（週四）"],
  ] as const)(
    "formats abbreviated schedule dates across New Year in %s",
    async (language, sameYear, previousYear) => {
      await loadLanguage(language);
      resetLanguageForTests(language);
      const at = new Date(2026, 11, 31, 10).toISOString();
      vi.setSystemTime(new Date(2026, 11, 31, 12));
      expect(shortDay(at)).toBe(sameYear);
      vi.setSystemTime(new Date(2027, 0, 1, 12));
      expect(shortDay(at)).toBe(previousYear);
    },
    15_000,
  );

  it("includes the year of the first run only when it differs", () => {
    resetLanguageForTests("fi");
    vi.setSystemTime(new Date(2026, 11, 6, 12));
    expect(runsSummary(base)).toMatch(
      /^Ei vielä ajoja; ensimmäinen ma 7\.12\. klo/,
    );
    expect(
      runsSummary({ ...base, next_run_at: "2027-01-04T12:00:00Z" }),
    ).toMatch(/^Ei vielä ajoja; ensimmäinen ma 4\.1\.2027 klo/);
  });

  it("keeps a legacy failure honest and distinguishes dismissal from an independent pause", () => {
    resetLanguageForTests("fi");
    const run: ScheduleRun = {
      n: 1,
      state: "failed",
      reason: "turn_error",
      due_at: "2026-12-01T04:00:00Z",
    };
    const legacy = { ...base, model: "openai-codex/changed", runs: [run] };
    expect(failedRunNeedingAttention(legacy)).toBe(run);
    expect(failureTitle(run)).toBe("Epäonnistumisen syy ei ole tiedossa");
    expect(failureTimeline(run, base.next_run_at)).toEqual({
      events: [{ kind: "next", at: base.next_run_at }],
      order: undefined,
    });
    expect(failureTitle({ ...run, reason: "workspace_missing" })).toBe(
      "Työtilaa ei löytynyt",
    );
    const dismissed = { ...legacy, attention_run: null };
    expect(health(dismissed)).toBe("ok");
    expect(needsYou(dismissed)).toBe(false);
    const blocked = {
      ...dismissed,
      state: "paused_after_failures",
      paused_by: "workspace",
    } as const;
    expect(needsYou(blocked)).toBe(true);
    expect(failedRunNeedingAttention(blocked)).toBeUndefined();
  });
});

describe("a fallback run's failure in words", () => {
  afterEach(() => resetLanguageForTests());
  const failed = (extra: Partial<ScheduleRun>): ScheduleRun => ({
    n: 1,
    state: "failed",
    reason: "turn_error",
    due_at: "2026-12-01T04:00:00Z",
    ended_at: "2026-12-01T04:01:00Z",
    model: "openai-codex/gpt-6-astra",
    fallback_model: "anthropic/claude-sonnet-5-5",
    ...extra,
  });

  it("shows both models only when the model attempts caused the failure", () => {
    resetLanguageForTests("fi");
    const both = failed({
      fallback_reason: "provider_usage_limit",
      failure_evidence: {
        cause: "provider_usage_limit",
        model: "anthropic/claude-sonnet-5-5",
      },
    });
    expect(fallbackBothModelsFailed(both)).toBe(true);
    expect(fallbackCause(both.fallback_reason)).toBe(
      "Mallipalvelun käyttökiintiö on käytetty loppuun",
    );
    expect(fallbackFailureCause(both)).toBe(
      "Mallipalvelun käyttökiintiö on käytetty loppuun",
    );
    const interrupted = failed({
      reason: "interrupted",
      fallback_reason: "provider_usage_limit",
    });
    expect(fallbackBothModelsFailed(interrupted)).toBe(false);
    const cut = failed({
      reason: "turn_error",
      fallback_reason: "provider_usage_limit",
    });
    expect(fallbackBothModelsFailed(cut)).toBe(false);
  });

  it("keeps the own model's evidence out of the fallback's line", () => {
    resetLanguageForTests("fi");
    const failedSwitch = failed({
      fallback_reason: "provider_usage_limit",
      failure_evidence: {
        cause: "provider_usage_limit",
        model: "openai-codex/gpt-6-astra",
        resets_at: "2026-12-01T09:00:00Z",
      },
    });
    expect(fallbackBothModelsFailed(failedSwitch)).toBe(true);
    expect(fallbackFailureCause(failedSwitch)).toBe("Mallia ei voitu käyttää");
    const preflight = failed({
      reason: "schedule_model_required",
      fallback_reason: "schedule_model_required",
    });
    expect(fallbackBothModelsFailed(preflight)).toBe(true);
    expect(fallbackFailureCause(preflight)).toBe("Mallia ei voitu käyttää");
    expect(inlineCause(fallbackCause("provider_usage_limit"))).toBe(
      "mallipalvelun käyttökiintiö on käytetty loppuun",
    );
  });
});
