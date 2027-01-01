import { act, fireEvent, render, renderHook } from "@testing-library/react";
import { type ReactNode, Suspense, startTransition, useState } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { Composer } from "../components/composer/Composer";
import { uploadAttachment } from "./attachments";
import { NotAdmitted, send } from "./conversations";
import { adoptCreation, creationKeys } from "./firstMessages";
import { readHeld, useHeldMessages } from "./heldMessages";
import {
  DraftValue,
  mergeReturnedDraft,
  useConversationDraft,
  useDraftValue,
} from "./useConversationDraft";

vi.mock("./attachments", async (actual) => ({
  ...(await actual<typeof import("./attachments")>()),
  uploadAttachment: vi.fn(),
}));
vi.mock("./conversations", async (actual) => ({
  ...(await actual<typeof import("./conversations")>()),
  send: vi.fn(),
}));
const noop = () => {};
afterEach(() => sessionStorage.clear());

it("publishes text edits only to the field when the parent's draft predicate does not change", () => {
  const rendered = vi.fn();
  function View() {
    const source = useConversationDraft("person", "workspace", "existing");
    const nonempty = useDraftValue(source, (value) => !!value.trim());
    rendered(nonempty);
    return (
      <DraftValue source={source}>
        {(value) => (
          <textarea
            value={value}
            onChange={(event) => source.change(event.target.value)}
          />
        )}
      </DraftValue>
    );
  }
  const field = render(<View />).getByRole("textbox") as HTMLTextAreaElement;
  fireEvent.change(field, { target: { value: "a" } });
  rendered.mockClear();
  fireEvent.change(field, { target: { value: "ab" } });
  expect(field.value).toBe("ab");
  expect(rendered).not.toHaveBeenCalled();
  fireEvent.change(field, { target: { value: "" } });
  expect(rendered).toHaveBeenLastCalledWith(false);
});

it("keeps an edit locally when another tab consumed the displayed draft first", async () => {
  const key = "nah:person:creating:opening";
  localStorage.setItem(
    key,
    JSON.stringify({
      workspaceId: "workspace",
      creationKey: "opening",
      returned: true,
      draft: "Old words",
    }),
  );
  const lock = vi.fn(async (_key, _options, commit: () => unknown) => {
    localStorage.removeItem(key);
    window.dispatchEvent(new StorageEvent("storage", { key }));
    return commit();
  });
  vi.stubGlobal("navigator", { locks: { request: lock } });
  try {
    const { result } = renderHook(() =>
      useConversationDraft("person", "workspace"),
    );
    expect(result.current.get()).toBe("Old words");
    await act(async () => {
      result.current.edit("The replacement I typed");
      await result.current.finishEdit();
    });
    expect(lock).toHaveBeenCalledOnce();
    expect(result.current.get()).toBe("The replacement I typed");
    expect(result.current.returned().size).toBe(0);
    expect(sessionStorage.getItem(result.current.key)).toBe(
      "The replacement I typed",
    );
    expect(localStorage.getItem(key)).toBeNull();
  } finally {
    localStorage.removeItem(key);
    vi.unstubAllGlobals();
  }
});

it("does not carry a draft to another workspace, identity or existing conversation", () => {
  const { result, rerender } = renderHook(
    ({ identity, workspace, id }) =>
      useConversationDraft(identity, workspace, id),
    {
      initialProps: {
        identity: "person",
        workspace: "one",
        id: undefined as string | undefined,
      },
    },
  );
  act(() => result.current.change("private creation"));
  rerender({ identity: "other", workspace: "one", id: "created" });
  expect(result.current.get()).toBe("");
  rerender({ identity: "person", workspace: "two", id: undefined });
  expect(result.current.get()).toBe("");
  rerender({ identity: "person", workspace: "one", id: undefined });
  expect(result.current.get()).toBe("private creation");
  rerender({ identity: "person", workspace: "one", id: "created" });
  expect(result.current.get()).toBe("private creation");
  sessionStorage.setItem("nah:person:draft:existing", "existing draft");
  rerender({ identity: "person", workspace: "one", id: "existing" });
  expect(result.current.get()).toBe("existing draft");
});

it("puts a late return into the saved draft off-screen, but not after identity storage was cleared", () => {
  const { result, unmount } = renderHook(() =>
    useConversationDraft("person", "workspace", "existing"),
  );
  const { key, change } = result.current;
  act(() => change("unsent"));
  unmount();
  const restore = (draft: string) => `returned\n\n${draft}`;
  mergeReturnedDraft(key, restore);
  expect(sessionStorage.getItem(key)).toBe("returned\n\nunsent");
  const reopened = renderHook(() =>
    useConversationDraft("person", "workspace", "existing"),
  );
  sessionStorage.clear();
  // The old field can still be mounted when sign-out clears its storage.
  mergeReturnedDraft(key, restore);
  expect(sessionStorage.getItem(key)).toBeNull();
  expect(reopened.result.current.get()).toBe("returned\n\nunsent");
});

it("keeps a prepared draft adopted before the creation view first renders", () => {
  // A start-page goal prepares the draft and starts creation; the daemon's
  // reply can be adopted before the routed creation view commits.
  const id = "pi:33333333-3333-4333-8333-333333333333";
  sessionStorage.setItem(
    creationKeys("person", "workspace").draft,
    "/skill:korjaa-ongelma [kuvaile havainto]",
  );
  adoptCreation("person", "workspace", id);
  const { result, rerender } = renderHook(
    ({ id }) => useConversationDraft("person", "workspace", id),
    { initialProps: { id: undefined as string | undefined } },
  );
  expect(result.current.get()).toBe("");
  rerender({ id });
  expect(result.current.get()).toBe("/skill:korjaa-ongelma [kuvaile havainto]");
  expect(sessionStorage.getItem(`nah:person:draft:${id}`)).toBe(
    "/skill:korjaa-ongelma [kuvaile havainto]",
  );
});

it.each([
  ["before", "workspace"],
  ["during", "workspace"],
  ["after", "workspace"],
  ["before", "worktree"],
  ["during", "worktree"],
  ["after", "worktree"],
])(
  "keeps all six uploads when the first answers %s handover to %s",
  async (order, destination) => {
    const id = "pi:11111111-1111-4111-8111-111111111111";
    const references = Array.from(
      { length: 6 },
      (_, i) =>
        `[file-${i}.txt](/api/v1/attachments/22222222-2222-4222-8222-22222222222${i})`,
    );
    const replies: (() => void)[] = [];
    vi.mocked(uploadAttachment).mockImplementation(
      () =>
        new Promise((resolve) => {
          const reference = references[replies.length];
          replies.push(() =>
            resolve({ reference } as Awaited<
              ReturnType<typeof uploadAttachment>
            >),
          );
        }),
    );
    let created = (_id: string) => {};
    let release = () => {};
    let ready = false;
    let attempted = false;
    const pending = new Promise<void>((resolve) => {
      release = resolve;
    });
    function Gate({
      agent,
      children,
    }: {
      agent?: string;
      children: ReactNode;
    }) {
      if (agent && !ready) {
        attempted = true;
        throw pending;
      }
      return children;
    }
    function View({ agent }: { agent?: string }) {
      const source = useConversationDraft(
        "person",
        agent ? destination : "workspace",
        agent,
      );
      const draft = useDraftValue(source, (value) => value);
      return (
        <Gate agent={agent}>
          <Composer
            value={draft}
            onChange={source.change}
            csrf="csrf"
            activity="idle"
            selectedWorkingMode="steer"
            onSendNow={noop}
            onSteer={noop}
            onFollowUp={noop}
            onModeChange={noop}
          />
        </Gate>
      );
    }
    function App() {
      const [agent, setAgent] = useState<string>();
      created = setAgent;
      return (
        <Suspense fallback={null}>
          <View agent={agent} />
        </Suspense>
      );
    }
    const view = render(<App />);
    const field = view.getByRole("textbox");
    fireEvent.drop(document, {
      dataTransfer: {
        files: references.map(
          (_, i) => new File(["synthetic"], `file-${i}.txt`),
        ),
        types: ["Files"],
      },
    });
    expect(replies).toHaveLength(1);
    if (order === "before") await act(async () => replies[0]());
    // App receives creation while upload is held, then React renders the ID
    // view but cannot commit it yet. No timing or CPU-load assumption.
    await act(async () => {
      adoptCreation("person", "workspace", id);
      startTransition(() => created(id));
    });
    expect(attempted).toBe(true);
    if (order === "during") await act(async () => replies[0]());
    await act(async () => {
      ready = true;
      release();
    });
    if (order === "after") await act(async () => replies[0]());
    for (let i = 1; i < 6; i++) {
      expect(replies).toHaveLength(i + 1);
      await act(async () => replies[i]());
    }
    expect(field.isConnected).toBe(true);
    expect(view.getAllByTestId("attachment-chip")).toHaveLength(6);
    expect(sessionStorage.getItem(`nah:person:draft:${id}`)).toBe(
      references.join("\n"),
    );
    expect(
      sessionStorage.getItem(creationKeys("person", "workspace").draft),
    ).toBeNull();
    view.unmount();
  },
);

it("waits for committed worktree handover before posting held messages and returning a refusal", async () => {
  const id = "created";
  let created = (_id: string) => {};
  let release = () => {};
  let ready = false;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  vi.mocked(send).mockReset();
  vi.mocked(send).mockRejectedValueOnce(new NotAdmitted());
  vi.mocked(send).mockResolvedValue({} as Awaited<ReturnType<typeof send>>);
  const entries: never[] = [];
  const refresh = async () => {};
  function Gate({ agent, children }: { agent?: string; children: ReactNode }) {
    if (agent && !ready) throw pending;
    return children;
  }
  function View({ agent }: { agent?: string }) {
    const workspaceId = agent ? "worktree" : "workspace";
    const source = useConversationDraft("person", workspaceId, agent);
    const draft = useDraftValue(source, (value) => value);
    const held = useHeldMessages({
      identity: "person",
      workspaceId,
      id: agent,
      csrf: "csrf",
      entries,
      draftNow: source.get,
      changeDraft: source.change,
      refresh,
      onLogin: noop,
    });
    return (
      <Gate agent={agent}>
        <button
          type="button"
          data-testid="first"
          onClick={() => held.submit("first")}
        />
        <button
          type="button"
          data-testid="second"
          onClick={() => held.submit("second")}
        />
        <output data-testid="draft">{draft}</output>
      </Gate>
    );
  }
  function App() {
    const [agent, setAgent] = useState<string>();
    created = setAgent;
    return (
      <Suspense fallback={null}>
        <View agent={agent} />
      </Suspense>
    );
  }
  const view = render(<App />);
  fireEvent.click(view.getByTestId("first"));
  await act(async () => {
    adoptCreation("person", "workspace", id);
    startTransition(() => created(id));
  });
  await act(async () => fireEvent.click(view.getByTestId("second")));
  expect(send).not.toHaveBeenCalled();
  await act(async () => {
    ready = true;
    release();
  });
  expect(vi.mocked(send).mock.calls.map((call) => call[1])).toEqual([
    "first",
    "second",
  ]);
  expect(view.getByTestId("draft").textContent).toBe("first");
  expect(sessionStorage.getItem(`nah:person:draft:${id}`)).toBe("first");
  expect(
    readHeld(`nah:person:held:${id}`).map((message) => message.text),
  ).toEqual(["second"]);
  expect(readHeld(creationKeys("person", "workspace").held)).toEqual([]);
});
