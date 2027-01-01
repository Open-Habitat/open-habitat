import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ConversationPager } from "./conversationPager";
import { ConversationStore } from "./conversationStore";
import type { HistoryEntry } from "./history";
import type {
  ReadPosition,
  ReadPositionList,
  ReadPositionResult,
  ReadPositionWrite,
} from "./readPositions";
import { unreadForPosition } from "./readState";

vi.mock("./readPositions", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./readPositions")>();
  return {
    ...actual,
    loadReadPositions: vi.fn(),
    writeReadPosition: vi.fn(),
  };
});

import { loadReadPositions, writeReadPosition } from "./readPositions";
import { markWindowUsed } from "./windowUse";

const id = "pi:00000001-1111-4111-8111-111111111111";
const conversationId = id.slice(3);
const entry = (
  entry_key: string,
  timestamp = "2026-01-01T10:00:00Z",
  kind: HistoryEntry["kind"] = "assistant",
): HistoryEntry => ({
  entry_key,
  kind,
  timestamp,
  content: { media_type: "text/plain", text: entry_key, complete: true },
});
const entries = [
  entry("u0", "2026-01-01T09:58:00Z", "user"),
  entry("a0", "2026-01-01T09:59:00Z"),
  entry("u1", "2026-01-01T10:00:00Z", "user"),
  entry("a1", "2026-01-01T10:01:00Z"),
  entry("a2", "2026-01-01T10:02:00Z"),
];
const timeline = entries.map((e) => ({
  awayEntry: e.entry_key,
  awayThrough: e.entry_key,
}));
const pager = {
  tail: vi.fn(),
  older: vi.fn(),
  reconnect: vi.fn(),
  cancelAll: vi.fn(),
} as unknown as ConversationPager;
const flush = async () => {
  await Promise.resolve();
  await Promise.resolve();
  await new Promise((resolve) => setTimeout(resolve, 0));
};
const result = (
  position: ReadPosition,
  applied: boolean,
): ReadPositionResult => ({
  schema_version: 1,
  conversation_id: conversationId,
  applied,
  read_position: position,
});
let deferred: {
  resolve: (value: ReadPositionResult) => void;
  reject: (error: Error) => void;
  write: ReadPositionWrite;
}[];
const pendingWrite = (write: ReadPositionWrite) => {
  let resolve!: (value: ReadPositionResult) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<ReadPositionResult>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  deferred.push({ resolve, reject, write });
  return promise;
};
async function seeded(seed: ReadPosition) {
  vi.mocked(loadReadPositions).mockResolvedValue({
    schema_version: 1,
    positions: [{ conversation_id: conversationId, read_position: seed }],
  } satisfies ReadPositionList);
  const store = new ConversationStore("person", pager);
  store.attachReadPositions("csrf");
  await flush();
  return store;
}

beforeEach(() => {
  deferred = [];
  vi.mocked(loadReadPositions).mockReset();
  vi.mocked(writeReadPosition).mockReset();
  localStorage.clear();
  sessionStorage.clear();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("explicit read-through", () => {
  it("confirms only the captured tail and undoes back to the exact read fields", async () => {
    const before: ReadPosition = {
      rev: 1,
      put_back: 0,
      checkpoint: "u0",
      seen: [["u1", "u1"]],
      reply_seen: "a0",
    };
    const store = await seeded(before);
    vi.mocked(writeReadPosition).mockImplementation((_id, write) =>
      pendingWrite(write),
    );
    const waiting = store.markReadThrough(id, entries.slice(0, -1), "a1");
    expect(store.readPosition(id)).toEqual(before);
    expect(deferred[0].write).toEqual({
      base_rev: 1,
      base_put_back: 0,
      checkpoint: "a1",
      reply_seen: "a1",
    });
    deferred[0].resolve(
      result({ rev: 2, put_back: 0, checkpoint: "a1", reply_seen: "a1" }, true),
    );
    const undo = await waiting;
    const marked = store.readPosition(id);
    if (!marked) throw new Error("missing confirmed read position");
    expect(
      unreadForPosition(entries, marked, timeline).map(({ key }) => key),
    ).toEqual(["a2"]);
    const undone = undo();
    expect(deferred[1].write).toEqual({
      base_rev: 2,
      base_put_back: 0,
      reset: true,
      checkpoint: "u0",
      seen: [["u1", "u1"]],
      reply_seen: "a0",
    });
    const restored = { ...before, rev: 3, put_back: 1 };
    deferred[1].resolve(result(restored, true));
    await undone;
    expect(store.readPosition(id)).toEqual(restored);
    store.dispose();
  });

  it("leaves the marks unchanged and does not retry when the write fails", async () => {
    const prior = { rev: 1, put_back: 0, checkpoint: "a0", reply_seen: "a0" };
    const store = await seeded(prior);
    vi.mocked(writeReadPosition).mockRejectedValue(new Error("unavailable"));
    await expect(store.markReadThrough(id, entries)).rejects.toThrow(
      "unavailable",
    );
    expect(store.readPosition(id)).toEqual(prior);
    expect(writeReadPosition).toHaveBeenCalledTimes(1);
    store.dispose();
  });

  it("waits for ordinary reading and never undoes a later device's read", async () => {
    const store = await seeded({ rev: 1, put_back: 0, checkpoint: "a0" });
    vi.mocked(writeReadPosition).mockImplementation((_id, write) =>
      pendingWrite(write),
    );
    store.reportRowsRead(
      id,
      unreadForPosition(entries, { checkpoint: "a0" }, timeline),
      [["u1", "u1"]],
      entries,
    );
    const mark = store.markReadThrough(id, entries.slice(0, -1));
    expect(deferred).toHaveLength(1);
    deferred[0].resolve(
      result({ rev: 2, put_back: 0, checkpoint: "u1" }, true),
    );
    await flush();
    expect(deferred[1].write).toEqual({
      base_rev: 2,
      base_put_back: 0,
      checkpoint: "a1",
    });
    deferred[1].resolve(
      result({ rev: 3, put_back: 0, checkpoint: "a1" }, true),
    );
    const undo = await mark;
    store.receiveReadChanged(id, {
      read_position: { rev: 4, put_back: 0, checkpoint: "a2" },
    });
    await expect(undo()).rejects.toThrow("changed");
    expect(deferred).toHaveLength(2);
    expect(store.readPosition(id)?.checkpoint).toBe("a2");
    store.dispose();
  });
});

describe("read position write reconciliation", () => {
  it("keeps a put-back requested while an earlier read acknowledgement is in flight", async () => {
    const store = await seeded({
      rev: 1,
      put_back: 0,
      checkpoint: "u1",
      reply_seen: "a0",
    });
    vi.mocked(writeReadPosition).mockImplementation((_id, write) =>
      pendingWrite(write),
    );
    const rows = unreadForPosition(entries, { checkpoint: "a0" }, timeline);
    store.reportRowsRead(
      id,
      rows,
      rows.map((row) => [row.key, row.through] as const),
      entries,
    );
    store.flushReadWrites();
    await flush();
    expect(deferred).toHaveLength(1);
    expect(deferred[0].write.checkpoint).toBe("a2");

    store.putBackRead(id, entries, "a1");
    expect(store.readPosition(id)?.checkpoint).toBe("u1");

    deferred[0].resolve(
      result({ rev: 2, put_back: 0, checkpoint: "a2", reply_seen: "a2" }, true),
    );
    await flush();
    expect(store.readPosition(id)?.checkpoint).toBe("u1");
    expect(deferred).toHaveLength(2);
    expect(deferred[1].write.reset).toBe(true);
    expect(deferred[1].write.base_rev).toBe(2);
    expect(deferred[1].write.checkpoint).toBe("u1");
    deferred[1].resolve(
      result({ rev: 3, put_back: 1, checkpoint: "u1", reply_seen: "a0" }, true),
    );
    await flush();
    expect(store.readPosition(id)).toMatchObject({
      rev: 3,
      put_back: 1,
      checkpoint: "u1",
      reply_seen: "a0",
    });
    store.dispose();
  });

  it.each(["event", "list"])(
    "keeps a second put-back when the first reset's %s arrives first",
    async (via) => {
      const store = await seeded({
        rev: 1,
        put_back: 0,
        checkpoint: "a2",
        reply_seen: "a2",
      });
      vi.mocked(writeReadPosition).mockImplementation((_id, write) =>
        pendingWrite(write),
      );
      store.putBackRead(id, entries, "a2");
      await flush();
      expect(deferred).toHaveLength(1);
      expect(deferred[0].write).toMatchObject({
        base_rev: 1,
        base_put_back: 0,
        reset: true,
        checkpoint: "a1",
      });

      store.putBackRead(id, entries, "a1");
      expect(store.readPosition(id)?.checkpoint).toBe("u1");

      // The first reset was observed before its HTTP response.
      const read_position = {
        rev: 2,
        put_back: 1,
        checkpoint: "a1",
        reply_seen: "a1",
      };
      if (via === "event") store.receiveReadChanged(id, { read_position });
      else {
        vi.mocked(loadReadPositions).mockResolvedValueOnce({
          schema_version: 1,
          positions: [{ conversation_id: id.slice(3), read_position }],
        });
        store.attachReadPositions("csrf");
        await flush();
      }
      expect(store.readPosition(id)?.checkpoint).toBe("u1");

      deferred[0].resolve(
        result(
          { rev: 2, put_back: 1, checkpoint: "a1", reply_seen: "a1" },
          true,
        ),
      );
      await flush();
      expect(deferred).toHaveLength(2);
      expect(deferred[1].write).toMatchObject({
        base_rev: 2,
        base_put_back: 1,
        reset: true,
        checkpoint: "u1",
        reply_seen: "a0",
      });
      deferred[1].resolve(
        result(
          { rev: 3, put_back: 2, checkpoint: "u1", reply_seen: "a0" },
          true,
        ),
      );
      await flush();
      expect(store.readPosition(id)).toMatchObject({
        rev: 3,
        put_back: 2,
        checkpoint: "u1",
        reply_seen: "a0",
      });
      store.dispose();
    },
  );

  it("still discards a pending reset on a competing reset event", async () => {
    const store = await seeded({
      rev: 1,
      put_back: 0,
      checkpoint: "a2",
      reply_seen: "a2",
    });
    vi.mocked(writeReadPosition).mockImplementation((_id, write) =>
      pendingWrite(write),
    );
    store.putBackRead(id, entries, "a2");
    await flush();
    store.putBackRead(id, entries, "a1");
    expect(deferred).toHaveLength(1);

    store.receiveReadChanged(id, {
      read_position: {
        rev: 3,
        put_back: 2,
        checkpoint: "u0",
        reply_seen: "a0",
      },
    });
    expect(store.readPosition(id)).toMatchObject({
      rev: 3,
      put_back: 2,
      checkpoint: "u0",
      reply_seen: "a0",
    });
    deferred[0].resolve(
      result({ rev: 2, put_back: 1, checkpoint: "a1", reply_seen: "a1" }, true),
    );
    await flush();
    expect(deferred).toHaveLength(1);
    store.dispose();
  });

  it("keeps ordinary activation behind the two-second write throttle", async () => {
    vi.useFakeTimers();
    vi.mocked(loadReadPositions).mockResolvedValue({
      schema_version: 1,
      positions: [
        {
          conversation_id: conversationId,
          read_position: {
            rev: 1,
            put_back: 0,
            checkpoint: "a0",
            reply_seen: "a0",
          },
        },
      ],
    } satisfies ReadPositionList);
    vi.mocked(writeReadPosition).mockImplementation(async (_id, write) =>
      result(
        {
          rev: write.base_rev + 1,
          put_back: write.base_put_back + (write.reset ? 1 : 0),
          ...(write.checkpoint ? { checkpoint: write.checkpoint } : {}),
          ...(write.reply_seen ? { reply_seen: write.reply_seen } : {}),
        },
        true,
      ),
    );
    const store = new ConversationStore("person", pager);
    store.attachReadPositions("csrf");
    await vi.advanceTimersByTimeAsync(0);
    expect(store.readPosition(id)?.checkpoint).toBe("a0");

    const rows = unreadForPosition(entries, { checkpoint: "a0" }, timeline);
    store.reportRowsRead(id, rows, [["u1", "u1"]], entries);
    await vi.advanceTimersByTimeAsync(0);
    expect(writeReadPosition).toHaveBeenCalledTimes(1);
    expect(store.readPosition(id)?.checkpoint).toBe("u1");

    const later = unreadForPosition(entries, { checkpoint: "u1" }, timeline);
    store.reportRowsRead(id, later, [["a1", "a1"]], entries);
    expect(writeReadPosition).toHaveBeenCalledTimes(1);
    store.activateReadPosition(id, entries);
    expect(writeReadPosition).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(2000);
    expect(writeReadPosition).toHaveBeenCalledTimes(2);
    store.dispose();
  });

  it("does not let a replaced operation's response acknowledge the replacement", async () => {
    const store = await seeded({
      rev: 1,
      put_back: 0,
      checkpoint: "a0",
    });
    vi.mocked(writeReadPosition).mockImplementation((_id, write) =>
      pendingWrite(write),
    );
    const rows = unreadForPosition(entries, { checkpoint: "a0" }, timeline);
    store.reportRowsRead(
      id,
      rows,
      rows.map((row) => [row.key, row.through] as const),
      entries,
    );
    store.flushReadWrites();
    await flush();
    expect(deferred).toHaveLength(1);

    // Another device put something back; this window drops the old write and
    // the person puts back from this window, creating a replacement pending.
    store.receiveReadChanged(id, {
      read_position: { rev: 2, put_back: 1, checkpoint: "a0" },
    });
    store.putBackRead(id, entries, "a1");
    expect(store.readPosition(id)?.checkpoint).toBe("a0");

    deferred[0].resolve(
      result({ rev: 2, put_back: 0, checkpoint: "a2", reply_seen: "a2" }, true),
    );
    await flush();
    expect(store.readPosition(id)).toMatchObject({
      put_back: 2,
      checkpoint: "a0",
      reply_seen: "a0",
    });
    expect(deferred).toHaveLength(2);
    expect(deferred[1].write.reset).toBe(true);
    expect(deferred[1].write.base_put_back).toBe(1);
    store.dispose();
  });

  it("moves put_back at the local put-back action before the server answers", async () => {
    const store = await seeded({
      rev: 1,
      put_back: 0,
      checkpoint: "a2",
      reply_seen: "a2",
    });
    vi.mocked(writeReadPosition).mockImplementation(
      () => new Promise(() => {}),
    );
    store.putBackRead(id, entries, "a1");
    expect(store.readPosition(id)).toMatchObject({
      put_back: 1,
      checkpoint: "u1",
      reply_seen: "a0",
    });
    store.dispose();
  });

  it("seeds a missing baseline's checkpoint from the old read reply", async () => {
    localStorage.setItem(
      "oh.replies.seen.person",
      JSON.stringify({
        horizon: Date.parse("2026-01-01T09:00:00Z"),
        seen: [[id, "a0"]],
      }),
    );
    vi.mocked(loadReadPositions).mockResolvedValue({
      schema_version: 1,
      positions: [],
    });
    const store = new ConversationStore("person", pager);
    store.attachReadPositions("csrf");
    await flush();
    store.ensureReadPosition(id, entries);
    expect(store.readPosition(id)).toMatchObject({
      checkpoint: "a0",
      reply_seen: "a0",
    });
    expect(
      unreadForPosition(entries, store.readPosition(id) ?? {}, timeline).map(
        (row) => row.key,
      ),
    ).toEqual(["u1", "a1", "a2"]);
    store.dispose();
  });

  it("keeps replies after the account horizon unread in a recordless conversation", async () => {
    localStorage.setItem(
      "nah:read-baseline.person",
      JSON.stringify({ horizon: Date.parse("2026-01-01T10:00:30Z") }),
    );
    vi.mocked(loadReadPositions).mockResolvedValue({
      schema_version: 1,
      positions: [],
    });
    const store = new ConversationStore("person", pager);
    store.attachReadPositions("csrf");
    await flush();
    store.ensureReadPosition(id, entries);
    expect(store.readPosition(id)?.checkpoint).toBe("u1");
    expect(
      unreadForPosition(entries, store.readPosition(id) ?? {}, timeline).map(
        (row) => row.key,
      ),
    ).toEqual(["a1", "a2"]);
    store.dispose();
  });

  it("does not acknowledge a reply merely by opening its conversation", async () => {
    const store = await seeded({
      rev: 1,
      put_back: 0,
      checkpoint: "a0",
      reply_seen: "a0",
    });
    store.receiveReadChanged(id, {
      read_position: {
        rev: 1,
        put_back: 0,
        checkpoint: "a0",
        reply_seen: "a0",
      },
    });
    store.applySnapshot({
      identity: { web_identity_id: "person" },
      event_cursor: "ev1:11111111-1111-4111-8111-111111111111:1",
      captured_at: "2026-01-01T10:00:00Z",
      agents: [
        {
          agent_id: id,
          history: "readable",
          last_reply: { id: "a2", at: "2026-01-01T10:02:00Z" },
        },
      ],
    } as never);
    markWindowUsed();
    store.setVisible(id);
    expect(store.readPosition(id)?.reply_seen).toBe("a0");
    expect(store.readMetadata().attention.get(id)).toBe("new");
    store.dispose();
  });

  it("adopts a recreated record and drops an old window's reading", async () => {
    const store = await seeded({
      generation: "gen_old",
      rev: 10,
      put_back: 3,
      checkpoint: "a0",
    });
    const rows = unreadForPosition(entries, { checkpoint: "a0" }, timeline);
    store.reportRowsRead(
      id,
      rows,
      rows.map((row) => [row.key, row.through] as const),
      entries,
    );
    expect(store.readPosition(id)?.checkpoint).toBe("a2");
    store.receiveReadChanged(id, {
      read_position: {
        generation: "gen_new",
        rev: 2,
        put_back: 1,
        checkpoint: "u1",
        reply_seen: "a0",
      },
    });
    expect(store.readPosition(id)).toEqual({
      generation: "gen_new",
      rev: 2,
      put_back: 1,
      checkpoint: "u1",
      reply_seen: "a0",
    });
    store.dispose();
  });

  it("does not merge an old window's write over a recreated put-back", async () => {
    const store = await seeded({
      generation: "gen_old",
      rev: 10,
      put_back: 3,
      checkpoint: "a0",
    });
    vi.mocked(writeReadPosition).mockImplementation((_id, write) =>
      pendingWrite(write),
    );
    const rows = unreadForPosition(entries, { checkpoint: "a0" }, timeline);
    store.reportRowsRead(
      id,
      rows,
      rows.map((row) => [row.key, row.through] as const),
      entries,
    );
    store.flushReadWrites();
    await flush();
    expect(deferred).toHaveLength(1);
    expect(deferred[0].write.base_generation).toBe("gen_old");
    deferred[0].resolve(
      result(
        {
          generation: "gen_new",
          rev: 2,
          put_back: 1,
          checkpoint: "u1",
          reply_seen: "a0",
        },
        false,
      ),
    );
    await flush();
    expect(store.readPosition(id)).toMatchObject({
      generation: "gen_new",
      rev: 2,
      put_back: 1,
      checkpoint: "u1",
    });
    expect(deferred).toHaveLength(1);
    store.dispose();
  });

  it("reloads positions after a journal reseed and drops forward work over a put-back", async () => {
    const store = await seeded({
      rev: 1,
      put_back: 0,
      checkpoint: "a0",
    });
    expect(loadReadPositions).toHaveBeenCalledTimes(1);
    vi.mocked(writeReadPosition).mockImplementation((_id, write) =>
      pendingWrite(write),
    );
    const rows = unreadForPosition(entries, { checkpoint: "a0" }, timeline);
    store.reportRowsRead(
      id,
      rows,
      rows.map((row) => [row.key, row.through] as const),
      entries,
    );
    await flush();
    expect(store.readPosition(id)?.checkpoint).toBe("a2");
    expect(deferred).toHaveLength(1);
    vi.mocked(loadReadPositions).mockResolvedValueOnce({
      schema_version: 1,
      positions: [
        {
          conversation_id: conversationId,
          read_position: {
            rev: 2,
            put_back: 1,
            checkpoint: "u1",
            reply_seen: "a0",
          },
        },
      ],
    });
    store.reseed({
      identity: { web_identity_id: "person" },
      event_cursor: "ev1:22222222-2222-4222-8222-222222222222:1",
      agents: [],
    } as never);
    await flush();
    expect(loadReadPositions).toHaveBeenCalledTimes(2);
    expect(store.readPosition(id)).toMatchObject({
      rev: 2,
      put_back: 1,
      checkpoint: "u1",
      reply_seen: "a0",
    });
    expect(writeReadPosition).toHaveBeenCalledTimes(1);
    expect(deferred).toHaveLength(1);
    store.dispose();
  });

  it("reloads positions when the stream reattaches to the daemon", async () => {
    const store = await seeded({
      rev: 1,
      put_back: 0,
      checkpoint: "a0",
    });
    vi.mocked(loadReadPositions).mockResolvedValueOnce({
      schema_version: 1,
      positions: [
        {
          conversation_id: conversationId,
          read_position: {
            rev: 2,
            put_back: 1,
            checkpoint: "u1",
            reply_seen: "a0",
          },
        },
      ],
    });
    store.attachReadPositions("csrf");
    await flush();
    expect(loadReadPositions).toHaveBeenCalledTimes(2);
    expect(store.readPosition(id)).toMatchObject({
      rev: 2,
      put_back: 1,
      checkpoint: "u1",
    });
    store.dispose();
  });

  it("keeps the returned checkpoint and seen rows when a reply-only write conflicts", async () => {
    const store = await seeded({
      rev: 1,
      put_back: 0,
      checkpoint: "a0",
      reply_seen: "a0",
    });
    vi.mocked(writeReadPosition).mockImplementation((_id, write) =>
      pendingWrite(write),
    );
    store.noteReplyRead(id, "a2");
    store.flushReadWrites();
    await flush();
    expect(deferred).toHaveLength(1);
    expect(deferred[0].write.checkpoint).toBe("a0");
    deferred[0].resolve(
      result(
        {
          rev: 2,
          put_back: 0,
          checkpoint: "a2",
          seen: [["u1", "u1"]],
          reply_seen: "a0",
        },
        false,
      ),
    );
    await flush();
    expect(store.readPosition(id)).toMatchObject({
      rev: 2,
      checkpoint: "a2",
      seen: [["u1", "u1"]],
      reply_seen: "a2",
    });
    expect(deferred).toHaveLength(2);
    expect(deferred[1].write).toMatchObject({
      base_rev: 2,
      checkpoint: "a2",
      seen: [["u1", "u1"]],
      reply_seen: "a2",
    });
    store.dispose();
  });

  it("keeps newer local reading while recreating a vanished record", async () => {
    const store = await seeded({
      generation: "gen_old",
      rev: 10,
      put_back: 0,
      checkpoint: "a0",
    });
    vi.mocked(writeReadPosition).mockImplementation((_id, write) =>
      pendingWrite(write),
    );
    const rows = unreadForPosition(entries, { checkpoint: "a0" }, timeline);
    store.reportRowsRead(
      id,
      rows,
      rows.slice(0, 2).map((row) => [row.key, row.through] as const),
      entries,
    );
    store.flushReadWrites();
    await flush();
    expect(deferred).toHaveLength(1);
    expect(deferred[0].write.checkpoint).toBe("a1");
    deferred[0].resolve(result({ rev: 0, put_back: 0 }, false));
    await flush();
    expect(deferred).toHaveLength(2);
    expect(deferred[1].write.base_generation).toBeUndefined();
    expect(deferred[1].write.checkpoint).toBe("a1");
    store.reportRowsRead(
      id,
      rows,
      rows.map((row) => [row.key, row.through] as const),
      entries,
    );
    deferred[1].resolve(
      result(
        {
          generation: "gen_new",
          rev: 1,
          put_back: 0,
          checkpoint: "a1",
        },
        true,
      ),
    );
    await flush();
    store.flushReadWrites();
    await flush();
    expect(deferred).toHaveLength(3);
    expect(deferred[2].write).toMatchObject({
      base_rev: 1,
      base_generation: "gen_new",
      checkpoint: "a2",
    });
    store.dispose();
  });
});
