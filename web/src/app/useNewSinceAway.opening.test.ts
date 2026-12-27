import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ConversationPager } from "./conversationPager";
import { ConversationStore } from "./conversationStore";
import type { HistoryEntry } from "./history";
import type { ReadPositionList } from "./readPositions";
import { useNewSinceAway } from "./useNewSinceAway";
import { markWindowUsed } from "./windowUse";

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
  vi.unstubAllGlobals();
});

describe("opening a new all-unread conversation", () => {
  it.each([
    [
      "opens existing unread history as a return batch",
      false,
      "u0",
      entries.length,
    ],
    [
      "does not show a return batch on the first read from creation",
      true,
      undefined,
      0,
    ],
  ] as const)("%s", async (_name, fromCreation, first, total) => {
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
        fromCreation,
      }),
    );
    await act(async () => {
      await flush();
    });
    expect(store.readPosition(id)?.checkpoint).toBeUndefined();
    expect(result.current.first).toBe(first);
    expect(result.current.total).toBe(total);
    unmount();
    store.dispose();
  });

  it("does not count the time a tab was hidden toward a row's dwell", async () => {
    const store = new ConversationStore("person", pager);
    store.attachReadPositions("csrf");
    await flush();
    const viewport = document.createElement("div");
    const row = document.createElement("div");
    row.dataset.awayEntry = "u0";
    viewport.append(row);
    document.body.append(viewport);
    const bounds = new DOMRect(0, 0, 100, 100);
    vi.spyOn(viewport, "getClientRects").mockReturnValue([
      bounds,
    ] as unknown as DOMRectList);
    vi.spyOn(viewport, "getBoundingClientRect").mockReturnValue(bounds);
    vi.spyOn(row, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, 100, 25),
    );
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        disconnect() {}
      },
    );
    const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(false);
    const now = vi.spyOn(performance, "now").mockReturnValue(100);
    const report = vi.spyOn(store, "reportRowsRead");
    const feed = { current: viewport };
    const { result, unmount } = renderHook(() =>
      useNewSinceAway({
        scope: "scope",
        id,
        store,
        entries,
        timeline,
        feed,
        following: { current: false },
        hold: vi.fn(),
        skip: false,
      }),
    );
    try {
      act(() => result.current.place());
      act(() => markWindowUsed());
      expect(report).not.toHaveBeenCalled();
      now.mockReturnValue(300);
      hidden.mockReturnValue(true);
      act(() => {
        document.dispatchEvent(new Event("visibilitychange"));
      });
      now.mockReturnValue(4000);
      hidden.mockReturnValue(false);
      act(() => {
        document.dispatchEvent(new Event("visibilitychange"));
      });
      act(() => result.current.place());
      act(() => markWindowUsed());
      expect(report).not.toHaveBeenCalled();
      now.mockReturnValue(5000);
      act(() => markWindowUsed());
      expect(report).toHaveBeenCalledWith(
        id,
        expect.any(Array),
        [["u0", "u0"]],
        entries,
      );
    } finally {
      unmount();
      store.dispose();
      hidden.mockRestore();
      now.mockRestore();
    }
  });
});
