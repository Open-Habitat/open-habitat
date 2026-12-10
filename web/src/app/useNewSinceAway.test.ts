import { describe, expect, it } from "vitest";
import { readThrough, unreadAfter } from "./useNewSinceAway";

const entries = ["old", "checkpoint", "own", "reply", "tool", "letter"].map(
  (entry_key) => ({ entry_key }),
);
const messages = new Set(["old", "reply", "letter"]);

describe("return unread checkpoint", () => {
  it("only counts eligible rows after a known checkpoint, including a non-message checkpoint", () => {
    expect(unreadAfter(entries, "checkpoint", messages)).toEqual([
      "reply",
      "letter",
    ]);
    expect(unreadAfter(entries, "compacted", messages)).toEqual([]);
    expect(unreadAfter(entries, null, messages)).toEqual([]);
  });

  it("does not skip unread gaps and clears through the opening tail when caught up", () => {
    const keys = ["reply", "letter", "last-reply"];
    const through = "trailing-metadata";
    expect(
      readThrough({ keys, through, read: new Set(["letter"]) }),
    ).toBeUndefined();
    expect(
      readThrough({ keys, through, read: new Set(["reply", "last-reply"]) }),
    ).toBe("reply");
    expect(readThrough({ keys, through, read: new Set(keys) })).toBe(through);
  });
});
