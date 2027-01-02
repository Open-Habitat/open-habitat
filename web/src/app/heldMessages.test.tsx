import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as conversations from "./conversations";
import {
  joinedHeldInHistory,
  restoreToDraft,
  useHeldMessages,
  waitingMessages,
  writeHeld,
} from "./heldMessages";
import type { HistoryEntry } from "./history";

const a = "aaaaaaaa-0000-4000-8000-00000000000a";
const b = "aaaaaaaa-0000-4000-8000-00000000000b";
const c = "aaaaaaaa-0000-4000-8000-00000000000c";

describe("waiting messages", () => {
  it("draws each held message once, the daemon's order first", () => {
    // b was posted by this tab and is now held; c is still being posted; a
    // came from another tab. A message must never appear twice.
    const view = waitingMessages(
      [
        { command_id: b, text: "toinen", posted: true },
        { command_id: c, text: "kolmas", posted: false },
      ],
      [
        { command_id: a, text: "ensimmäinen" },
        { command_id: b, text: "toinen" },
      ],
      "starting",
    );
    expect(view.map((v) => [v.command_id, v.state])).toEqual([
      [a, "waiting"],
      [b, "waiting"],
      [c, "waiting"],
    ]);
  });

  it("lets one native joined prompt replace all its still-held bubbles", () => {
    const local = [
      { command_id: a, text: "first", posted: true, preexisting: ["old"] },
      { command_id: b, text: "second", posted: true, preexisting: ["old"] },
      { command_id: c, text: "third", posted: false },
    ];
    const waiting = waitingMessages(local, local.slice(0, 2), "starting");
    const user = (entry_key: string, text: string): HistoryEntry => ({
      entry_key,
      kind: "user",
      content: { complete: true, text, media_type: "text/plain" },
    });
    expect(
      joinedHeldInHistory(waiting, local, [user("old", "first\n\nsecond")]),
    ).toEqual(new Map());
    expect(
      joinedHeldInHistory(waiting, local, [user("new", "first\n\nsecond")]),
    ).toEqual(
      new Map([
        [a, "new"],
        [b, "new"],
      ]),
    );
    expect(
      joinedHeldInHistory(waiting, local, [
        user("new", "first\n\nsecond\n\nthird"),
      ]),
    ).toEqual(new Map());
  });

  it("marks held messages failed after a failed start, but not unposted ones", () => {
    const view = waitingMessages(
      [{ command_id: c, text: "kolmas", posted: false }],
      [{ command_id: a, text: "ensimmäinen" }],
      "start_failed",
    );
    expect(view.map((v) => v.state)).toEqual(["failed", "waiting"]);
  });

  // The hook drops a delivered message once native history shows it; until
  // then its bubble stays, so the native message replaces it without a gap.
  // One whose outcome is unknown has its text back in the field instead.
  it("keeps a delivered message visible and an uncertain one out", () => {
    const view = waitingMessages(
      [
        { command_id: a, text: "epävarma", posted: true, uncertain: true },
        { command_id: b, text: "perillä", posted: true, delivered: 1 },
      ],
      [],
      "stopped",
    );
    expect(view).toEqual([
      {
        command_id: b,
        text: "perillä",
        state: "waiting",
        presentationOnly: true,
      },
    ]);
  });
});

it("returns taken-back messages ahead of the draft, in order", () => {
  expect(restoreToDraft(["yksi", "kaksi"], "luonnos")).toBe(
    "yksi\n\nkaksi\n\nluonnos",
  );
  expect(restoreToDraft(["yksi"], "  ")).toBe("yksi");
});

describe("a delivered message's grace", () => {
  it("ends when the history shows the message inside a joined prompt", () => {
    const key = "nah:person:held:pi:joined";
    // The first one's own copy is already gone; the daemon joined them.
    writeHeld(key, [
      { command_id: b, text: "toinen", posted: true, delivered: Date.now() },
    ]);
    const props = {
      id: "pi:joined",
      identity: "person",
      workspaceId: "ws",
      current: undefined,
      entries: [] as HistoryEntry[],
      draftNow: () => "",
      changeDraft: () => {},
      refresh: async () => {},
      onLogin: () => {},
    };
    const { result, rerender } = renderHook((p) => useHeldMessages(p), {
      initialProps: props,
    });
    expect(result.current.waiting).toHaveLength(1);
    rerender({
      ...props,
      entries: [
        {
          entry_key: "u1",
          kind: "user",
          content: { complete: true, text: "ensimmäinen\n\ntoinen" },
        } as unknown as HistoryEntry,
      ],
    });
    expect(result.current.waiting).toHaveLength(0);
    sessionStorage.clear();
  });
  it.each([false, true])(
    "expires an ordinary delivery but keeps an opening until history (opening=%s)",
    (opening) => {
      vi.useFakeTimers();
      try {
        const key = "nah:person:held:pi:grace";
        writeHeld(key, [
          {
            command_id: a,
            text: "perillä",
            posted: true,
            delivered: Date.now(),
            opening,
          },
        ]);
        const props = {
          id: "pi:grace",
          identity: "person",
          workspaceId: "ws",
          current: undefined,
          entries: [] as HistoryEntry[],
          draftNow: () => "",
          changeDraft: () => {},
          refresh: async () => {},
          onLogin: () => {},
        };
        const { result, rerender } = renderHook((p) => useHeldMessages(p), {
          initialProps: props,
        });
        expect(result.current.waiting).toHaveLength(1);
        act(() => {
          vi.advanceTimersByTime(9000);
        });
        rerender({ ...props, entries: [] });
        act(() => {
          vi.advanceTimersByTime(1000);
        });
        expect(result.current.waiting).toHaveLength(opening ? 1 : 0);
        rerender({
          ...props,
          entries: [
            {
              entry_key: "u1",
              kind: "user",
              content: { complete: true, text: "perillä" },
            } as unknown as HistoryEntry,
          ],
        });
        expect(result.current.waiting).toHaveLength(0);
      } finally {
        vi.useRealTimers();
        sessionStorage.clear();
      }
    },
  );
});

// Jari 9.11.2026: a held message whose outcome turned unknown stayed as a
// dashed bubble while a warning claimed its text was in the field.
describe("an outcome learnt from the receipt", () => {
  const key = "nah:person:held:pi:outcome";
  const setup = (
    receipt: string | undefined,
    draft = "",
    posted = true,
    alreadyDrafted = () => false,
  ) => {
    writeHeld(key, [{ command_id: a, text: "isot liitteet", posted }]);
    vi.spyOn(conversations, "sendReceipt").mockResolvedValue(
      receipt as conversations.Receipt | undefined,
    );
    const changeDraft = vi.fn();
    const props = {
      id: "pi:outcome",
      csrf: "csrf",
      identity: "person",
      workspaceId: "ws",
      current: {
        state: "stopped",
        held: [],
      } as unknown as conversations.Status,
      entries: [] as HistoryEntry[],
      draftNow: () => draft,
      changeDraft,
      refresh: async () => {},
      onLogin: () => {},
      onOwned: vi.fn(),
      alreadyDrafted,
    };
    const hook = renderHook((p) => useHeldMessages(p), { initialProps: props });
    return { ...hook, changeDraft, props };
  };
  afterEach(() => {
    vi.restoreAllMocks();
    sessionStorage.clear();
  });
  it("gives an unknown one back to the field instead of drawing it", async () => {
    const { result, changeDraft } = setup(undefined);
    await waitFor(() =>
      expect(result.current.uncertain).toEqual(["isot liitteet"]),
    );
    expect(result.current.waiting).toEqual([]);
    expect(changeDraft).toHaveBeenCalledWith("isot liitteet");
  });
  it("checks an inherited tab copy rather than posting it from its stale flag", async () => {
    const post = vi.spyOn(conversations, "send").mockResolvedValue("held");
    const { result } = setup(undefined, "", false);
    await waitFor(() => expect(result.current.uncertain).toHaveLength(1));
    expect(post).not.toHaveBeenCalled();
  });
  it("leaves one the conversation shows as not delivered to the daemon", async () => {
    const { result, changeDraft, props } = setup("kept");
    await waitFor(() => expect(result.current.local).toEqual([]));
    expect(changeDraft).not.toHaveBeenCalled();
    expect(props.onOwned).toHaveBeenCalledExactlyOnceWith(a);
  });
  it("clears an untouched field once the conversation shows the message", async () => {
    const { result, rerender, changeDraft, props } = setup(undefined);
    await waitFor(() => expect(result.current.uncertain).toHaveLength(1));
    changeDraft.mockClear();
    rerender({
      ...props,
      draftNow: () => "isot liitteet",
      current: {
        state: "stopped",
        held: [],
        undelivered: [{ message_id: a, text: "isot liitteet" }],
      } as unknown as conversations.Status,
    });
    await waitFor(() => expect(result.current.uncertain).toEqual([]));
    expect(changeDraft).toHaveBeenCalledWith("");
  });
  it("holds a replacement until the receipt resolves, then retracts only the restored prefix", async () => {
    const { result, rerender, changeDraft, props } = setup(
      undefined,
      "Draft after the send",
    );
    await waitFor(() => expect(result.current.uncertain).toHaveLength(1));
    act(() => result.current.submit("isot liitteet\n\nDraft after the send"));
    expect(result.current.local).toHaveLength(1);
    expect(changeDraft).toHaveBeenLastCalledWith(
      "isot liitteet\n\nDraft after the send",
    );
    vi.mocked(conversations.sendReceipt).mockResolvedValue("accepted");
    rerender({
      ...props,
      draftNow: () => "isot liitteet\n\nDraft after the send",
      current: { ...props.current },
    });
    await waitFor(() => expect(result.current.uncertain).toEqual([]));
    expect(changeDraft).toHaveBeenLastCalledWith("Draft after the send");
  });
  it("does not settle an unknown send from a later prompt containing its words", async () => {
    const { result, rerender, changeDraft, props } = setup(undefined);
    await waitFor(() => expect(result.current.uncertain).toHaveLength(1));
    changeDraft.mockClear();
    rerender({
      ...props,
      draftNow: () => "isot liitteet",
      entries: [
        {
          entry_key: "u1",
          kind: "user",
          content: { complete: true, text: "Do not send isot liitteet yet." },
        } as unknown as HistoryEntry,
      ],
    });
    expect(result.current.uncertain).toEqual(["isot liitteet"]);
    expect(changeDraft).not.toHaveBeenCalled();
  });
  it("clears the field once history shows the unknown one arrived", async () => {
    const { result, rerender, changeDraft, props } = setup(undefined);
    await waitFor(() => expect(result.current.uncertain).toHaveLength(1));
    changeDraft.mockClear();
    rerender({
      ...props,
      draftNow: () => "isot liitteet",
      entries: [
        {
          entry_key: "u1",
          kind: "user",
          content: {
            complete: true,
            text: "isot liitteet\nAttachment path: /x",
          },
        } as unknown as HistoryEntry,
      ],
    });
    await waitFor(() => expect(result.current.uncertain).toEqual([]));
    expect(changeDraft).toHaveBeenCalledWith("");
  });
  it("retires an own answer's safety copy when history settles a missing receipt", async () => {
    const { result, rerender, changeDraft, props } = setup(
      undefined,
      "",
      true,
      () => true,
    );
    await waitFor(() => expect(result.current.uncertain).toHaveLength(1));
    expect(changeDraft).not.toHaveBeenCalled();
    rerender({
      ...props,
      entries: [
        {
          entry_key: "u1",
          kind: "user",
          content: { complete: true, text: "isot liitteet" },
        } as HistoryEntry,
      ],
    });
    await waitFor(() => expect(result.current.local).toEqual([]));
    expect(props.onOwned).toHaveBeenCalledExactlyOnceWith(a);
    expect(changeDraft).not.toHaveBeenCalled();
  });
  it("says why an undelivered one is back, until the next send", async () => {
    const { result, changeDraft } = setup("undelivered");
    await waitFor(() => expect(result.current.noticeLasts).toBe(true));
    expect(result.current.notice).toMatch(/keskeytyi/);
    expect(result.current.waiting).toEqual([]);
    expect(result.current.uncertain).toEqual([]);
    expect(changeDraft).toHaveBeenCalledWith("isot liitteet");
  });
});
