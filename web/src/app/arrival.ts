// Where a person arrives in the new shell (version 3 of
// 2026-12-26-ilman-etusivua-1): the conversation that was open last in this
// browser, otherwise an empty new conversation. The memory is per person and
// lives in this browser only, so another computer starts in a new conversation
// and a second tab finds the same conversation.

const prefix = "nah:last-conversation.";

export type LastConversation = {
  /** The conversation's agent id, `pi:<uuid>`. */
  id: string;
  /** A workspace route's workspace id, when the address names one. */
  workspaceId?: string;
  /** The address that opens the conversation. */
  href: string;
};

export type ArrivalSnapshot = {
  agents: readonly {
    agent_id: string;
    workspace_id: string;
    archive?: string;
  }[];
  workspaces: readonly {
    workspace_id: string;
    presence?: string;
  }[];
  daemonSessions?: readonly { agent_id: string }[];
};

const agentId = /^pi:[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$/;
const workspaceId = /^ws_[A-Za-z0-9_-]{8,80}$/;

const storageKey = (identity: string) => `${prefix}${identity}`;

/** The conversation an address shows, if it shows one rather than the empty
 * new-conversation field. */
export function conversationAt(
  pathname: string,
  search: string,
): LastConversation | undefined {
  const agent = /^\/agents\/(pi:[0-9a-fA-F-]{36})$/.exec(pathname)?.[1];
  if (agent && agentId.test(agent))
    return { id: agent, href: `/agents/${agent}` };
  const workspace = /^\/workspaces\/(ws_[A-Za-z0-9_-]{8,80})$/.exec(
    pathname,
  )?.[1];
  if (!workspace || !workspaceId.test(workspace)) return undefined;
  const conversation = new URLSearchParams(search).get("conversation");
  if (!conversation || !agentId.test(conversation) || conversation === "new")
    return undefined;
  return {
    id: conversation,
    workspaceId: workspace,
    href: `/workspaces/${workspace}?conversation=${conversation}`,
  };
}

function browserStorage(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

/** The conversation was open in this browser: remember it for the next
 * arrival as this person. Storage failures keep the page working. */
export function rememberConversation(
  identity: string,
  entry: LastConversation,
  storage: Pick<Storage, "setItem"> | undefined = browserStorage(),
): void {
  try {
    storage?.setItem(storageKey(identity), JSON.stringify(entry));
  } catch {
    // A browser that refuses storage still works; its next arrival starts new.
  }
}

export function lastConversation(
  identity: string,
  storage: Pick<Storage, "getItem"> | undefined = browserStorage(),
): LastConversation | undefined {
  try {
    const raw = storage?.getItem(storageKey(identity));
    if (!raw) return undefined;
    const value = JSON.parse(raw) as Partial<LastConversation>;
    if (
      typeof value.id !== "string" ||
      !agentId.test(value.id) ||
      typeof value.href !== "string"
    )
      return undefined;
    if (
      value.workspaceId !== undefined &&
      (typeof value.workspaceId !== "string" ||
        !workspaceId.test(value.workspaceId))
    )
      return undefined;
    return {
      id: value.id,
      href: value.href,
      ...(value.workspaceId ? { workspaceId: value.workspaceId } : {}),
    };
  } catch {
    return undefined;
  }
}

export function forgetConversation(
  identity: string,
  storage: Pick<Storage, "removeItem"> | undefined = browserStorage(),
): void {
  try {
    storage?.removeItem(storageKey(identity));
  } catch {
    // Nothing to clear in a browser that keeps no memory.
  }
}

/** Whether the remembered conversation is still an open one the snapshot
 * can show. A conversation that was archived or removed, or whose workspace
 * is gone, does not take the person to a missing page. */
export function stillOpen(
  entry: LastConversation,
  snapshot: ArrivalSnapshot,
): boolean {
  const agent = snapshot.agents.find((a) => a.agent_id === entry.id);
  const daemon = snapshot.daemonSessions?.some((s) => s.agent_id === entry.id);
  if (!agent && !daemon) return false;
  if (agent?.archive === "archived") return false;
  const workspace = snapshot.workspaces.find(
    (w) => w.workspace_id === (entry.workspaceId ?? agent?.workspace_id),
  );
  if (workspace?.presence !== "present") return false;
  return true;
}

/** What arriving at `/` opens: the last conversation while it is still open,
 * otherwise the empty new conversation. */
export function arrivalFor(
  identity: string,
  snapshot: ArrivalSnapshot,
  storage?: Pick<Storage, "getItem">,
): { kind: "conversation"; entry: LastConversation } | { kind: "new" } {
  const entry = lastConversation(identity, storage);
  return entry && stillOpen(entry, snapshot)
    ? { kind: "conversation", entry }
    : { kind: "new" };
}

/** The waiting conversation that follows an archived one, or none so the
 * arrival opens an empty field. The archived conversation is never offered
 * back to itself. */
export function nextWaitingAfterArchive<T extends { agentId: string }>(
  waiting: readonly T[],
  archivedAgentId: string,
): T | undefined {
  return waiting.find((row) => row.agentId !== archivedAgentId);
}

// A conversation the shell opened on arrival: it was not the person's own
// press, so any input before this moment does not make its rows read.
const arrivalOpened = new Map<string, number>();

export function markArrivalOpened(id: string, at = Date.now()): void {
  arrivalOpened.set(id, at);
}

export function arrivalOpenedAt(id: string | undefined): number | undefined {
  return id ? arrivalOpened.get(id) : undefined;
}

export function forgetArrivalOpened(id?: string): void {
  if (id) arrivalOpened.delete(id);
  else arrivalOpened.clear();
}
