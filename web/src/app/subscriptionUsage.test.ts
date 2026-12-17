import { describe, expect, it } from "vitest";
import { followedMeter, meterPace, type UsageMeter } from "./subscriptionUsage";

const meter = {
  kind: "weekly_scoped",
  percent: 92,
  starts_at: "2026-12-12T04:00:00Z",
  resets_at: "2026-12-19T04:00:00Z",
} satisfies UsageMeter;
const at = "2026-12-17T12:00:00Z";

describe("subscription pace", () => {
  it("only warns about run-out before renewal, not a high raw percentage", () => {
    const warning = meterPace(meter, at);
    expect(warning.tone).toBe("warning");
    expect(warning.runout).toBeGreaterThan(Date.parse(at));
    expect(warning.runout).toBeLessThan(Date.parse(meter.resets_at));
    const calm = meterPace({ ...meter, percent: 86 }, "2026-12-18T11:00:00Z");
    expect(calm).toMatchObject({ tone: "calm", calm: true, runout: undefined });
    expect(meterPace({ ...meter, percent: 100 }, at)).toMatchObject({
      tone: "full",
      mark: undefined,
    });
  });

  it("omits the hairline and forecast before a usable pace is known", () => {
    for (const [m, time] of [
      [{ ...meter, starts_at: undefined }, at],
      [meter, "2026-12-12T05:00:00Z"],
      [meter, "2026-12-19T04:00:00Z"],
    ] as const) {
      expect(meterPace(m, time)).toMatchObject({
        mark: undefined,
        calm: false,
        runout: undefined,
      });
    }
  });

  it("follows pace, not the highest percentage; a full window wins", () => {
    const steady = {
      ...meter,
      kind: "session",
      percent: 94,
      starts_at: "2026-12-17T07:15:00Z",
      resets_at: "2026-12-17T12:15:00Z",
    };
    const sub = {
      provider: "claude",
      state: "fresh",
      measured_at: at,
      meters: [steady, meter],
    } as const;
    expect(followedMeter({ ...sub, meters: [steady, meter] })).toBe(meter);
    const full = { ...steady, percent: 100 };
    expect(followedMeter({ ...sub, meters: [full, meter] })).toBe(full);
  });
});
