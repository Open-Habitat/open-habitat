import { beforeEach, expect, it, vi } from "vitest";
import { createTracked, send, sendReceipt } from "./conversations";
import { jsonWrite } from "./mutations";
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
