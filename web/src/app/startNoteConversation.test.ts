import { beforeEach, expect, it, vi } from "vitest";
import { createTracked, send, sendReceipt } from "./conversations";
import {
  creationKeys,
  mirrorPendingDraft,
  recoveredCreationDraft,
  recoverPendingCreations,
} from "./firstMessages";
import { readHeld } from "./heldMessages";
import { jsonWrite, WriteRefused } from "./mutations";
import { readSnapshot } from "./snapshot";
import { noteStarter } from "./startNoteConversation";

vi.mock("./conversations", () => ({
  createTracked: vi.fn(),
  send: vi.fn(),
  sendReceipt: vi.fn(),
}));
vi.mock("./snapshot", () => ({ readSnapshot: vi.fn() }));
vi.mock("./mutations", async (original) => ({
  ...(await original<object>()),
  jsonWrite: vi.fn(),
}));
const ws = "ws_personal123";
const snapshot = () => ({
  identity: { web_identity_id: "alice" },
  write_state: "writable",
  user_observation_token: "observed",
  workspaces: [],
});
const args = () => ({
  identity: "alice",
  csrf: "csrf",
  instruction: "Ask then wait for approval",
  current: () => true,
  open: vi.fn(),
});
beforeEach(() => {
  vi.resetAllMocks();
  sessionStorage.clear();
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}")));
  vi.mocked(readSnapshot).mockResolvedValue(snapshot() as never);
  vi.mocked(jsonWrite).mockResolvedValue(
    Response.json({ schema_version: 1, state: "created", workspace_id: ws }),
  );
  vi.mocked(createTracked).mockResolvedValue({
    agent_id: "pi:example",
  } as never);
  vi.mocked(send).mockResolvedValue("held");
});
it("creates only on explicit start, without git or remote, and sends only after creation", async () => {
  const start = noteStarter();
  expect(jsonWrite).not.toHaveBeenCalled();
  const input = args();
  expect(await start(input)).toBe(true);
  expect(jsonWrite).toHaveBeenCalledWith(
    "workspace.create",
    "/api/v1/workspaces",
    {
      action: "create",
      name: "personal",
      git: false,
      user_observation_token: "observed",
    },
    "csrf",
    expect.anything(),
  );
  expect(send).toHaveBeenCalledWith(
    "pi:example",
    input.instruction,
    expect.any(String),
    "csrf",
    undefined,
    undefined,
    expect.anything(),
  );
  expect(input.open).toHaveBeenCalledWith(ws, "pi:example");
});
it("reuses a confirmed eligible workspace, not a missing or blocked one", async () => {
  vi.mocked(readSnapshot).mockResolvedValue({
    ...snapshot(),
    workspaces: [
      {
        workspace_id: "ws_missing123",
        presence: "missing",
        visibility: "visible",
        mutation_state: "allowed",
        facts: [{ source: "filesystem", state: "confirmed" }],
      },
      {
        workspace_id: "ws_blocked123",
        presence: "present",
        visibility: "visible",
        mutation_state: "blocked",
        facts: [],
      },
      {
        workspace_id: ws,
        presence: "present",
        visibility: "visible",
        mutation_state: "allowed",
        facts: [{ source: "filesystem", state: "confirmed" }],
      },
    ],
  } as never);
  await noteStarter()(args());
  expect(jsonWrite).not.toHaveBeenCalled();
  expect(createTracked).toHaveBeenCalledWith(
    ws,
    "csrf",
    expect.any(String),
    expect.any(Function),
    undefined,
    undefined,
    undefined,
    expect.anything(),
  );
});
it("refuses a second click while creation is outstanding", async () => {
  let release!: () => void;
  vi.mocked(readSnapshot).mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        release = () => resolve(snapshot() as never);
      }),
  );
  const start = noteStarter();
  const first = start(args());
  await vi.waitFor(() => expect(release).toBeDefined());
  expect(await start(args())).toBe(false);
  release();
  await first;
  expect(jsonWrite).toHaveBeenCalledTimes(1);
  expect(createTracked).toHaveBeenCalledTimes(1);
  expect(send).toHaveBeenCalledTimes(1);
});
it("reports workspace failures and retries by observing again", async () => {
  vi.mocked(jsonWrite).mockRejectedValueOnce(new Error("network"));
  const start = noteStarter();
  await expect(start(args())).rejects.toMatchObject({ stage: "workspace" });
  expect(createTracked).not.toHaveBeenCalled();
  await start(args());
  expect(readSnapshot).toHaveBeenCalledTimes(2);
});
it.each(["identity", "route"])(
  "does not continue after a %s change during the read",
  async () => {
    const input = args();
    let current = true;
    input.current = () => current;
    vi.mocked(readSnapshot).mockImplementationOnce(async () => {
      current = false;
      return snapshot() as never;
    });
    expect(await noteStarter()(input)).toBe(false);
    expect(jsonWrite).not.toHaveBeenCalled();
    expect(createTracked).not.toHaveBeenCalled();
  },
);
it("rejects a snapshot naming another identity", async () => {
  vi.mocked(readSnapshot).mockResolvedValue({
    ...snapshot(),
    identity: { web_identity_id: "bob" },
  } as never);
  await expect(noteStarter()(args())).rejects.toMatchObject({
    stage: "workspace",
  });
  expect(jsonWrite).not.toHaveBeenCalled();
});
it("does not repeat an uncertain conversation creation", async () => {
  sessionStorage.setItem(`nah:alice:uncertain:${ws}`, "create:pending");
  await expect(noteStarter()(args())).rejects.toMatchObject({
    stage: "conversation",
  });
  expect(createTracked).not.toHaveBeenCalled();
});
it("opens the existing conversation when send fails instead of losing the recovery target", async () => {
  vi.mocked(send).mockRejectedValue(new Error("network"));
  const input = args();
  await expect(noteStarter()(input)).rejects.toMatchObject({ stage: "send" });
  expect(input.open).toHaveBeenCalledWith(ws, "pi:example");
  expect(createTracked).toHaveBeenCalledTimes(1);
  vi.mocked(sendReceipt).mockResolvedValue("accepted");
  expect(await noteStarter()(input)).toBe(true);
  expect(createTracked).toHaveBeenCalledTimes(1);
  expect(send).toHaveBeenCalledTimes(1);
});

it("does not repeat uncertain creation after ordinary catalog reconciliation", async () => {
  vi.mocked(createTracked).mockImplementation(
    async (_workspace, _csrf, key) => {
      sessionStorage.setItem(key, "create:pending");
      throw new Error("lost reply");
    },
  );
  const start = noteStarter();
  await expect(start(args())).rejects.toMatchObject({ stage: "conversation" });
  // App can clear its general marker even when a session was created.
  sessionStorage.removeItem(`nah:alice:uncertain:${ws}`);
  vi.mocked(readSnapshot).mockResolvedValue({
    ...snapshot(),
    workspaces: [
      {
        workspace_id: "ws_other1234",
        mutation_state: "allowed",
        presence: "present",
        visibility: "visible",
        facts: [{ source: "filesystem", state: "confirmed" }],
      },
    ],
  } as never);
  await expect(noteStarter()(args())).rejects.toMatchObject({
    stage: "conversation",
  });
  expect(createTracked).toHaveBeenCalledTimes(1);
  expect(readSnapshot).toHaveBeenCalledTimes(1);
});

it("keeps recovery on an unknown receipt and never sends again", async () => {
  vi.mocked(send).mockRejectedValue(new Error("lost reply"));
  const input = args();
  await expect(noteStarter()(input)).rejects.toMatchObject({ stage: "send" });
  vi.mocked(sendReceipt).mockRejectedValue(new Error("network"));
  await expect(noteStarter()(input)).rejects.toMatchObject({ stage: "send" });
  expect(input.open).toHaveBeenCalledTimes(2);
  expect(createTracked).toHaveBeenCalledTimes(1);
  expect(send).toHaveBeenCalledTimes(1);
});

it.each(["snapshot", "creation", "send"])(
  "preserves authentication loss at %s",
  async (stage) => {
    if (stage === "snapshot")
      vi.mocked(fetch).mockResolvedValue(new Response(null, { status: 401 }));
    if (stage === "creation")
      vi.mocked(createTracked).mockRejectedValue(new Error("identity_lost"));
    if (stage === "send")
      vi.mocked(send).mockRejectedValue(new Error("identity_lost"));
    await expect(noteStarter()(args())).rejects.toThrow("identity_lost");
  },
);

it("a first message can create muistiinpanot with its own recovery mark", async () => {
  const start = noteStarter({
    workspaceName: "muistiinpanot",
    recovery: "first-message",
  });
  const input = args();
  expect(await start(input)).toBe(true);
  expect(jsonWrite).toHaveBeenCalledWith(
    "workspace.create",
    "/api/v1/workspaces",
    expect.objectContaining({ name: "muistiinpanot", git: false }),
    "csrf",
    expect.anything(),
  );
  expect(sessionStorage.getItem("nah:alice:note-start")).toBeNull();
});

it("persists the first message before creation and transfers its command into the conversation", async () => {
  localStorage.clear();
  const start = noteStarter({
    workspaceName: "muistiinpanot",
    recovery: "first-message",
  });
  const input = args();
  sessionStorage.setItem(
    creationKeys("alice", "muistiinpanot").draft,
    input.instruction,
  );
  let creationKey = "";
  let recordKey = "";
  vi.mocked(createTracked).mockImplementation(
    async (
      _workspace,
      _csrf,
      _key,
      _current,
      _choice,
      _nw,
      _name,
      _sig,
      key,
    ) => {
      creationKey = key ?? "";
      recordKey = `nah:alice:creating:${creationKey}`;
      const record = JSON.parse(localStorage.getItem(recordKey) ?? "{}");
      expect(record.held).toContain(input.instruction);
      expect(record.firstMessage).toBe(true);
      return {
        agent_id: "pi:example",
        workspace_id: ws,
        state: "starting",
      } as never;
    },
  );
  expect(await start(input)).toBe(true);
  expect(creationKey).not.toBe("");
  expect(input.open).toHaveBeenCalledWith(ws, "pi:example");
  expect(localStorage.getItem(recordKey)).toContain(input.instruction);
  expect(sessionStorage.getItem("nah:alice:held:pi:example")).toBeNull();
  expect(readHeld("nah:alice:held:pi:example")).toMatchObject([
    { text: input.instruction, command_id: expect.any(String), posted: false },
  ]);
  expect(
    sessionStorage.getItem(creationKeys("alice", "muistiinpanot").draft),
  ).toBeNull();
  expect(sessionStorage.getItem("nah:alice:draft:pi:example")).toBeNull();
  localStorage.clear();
});

it("keeps text edited while the first conversation is being created as a separate draft", async () => {
  localStorage.clear();
  const start = noteStarter({
    workspaceName: "muistiinpanot",
    recovery: "first-message",
  });
  const input = args();
  const draftKey = creationKeys("alice", "muistiinpanot").draft;
  sessionStorage.setItem(draftKey, input.instruction);
  vi.mocked(createTracked).mockImplementation(async () => {
    const edited = `${input.instruction}\n\nlater edit`;
    sessionStorage.setItem(draftKey, edited);
    mirrorPendingDraft("alice", "muistiinpanot", edited);
    return {
      agent_id: "pi:example",
      workspace_id: ws,
      state: "starting",
    } as never;
  });
  expect(await start(input)).toBe(true);
  expect(readHeld("nah:alice:held:pi:example")[0].text).toBe(input.instruction);
  expect(sessionStorage.getItem("nah:alice:draft:pi:example")).toBe(
    `${input.instruction}\n\nlater edit`,
  );
  expect(sessionStorage.getItem(draftKey)).toBeNull();
  localStorage.clear();
});

it("recovers a closed first message's creation through its creation key", async () => {
  localStorage.clear();
  sessionStorage.clear();
  const start = noteStarter({
    workspaceName: "muistiinpanot",
    recovery: "first-message",
  });
  const input = args();
  let creationKey = "";
  vi.mocked(createTracked).mockImplementation(async (...all) => {
    creationKey = all[8] ?? "";
    throw new Error("lost reply");
  });
  await expect(start(input)).rejects.toMatchObject({ stage: "conversation" });
  sessionStorage.clear();
  // A new snapshot proves the conversation by the key kept with it.
  const recovered = await recoverPendingCreations(
    "alice",
    [
      {
        agent_id: "pi:recovered",
        workspace_id: ws,
        archive: "active",
        creation_key: creationKey,
      },
    ],
    [{ workspace_id: ws, name: "muistiinpanot", presence: "present" }],
  );
  expect(recovered).toEqual([
    { workspaceId: ws, agentId: "pi:recovered", fromStarter: true },
  ]);
  expect(readHeld("nah:alice:held:pi:recovered")).toMatchObject([
    { text: input.instruction, posted: false },
  ]);
  localStorage.clear();
});

it("restores a failed first conversation's words as a workspace draft without sending", async () => {
  localStorage.clear();
  sessionStorage.clear();
  const start = noteStarter({
    workspaceName: "muistiinpanot",
    recovery: "first-message",
  });
  const input = args();
  let creationKey = "";
  vi.mocked(createTracked).mockImplementation(async (...all) => {
    creationKey = all[8] ?? "";
    throw new WriteRefused(429, "capacity_exceeded");
  });
  await expect(start(input)).rejects.toMatchObject({ stage: "conversation" });
  sessionStorage.clear();
  expect(recoveredCreationDraft("alice", "muistiinpanot", undefined, "")).toBe(
    input.instruction,
  );
  expect(creationKey).not.toBe("");
  expect(readHeld("nah:alice:held:pi:example")).toEqual([]);
  localStorage.clear();
});

it("opens in the preferred eligible workspace and otherwise uses the note workspace", async () => {
  const workspaces = [
    {
      workspace_id: "ws_other1234",
      presence: "present",
      visibility: "visible",
      mutation_state: "allowed",
      facts: [{ source: "filesystem", state: "confirmed" }],
    },
    {
      workspace_id: ws,
      presence: "present",
      visibility: "visible",
      mutation_state: "allowed",
      facts: [{ source: "filesystem", state: "confirmed" }],
    },
  ];
  vi.mocked(readSnapshot).mockResolvedValue({
    ...snapshot(),
    workspaces,
  } as never);
  await noteStarter()({ ...args(), workspaceId: ws });
  expect(createTracked).toHaveBeenLastCalledWith(
    ws,
    "csrf",
    expect.any(String),
    expect.any(Function),
    undefined,
    undefined,
    undefined,
    expect.anything(),
  );
  vi.mocked(createTracked).mockClear();
  await noteStarter()({ ...args(), workspaceId: "ws_missing123" });
  expect(createTracked).toHaveBeenLastCalledWith(
    "ws_other1234",
    "csrf",
    expect.any(String),
    expect.any(Function),
    undefined,
    undefined,
    undefined,
    expect.anything(),
  );
});

it("keeps the person in place on a failed send and checks the receipt instead of sending twice", async () => {
  const start = noteStarter({
    recovery: "approval-handover",
    openOnSendFailure: false,
  });
  const input = args();
  vi.mocked(send).mockRejectedValueOnce(new Error("lost reply"));
  await expect(start(input)).rejects.toMatchObject({
    stage: "send",
    conversation: { workspace: ws, agent: "pi:example" },
  });
  expect(input.open).not.toHaveBeenCalled();
  expect(createTracked).toHaveBeenCalledTimes(1);
  expect(send).toHaveBeenCalledTimes(1);
  vi.mocked(sendReceipt).mockResolvedValueOnce("accepted");
  expect(await start(input)).toBe(true);
  expect(input.open).toHaveBeenCalledWith(ws, "pi:example");
  expect(createTracked).toHaveBeenCalledTimes(1);
  expect(send).toHaveBeenCalledTimes(1);
  expect(sendReceipt).toHaveBeenCalledWith(
    "pi:example",
    expect.any(String),
    expect.anything(),
  );
});

it("does not treat a lost reply from another handoff intent as this task's receipt", async () => {
  const start = noteStarter({
    recovery: "approval-handover",
    openOnSendFailure: false,
  });
  vi.mocked(readSnapshot).mockResolvedValue({
    ...snapshot(),
    workspaces: [
      {
        workspace_id: "ws_other1234",
        presence: "present",
        visibility: "visible",
        mutation_state: "allowed",
        facts: [{ source: "filesystem", state: "confirmed" }],
      },
      {
        workspace_id: ws,
        presence: "present",
        visibility: "visible",
        mutation_state: "allowed",
        facts: [{ source: "filesystem", state: "confirmed" }],
      },
    ],
  } as never);
  const first = {
    ...args(),
    instruction: "Täysi taso",
    workspaceId: ws,
    recoveryId: "full",
  };
  vi.mocked(send).mockRejectedValueOnce(new Error("lost reply"));
  await expect(start(first)).rejects.toMatchObject({ stage: "send" });
  vi.mocked(createTracked).mockClear();
  vi.mocked(send).mockClear();
  vi.mocked(sendReceipt).mockClear();
  const second = {
    ...args(),
    instruction: "Vain luku -taso",
    workspaceId: "ws_other1234",
    recoveryId: "read",
  };
  expect(await start(second)).toBe(true);
  expect(createTracked).toHaveBeenCalledTimes(1);
  expect(createTracked).toHaveBeenCalledWith(
    "ws_other1234",
    "csrf",
    expect.any(String),
    expect.any(Function),
    undefined,
    undefined,
    undefined,
    expect.anything(),
  );
  expect(send).toHaveBeenCalledWith(
    "pi:example",
    "Vain luku -taso",
    expect.any(String),
    "csrf",
    undefined,
    undefined,
    expect.anything(),
  );
  expect(sendReceipt).not.toHaveBeenCalled();
});
