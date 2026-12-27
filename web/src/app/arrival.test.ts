import { describe, expect, it, vi } from "vitest";
import {
  arrivalFor,
  arrivalOpenedAt,
  conversationAt,
  forgetArrivalOpened,
  forgetConversation,
  lastConversation,
  markArrivalOpened,
  nextWaitingAfterArchive,
  rememberConversation,
  stillOpen,
} from "./arrival";

const id = "pi:11111111-1111-4111-8111-111111111111";
const ws = "ws_example123";
const memory = () => {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
};

describe("arrival remembers the last conversation in this browser", () => {
  it("takes the conversation from a workspace address or an agent address", () => {
    expect(conversationAt(`/workspaces/${ws}`, `?conversation=${id}`)).toEqual({
      id,
      workspaceId: ws,
      href: `/workspaces/${ws}?conversation=${id}`,
    });
    expect(conversationAt(`/agents/${id}`, "")).toEqual({
      id,
      href: `/agents/${id}`,
    });
    expect(conversationAt(`/workspaces/${ws}`, "?conversation=new")).toBe(
      undefined,
    );
    expect(conversationAt("/workspaces", "")).toBeUndefined();
  });

  it("keeps one memory per person and only in this browser's storage", () => {
    const storage = memory();
    rememberConversation(
      "alice",
      { id, workspaceId: ws, href: `/workspaces/${ws}?conversation=${id}` },
      storage,
    );
    expect(lastConversation("alice", storage)).toMatchObject({
      id,
      workspaceId: ws,
    });
    expect(lastConversation("bob", storage)).toBeUndefined();
    forgetConversation("alice", storage);
    expect(lastConversation("alice", storage)).toBeUndefined();
  });

  it("ignores malformed storage and storage refusals", () => {
    const storage = memory();
    storage.setItem("nah:last-conversation.alice", '{"id":"nope"}');
    expect(lastConversation("alice", storage)).toBeUndefined();
    const broken = {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("denied");
      },
      removeItem: () => {
        throw new Error("denied");
      },
    };
    rememberConversation("alice", { id, href: `/agents/${id}` }, broken);
    expect(lastConversation("alice", broken)).toBeUndefined();
    forgetConversation("alice", broken);
  });

  it("opens a draft when access to localStorage itself is denied", () => {
    const storage = vi.spyOn(globalThis, "localStorage", "get");
    storage.mockImplementation(() => {
      throw new Error("denied");
    });
    try {
      rememberConversation("alice", { id, href: `/agents/${id}` });
      expect(arrivalFor("alice", { agents: [], workspaces: [] })).toEqual({
        kind: "new",
      });
      forgetConversation("alice");
    } finally {
      storage.mockRestore();
    }
  });

  it("does not lead to an archived, removed or workspace-less conversation", () => {
    const entry = {
      id,
      workspaceId: ws,
      href: `/workspaces/${ws}?conversation=${id}`,
    };
    const snapshot = {
      agents: [{ agent_id: id, workspace_id: ws, archive: "active" }],
      workspaces: [{ workspace_id: ws, presence: "present" }],
    };
    expect(stillOpen(entry, snapshot)).toBe(true);
    expect(
      stillOpen(entry, {
        ...snapshot,
        agents: [{ agent_id: id, workspace_id: ws, archive: "archived" }],
      }),
    ).toBe(false);
    expect(
      stillOpen(entry, {
        ...snapshot,
        workspaces: [{ workspace_id: ws, presence: "absent" }],
      }),
    ).toBe(false);
    expect(
      stillOpen(entry, {
        ...snapshot,
        agents: [],
      }),
    ).toBe(false);
  });

  it("offers the next waiting conversation, never the archived one", () => {
    const waiting = [
      { agentId: id, href: "/a" },
      { agentId: "pi:other", href: "/b" },
    ];
    expect(nextWaitingAfterArchive(waiting, id)?.href).toBe("/b");
    expect(nextWaitingAfterArchive([{ agentId: id, href: "/a" }], id)).toBe(
      undefined,
    );
  });

  it("opens the remembered conversation while it is open, otherwise new", () => {
    const storage = memory();
    const entry = {
      id,
      workspaceId: ws,
      href: `/workspaces/${ws}?conversation=${id}`,
    };
    rememberConversation("alice", entry, storage);
    const snapshot = {
      agents: [{ agent_id: id, workspace_id: ws, archive: "active" }],
      workspaces: [{ workspace_id: ws, presence: "present" }],
    };
    expect(arrivalFor("alice", snapshot, storage)).toEqual({
      kind: "conversation",
      entry,
    });
    expect(arrivalFor("bob", snapshot, storage)).toEqual({ kind: "new" });
    expect(
      arrivalFor(
        "alice",
        {
          ...snapshot,
          agents: [{ agent_id: id, workspace_id: ws, archive: "archived" }],
        },
        storage,
      ),
    ).toEqual({ kind: "new" });
  });

  it("marks the one conversation opened on arrival, not any other", () => {
    forgetArrivalOpened();
    markArrivalOpened(id, 1234);
    expect(arrivalOpenedAt(id)).toBe(1234);
    expect(arrivalOpenedAt("pi:other")).toBeUndefined();
    forgetArrivalOpened(id);
    expect(arrivalOpenedAt(id)).toBeUndefined();
  });
});
