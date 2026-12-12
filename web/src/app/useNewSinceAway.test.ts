import { describe, expect, it } from "vitest";
import { timelineItems } from "./HistoryView";
import type { HistoryEntry } from "./history";
import { readThrough, unreadAfter } from "./useNewSinceAway";

const before = "2026-01-01T10:00:00Z";
const after = "2026-01-01T10:01:00Z";
const entry = (
  entry_key: string,
  kind: HistoryEntry["kind"] = "assistant",
): HistoryEntry => ({
  entry_key,
  kind,
  timestamp: before,
  content: { media_type: "text/plain", text: entry_key, complete: true },
});
const mark = entry("checkpoint");
const card: HistoryEntry = {
  ...entry("card", "unknown"),
  timestamp: after,
  notice: {
    notice_id: "notice",
    origin: "agent",
    timestamp: before,
    text: "Synthetic notice",
    persistence: "persisted",
  },
};
const unreadKeys = (entries: HistoryEntry[], checkpoint: string | null) =>
  unreadAfter(entries, checkpoint, timelineItems(entries)).map(
    ({ key }) => key,
  );

describe("return unread checkpoint", () => {
  it("starts at a card saved after the mark, even if its payload time is older", () => {
    expect(unreadKeys([mark, card, entry("reply")], mark.entry_key)).toEqual([
      "card",
      "reply",
    ]);
  });

  it("counts a card between messages, not the day separator", () => {
    const reply = {
      ...entry("tomorrow", "user"),
      timestamp: "2026-01-03T10:00:00Z",
    };
    expect(
      unreadKeys([mark, entry("first"), card, reply], mark.entry_key),
    ).toEqual(["first", "card", "tomorrow"]);
  });

  it("does not mark a card before the checkpoint, on a first visit or after compaction", () => {
    const entries = [card, mark, entry("reply")];
    expect(unreadKeys(entries, mark.entry_key)).toEqual(["reply"]);
    expect(unreadKeys(entries, null)).toEqual([]);
    expect(unreadKeys(entries, "compacted")).toEqual([]);
  });

  it("counts a new result at its existing tool turn", () => {
    const call: HistoryEntry = {
      ...entry("call"),
      blocks: [{ type: "toolCall", tool_call_id: "send" }],
    };
    const result = { ...entry("result", "tool"), tool_call_id: "send" };
    const entries = [call, result];
    const rows = unreadAfter(entries, "call", timelineItems(entries));
    expect(rows.map(({ key, through }) => [key, through])).toEqual([
      ["call", "result"],
    ]);
  });

  it("places the divider in display order but persists no progress across a native gap", () => {
    const entries = [mark, entry("line"), entry("turn"), entry("hidden")];
    const rows = unreadAfter(entries, mark.entry_key, [
      { awayEntry: "turn" },
      { awayEntry: "line" },
    ]);
    const through = "hidden";
    expect(rows.map(({ key }) => key)).toEqual(["turn", "line"]);
    expect(
      readThrough({ rows, through, read: new Set(["turn"]) }),
    ).toBeUndefined();
    expect(readThrough({ rows, through, read: new Set(["line"]) })).toBe(
      "line",
    );
    expect(
      readThrough({ rows, through, read: new Set(["turn", "line"]) }),
    ).toBe(through);
  });
});
