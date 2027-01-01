import { afterEach, expect, it, vi } from "vitest";
import { send, sendReceipt } from "./conversations";

vi.mock("./conversations", async (original) => ({
  ...(await original<typeof import("./conversations")>()),
  send: vi.fn(),
  sendReceipt: vi.fn(),
}));

const person = "person";
const ws = "ws_recovery123";
const idA = "pi:11111111-1111-4111-8111-111111111111";
const idB = "pi:22222222-2222-4222-8222-222222222222";
const fresh = async () => {
  vi.resetModules();
  return import("./firstMessages");
};
type Tab = Awaited<ReturnType<typeof fresh>>;
type Agent = Parameters<Tab["recoverPendingCreations"]>[1][number];

function lockModel() {
  const held = new Map<string, { tab: number }>();
  let tab = 0;
  vi.stubGlobal("navigator", {
    locks: {
      async request(
        name: string,
        options: { ifAvailable: boolean } | ((lock: object) => unknown),
        accept?: (lock: object | null) => unknown,
      ) {
        const token = { tab };
        if (held.has(name)) {
          if (typeof options === "function")
            throw new Error("creation keys must be unique");
          if (options.ifAvailable) return accept?.(null);
          while (held.has(name)) await Promise.resolve();
        }
        held.set(name, token);
        try {
          return await (accept
            ? accept(token)
            : options instanceof Function && options(token));
        } finally {
          if (held.get(name) === token) held.delete(name);
        }
      },
    },
  });
  return {
    use: (owner: number) => {
      tab = owner;
    },
    close: (owner: number) => {
      for (const [name, token] of held)
        if (token.tab === owner) held.delete(name);
    },
  };
}

function seed(text: string) {
  return { held: [{ command_id: crypto.randomUUID(), text, posted: false }] };
}

function displayed(tab: Tab) {
  const versions = new Map<string, string>();
  tab.recoveredCreationDraft(person, ws, undefined, "", versions);
  return versions;
}

function editReturned(tab: Tab, text: string) {
  return tab.editReturnedCreationDraft(person, ws, displayed(tab), text);
}

afterEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

it("does not adopt a proven creation while its originating tab is still alive", async () => {
  const model = lockModel();
  const owner = await fresh();
  sessionStorage.setItem(
    owner.creationKeys(person, ws).held,
    JSON.stringify(seed("Tab A words").held),
  );
  const creation_key = await owner.rememberPendingCreation(person, ws);
  const agents = [{ agent_id: idA, workspace_id: ws, creation_key }];
  sessionStorage.clear();
  model.use(1);
  const other = await fresh();
  expect(await other.recoverPendingCreations(person, agents)).toEqual([]);
  expect(
    localStorage.getItem(`nah:${person}:creating:${creation_key}`),
  ).toContain("Tab A words");
  model.close(0);
  const alsoOther = await fresh();
  const recovered = await Promise.all([
    other.recoverPendingCreations(person, agents),
    alsoOther.recoverPendingCreations(person, agents),
  ]);
  expect(recovered.flat()).toEqual([{ workspaceId: ws, agentId: idA }]);
  expect(
    localStorage.getItem(`nah:${person}:creating:${creation_key}`),
  ).toContain("Tab A words");
  expect(sessionStorage.getItem(`nah:${person}:held:${idA}`)).toBeNull();
});

it("does not deliver the session copy a reload inherited as a second send", async () => {
  const locks = lockModel();
  const original = await fresh();
  const message = seed("Only the durable attempt delivers these words");
  const keys = original.creationKeys(person, ws);
  sessionStorage.setItem(keys.held, JSON.stringify(message.held));
  const creation_key = await original.rememberPendingCreation(person, ws);
  locks.close(0);
  locks.use(1);
  const reloaded = await fresh();
  await reloaded.recoverPendingCreations(person, [
    { agent_id: idA, workspace_id: ws, creation_key },
  ]);
  reloaded.adoptCreation(person, ws, idA); // the reloaded view attaches its ID
  expect(sessionStorage.getItem(keys.held)).toBeNull();
  expect(sessionStorage.getItem(`nah:${person}:held:${idA}`)).toBeNull();
  expect(reloaded.creationMessages(person, idA)).toEqual(message.held);
});

it("does not give a new attempt to an older view that attaches without its creation key", async () => {
  lockModel();
  const tab = await fresh();
  const words = seed("Words for the later conversation");
  sessionStorage.setItem(
    tab.creationKeys(person, ws).held,
    JSON.stringify(words.held),
  );
  const ownKey = await tab.rememberPendingCreation(person, ws);
  tab.adoptCreation(person, ws, idA);
  expect(tab.creationMessages(person, idA)).toEqual([]);
  expect(sessionStorage.getItem(`nah:${person}:held:${idA}`)).toBeNull();
  tab.adoptCreation(person, ws, idB, ownKey);
  expect(tab.creationMessages(person, idB)).toEqual(words.held);
});

it("returns orphaned words without proof as a durable unsent draft", async () => {
  const model = lockModel();
  const owner = await fresh();
  await owner.rememberPendingCreation(person, ws, seed("First words"));
  model.close(0);
  model.use(1);
  const other = await fresh();
  const agents = [{ agent_id: idB, workspace_id: ws }];
  // A snapshot without a subsequent catalog cannot prove absence.
  expect(await other.recoverPendingCreations(person, agents)).toEqual([]);
  expect(other.recoveredCreationDraft(person, ws, undefined, "")).toBe("");
  expect(
    await other.recoverPendingCreations(person, agents, undefined, true),
  ).toEqual([{ workspaceId: ws }]);
  expect(other.creationMessages(person, idB)).toEqual([]);
  expect(
    other.recoveredCreationDraft(person, ws, undefined, "later edit"),
  ).toBe("First words\n\nlater edit");
  const reopened = await fresh();
  expect(reopened.recoveredCreationDraft(person, ws, undefined, "")).toBe(
    "First words",
  );
  await editReturned(reopened, "First word, edited");
  expect(
    (await fresh()).recoveredCreationDraft(person, ws, undefined, ""),
  ).toBe("First word, edited");
  await editReturned(reopened, "");
  expect(reopened.recoveredCreationDraft(person, ws, undefined, "")).toBe("");
});

it("restores words from a pre-upgrade workspace marker without adopting", async () => {
  const other = await fresh();
  const keys = other.creationKeys(person, ws);
  localStorage.setItem(
    `nah:${person}:creating:${ws}`,
    JSON.stringify({ known: [idA], at: Date.now() }),
  );
  localStorage.setItem(keys.held, JSON.stringify(seed("Old words").held));
  localStorage.setItem(keys.draft, "later edit");
  expect(
    await other.recoverPendingCreations(person, [
      { agent_id: idA, workspace_id: ws },
    ]),
  ).toEqual([{ workspaceId: ws }]);
  expect(other.recoveredCreationDraft(person, ws, undefined, "")).toBe(
    "Old words\n\nlater edit",
  );
  expect(other.creationMessages(person, idA)).toEqual([]);
});

function* interleave(
  a: number,
  b: number,
  prefix: number[] = [],
): Generator<number[]> {
  if (!a && !b) yield prefix;
  if (a) yield* interleave(a - 1, b, [...prefix, 0]);
  if (b) yield* interleave(a, b - 1, [...prefix, 1]);
}

function* traces() {
  const timelines = [
    ["send", "outcome", "close", "reload"],
    ["send", "close", "outcome", "reload"],
    ["send", "close", "reload", "outcome"],
  ] as const;
  for (const a of timelines)
    for (const b of timelines) {
      const byTab = [a, b];
      for (const order of interleave(4, 4)) {
        const at = [0, 0];
        yield order.map((tab) => ({ tab, step: byTab[tab][at[tab]++] }));
      }
    }
}

it.each([false, true])(
  "models reply, loss, close and reload ordering (same workspace: %s)",
  async (sameWorkspace) => {
    const locks = lockModel();
    const live = [await fresh(), await fresh()];
    const reopened = [await fresh(), await fresh()];
    const third = await fresh();
    const ids = [idA, idB];
    const texts = ["Synthetic message A", "Synthetic message B"];
    const workspaces = [ws, sameWorkspace ? ws : "ws_elsewhere123"];
    for (const trace of traces()) {
      localStorage.clear();
      sessionStorage.clear();
      for (let i = 0; i < 5; i++) locks.close(i);
      const agents: Agent[] = [];
      const calls: [string, string][] = [];
      vi.mocked(send).mockImplementation(async (id, text) => {
        calls.push([id, text]);
        return "held";
      });
      const state = ["original", "original"];
      let lostA = false;
      const check = () => {
        for (let i = 0; i < 2; i++) {
          const posts = calls.filter(([, text]) => text === texts[i]);
          expect(posts.length).toBeLessThanOrEqual(1);
          expect(posts.every(([id]) => id === ids[i])).toBe(true);
          if (agents[i] && !posts.length)
            expect(
              Object.values(localStorage).some((raw) => raw.includes(texts[i])),
            ).toBe(true);
        }
      };
      for (const { tab: i, step } of trace) {
        locks.use(i + (step === "reload" ? 2 : 0));
        switch (step) {
          case "send": {
            const creation_key = await live[i].rememberPendingCreation(
              person,
              workspaces[i],
              seed(texts[i]),
            );
            agents[i] = {
              agent_id: ids[i],
              workspace_id: workspaces[i],
              creation_key,
            };
            break;
          }
          case "outcome":
            if (state[i] !== "original") break; // The reply went to a closed document.
            if (i === 0) {
              lostA = true;
              live[i].releasePendingCreation(
                person,
                agents[i].creation_key ?? "",
              );
            } else
              live[i].adoptCreation(
                person,
                workspaces[i],
                ids[i],
                agents[i].creation_key,
              );
            break;
          case "close":
            locks.close(i);
            state[i] = "closed";
            sessionStorage.clear();
            break;
          case "reload":
            state[i] = "reopened";
            break;
        }
        // Do not always give the original page a new snapshot immediately. A
        // reply may be lost while other pages see the server's create first.
        const observers = state.flatMap((view, tab) =>
          view === "reopened"
            ? [reopened[tab]]
            : view === "original" && !(tab === 0 && lostA)
              ? [live[tab]]
              : [],
        );
        const snapshot = agents.filter(Boolean);
        await Promise.all(
          observers.map((observer) =>
            observer.recoverPendingCreations(person, snapshot),
          ),
        );
        await Promise.all(
          observers.map((observer) =>
            observer.flushFirstMessages(person, "csrf", () => true),
          ),
        );
        check();
      }
      await Promise.all(
        [third, reopened[0], reopened[1]].map((observer) =>
          observer.recoverPendingCreations(person, agents),
        ),
      );
      await Promise.all(
        [third, reopened[0], reopened[1]].map((observer) =>
          observer.flushFirstMessages(person, "csrf", () => true),
        ),
      );
      expect(calls.sort()).toEqual([
        [idA, texts[0]],
        [idB, texts[1]],
      ]);
      expect(Object.keys(localStorage)).toEqual([]);
    }
  },
);

it("keeps three simultaneously authored first sends separate", async () => {
  const locks = lockModel();
  const owners = [await fresh(), await fresh(), await fresh()];
  const agents: Agent[] = [];
  const commands = new Map<string, string>();
  for (const [i, owner] of owners.entries()) {
    locks.use(i);
    const id = [idA, idB, "pi:33333333-3333-4333-8333-333333333333"][i];
    const workspace = i === 1 ? "ws_elsewhere123" : ws;
    const entry = seed(`Synthetic first words ${i}`).held[0];
    commands.set(id, entry.command_id);
    const creation_key = await owner.rememberPendingCreation(
      person,
      workspace,
      { held: [entry] },
    );
    agents.push({ agent_id: id, workspace_id: workspace, creation_key });
  }
  for (const owner of owners)
    expect(await owner.recoverPendingCreations(person, agents)).toEqual([]);
  vi.mocked(send).mockResolvedValue("held");
  const middle = agents[1];
  owners[1].adoptCreation(
    person,
    middle.workspace_id,
    middle.agent_id,
    middle.creation_key,
  );
  await owners[1].flushFirstMessages(person, "csrf", () => true);
  expect(send).toHaveBeenCalledTimes(1);
  expect(Object.keys(localStorage)).toHaveLength(2);
  locks.close(0);
  locks.close(2);
  locks.use(3);
  const reopened = await fresh();
  await Promise.all(
    [owners[1], reopened].map((tab) =>
      tab.recoverPendingCreations(person, agents),
    ),
  );
  await Promise.all(
    [owners[1], reopened].map((tab) =>
      tab.flushFirstMessages(person, "csrf", () => true),
    ),
  );
  expect(
    vi
      .mocked(send)
      .mock.calls.map(([id, , command]) => [id, command])
      .sort(),
  ).toEqual([...commands].sort());
  expect(Object.keys(localStorage)).toEqual([]);
});

it("keeps a posted command across a lost send reply; recovery never posts it again", async () => {
  const locks = lockModel();
  const owner = await fresh();
  const entry = seed("Durable while the outcome is unknown");
  const key = await owner.rememberPendingCreation(person, ws, entry);
  owner.adoptCreation(person, ws, idA, key);
  vi.mocked(send).mockRejectedValueOnce(new Error("unavailable"));
  await owner.flushFirstMessages(person, "csrf", () => true);
  locks.close(0);
  locks.use(1);
  const other = await fresh();
  vi.mocked(sendReceipt).mockResolvedValueOnce(undefined);
  await other.flushFirstMessages(person, "csrf", () => true);
  expect(other.recoveredCreationDraft(person, ws, idA, "")).toBe(
    entry.held[0].text,
  );
  expect(send).toHaveBeenCalledTimes(1);
  vi.mocked(sendReceipt).mockResolvedValueOnce("held");
  await other.flushFirstMessages(person, "csrf", () => true);
  expect(other.creationMessages(person, idA)).toEqual([]);
});

it("does not post an orphaned bound opening even if its copy still says unsent", async () => {
  const locks = lockModel();
  const owner = await fresh();
  const entry = seed("Already admitted before the tab closed").held[0];
  const key = await owner.rememberPendingCreation(person, ws, {
    held: [entry],
  });
  owner.adoptCreation(person, ws, idA, key);
  const storage = `nah:${person}:creating:${key}`;
  const stale = localStorage.getItem(storage);
  expect(stale).not.toBeNull();
  let reply!: (result: "held") => void;
  vi.mocked(send).mockReturnValueOnce(
    new Promise((resolve) => {
      reply = resolve;
    }),
  );
  let open = true;
  const posting = owner.flushFirstMessages(person, "csrf", () => open);
  await vi.waitFor(() => expect(send).toHaveBeenCalledOnce());
  open = false;
  locks.close(0);
  localStorage.setItem(storage, stale ?? "");
  locks.use(1);
  const reopened = await fresh();
  vi.mocked(sendReceipt).mockResolvedValueOnce(undefined);
  await reopened.flushFirstMessages(person, "csrf", () => true, idA);
  expect(send).toHaveBeenCalledOnce();
  expect(reopened.creationMessages(person, idA)[0]).toMatchObject({
    posted: true,
    uncertain: true,
    receiptMissing: true,
  });
  reopened.confirmFirstMessagesInHistory(person, idA, [
    {
      entry_key: "native",
      kind: "user",
      content: { media_type: "text/plain", text: entry.text, complete: true },
    },
  ]);
  expect(reopened.creationMessages(person, idA)).toEqual([]);
  reply("held");
  await posting;
});

it("only an explicit resend repeats a missing opening POST, with its original payload", async () => {
  lockModel();
  const tab = await fresh();
  const entry = seed("Original opening words").held[0];
  const key = await tab.rememberPendingCreation(person, ws, { held: [entry] });
  tab.adoptCreation(person, ws, idA, key);
  vi.mocked(send).mockRejectedValueOnce(new Error("unavailable"));
  vi.mocked(sendReceipt)
    .mockResolvedValueOnce(undefined)
    .mockResolvedValueOnce(undefined)
    .mockResolvedValueOnce(undefined);
  await tab.flushFirstMessages(person, "csrf", () => true);
  await tab.flushFirstMessages(person, "csrf", () => true);
  expect(send).toHaveBeenCalledTimes(1);
  tab.editRecoveredConversationDraft(person, idA, "An edited draft");
  const history = vi
    .fn()
    .mockResolvedValue(new Response(null, { status: 404 }));
  vi.stubGlobal("fetch", history);
  vi.mocked(send).mockResolvedValueOnce("held");
  await tab.flushFirstMessages(person, "csrf", () => true, idA, {
    command: entry.command_id,
    action: "resend",
  });
  expect(send).toHaveBeenCalledTimes(2);
  expect(history).toHaveBeenCalledOnce();
  expect(vi.mocked(send).mock.calls[1].slice(0, 6)).toEqual(
    vi.mocked(send).mock.calls[0].slice(0, 6),
  );
  expect(tab.creationMessages(person, idA)).toEqual([]);
});

it("reports the other tab's ownership, then allows removal when that tab closes", async () => {
  const locks = lockModel();
  const owner = await fresh();
  const entry = seed("An attempt open in another tab").held[0];
  const key = await owner.rememberPendingCreation(person, ws, {
    held: [entry],
  });
  owner.adoptCreation(person, ws, idA, key);
  vi.mocked(send).mockRejectedValueOnce(new Error("unavailable"));
  await owner.flushFirstMessages(person, "csrf", () => true);
  locks.use(1);
  const other = await fresh();
  const busy = vi.fn();
  const remove = () =>
    other.flushFirstMessages(person, "csrf", () => true, idA, {
      command: entry.command_id,
      action: "remove",
      onBusy: busy,
    });
  await remove();
  expect(busy).toHaveBeenCalledOnce();
  expect(other.creationMessages(person, idA)).toHaveLength(1);
  locks.close(0);
  await remove();
  expect(other.creationMessages(person, idA)).toEqual([]);
  expect(send).toHaveBeenCalledOnce();
});

it("distinguishes an unread receipt from a refusal and keeps the returned words", async () => {
  lockModel();
  const tab = await fresh();
  const entry = seed("Synthetic words from an opening conversation");
  const key = await tab.rememberPendingCreation(person, ws, entry);
  tab.adoptCreation(person, ws, idA, key);
  vi.mocked(send).mockRejectedValueOnce(new Error("unavailable"));
  vi.mocked(sendReceipt).mockRejectedValueOnce(new Error("unavailable"));
  await tab.flushFirstMessages(person, "csrf", () => true);
  expect(tab.creationMessages(person, idA)[0]).toMatchObject({
    uncertain: true,
    receiptMissing: false,
  });
  vi.mocked(sendReceipt).mockResolvedValueOnce("rejected");
  await tab.flushFirstMessages(person, "csrf", () => true);
  expect(tab.creationMessages(person, idA)).toEqual([]);
  expect(tab.recoveredCreationDraft(person, ws, idA, "")).toBe(
    entry.held[0].text,
  );
  const edited = `${entry.held[0].text} (edited)`;
  tab.editRecoveredConversationDraft(person, idA, edited);
  tab.retireFirstMessageDraft(person, idB, edited);
  expect(tab.recoveredCreationDraft(person, ws, idA, "")).toBe(edited);
  tab.retireFirstMessageDraft(person, idA, edited);
  expect(tab.recoveredCreationDraft(person, ws, idA, "")).toBe("");
  expect(send).toHaveBeenCalledTimes(1);
});

it("uses native history to settle a spent first-send command without a receipt", async () => {
  lockModel();
  const tab = await fresh();
  const text = "Synthetic first words already in history";
  const original = seed(text).held[0];
  const key = await tab.rememberPendingCreation(person, ws, {
    held: [{ ...original, preexisting: ["older"] }],
  });
  tab.adoptCreation(person, ws, idA, key);
  vi.mocked(send).mockRejectedValueOnce(new Error("unavailable"));
  vi.mocked(sendReceipt).mockResolvedValueOnce(undefined);
  await tab.flushFirstMessages(person, "csrf", () => true);
  const prior = {
    entry_key: "older",
    kind: "user" as const,
    content: { media_type: "text/plain" as const, text, complete: true },
  };
  tab.confirmFirstMessagesInHistory(person, idA, [
    prior,
    {
      ...prior,
      entry_key: "unrelated",
      content: { ...prior.content, text: `Quote: ${text}` },
    },
  ]);
  expect(tab.recoveredCreationDraft(person, ws, idA, "")).toBe(text);
  tab.confirmFirstMessagesInHistory(person, idA, [
    prior,
    { ...prior, entry_key: "next" },
  ]);
  expect(tab.creationMessages(person, idA)).toEqual([]);
  expect(tab.recoveredCreationDraft(person, ws, idA, "")).toBe("");
  expect(send).toHaveBeenCalledTimes(1);
});

it("settles exact joined opening words even when one sibling already has a receipt", async () => {
  const locks = lockModel();
  const tab = await fresh();
  const first = seed("A quiet morning.").held[0];
  const second = seed("The owl is still awake.").held[0];
  const key = await tab.rememberPendingCreation(person, ws, {
    held: [first, second],
  });
  tab.adoptCreation(person, ws, idA, key);
  vi.mocked(send)
    .mockResolvedValueOnce("held")
    .mockRejectedValueOnce(new Error("unavailable"));
  vi.mocked(sendReceipt).mockResolvedValueOnce(undefined);
  await tab.flushFirstMessages(person, "csrf", () => true);
  locks.close(0);
  locks.use(1);
  const reopened = await fresh();
  const joined = [first.text, second.text].join("\n\n");
  const native = {
    entry_key: "native",
    kind: "user" as const,
    content: {
      media_type: "text/plain" as const,
      text: joined,
      complete: true,
    },
  };
  reopened.confirmFirstMessagesInHistory(person, idA, [
    { ...native, content: { ...native.content, text: `Note: ${joined}` } },
  ]);
  expect(reopened.creationMessages(person, idA)).toMatchObject([
    { command_id: second.command_id, uncertain: true },
  ]);
  reopened.confirmFirstMessagesInHistory(person, idA, [native]);
  expect(reopened.creationMessages(person, idA)).toEqual([]);
  expect(send).toHaveBeenCalledTimes(2);
});

it("lets the living owner recover binding after a storage quota failure", async () => {
  lockModel();
  const tab = await fresh();
  const entry = seed("Synthetic submitted words still in storage");
  const key = await tab.rememberPendingCreation(person, ws, entry);
  const record = `nah:${person}:creating:${key}`;
  const before = localStorage.getItem(record);
  const quota = vi
    .spyOn(Storage.prototype, "setItem")
    .mockImplementationOnce(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
  try {
    expect(tab.adoptCreation(person, ws, idA, key)).toBe(false);
    expect(localStorage.getItem(record)).toBe(before);
  } finally {
    quota.mockRestore();
  }
  expect(
    await tab.recoverPendingCreations(person, [
      { agent_id: idA, workspace_id: ws, creation_key: key },
    ]),
  ).toEqual([{ workspaceId: ws, agentId: idA }]);
  expect(tab.creationMessages(person, idA)).toEqual(entry.held);
});

it("delivers an opening press after the create reply behind the already posting message", async () => {
  lockModel();
  const tab = await fresh();
  const one = seed("Synthetic words before the reply").held[0];
  const two = seed("Synthetic words still in the opening view").held[0];
  const key = await tab.rememberPendingCreation(person, ws, { held: [one] });
  tab.adoptCreation(person, ws, idA, key);
  let done!: (state: "held") => void;
  const first = new Promise<"held">((resolve) => {
    done = resolve;
  });
  vi.mocked(send).mockReturnValueOnce(first).mockResolvedValueOnce("held");
  const delivery = tab.flushFirstMessages(person, "csrf", () => true);
  await tab.holdAfterCreateReply(person, ws, idA, key, two);
  expect(send).toHaveBeenCalledTimes(1);
  done("held");
  await delivery;
  expect(
    vi.mocked(send).mock.calls.map(([id, , command]) => [id, command]),
  ).toEqual([
    [idA, one.command_id],
    [idA, two.command_id],
  ]);
  expect(tab.creationMessages(person, idA)).toEqual([]);
  expect(
    tab.parseHeld(sessionStorage.getItem(`nah:${person}:held:${idA}`)),
  ).toMatchObject([
    { command_id: one.command_id, posted: true, delivered: expect.any(Number) },
    { command_id: two.command_id, posted: true, delivered: expect.any(Number) },
  ]);
});

it("discards only the refused creation the person closes", async () => {
  lockModel();
  const tab = await fresh();
  const discarded = await tab.rememberPendingCreation(
    person,
    ws,
    seed("Do not keep these words"),
  );
  tab.returnPendingCreation(person, discarded);
  const other = await tab.rememberPendingCreation(
    person,
    ws,
    seed("Keep this other draft"),
  );
  tab.returnPendingCreation(person, other);
  tab.discardRefusedCreation(person, discarded);
  expect(tab.recoveredCreationDraft(person, ws, undefined, "")).toBe(
    "Keep this other draft",
  );
});

it("keeps opening words on their bubble when a held status retires the record first", async () => {
  lockModel();
  const tab = await fresh();
  const entry = seed("A synthetic first message").held[0];
  entry.posted = true;
  const key = await tab.rememberPendingCreation(person, ws, { held: [entry] });
  tab.adoptCreation(person, ws, idA, key);
  tab.forgetFirstMessages(person, idA, new Set([entry.command_id]), true);
  expect(tab.creationMessages(person, idA)).toEqual([]);
  const bubble = tab.parseHeld(
    sessionStorage.getItem(`nah:${person}:held:${idA}`),
  );
  expect(bubble).toMatchObject([
    {
      command_id: entry.command_id,
      text: "A synthetic first message",
      posted: true,
      opening: true,
    },
  ]);
});

it("does not take over the ordinary creation check when there were no opening words", async () => {
  lockModel();
  const tab = await fresh();
  const key = await tab.rememberPendingCreation(person, ws);
  tab.releasePendingCreation(person, key);
  expect(
    await tab.recoverPendingCreations(person, [
      { agent_id: idA, workspace_id: ws, creation_key: key },
    ]),
  ).toEqual([]);
  expect(localStorage.getItem(`nah:${person}:creating:${key}`)).toBeNull();
});

it("returns an unstarted offline creation with its model and keeps it through edits", async () => {
  const model = lockModel();
  const owner = await fresh();
  const choice = {
    provider: "openai-codex",
    model: "gpt-6-luna",
    thinking: "high",
  };
  const entry = {
    command_id: crypto.randomUUID(),
    text: "Synthetic offline first message",
    posted: false,
    choice,
  };
  sessionStorage.setItem(
    owner.creationKeys(person, ws).held,
    JSON.stringify([entry]),
  );
  const key = await owner.rememberPendingCreation(person, ws);
  owner.releasePendingCreation(person, key);
  model.use(1);
  const other = await fresh();
  expect(other.settleCreationCheck(person, key, false)).toBe("waiting");
  expect(other.recoveredCreationDraft(person, ws, undefined, "")).toBe("");
  model.use(0);
  expect(owner.settleCreationCheck(person, key, false)).toBe("returned");
  expect(
    sessionStorage.getItem(owner.creationKeys(person, ws).held),
  ).toBeNull();
  expect(owner.recoveredCreationDraft(person, ws, undefined, "")).toBe(
    entry.text,
  );
  expect(owner.recoveredCreationChoice(person, ws)).toEqual(choice);
  const edited = "Synthetic edited first message";
  await editReturned(owner, edited);
  expect(owner.recoveredCreationDraft(person, ws, undefined, "")).toBe(edited);
  expect(owner.recoveredCreationChoice(person, ws)).toEqual(choice);
});

it("allows only one durable replacement of the displayed returned draft", async () => {
  const model = lockModel();
  const a = await fresh();
  const text = "Returned first message";
  const key = await a.rememberPendingCreation(person, ws, seed(text));
  a.returnPendingCreation(person, key);
  model.use(1);
  const b = await fresh();
  const source = (tab: Tab) => {
    const versions = new Map<string, string>();
    expect(
      tab.recoveredCreationDraft(person, ws, undefined, "", versions),
    ).toBe(text);
    return versions;
  };
  const aSource = source(a);
  const bSource = source(b);

  const write = Storage.prototype.setItem;
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (
    this: Storage,
    key,
    value,
  ) {
    if (this === localStorage)
      throw new DOMException("full", "QuotaExceededError");
    write.call(this, key, value);
  });
  await expect(
    a.rememberPendingCreation(person, ws, seed(text), aSource),
  ).rejects.toBeInstanceOf(a.FirstMessageStorageError);
  vi.restoreAllMocks();
  expect(source(a)).toEqual(aSource);

  const results = await Promise.allSettled([
    a.rememberPendingCreation(person, ws, seed(text), aSource),
    b.rememberPendingCreation(person, ws, seed(text), bSource),
  ]);
  expect(results.map((result) => result.status).sort()).toEqual([
    "fulfilled",
    "rejected",
  ]);
  expect(a.recoveredCreationDraft(person, ws, undefined, "")).toBe("");
});

it("does not consume an edit made between a claim's validation and persistence", async () => {
  lockModel();
  const a = await fresh();
  const words = "Returned original draft";
  a.returnPendingCreation(
    person,
    await a.rememberPendingCreation(person, ws, seed(words)),
  );
  const b = await fresh();
  const before = displayed(a);
  const replacement = "Words added by the other tab";
  const write = Storage.prototype.setItem;
  let edit: ReturnType<Tab["editReturnedCreationDraft"]> | undefined;
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (
    this: Storage,
    key,
    value,
  ) {
    if (!edit && this === localStorage)
      edit = b.editReturnedCreationDraft(person, ws, before, replacement);
    write.call(this, key, value);
  });
  try {
    await a.rememberPendingCreation(person, ws, seed(words), before);
    expect(edit).toBeDefined();
    // The edit did not commit to a source that is gone. Its caller keeps the
    // input locally instead of relying on the consumed shared draft.
    expect(await edit).toBeUndefined();
    expect(displayed(b).size).toBe(0);
  } finally {
    vi.restoreAllMocks();
  }
});

it("returns only the checked attempt, and not until its create is no longer in flight", async () => {
  lockModel();
  const tab = await fresh();
  const start = (text: string) =>
    tab.rememberPendingCreation(person, ws, {
      held: [{ command_id: crypto.randomUUID(), text, posted: false }],
    });
  const other = await start("Other attempt");
  tab.releasePendingCreation(person, other);
  const checked = await start("Checked attempt");
  expect(tab.settleCreationCheck(person, checked, false)).toBe("waiting");
  tab.releasePendingCreation(person, checked);
  expect(tab.settleCreationCheck(person, checked, true)).toBe("waiting");
  expect(tab.settleCreationCheck(person, checked, false)).toBe("returned");
  expect(tab.recoveredCreationDraft(person, ws, undefined, "")).toBe(
    "Checked attempt",
  );
  expect(tab.settleCreationCheck(person, other, false)).toBe("returned");
});

it("does not bind a draft after it was given back, even if its conversation appears later", async () => {
  lockModel();
  const tab = await fresh();
  const text = "Returned before the late creation appeared";
  const key = await tab.rememberPendingCreation(person, ws, {
    held: [{ command_id: crypto.randomUUID(), text, posted: false }],
  });
  tab.releasePendingCreation(person, key);
  expect(tab.settleCreationCheck(person, key, false)).toBe("returned");
  const agent = { agent_id: idA, workspace_id: ws, creation_key: key };
  expect(await tab.recoverPendingCreations(person, [agent])).toEqual([]);
  expect(tab.creationMessages(person, idA)).toEqual([]);
  expect(tab.recoveredCreationDraft(person, ws, undefined, "")).toBe(text);
  await editReturned(tab, "Edited after the check");
  expect(await tab.recoverPendingCreations(person, [agent])).toEqual([]);
  expect(tab.creationMessages(person, idA)).toEqual([]);
  expect(tab.recoveredCreationDraft(person, ws, undefined, "")).toBe(
    "Edited after the check",
  );
});

it("keeps the displayed model when editing two returned attempts into one draft", async () => {
  lockModel();
  const tab = await fresh();
  const choices = [{ model: "synthetic-a" }, { model: "synthetic-b" }];
  for (const [index, choice] of choices.entries()) {
    const key = await tab.rememberPendingCreation(person, ws, {
      held: [
        {
          command_id: crypto.randomUUID(),
          text: `Draft ${index}`,
          posted: false,
          choice,
        },
      ],
    });
    tab.returnPendingCreation(person, key);
  }
  expect(tab.recoveredCreationChoice(person, ws)).toEqual(choices[1]);
  await editReturned(tab, "Combined draft");
  expect(tab.recoveredCreationDraft(person, ws, undefined, "")).toBe(
    "Combined draft",
  );
  expect(tab.recoveredCreationChoice(person, ws)).toEqual(choices[1]);
});
