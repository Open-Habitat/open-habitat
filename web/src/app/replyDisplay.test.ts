import { describe, expect, it } from "vitest";
import { replyDisplayWindow } from "./replyDisplay";

const endings = Array.from({ length: 5 }, (_, i) => ({
  key: `reply-${i}`,
  row: `row-${i}`,
  version: `version-${i}`,
}));
const seen = (...indices: number[]) =>
  new Set(indices.map((i) => endings[i].version));
const tip = "reply-4";

describe("send-time display window", () => {
  it.each([
    [seen(), 5],
    [seen(0, 1, 2), 2],
    [seen(0, 1, 2, 3, 4), 0],
  ])("describes only a contiguous prefix and suffix", (shown, unshown) => {
    expect(replyDisplayWindow(endings, shown, tip)).toEqual({
      tip,
      window: 5,
      trailing_unshown: unshown,
    });
  });
  it("omits holes, missing row versions and a stale tip", () => {
    expect(replyDisplayWindow(endings, seen(0, 2), tip)).toBeUndefined();
    expect(
      replyDisplayWindow([undefined, ...endings.slice(1)], seen(), tip),
    ).toBeUndefined();
    expect(replyDisplayWindow(endings, seen(), "older")).toBeUndefined();
  });
  it("does not count the fresh-device baseline; bounds the window to five", () => {
    expect(replyDisplayWindow([], seen(), tip)).toBeUndefined();
    expect(replyDisplayWindow(endings.slice(4), seen(), tip)).toEqual({
      tip,
      window: 1,
      trailing_unshown: 1,
    });
    expect(
      replyDisplayWindow([undefined, ...endings], seen(), tip)?.window,
    ).toBe(5);
  });
});
