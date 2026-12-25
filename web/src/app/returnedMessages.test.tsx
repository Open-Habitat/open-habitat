import { act, renderHook } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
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
  await act(async () => {
    await result.current.prepareSend("returned", true, async (ids) => {
      replaces = ids;
      return true;
    });
  });
  expect(replaces).toBeUndefined();
  expect(result.current.hidden.has(a)).toBe(true);
  await act(async () => {
    await result.current.prepareSend("returned", false, async (ids) => {
      replaces = ids;
      return true;
    });
  });
  expect(replaces).toEqual([a]);
});
