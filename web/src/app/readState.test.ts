import { describe, expect, it } from "vitest";
import type { HistoryEntry } from "./history";
import type { ReadPosition } from "./readPositions";
import {
  advanceProgress,
  boundSeen,
  lastReadReply,
  mergePositions,
  readRowMatcher,
  resetFrom,
  unreadForPosition,
} from "./readState";

const entry = (
  entry_key: string,
  kind: HistoryEntry["kind"] = "assistant",
): HistoryEntry => ({
  entry_key,
  kind,
  timestamp: "2026-01-01T10:00:00Z",
  content: { media_type: "text/plain", text: entry_key, complete: true },
});
const entries = [
  entry("u0", "user"),
  entry("a0"),
  entry("u1", "user"),
  entry("a1"),
  entry("a2"),
];
const timeline = [
  { awayEntry: "u0", awayThrough: "u0" },
  { awayEntry: "a0", awayThrough: "a0" },
  { awayEntry: "u1", awayThrough: "u1" },
  { awayEntry: "a1", awayThrough: "a1" },
  { awayEntry: "a2", awayThrough: "a2" },
];
const pos = (
  fields: Partial<ReadPosition>,
): Pick<ReadPosition, "checkpoint" | "seen" | "reply_seen"> => fields;

describe("shared read positions", () => {
  it("keeps a read row after a gap unread and marks only that row read", () => {
    const position = pos({ checkpoint: "u0", seen: [["a0", "a0"]] });
    expect(
      unreadForPosition(entries, position, timeline).map((row) => row.key),
    ).toEqual(["u1", "a1", "a2"]);
    const read = readRowMatcher(entries, position);
    expect(read({ key: "a0", through: "a0" })).toBe(true);
    expect(read({ key: "a1", through: "a1" })).toBe(false);
  });

  it("treats a checkpoint missing from the loaded branch as unresolved reading", () => {
    expect(
      unreadForPosition(
        entries,
        pos({ checkpoint: "removed-branch" }),
        timeline,
      ).map((row) => row.key),
    ).toEqual(["u0", "a0", "u1", "a1", "a2"]);
    expect(
      unreadForPosition(
        entries,
        pos({ checkpoint: "removed-branch", seen: [["a0", "a0"]] }),
        timeline,
      ).map((row) => row.key),
    ).toEqual(["u0", "u1", "a1", "a2"]);
  });

  it("merges two forward readings commutatively and keeps both gaps", () => {
    const a = pos({ checkpoint: "u0", seen: [["a0", "a0"]] });
    const b = pos({ checkpoint: "u1", seen: [["a1", "a1"]] });
    const ab = mergePositions(a, b, entries);
    const ba = mergePositions(b, a, entries);
    expect(ab).toEqual(ba);
    expect(
      unreadForPosition(entries, ab, timeline).map((row) => row.key),
    ).toEqual(["a2"]);
  });

  it("compacts to the tail once every row is read, and folds old gaps at 200", () => {
    const rows = unreadForPosition(
      entries,
      pos({ checkpoint: "u0" }),
      timeline,
    );
    expect(
      advanceProgress(
        {
          checkpoint: "u0",
          seen: [
            ["a0", "a0"],
            ["u1", "u1"],
            ["a1", "a1"],
            ["a2", "a2"],
          ],
        },
        rows,
        [
          ["a0", "a0"],
          ["u1", "u1"],
          ["a1", "a1"],
          ["a2", "a2"],
        ],
        entries,
      ),
    ).toEqual({ checkpoint: "a2", seen: [] });

    const many = Array.from(
      { length: 201 },
      (_, index) => [`row${index}`, `row${index}`] as const,
    );
    const folded = boundSeen({ checkpoint: "u0", seen: many }, [
      ...entries,
      ...many.map(([key]) => entry(key)),
    ]);
    expect(folded.seen).toHaveLength(200);
    expect(folded.checkpoint).toBe("row0");
  });

  it("recognises a typed AI-rule refusal as the read reply", () => {
    const refusal: HistoryEntry = {
      ...entry("rule1", "unknown"),
      content: {
        media_type: "text/plain",
        text: "Paused by a site rule.",
        complete: true,
      },
      ai_rule: {
        provider: "openai-codex",
        model: "gpt-example",
        reason: "provider",
      },
    };
    const list = [entry("u0", "user"), refusal];
    expect(lastReadReply(list, { checkpoint: "rule1" })).toBe("rule1");
    expect(lastReadReply(list, { checkpoint: "u0" })).toBeUndefined();
  });

  it("puts a message and newer ones back unread and moves the reply mark before it", () => {
    const current = pos({
      checkpoint: "a2",
      seen: [],
      reply_seen: "a2",
    });
    const reset = resetFrom(current, entries, "a1");
    expect(reset).toEqual({
      checkpoint: "u1",
      reply_seen: "a0",
    });
    expect(
      unreadForPosition(entries, reset, timeline).map((row) => row.key),
    ).toEqual(["a1", "a2"]);
    // A gap before the target survives the move back.
    const gap = resetFrom(
      pos({
        checkpoint: "u0",
        seen: [
          ["a0", "a0"],
          ["a2", "a2"],
        ],
      }),
      entries,
      "a1",
    );
    expect(gap).toEqual({
      checkpoint: "u0",
      seen: [["a0", "a0"]],
      reply_seen: "a0",
    });
    expect(
      unreadForPosition(entries, gap, timeline).map((row) => row.key),
    ).toEqual(["u1", "a1", "a2"]);
  });
});
