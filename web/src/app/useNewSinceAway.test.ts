import { describe, expect, it } from "vitest";
import { timelineItems } from "./HistoryView";
import type { HistoryEntry } from "./history";
import { advanceProgress, projectVisit, unreadAfter } from "./useNewSinceAway";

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

  it("does not mark a card before the checkpoint, on a first visit or with a missing one", () => {
    const entries = [card, mark, entry("reply")];
    expect(unreadKeys(entries, mark.entry_key)).toEqual(["reply"]);
    expect(unreadKeys(entries, null)).toEqual([]);
    // A checkpoint on a removed branch keeps the loaded rows unread.
    expect(unreadKeys(entries, "compacted")).toEqual([
      "card",
      "checkpoint",
      "reply",
    ]);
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

  it("does not count wake and schedule bookkeeping, but still counts its reply", () => {
    const wake: HistoryEntry = {
      ...entry("wake", "unknown"),
      scheduled_wake: { kind: "fired", wakes: [{ at: before, note: "Wake" }] },
    };
    const change: HistoryEntry = {
      ...entry("change", "unknown"),
      schedule_change: {
        action: "created",
        schedule_id: "schedule",
        name: "Report",
        workspace_id: "workspace",
        every: "daily",
        time: "10:00",
        zone: "UTC",
      },
    };
    const prompt: HistoryEntry = {
      ...entry("run", "user"),
      scheduled_run: {
        schedule_id: "schedule",
        name: "Report",
        run: 1,
        due_at: before,
        started_at: before,
        trigger: "schedule",
      },
    };
    expect(
      unreadKeys([mark, wake, change, prompt, entry("reply")], "checkpoint"),
    ).toEqual(["reply"]);
  });

  it("persists a read beyond a native gap and compacts after filling it", () => {
    const entries = [mark, entry("line"), entry("turn"), entry("hidden")];
    const rows = unreadAfter(entries, mark.entry_key, [
      { awayEntry: "turn" },
      { awayEntry: "line" },
    ]);
    expect(rows.map(({ key }) => key)).toEqual(["turn", "line"]);
    const version = ["turn", "turn"] as const;
    const skipped = advanceProgress(
      { checkpoint: "checkpoint", seen: [] },
      rows,
      [version],
      entries,
    );
    expect(skipped).toEqual({ checkpoint: "checkpoint", seen: [version] });
    expect(
      advanceProgress(
        skipped,
        rows,
        [...skipped.seen, ["line", "line"]],
        entries,
      ),
    ).toEqual({ checkpoint: "hidden", seen: [] });
  });

  it("projects opening rows onto their native owners without absorbing live arrivals", () => {
    const call: HistoryEntry = {
      ...entry("call"),
      blocks: ["first", "second", "live"].map((id) => ({
        type: "toolCall",
        tool_call_id: id,
      })),
    };
    const result = (id: string) => ({ ...entry(id, "tool"), tool_call_id: id });
    const opening = [
      mark,
      result("first"),
      entry("prompt", "user"),
      result("second"),
    ];
    const batch = new Map(
      unreadAfter(opening, mark.entry_key, timelineItems(opening)).map(
        ({ key, through }) => [key, through],
      ),
    );
    const current = [call, ...opening, result("live"), entry("new-reply")];
    expect([...projectVisit(batch, timelineItems(current))]).toEqual([
      ["call", ["first", "second"]],
      ["prompt", ["prompt"]],
    ]);
  });

  it("keeps the opening mark on its turn when a refresh omits the last result", () => {
    const call: HistoryEntry = {
      ...entry("call"),
      blocks: [{ type: "toolCall", tool_call_id: "send" }],
    };
    const result = { ...entry("result", "tool"), tool_call_id: "send" };
    const opening = [mark, call, result];
    const batch = new Map(
      unreadAfter(opening, mark.entry_key, timelineItems(opening)).map(
        ({ key, through }) => [key, through],
      ),
    );
    expect([...projectVisit(batch, timelineItems([mark, call]))]).toEqual([
      ["call", ["call"]],
    ]);
  });

  it("does not mark a regrouped turn from its already seen last result alone", () => {
    const entries = [
      mark,
      entry("call"),
      entry("skipped-result"),
      entry("seen-result"),
    ];
    const rows = unreadAfter(entries, "checkpoint", [
      { awayEntry: "call", awayThrough: "seen-result" },
    ]);
    const seen = [["seen-result", "seen-result"] as const];
    const grouped = advanceProgress(
      { checkpoint: "checkpoint", seen },
      rows,
      seen,
      entries,
    );
    expect(grouped).toEqual({ checkpoint: "checkpoint", seen });
    // Collapsing back to the newest page still knows which orphan was seen.
    const orphans = unreadAfter(entries, grouped.checkpoint, [
      { awayEntry: "skipped-result" },
      { awayEntry: "seen-result" },
    ]);
    expect(advanceProgress(grouped, orphans, grouped.seen, entries)).toEqual(
      grouped,
    );
  });
});
