import { act, renderHook } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import type { Status } from "./conversations";
import { useReturnedMessages } from "./returnedMessages";
import type { ConversationDraft } from "./useConversationDraft";

const a = "aaaaaaaa-0000-4000-8000-00000000000a";

afterEach(() => sessionStorage.clear());

function source(initial: string) {
  let value = initial;
  const listeners = new Set<() => void>();
  const draft: ConversationDraft = {
    key: "nah:person:draft:pi:one",
    origin: undefined,
    wasWritten: () => false,
    get: () => value,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    change: (next) => {
      value = next;
      for (const listener of listeners) listener();
    },
  };
  return draft;
}

const status = (undelivered: { message_id: string; text: string }[]) =>
  ({ agent_id: "pi:one", undelivered }) as unknown as Status;

it("keeps the daemon copy for a send that keeps the draft, and replaces it otherwise", async () => {
  const draft = source("");
  const { result } = renderHook(() =>
    useReturnedMessages({
      identity: "person",
      id: "pi:one",
      csrf: "csrf",
      current: undefined,
      draftSource: draft,
      draftNow: () => draft.get(),
      changeDraft: draft.change,
      onLogin: () => {},
    }),
  );
  act(() =>
    result.current.restoreReturned(
      [{ message_id: a, text: "returned" }],
      () => "returned",
    ),
  );
  expect(result.current.hidden.has(a)).toBe(true);
  let replaces: string[] | undefined;
  let only: boolean | undefined;
  await act(async () => {
    await result.current.prepareSend("returned", true, async (ids, exact) => {
      replaces = ids;
      only = exact;
      return true;
    });
  });
  expect(replaces).toBeUndefined();
  expect(only).toBeUndefined();
  expect(result.current.hidden.has(a)).toBe(true);
  await act(async () => {
    await result.current.prepareSend("returned", false, async (ids, exact) => {
      replaces = ids;
      only = exact;
      return true;
    });
  });
  expect(replaces).toEqual([a]);
  expect(only).toBe(true);
});

it("retracts an untouched field when another tab acts, but not an edited one", () => {
  const props = (current?: Status) => ({
    identity: "person",
    id: "pi:one",
    csrf: "csrf",
    current,
    draftSource: draft,
    draftNow: () => draft.get(),
    changeDraft: draft.change,
    onLogin: () => {},
  });
  const draft = source("");
  const { result, rerender } = renderHook((p) => useReturnedMessages(p), {
    initialProps: props(),
  });
  act(() =>
    result.current.restoreReturned(
      [{ message_id: a, text: "returned" }],
      () => "returned",
    ),
  );
  rerender(props(status([{ message_id: a, text: "returned" }])));
  rerender(props(status([])));
  expect(draft.get()).toBe("");
  expect(result.current.hidden.has(a)).toBe(false);

  // Edited around the returned words: another tab's send leaves the draft.
  act(() =>
    result.current.restoreReturned(
      [{ message_id: a, text: "returned" }],
      () => "returned",
    ),
  );
  act(() => draft.change("returned plus my note"));
  rerender(props(status([{ message_id: a, text: "returned" }])));
  rerender(props(status([])));
  expect(draft.get()).toBe("returned plus my note");
  expect(result.current.hidden.has(a)).toBe(false);
});

it("does not attach a detached record's IDs to a later message", async () => {
  const draft = source("returned");
  const { result } = renderHook(() =>
    useReturnedMessages({
      identity: "person",
      id: "pi:one",
      csrf: "csrf",
      current: undefined,
      draftSource: draft,
      draftNow: () => draft.get(),
      changeDraft: draft.change,
      onLogin: () => {},
    }),
  );
  act(() =>
    result.current.restoreReturned(
      [{ message_id: a, text: "returned" }],
      (value) => value || "returned",
    ),
  );
  let replaces: string[] | undefined = ["sentinel"];
  act(() => {
    replaces = result.current.detachReturned("returned")?.replaces;
  });
  expect(replaces).toEqual([a]);
  act(() => draft.change("second"));
  let later: string[] | undefined = ["sentinel"];
  await act(async () => {
    await result.current.prepareSend("second", false, async (ids) => {
      later = ids;
      return true;
    });
  });
  expect(later).toBeUndefined();
});

it("restores a returned answer's reply target and drops it when the copy resolves", () => {
  const draft = source("");
  const replies: unknown[] = [];
  const props = (current?: Status) => ({
    identity: "person",
    id: "pi:one",
    csrf: "csrf",
    current,
    draftSource: draft,
    draftNow: () => draft.get(),
    changeDraft: draft.change,
    restoreReply: (reply: unknown) => replies.push(reply),
    onLogin: () => {},
  });
  const item = {
    message_id: a,
    text: "Musta",
    reply_to: { entry_key: "q1", excerpt: "Which colour?", question: true },
  };
  const { result, rerender } = renderHook((p) => useReturnedMessages(p), {
    initialProps: props(),
  });
  act(() =>
    result.current.restoreReturned([item], (value) => value || "Musta"),
  );
  expect(draft.get()).toBe("Musta");
  expect(replies.at(-1)).toEqual(item.reply_to);
  act(() => draft.change("Musta plus note"));
  rerender(props(status([item])));
  rerender(props(status([])));
  expect(replies.at(-1)).toBeUndefined();
});

it("restores the reply target from the tab's record after a reload", () => {
  const draft = source("");
  const restored = renderHook(() =>
    useReturnedMessages({
      identity: "person",
      id: "pi:one",
      csrf: "csrf",
      current: undefined,
      draftSource: draft,
      draftNow: () => draft.get(),
      changeDraft: draft.change,
      restoreReply: () => {},
      onLogin: () => {},
    }),
  );
  const item = {
    message_id: a,
    text: "Musta",
    reply_to: { entry_key: "q1", excerpt: "Which colour?", question: true },
  };
  act(() =>
    restored.result.current.restoreReturned(
      [item],
      (value) => value || "Musta",
    ),
  );
  restored.unmount();
  const draftAgain = source(draft.get());
  const reloaded: unknown[] = [];
  renderHook(() =>
    useReturnedMessages({
      identity: "person",
      id: "pi:one",
      csrf: "csrf",
      current: undefined,
      draftSource: draftAgain,
      draftNow: () => draftAgain.get(),
      changeDraft: draftAgain.change,
      restoreReply: (reply: unknown) => reloaded.push(reply),
      onLogin: () => {},
    }),
  );
  expect(reloaded.at(-1)).toEqual(item.reply_to);
});

it("keeps the returned answer's reply target when an edit drops the daemon copy", () => {
  const draft = source("");
  const replies: unknown[] = [];
  const item = {
    message_id: a,
    text: "Musta",
    reply_to: { entry_key: "q1", excerpt: "Which colour?", question: true },
  };
  const { result } = renderHook(() =>
    useReturnedMessages({
      identity: "person",
      id: "pi:one",
      csrf: "csrf",
      current: undefined,
      draftSource: draft,
      draftNow: () => draft.get(),
      changeDraft: draft.change,
      restoreReply: (reply: unknown) => replies.push(reply),
      onLogin: () => {},
    }),
  );
  act(() => result.current.restoreReturned([item], () => "Musta"));
  act(() => draft.change("Musta plus note"));
  expect(replies).toHaveLength(1);
  act(() => draft.change("Must"));
  expect(result.current.hidden.has(a)).toBe(false);
  expect(replies).toHaveLength(1);
  expect(replies.at(-1)).toEqual(item.reply_to);
});

it("does not tie a mixed returned set to one question", () => {
  const draft = source("");
  const replies: unknown[] = [];
  const { result } = renderHook(() =>
    useReturnedMessages({
      identity: "person",
      id: "pi:one",
      csrf: "csrf",
      current: undefined,
      draftSource: draft,
      draftNow: () => draft.get(),
      changeDraft: draft.change,
      restoreReply: (reply: unknown) => replies.push(reply),
      onLogin: () => {},
    }),
  );
  const merge = (before: string, returned: string) =>
    before ? `${before}\n\n${returned}` : returned;
  act(() =>
    result.current.restoreReturned(
      [
        {
          message_id: a,
          text: "Musta",
          reply_to: {
            entry_key: "q1",
            excerpt: "Which colour?",
            question: true,
          },
        },
        {
          message_id: "bbbbbbbb-0000-4000-8000-00000000000b",
          text: "ja muuta",
        },
      ],
      merge,
    ),
  );
  expect(draft.get()).toBe("> Which colour?\n\nMusta\n\nja muuta");
  expect(replies.at(-1)).toBeUndefined();
  act(() => draft.change("> Which colour?\n\nMusta"));
  expect(replies.at(-1)).toBeUndefined();
});

it("quotes each returned answer above it when one quote cannot carry both", async () => {
  const draft = source("");
  const replies: unknown[] = [];
  const { result } = renderHook(() =>
    useReturnedMessages({
      identity: "person",
      id: "pi:one",
      csrf: "csrf",
      current: undefined,
      draftSource: draft,
      draftNow: () => draft.get(),
      changeDraft: draft.change,
      restoreReply: (reply: unknown) => replies.push(reply),
      onLogin: () => {},
    }),
  );
  const items = [
    {
      message_id: a,
      text: "White",
      reply_to: {
        entry_key: "q1",
        excerpt: "The gate's colour?",
        question: true,
      },
    },
    {
      message_id: "bbbbbbbb-0000-4000-8000-00000000000b",
      text: "Black",
      reply_to: {
        entry_key: "q2",
        excerpt: "The mailbox's colour?",
        question: true,
      },
    },
  ];
  act(() =>
    result.current.restoreReturned(items, (before, returned) =>
      before ? `${before}\n\n${returned}` : returned,
    ),
  );
  expect(draft.get()).toBe(
    "> The gate's colour?\n\nWhite\n\n> The mailbox's colour?\n\nBlack",
  );
  expect(replies.at(-1)).toBeUndefined();
  let replaces: string[] | undefined;
  let only: boolean | undefined;
  await act(async () => {
    await result.current.prepareSend(draft.get(), false, async (ids, exact) => {
      replaces = ids;
      only = exact;
      return true;
    });
  });
  expect(replaces).toEqual(items.map((item) => item.message_id));
  expect(only).toBe(true);
});

it("quotes a returned answer beside a draft", () => {
  const draft = source("My own note");
  const replies: unknown[] = [];
  const { result } = renderHook(() =>
    useReturnedMessages({
      identity: "person",
      id: "pi:one",
      csrf: "csrf",
      current: undefined,
      draftSource: draft,
      draftNow: () => draft.get(),
      changeDraft: draft.change,
      restoreReply: (reply: unknown) => replies.push(reply),
      onLogin: () => {},
    }),
  );
  act(() =>
    result.current.restoreReturned(
      [
        {
          message_id: a,
          text: "Black",
          reply_to: {
            entry_key: "q1",
            excerpt: "The gate's colour?\n\nChoose one.",
            question: true,
          },
        },
      ],
      (before, returned) => `${before}\n\n${returned}`,
    ),
  );
  expect(draft.get()).toBe(
    "My own note\n\n> The gate's colour?\n> \n> Choose one.\n\nBlack",
  );
  expect(replies.at(-1)).toBeUndefined();
});

it("keeps the reply target and plain text for one returned answer", () => {
  const draft = source("");
  const replies: unknown[] = [];
  const item = {
    message_id: a,
    text: "Musta",
    reply_to: { entry_key: "q1", excerpt: "Which colour?", question: true },
  };
  const { result } = renderHook(() =>
    useReturnedMessages({
      identity: "person",
      id: "pi:one",
      csrf: "csrf",
      current: undefined,
      draftSource: draft,
      draftNow: () => draft.get(),
      changeDraft: draft.change,
      restoreReply: (reply: unknown) => replies.push(reply),
      onLogin: () => {},
    }),
  );
  act(() =>
    result.current.restoreReturned([item], (before, returned) =>
      before ? `${before}\n\n${returned}` : returned,
    ),
  );
  expect(draft.get()).toBe("Musta");
  expect(replies.at(-1)).toEqual(item.reply_to);
});

it("keeps the inline form when one returned answer is edited away", () => {
  const draft = source("");
  const replies: unknown[] = [];
  const items = [
    {
      message_id: a,
      text: "White",
      reply_to: {
        entry_key: "q1",
        excerpt: "The gate's colour?",
        question: true,
      },
    },
    {
      message_id: "bbbbbbbb-0000-4000-8000-00000000000b",
      text: "Black",
      reply_to: {
        entry_key: "q2",
        excerpt: "The mailbox's colour?",
        question: true,
      },
    },
  ];
  const { result } = renderHook(() =>
    useReturnedMessages({
      identity: "person",
      id: "pi:one",
      csrf: "csrf",
      current: undefined,
      draftSource: draft,
      draftNow: () => draft.get(),
      changeDraft: draft.change,
      restoreReply: (reply: unknown) => replies.push(reply),
      onLogin: () => {},
    }),
  );
  act(() =>
    result.current.restoreReturned(items, (before, returned) =>
      before ? `${before}\n\n${returned}` : returned,
    ),
  );
  act(() =>
    draft.change(
      "> The gate's colour?\n\nGreen\n\n> The mailbox's colour?\n\nBlack",
    ),
  );
  expect(replies.at(-1)).toBeUndefined();
  expect(draft.get()).toBe(
    "> The gate's colour?\n\nGreen\n\n> The mailbox's colour?\n\nBlack",
  );
  const saved = draft.get();
  const reloaded: unknown[] = [];
  renderHook(() =>
    useReturnedMessages({
      identity: "person",
      id: "pi:one",
      csrf: "csrf",
      current: undefined,
      draftSource: source(saved),
      draftNow: () => saved,
      changeDraft: () => {},
      restoreReply: (reply: unknown) => reloaded.push(reply),
      onLogin: () => {},
    }),
  );
  expect(reloaded).toHaveLength(0);
});

it("quotes an edited single answer before a second returned answer", () => {
  const draft = source("");
  const replies: unknown[] = [];
  const gate = {
    message_id: a,
    text: "White",
    reply_to: {
      entry_key: "q1",
      excerpt: "The gate's colour?",
      question: true,
    },
  };
  const mailbox = {
    message_id: "bbbbbbbb-0000-4000-8000-00000000000b",
    text: "Black",
    reply_to: {
      entry_key: "q2",
      excerpt: "The mailbox's colour?",
      question: true,
    },
  };
  const { result } = renderHook(() =>
    useReturnedMessages({
      identity: "person",
      id: "pi:one",
      csrf: "csrf",
      current: undefined,
      draftSource: draft,
      draftNow: () => draft.get(),
      changeDraft: draft.change,
      restoreReply: (reply: unknown) => replies.push(reply),
      onLogin: () => {},
    }),
  );
  const merge = (before: string, returned: string) =>
    before ? `${before}\n\n${returned}` : returned;
  act(() => result.current.restoreReturned([gate], merge));
  expect(replies.at(-1)).toEqual(gate.reply_to);
  act(() => draft.change("White, matte"));
  act(() => result.current.restoreReturned([mailbox], merge));
  expect(draft.get()).toBe(
    "> The gate's colour?\n\nWhite, matte\n\n> The mailbox's colour?\n\nBlack",
  );
  expect(replies.at(-1)).toBeUndefined();
});
