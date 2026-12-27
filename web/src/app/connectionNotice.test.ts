import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  connectionNoticeGrace,
  connectionNoticeHold,
  useConnectionNotice,
} from "./connectionNotice";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

function hook() {
  return renderHook(({ degraded }) => useConnectionNotice(degraded), {
    initialProps: { degraded: false },
  });
}
const pass = (ms: number) => act(() => vi.advanceTimersByTime(ms));

describe("useConnectionNotice", () => {
  it("shows nothing for a drop shorter than the grace, yet keeps dependents quiet", () => {
    const view = hook();
    view.rerender({ degraded: true });
    expect(view.result.current).toEqual({
      shown: false,
      quiet: true,
      recovered: false,
    });
    pass(connectionNoticeGrace - 500);
    view.rerender({ degraded: false });
    pass(connectionNoticeGrace);
    expect(view.result.current).toEqual({
      shown: false,
      quiet: false,
      recovered: false,
    });
  });

  it("counts the grace from the episode's start across brief returns", () => {
    // Down most of the time with short returns: a grace restarted on each
    // drop would never show the notice.
    const view = hook();
    for (let i = 0; i < 3; i++) {
      view.rerender({ degraded: true });
      pass(1200);
      view.rerender({ degraded: false });
      pass(connectionNoticeHold - 500);
    }
    view.rerender({ degraded: true });
    pass(0);
    expect(view.result.current.shown).toBe(true);
  });

  it("keeps one steady notice through returns shorter than the hold", () => {
    const view = hook();
    view.rerender({ degraded: true });
    pass(connectionNoticeGrace);
    expect(view.result.current.shown).toBe(true);
    const seen: boolean[] = [];
    for (let i = 0; i < 5; i++) {
      view.rerender({ degraded: false });
      pass(connectionNoticeHold - 300);
      seen.push(view.result.current.shown);
      view.rerender({ degraded: true });
      pass(800);
      seen.push(view.result.current.shown);
    }
    expect(seen.every(Boolean)).toBe(true);
  });

  it("announces recovery only once the visible outage has ended", () => {
    const view = hook();
    view.rerender({ degraded: true });
    pass(connectionNoticeGrace + 5000);
    view.rerender({ degraded: false });
    expect(view.result.current).toEqual({
      shown: true,
      quiet: true,
      recovered: false,
    });
    pass(connectionNoticeHold);
    expect(view.result.current).toEqual({
      shown: false,
      quiet: false,
      recovered: true,
    });
    // A later outage is a new episode with its own grace.
    view.rerender({ degraded: true });
    pass(connectionNoticeGrace - 100);
    expect(view.result.current.shown).toBe(false);
    pass(100);
    expect(view.result.current).toEqual({
      shown: true,
      quiet: true,
      recovered: false,
    });
  });
});
