import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ConversationPager } from "./conversationPager";
import { ConversationStore } from "./conversationStore";
import type { HistoryEntry } from "./history";
import type { ReadPositionList } from "./readPositions";
import { useNewSinceAway } from "./useNewSinceAway";

vi.mock("./readPositions", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./readPositions")>();
  return {
    ...actual,
    loadReadPositions: vi.fn(),
    writeReadPosition: vi.fn(),
  };
});

import { loadReadPositions } from "./readPositions";

const id = "pi:00000001-1111-4111-8111-111111111111";
const entry = (
  entry_key: string,
  timestamp: string,
  kind: HistoryEntry["kind"],
): HistoryEntry => ({
  entry_key,
  kind,
  timestamp,
  content: { media_type: "text/plain", text: entry_key, complete: true },
});
const entries = [
  entry("u0", "2026-01-01T10:00:00Z", "user"),
  entry("a0", "2026-01-01T10:00:01Z", "assistant"),
  entry("u1", "2026-01-01T10:00:02Z", "user"),
  entry("a1", "2026-01-01T10:00:03Z", "assistant"),
];
const timeline = entries.map((item) => ({
  awayEntry: item.entry_key,
  awayThrough: item.entry_key,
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

beforeEach(() => {
  vi.mocked(loadReadPositions).mockReset();
  localStorage.clear();
  sessionStorage.clear();
  localStorage.setItem(
    "nah:read-baseline.person",
    JSON.stringify({ horizon: Date.parse("2026-01-01T09:00:00Z") }),
  );
  vi.mocked(loadReadPositions).mockResolvedValue({
    schema_version: 1,
    positions: [],
  } satisfies ReadPositionList);
});

afterEach(() => {
  document.body.replaceChildren();
});

describe("opening a new all-unread conversation", () => {
  it("keeps the unread rows as the opening batch without a checkpoint", async () => {
    const store = new ConversationStore("person", pager);
    store.attachReadPositions("csrf");
    await flush();
    const viewport = document.createElement("div");
    const list = document.createElement("div");
    list.className = "ah-feed";
    viewport.append(list);
    document.body.append(viewport);
    const { result, unmount } = renderHook(() =>
      useNewSinceAway({
        scope: "scope",
        id,
        store,
        entries,
        timeline,
        feed: { current: viewport },
        following: { current: false },
        hold: vi.fn(),
        skip: false,
      }),
    );
    await act(async () => {
      await flush();
    });
    expect(store.readPosition(id)?.checkpoint).toBeUndefined();
    expect(result.current.first).toBe("u0");
    expect(result.current.total).toBe(entries.length);
    unmount();
    store.dispose();
  });
});
