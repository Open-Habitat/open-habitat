import { describe, expect, it } from "vitest";
import { claudeEndText } from "../text/claudeEnd";
import {
  type ClaudeEnd,
  claudeEndStage,
  lastSureDayLabel,
  scheduleClaudeRisk,
} from "./claudeEnd";
import { claudeEndBellItem } from "./claudeEndNotice";
import type { ClaudeEndState } from "./claudeEndState";
import type { Schedule } from "./schedules";

const end: ClaudeEnd = {
  state: "dated",
  last_sure_day: "2027-01-03",
  recently_used: true,
};
const day = (s: string) => new Date(`${s}T12:00:00Z`);
const stage = (s: string) => claudeEndStage(end, day(s), "Etc/UTC");

describe("Claude's last sure day", () => {
  it("crosses the year into the week, then shows words two days before the earlier possible end", () => {
    expect(stage("2026-12-27")).toBeUndefined();
    expect(stage("2026-12-28")).toBe("week");
    expect(stage("2027-01-01")).toBe("week");
    expect(stage("2027-01-02")).toBe("urgent");
    expect(stage("2027-01-03")).toBe("today");
    expect(stage("2027-01-04")).toBe("any_day");
    expect(lastSureDayLabel("2027-01-03", "en-US", "Etc/UTC")).toMatch(
      /Sun.*1\/3/,
    );
  });

  it("compares local days, not elapsed 24-hour periods or UTC midnight", () => {
    const sameInstant = new Date("2027-01-03T18:00:00Z");
    expect(claudeEndStage(end, sameInstant, "America/Los_Angeles")).toBe(
      "any_day",
    );
    expect(claudeEndStage(end, sameInstant, "Europe/Helsinki")).toBe("today");
    expect(
      lastSureDayLabel("2027-01-03", "en-US", "America/Los_Angeles"),
    ).toMatch(/Sat.*1\/2/);
    const spring = { ...end, last_sure_day: "2027-03-15" };
    expect(
      claudeEndStage(
        spring,
        new Date("2027-03-13T05:10:00Z"),
        "America/New_York",
      ),
    ).toBe("urgent");
    expect(
      claudeEndStage(
        spring,
        new Date("2027-03-15T04:02:00Z"),
        "America/New_York",
      ),
    ).toBe("any_day");
  });

  it("recognizes uncertainty without inventing a day or marking it as ended", () => {
    for (const state of ["any_day", "may_have_ended"] as const)
      expect(
        claudeEndStage({ state, recently_used: true }, day("2027-01-03")),
      ).toBe(state);
    expect(claudeEndStage(undefined, day("2027-01-03"))).toBeUndefined();
  });
});

const primary: Schedule = {
  id: "sch_1111111111111111",
  name: "Sample check",
  workspace_id: "ws_example123",
  prompt: "Check the sample",
  every: "daily",
  time: "06:00",
  zone: "Etc/UTC",
  cadence_text: "Daily",
  model: "claude-bridge/fixture",
  notify: "always",
  state: "active",
  next_run_at: "2027-01-04T01:00:00Z",
  new: false,
  run_count: 0,
  created_by: { agent_id: null, at: "2027-01-01T00:00:00Z", what: "created" },
};

it("marks only an affected, active Claude schedule, and names its usable fallback role", () => {
  const risk = (
    s: Schedule,
    provider?: string,
    ended = false,
    zone = "Etc/UTC",
  ) => scheduleClaudeRisk(s, provider, end, ended, zone);
  expect(risk(primary)).toBe("possible");
  const later = { ...end, last_sure_day: "2027-02-01" };
  expect(claudeEndStage(later, day("2027-01-03"), "Etc/UTC")).toBeUndefined();
  expect(
    scheduleClaudeRisk(
      { ...primary, next_run_at: "2027-02-02T00:00:00Z" },
      undefined,
      later,
      false,
      "Etc/UTC",
    ),
  ).toBe("possible");
  expect(
    risk(
      { ...primary, next_run_at: "2027-01-03T06:00:00Z" },
      undefined,
      false,
      "America/Los_Angeles",
    ),
  ).toBeUndefined();
  expect(risk({ ...primary, fallback_model: "openai-codex/fixture" })).toBe(
    "fallback",
  );
  expect(risk({ ...primary, fallback_model: "claude-bridge/other" })).toBe(
    "possible",
  );
  expect(risk({ ...primary, state: "paused" })).toBeUndefined();
  expect(risk({ ...primary, model: "anthropic/fixture" })).toBeUndefined();
  expect(risk({ ...primary, model: undefined })).toBeUndefined();
  expect(risk({ ...primary, model: undefined }, "claude-bridge")).toBe(
    "possible",
  );
  expect(risk(primary, undefined, true)).toBe("ended");
});

it("honours recent secondary use, and never shows a warning from unknown or refused status", () => {
  const base: ClaudeEndState = {
    end,
    stage: "week",
    now: day("2026-12-28"),
    main: true,
    ended: false,
    paused: false,
    risks: [],
  };
  const item = (update: Partial<ClaudeEndState>) =>
    claudeEndBellItem({ ...base, ...update }, claudeEndText.fi, () => {});
  expect(item({})?.attention).toBeUndefined();
  expect(item({ main: false })).toBeUndefined();
  expect(item({ stage: "urgent" })?.attention).toBe("words");
  expect(item({ stage: "urgent", main: false })?.attention).toBe("badge");
  expect(
    item({
      stage: "urgent",
      main: false,
      end: { ...end, recently_used: false },
    }),
  ).toBeUndefined();
  expect(item({ end: undefined })).toBeUndefined();
  expect(item({ stage: "may_have_ended" })?.tone).toBe("warning");
});
