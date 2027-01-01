// Opening: the creating document owns its attempt lock and mirrors unsent words.
// Bound: a create reply or a matching creation key binds the shared record to
// one conversation. The record itself moves, not its text into a tab's store.
// Posting: the lock holder records each command ID before POST. An unknown
// outcome is checked, never replayed without the person's explicit choice.
import { ConversationPager } from "./conversationPager";
import { NotAdmitted, send, sendReceipt } from "./conversations";
import type { LocalHeld } from "./heldMessages";
import type { HistoryEntry } from "./history";

export function parseHeld(raw: string | null): LocalHeld[] {
  try {
    const value: unknown = JSON.parse(raw ?? "[]");
    return Array.isArray(value)
      ? value
          .filter(
            (v): v is LocalHeld =>
              !!v &&
              typeof v.command_id === "string" &&
              typeof v.text === "string",
          )
          .map((v) =>
            typeof v.posted === "boolean" ? v : { ...v, posted: true },
          )
      : [];
  } catch {
    return [];
  }
}
// An uncertain create still belongs to this document. Only its owner may
// reconcile that attempt while the document is alive.
const owners = new Map<string, () => void>();
const finished = new Set<string>();
const storageChange = "nah:first-message";
const inDelivery = new Map<string, Promise<void>>();
const documentId = crypto.randomUUID();
// A reload or duplicate tab can inherit a copy before its POST mark. Only
// this document's still-unspent presses may move as unsent tab-held copies.
const unpostedHere = new Set<string>();
export const rememberTabPress = (command: string) => unpostedHere.add(command);
export const spendTabPress = (command: string) => unpostedHere.delete(command);
export const canPostTabHeld = (command: string) => unpostedHere.has(command);
const fallbackProbe =
  !navigator.locks && typeof window.BroadcastChannel === "function"
    ? new BroadcastChannel("nah:creation-owner")
    : undefined;
const fallbackSeen = new Set<string>();
const fallbackScanned = new Set<string>();
const fallbackCandidates = new Map<string, string | undefined>();
let fallbackDatabase: Promise<IDBDatabase> | undefined;
fallbackProbe?.addEventListener("message", ({ data }) => {
  if (data?.probe === documentId)
    fallbackProbe?.postMessage({ alive: documentId });
  if (typeof data?.alive === "string") fallbackSeen.add(data.alive);
});
const activeByWorkspace = new Map<string, string>();
type PendingRecord = {
  workspaceId: string;
  creationKey: string;
  uiWorkspaceId?: string;
  workspaceName?: string;
  firstMessage?: boolean;
  owner?: string;
  agentId?: string;
  returned?: boolean;
  assignmentRevision?: number;
  choice?: LocalHeld["choice"];
  held: string | null;
  draft: string | null;
  /** Attempted parts in POST order, including ones already admitted. */
  posted?: string;
};
export class FirstMessageStorageError extends Error {}

// The field carries the versions it actually displayed, not a text match
// against whatever drafts still happen to be present at Send time.
export type ReturnedDraft = ReadonlyMap<string, string>;

export type PendingCreationSeed = {
  held?: LocalHeld[];
  draft?: string;
  uiWorkspaceId?: string;
  workspaceName?: string;
  firstMessage?: boolean;
  assignmentRevision?: number;
  /** The create reply was already received before the first Send. */
  agentId?: string;
};
const workspaceScope = (identity: string, workspaceId: string) =>
  `${identity}\u0000${workspaceId}`;
const attemptRecordKey = (identity: string, creationKey: string) =>
  `nah:${identity}:creating:${creationKey}`;
function parseChoice(value: unknown): LocalHeld["choice"] {
  if (!value || typeof value !== "object") return undefined;
  const choice = value as {
    provider?: unknown;
    model?: unknown;
    thinking?: unknown;
  };
  if (typeof choice.model !== "string" || !choice.model) return undefined;
  return {
    model: choice.model,
    ...(typeof choice.provider === "string"
      ? { provider: choice.provider }
      : {}),
    ...(typeof choice.thinking === "string"
      ? { thinking: choice.thinking }
      : {}),
  };
}
function recordChoice(record: PendingRecord) {
  return record.choice ?? parseHeld(record.held).find((e) => e.choice)?.choice;
}
function parsePendingRecord(raw: string | null): PendingRecord | null {
  try {
    const value: unknown = JSON.parse(raw ?? "null");
    if (
      !value ||
      typeof value !== "object" ||
      typeof (value as { workspaceId?: unknown }).workspaceId !== "string" ||
      typeof (value as { creationKey?: unknown }).creationKey !== "string" ||
      !(value as { creationKey: string }).creationKey
    )
      return null;
    const record = value as PendingRecord;
    return {
      workspaceId: record.workspaceId,
      creationKey: record.creationKey,
      uiWorkspaceId:
        typeof record.uiWorkspaceId === "string"
          ? record.uiWorkspaceId
          : undefined,
      workspaceName:
        typeof record.workspaceName === "string"
          ? record.workspaceName
          : undefined,
      firstMessage: record.firstMessage === true ? true : undefined,
      owner: typeof record.owner === "string" ? record.owner : undefined,
      agentId: typeof record.agentId === "string" ? record.agentId : undefined,
      returned: record.returned === true ? true : undefined,
      assignmentRevision:
        typeof record.assignmentRevision === "number" &&
        Number.isSafeInteger(record.assignmentRevision) &&
        record.assignmentRevision > 0
          ? record.assignmentRevision
          : undefined,
      choice: parseChoice(record.choice),
      held: typeof record.held === "string" ? record.held : null,
      draft: typeof record.draft === "string" ? record.draft : null,
      posted: typeof record.posted === "string" ? record.posted : undefined,
    };
  } catch {
    return null;
  }
}
function localGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}
function localSet(key: string, value: string | null) {
  try {
    const storage = window.localStorage;
    if (storage.getItem(key) === value) return true;
    if (value === null) storage.removeItem(key);
    else storage.setItem(key, value);
    queueMicrotask(() => window.dispatchEvent(new Event(storageChange)));
    return true;
  } catch {
    return false;
  }
}
function records(identity: string) {
  const prefix = `nah:${identity}:creating:`;
  try {
    return Object.keys(window.localStorage).filter((k) => k.startsWith(prefix));
  } catch {
    return [];
  }
}
function withAttempt<T>(key: string, run: () => T | Promise<T>) {
  if (owners.has(key) || !navigator.locks) return Promise.resolve().then(run);
  return navigator.locks.request(key, { ifAvailable: true }, (lock) =>
    lock ? run() : undefined,
  );
}

// Without a liveness lock, only a new document can look for orphans. The
// presence probe is advisory; the empty IndexedDB store gives those new
// documents a real cross-tab critical section for their localStorage claim.
// No draft, send ID, or ownership state is stored in the database itself.
function claimFallback<T>(key: string, run: () => T) {
  if (!fallbackCandidates.has(key)) return Promise.resolve(undefined);
  return withDraftTransaction(() => {
    const record = parsePendingRecord(localGet(key));
    if (
      record &&
      record.owner === fallbackCandidates.get(key) &&
      !fallbackSeen.has(record.owner ?? "")
    )
      return run();
  });
}

async function withDraftTransaction<T>(run: () => T): Promise<T | undefined> {
  if (!window.indexedDB) return;
  try {
    fallbackDatabase ??= new Promise<IDBDatabase>((resolve, reject) => {
      const open = window.indexedDB.open("nah-first-message-claims", 1);
      open.onupgradeneeded = () => open.result.createObjectStore("claims");
      open.onsuccess = () => resolve(open.result);
      open.onerror = open.onblocked = () =>
        reject(new Error("first_message_claim_unavailable"));
    });
    const db = await fallbackDatabase;
    return await new Promise<T | undefined>((resolve, reject) => {
      const tx = db.transaction("claims", "readwrite");
      const read = tx.objectStore("claims").get(0);
      tx.onabort = tx.onerror = () => reject(tx.error);
      let result: T | undefined;
      tx.oncomplete = () => resolve(result);
      read.onsuccess = () => {
        try {
          result = run();
        } catch (error) {
          reject(error);
          tx.abort();
        }
      };
    });
  } catch {
    // Without an exclusive claim, leave foreign words where they are.
    return undefined;
  }
}
function withReturnedDraft<T>(
  identity: string,
  workspaceId: string,
  run: () => T,
) {
  return navigator.locks
    ? navigator.locks
        .request(
          `nah:${identity}:returned:${workspaceId}`,
          { mode: "exclusive" },
          run,
        )
        .catch(() => undefined)
    : withDraftTransaction(run);
}

function matchesReturnedDraft(source: ReturnedDraft) {
  return [...source].every(([key, raw]) => localGet(key) === raw);
}

async function ownAttempt(key: string) {
  if (!navigator.locks) {
    owners.set(key, () => {});
    return;
  }
  await new Promise<void>((ready, reject) => {
    void navigator.locks
      .request(
        key,
        () =>
          new Promise<void>((release) => {
            owners.set(key, release);
            ready();
          }),
      )
      .catch(reject);
  });
}
function updateActiveRecord(
  identity: string,
  workspaceId: string,
  change: (record: PendingRecord) => PendingRecord,
) {
  const creationKey = activeByWorkspace.get(
    workspaceScope(identity, workspaceId),
  );
  if (!creationKey) return true;
  const key = attemptRecordKey(identity, creationKey);
  const record = parsePendingRecord(localGet(key));
  if (
    !record ||
    record.owner !== documentId ||
    record.agentId ||
    record.returned
  )
    return false;
  return localSet(key, JSON.stringify(change(record)));
}
export function mirrorPendingHeld(key: string, raw: string | null) {
  const match = /^(nah:.+):held:new:(.+)$/.exec(key);
  if (!match) return true;
  const identity = match[1].slice(4);
  return updateActiveRecord(identity, match[2], (record) => ({
    ...record,
    held: raw,
  }));
}
export function mirrorPendingDraft(
  identity: string,
  workspaceId: string,
  value: string,
) {
  updateActiveRecord(identity, workspaceId, (record) => ({
    ...record,
    draft: value || null,
  }));
}
function stopMirroring(identity: string, creationKey: string) {
  for (const [scope, key] of activeByWorkspace)
    if (key === creationKey && scope.startsWith(`${identity}\u0000`))
      activeByWorkspace.delete(scope);
}
function releaseOwner(key: string) {
  owners.get(key)?.();
  owners.delete(key);
  finished.delete(key);
}
function endAttempt(identity: string, creationKey: string) {
  stopMirroring(identity, creationKey);
  releaseOwner(attemptRecordKey(identity, creationKey));
}
/** The response was lost. This document may now reconcile from its snapshot;
 * the lock still prevents other documents from taking its words. */
export function releasePendingCreation(identity: string, creationKey: string) {
  finished.add(attemptRecordKey(identity, creationKey));
}
/** A creation in flight whose first words must outlive this tab. Returns the
 * creation_key carried by the create request, which the daemon keeps with the
 * new conversation so recovery can prove which conversation the attempt made. */
export async function rememberPendingCreation(
  identity: string,
  workspaceId: string,
  seed?: PendingCreationSeed,
  source?: ReturnedDraft,
): Promise<string> {
  const keys = creationKeys(identity, workspaceId);
  const creationKey = crypto.randomUUID();
  const recordKey = attemptRecordKey(identity, creationKey);
  const ownership = ownAttempt(recordKey);
  let held: string | null = null;
  const opening = () => {
    try {
      return sessionStorage.getItem(keys.held);
    } catch {
      return null;
    }
  };
  const pressed = opening();
  const save = () => {
    if (source && !matchesReturnedDraft(source)) return false;
    held = seed?.held ? JSON.stringify(seed.held) : opening();
    let draft: string | null = seed?.draft || null;
    if (seed?.draft === undefined) {
      try {
        draft = sessionStorage.getItem(keys.draft);
      } catch {
        // The held messages can still be saved.
      }
    }
    const choice = parseHeld(held).find((entry) => entry.choice)?.choice;
    if (
      !localSet(
        recordKey,
        JSON.stringify({
          workspaceId,
          creationKey,
          owner: documentId,
          ...(seed?.uiWorkspaceId ? { uiWorkspaceId: seed.uiWorkspaceId } : {}),
          ...(seed?.workspaceName ? { workspaceName: seed.workspaceName } : {}),
          ...(seed?.firstMessage ? { firstMessage: true } : {}),
          ...(seed?.agentId ? { agentId: seed.agentId } : {}),
          ...(seed?.assignmentRevision
            ? { assignmentRevision: seed.assignmentRevision }
            : {}),
          ...(choice ? { choice } : {}),
          held,
          draft: seed?.agentId ? null : draft,
        }),
      )
    )
      return false;
    // The replacement owns the words before we remove the displayed draft.
    if (source) for (const key of source.keys()) localSet(key, null);
    if (workspaceId && !seed?.agentId)
      activeByWorkspace.set(workspaceScope(identity, workspaceId), creationKey);
    if (seed?.uiWorkspaceId && seed.uiWorkspaceId !== workspaceId)
      activeByWorkspace.set(
        workspaceScope(identity, seed.uiWorkspaceId),
        creationKey,
      );
    return true;
  };
  const saved = source?.size
    ? await withReturnedDraft(
        identity,
        seed?.uiWorkspaceId ?? workspaceId,
        save,
      )
    : save();
  if (!saved) {
    await ownership;
    endAttempt(identity, creationKey);
    if (source?.size) {
      clearOpeningCopy(
        identity,
        {
          workspaceId,
          creationKey,
          held: pressed,
          draft: null,
          uiWorkspaceId: seed?.uiWorkspaceId,
        },
        workspaceId,
      );
      queueMicrotask(() => window.dispatchEvent(new Event(storageChange)));
    }
    throw new FirstMessageStorageError();
  }
  try {
    await ownership;
  } catch (error) {
    returnPendingCreation(identity, creationKey);
    throw new FirstMessageStorageError(undefined, { cause: error });
  }
  const opened = parsePendingRecord(localGet(recordKey));
  if (!opened || opened.returned || opened.owner !== documentId) {
    endAttempt(identity, creationKey);
    throw new FirstMessageStorageError();
  }
  return creationKey;
}
/** Lets a starter fill in the workspace id after the workspace exists, while
 * keeping the UI placeholder's draft mirroring active. */
export function bindPendingWorkspace(
  identity: string,
  creationKey: string,
  workspaceId: string,
) {
  const recordKey = attemptRecordKey(identity, creationKey);
  const record = parsePendingRecord(localGet(recordKey));
  if (record?.owner !== documentId) return;
  localSet(recordKey, JSON.stringify({ ...record, workspaceId }));
  activeByWorkspace.set(workspaceScope(identity, workspaceId), creationKey);
}
function returnRecord(key: string, record: PendingRecord, workspaceId: string) {
  const choice = recordChoice(record);
  return localSet(
    key,
    record.held || record.draft
      ? JSON.stringify({
          ...record,
          workspaceId,
          ...(choice ? { choice } : {}),
          returned: true,
        })
      : null,
  );
}
export function returnPendingCreation(identity: string, creationKey: string) {
  const key = attemptRecordKey(identity, creationKey);
  const record = parsePendingRecord(localGet(key));
  if (record?.owner !== documentId || record.agentId) return;
  const workspaceId = record.uiWorkspaceId ?? record.workspaceId;
  if (returnRecord(key, record, workspaceId)) {
    clearOpeningCopy(identity, record, workspaceId);
    endAttempt(identity, creationKey);
  }
}
/** Apply a creation check to just the attempt named by the captured marker.
 * A matching conversation, an unfinished create, or a record this document
 * cannot return is not evidence that the first message can be given back. */
export function settleCreationCheck(
  identity: string,
  creationKey: string,
  foundConversation: boolean,
): "settled" | "returned" | "waiting" {
  const key = attemptRecordKey(identity, creationKey);
  const record = parsePendingRecord(localGet(key));
  if (!record || record.agentId) return "settled";
  if (record.returned) return "returned";
  if (foundConversation || record.owner !== documentId || !finished.has(key))
    return "waiting";
  const workspaceId = record.uiWorkspaceId ?? record.workspaceId;
  if (!returnRecord(key, record, workspaceId)) return "waiting";
  clearOpeningCopy(identity, record, workspaceId);
  endAttempt(identity, creationKey);
  return "returned";
}

export function needsCreationRecovery(identity: string) {
  return records(identity).some((key) => {
    const record = parsePendingRecord(localGet(key));
    return record && !record.agentId && !record.returned;
  });
}
export function discardRefusedCreation(identity: string, creationKey: string) {
  const key = attemptRecordKey(identity, creationKey);
  const record = parsePendingRecord(localGet(key));
  if (record?.owner === documentId && !record.agentId && localSet(key, null))
    endAttempt(identity, creationKey);
}
export function clearPendingCreations(person?: string) {
  const s = (() => {
    try {
      return window.localStorage;
    } catch {
      return undefined;
    }
  })();
  if (person) {
    for (const scope of activeByWorkspace.keys())
      if (scope.startsWith(`${person}\u0000`)) activeByWorkspace.delete(scope);
  } else activeByWorkspace.clear();
  if (!s) return;
  for (const key of Object.keys(s)) {
    const own = person
      ? key.startsWith(`nah:${person}:`)
      : /^nah:wid_[A-Za-z0-9_-]{8,80}:/.test(key);
    if (
      own &&
      (key.includes(":creating:") ||
        key.includes(":held:new:") ||
        key.includes(":draft:new:"))
    ) {
      releaseOwner(key);
      s.removeItem(key);
    }
  }
}
export type PendingCreationRecovery = {
  workspaceId: string;
  agentId?: string;
  fromStarter?: true;
};
/** Recovers creations whose tab closed before the host answered. A creation
 * is adopted only when a snapshot conversation carries its creation_key; any
 * other words come back as an unsent draft in the workspace's new
 * conversation, and nothing is sent by itself. Each attempt's record is
 * separate, so completing or losing one never erases another tab's. */
export async function recoverPendingCreations(
  identity: string,
  agents: readonly {
    agent_id: string;
    workspace_id: string;
    worktree_id?: string;
    archive?: string;
    creation_key?: string;
  }[],
  workspaces?: readonly {
    workspace_id: string;
    name: string;
    presence?: string;
  }[],
  allowMissing = false,
): Promise<PendingCreationRecovery[]> {
  const prefix = `nah:${identity}:creating:`;
  const keys = records(identity);
  const checkOrphans = !navigator.locks && !fallbackScanned.has(identity);
  if (checkOrphans) {
    fallbackScanned.add(identity);
    let probed = false;
    for (const key of keys) {
      const record = parsePendingRecord(localGet(key));
      if (!record || record.owner === documentId || record.returned) continue;
      if (record.owner && !fallbackProbe) continue;
      fallbackCandidates.set(key, record.owner);
      if (record.owner && fallbackProbe) {
        fallbackProbe.postMessage({ probe: record.owner });
        probed = true;
      }
    }
    if (probed) await new Promise((resolve) => window.setTimeout(resolve, 250));
  }
  const recovered: PendingCreationRecovery[] = [];
  await Promise.all(
    keys.map((key) => {
      if (owners.has(key) && !finished.has(key)) return undefined;
      const recover = () => {
        const raw = localGet(key);
        if (!raw) return;
        const record = parsePendingRecord(raw);
        if (record && record.creationKey === key.slice(prefix.length)) {
          if (record.agentId || record.returned) {
            // After the words have been given back, even a late matching
            // conversation cannot send them. The draft belongs to the person.
            // A reload inherits sessionStorage from its old document. A
            // second tab may have its own, unrelated commands under this
            // workspace key. Remove only copies of this attempt's commands.
            clearOpeningCopy(identity, record, record.workspaceId);
            return;
          }
          let workspaceId = record.workspaceId;
          if (!workspaceId && record.workspaceName) {
            const named = workspaces?.find(
              (w) =>
                w.name === record.workspaceName && w.presence !== "missing",
            );
            workspaceId =
              named?.workspace_id ??
              record.uiWorkspaceId ??
              record.workspaceName;
          }
          workspaceId = workspaceId || record.uiWorkspaceId || "muistiinpanot";
          const candidates = agents.filter(
            (a) =>
              a.creation_key === record.creationKey &&
              (a.workspace_id === workspaceId ||
                a.worktree_id === workspaceId) &&
              a.archive !== "archived",
          );
          if (candidates.length === 1) {
            const agentId = candidates[0].agent_id;
            if (
              bindCreation(
                identity,
                key,
                record,
                workspaceId,
                agentId,
                owners.has(key),
              ) &&
              (parseHeld(record.held).length || record.draft)
            )
              recovered.push({
                workspaceId,
                agentId,
                ...(record.firstMessage ? { fromStarter: true } : {}),
              });
            return;
          }
          // A living owner can see a snapshot taken before its create completed.
          // Only an orphan can be returned without proof of a conversation.
          if (owners.has(key) || !allowMissing || candidates.length > 1) return;
          const returned = parseHeld(record.held).length || record.draft;
          if (
            returned
              ? returnRecord(key, record, workspaceId)
              : localSet(key, null)
          ) {
            if (!returned) return;
            clearOpeningCopy(identity, record, workspaceId);
            recovered.push({ workspaceId });
          }
          return;
        }
        // A pre-upgrade workspace marker: no creation key, so it cannot prove a
        // conversation. Keep the words as a draft and never adopt or send.
        const workspaceId = key.slice(prefix.length);
        const oldKeys = creationKeys(identity, workspaceId);
        const held = localGet(oldKeys.held);
        const draft = localGet(oldKeys.draft);
        if (held || draft) {
          if (
            !localSet(
              key,
              JSON.stringify({
                workspaceId,
                creationKey: workspaceId,
                held,
                draft,
                returned: true,
              }),
            )
          )
            return;
          localSet(oldKeys.held, null);
          localSet(oldKeys.draft, null);
          recovered.push({ workspaceId });
        }
      };
      if (
        !navigator.locks &&
        !owners.has(key) &&
        parsePendingRecord(localGet(key))
      )
        return claimFallback(key, recover);
      return withAttempt(key, recover);
    }),
  );
  return recovered;
}

/** Joins texts given back to the person ahead of what is already in the field. */
export function restoreToDraft(returned: string[], draft: string) {
  return [...returned, draft].filter((t) => t.trim()).join("\n\n");
}

/** Storage for messages written while a new conversation has no ID yet. */
export function creationKeys(identity: string, workspaceId: string) {
  return {
    held: `nah:${identity}:held:new:${workspaceId}`,
    draft: `nah:${identity}:draft:new:${workspaceId}`,
  };
}
function clearOpeningCopy(
  identity: string,
  record: PendingRecord,
  workspaceId: string,
) {
  const key = creationKeys(identity, record.uiWorkspaceId ?? workspaceId).held;
  try {
    const opened = parseHeld(sessionStorage.getItem(key));
    if (!opened.length) return;
    const commands = new Set(
      parseHeld(record.held).map((entry) => entry.command_id),
    );
    const keep = opened.filter((entry) => !commands.has(entry.command_id));
    if (!keep.length) sessionStorage.removeItem(key);
    else if (keep.length !== opened.length)
      sessionStorage.setItem(key, JSON.stringify(keep));
  } catch {
    // The durable record, not tab storage, owns delivery.
  }
}

function bindCreation(
  identity: string,
  key: string,
  record: PendingRecord,
  workspaceId: string,
  agentId: string,
  own: boolean,
) {
  if (record.agentId || record.returned || (own && record.owner !== documentId))
    return false;
  const messages = parseHeld(record.held);
  if (
    !localSet(
      key,
      messages.length
        ? JSON.stringify({
            ...record,
            workspaceId,
            agentId,
            owner: documentId,
            draft: null,
          })
        : null,
    )
  )
    return false;
  const from = creationKeys(identity, record.uiWorkspaceId ?? workspaceId);
  const draft = record.draft;
  clearOpeningCopy(identity, record, workspaceId);
  if (own) sessionStorage.removeItem(from.draft);
  if (
    draft &&
    !(record.firstMessage && draft === messages.map((m) => m.text).join("\n\n"))
  )
    sessionStorage.setItem(`nah:${identity}:draft:${agentId}`, draft);
  if (own) {
    stopMirroring(identity, record.creationKey);
    if (!messages.length) releaseOwner(key);
  } else if (messages.length && !navigator.locks) owners.set(key, () => {});
  return true;
}

export function creationMessages(identity: string, agentId: string) {
  return records(identity).flatMap((key) => {
    const record = parsePendingRecord(localGet(key));
    return record?.agentId === agentId ? parseHeld(record.held) : [];
  });
}

export function watchFirstMessages(changed: () => void) {
  const onStorage = ({ key }: StorageEvent) => {
    if (!key || key.includes(":creating:")) changed();
  };
  window.addEventListener(storageChange, changed);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(storageChange, changed);
    window.removeEventListener("storage", onStorage);
  };
}

// The create reply can bind the attempt before React replaces its composer
// (including while dictating). Only that still-opening composer can add to
// the bound attempt. A later, ready composer never calls this function.
export async function holdAfterCreateReply(
  identity: string,
  workspaceId: string,
  agent: string,
  creationKey: string,
  entry: LocalHeld,
) {
  const key = attemptRecordKey(identity, creationKey);
  const record = parsePendingRecord(localGet(key));
  if (
    record?.agentId === agent &&
    record.owner === documentId &&
    owners.has(key)
  ) {
    if (!saveBoundRecord(key, record, [...parseHeld(record.held), entry]))
      throw new FirstMessageStorageError();
  } else {
    await rememberPendingCreation(identity, workspaceId, {
      agentId: agent,
      held: [entry],
    });
  }
}

type FirstResolution = {
  command: string;
  action: "resend" | "remove";
  onBusy?: () => void;
};

/** A background page can finish every proven creation, even when only one
 * of the resulting conversations is open. Only an explicit resolution may
 * remove or repeat an unresolved attempt without proof of its outcome. */
export async function flushFirstMessages(
  identity: string,
  csrf: string,
  current: () => boolean,
  agentId?: string,
  resolution?: FirstResolution,
) {
  await Promise.all(
    records(identity).map((key) => {
      const record = parsePendingRecord(localGet(key));
      if (
        !record?.agentId ||
        (agentId && record.agentId !== agentId) ||
        !parseHeld(record.held).some(
          (entry) => !resolution || entry.command_id === resolution.command,
        )
      )
        return undefined;
      const running = inDelivery.get(key);
      if (running)
        return resolution
          ? running.then(() =>
              flushFirstMessages(identity, csrf, current, agentId, resolution),
            )
          : running;
      // An already bound record left by another document is not proof that
      // its POST never started, even if a stale copy says posted: false.
      // An orphan recovered while still unbound gets bound by this document.
      const orphanedBound = record.owner !== documentId;
      const work = (async () => {
        if (!navigator.locks && orphanedBound) {
          const claimed = await claimFallback(key, () => {
            const abandoned = parsePendingRecord(localGet(key));
            if (!abandoned?.agentId || !current()) return false;
            if (
              !localSet(
                key,
                JSON.stringify({ ...abandoned, owner: documentId }),
              )
            )
              return false;
            owners.set(key, () => {});
            return true;
          });
          if (!claimed) {
            resolution?.onBusy?.();
            return;
          }
        }
        let entered = false;
        await withAttempt(key, async () => {
          entered = true;
          const bound = parsePendingRecord(localGet(key));
          if (!bound?.agentId || bound.returned || !current()) return;
          const agent = bound.agentId;
          const attempted = new Set<string>();
          for (;;) {
            const latest = parsePendingRecord(localGet(key));
            if (latest?.agentId !== agent || !current()) return;
            const entry = parseHeld(latest.held).find(
              (candidate) =>
                !attempted.has(candidate.command_id) &&
                (!resolution || candidate.command_id === resolution.command),
            );
            if (!entry) return;
            const command = entry.command_id;
            attempted.add(command);
            const forget = () => changeBoundMessage(key, agent, command, null);
            if (resolution && !entry.uncertain) return;
            if (resolution?.action === "remove") {
              forget();
              return;
            }
            const admitted = () => {
              if (
                current() &&
                parseHeld(parsePendingRecord(localGet(key))?.held ?? null).some(
                  (saved) => saved.command_id === command,
                )
              )
                rememberAdmittedBubble(identity, agent, entry);
              forget();
            };
            const refused = () =>
              changeBoundMessage(key, agent, command, "draft");
            const unknown = () =>
              changeBoundMessage(key, agent, command, "uncertain");
            const post = () =>
              send(
                agent,
                entry.text,
                command,
                csrf,
                entry.choice,
                entry.reply_to,
                AbortSignal.timeout(30000),
                entry.replaces,
                ...(bound.assignmentRevision === undefined
                  ? []
                  : [bound.assignmentRevision]),
              );
            if (!entry.posted) {
              if (!changeBoundMessage(key, agent, command, "posted")) return;
              spendTabPress(command);
            }
            if (!entry.posted && !orphanedBound && bound.owner === documentId) {
              try {
                await post();
                // A successful reply follows durable daemon admission.
                admitted();
                continue;
              } catch (error) {
                if ((error as Error).message === "identity_lost") return;
                if (error instanceof NotAdmitted) {
                  refused();
                  continue;
                }
              }
            }
            try {
              const receipt = await sendReceipt(
                agent,
                command,
                AbortSignal.timeout(15000),
              );
              if (
                receipt === "accepted" ||
                receipt === "held" ||
                receipt === "pending"
              )
                admitted();
              else if (receipt === "kept") forget();
              else if (
                receipt === "rejected" ||
                receipt === "cancelled" ||
                receipt === "undelivered"
              )
                refused();
              else if (receipt === undefined) {
                if (!changeBoundMessage(key, agent, command, "missing")) return;
                if (resolution?.action !== "resend") continue;
                // A restart or eviction can lose the ID. Read native history
                // before trying again, and keep the original ID and payload.
                try {
                  const page = await new ConversationPager().tail(
                    agent,
                    AbortSignal.timeout(15000),
                  );
                  confirmFirstMessagesInHistory(identity, agent, page.entries);
                } catch (error) {
                  if ((error as Error).message !== "history_missing")
                    throw error;
                }
                if (
                  !current() ||
                  !parseHeld(
                    parsePendingRecord(localGet(key))?.held ?? null,
                  ).some((saved) => saved.command_id === command)
                )
                  return;
                await post();
                admitted();
              } else unknown();
            } catch (error) {
              if ((error as Error).message === "identity_lost") return;
              // A refusal of a repeat cannot tell us whether the original ran.
              unknown();
            }
          }
        });
        if (!entered) resolution?.onBusy?.();
      })().finally(() => inDelivery.delete(key));
      inDelivery.set(key, work);
      return work;
    }),
  );
}

// The daemon owns the send now. Reuse the tab's non-posting held bubble
// until status or native history takes its place; the recovery record ends
// at admission, even if the person left the view.
function rememberAdmittedBubble(
  identity: string,
  agent: string,
  entry: LocalHeld,
) {
  const key = `nah:${identity}:held:${agent}`;
  try {
    const held = parseHeld(sessionStorage.getItem(key));
    sessionStorage.setItem(
      key,
      JSON.stringify([
        ...held.filter((saved) => saved.command_id !== entry.command_id),
        {
          ...entry,
          posted: true,
          uncertain: false,
          delivered: Date.now(),
          opening: true,
        },
      ]),
    );
    queueMicrotask(() => window.dispatchEvent(new Event(storageChange)));
  } catch {
    // A presentation copy is not a condition of host admission.
  }
}

function saveBoundRecord(
  key: string,
  record: PendingRecord,
  held: LocalHeld[],
  draft = record.draft,
) {
  const saved = localSet(
    key,
    held.length || draft
      ? JSON.stringify({
          ...record,
          held: held.length ? JSON.stringify(held) : null,
          posted: held.length ? record.posted : undefined,
          draft,
        })
      : null,
  );
  if (saved && !held.length) releaseOwner(key);
  return saved;
}

function changeBoundMessage(
  key: string,
  agent: string,
  command: string,
  to: "posted" | "uncertain" | "missing" | "draft" | null,
) {
  const record = parsePendingRecord(localGet(key));
  if (record?.agentId !== agent) return false;
  const held = parseHeld(record.held);
  const entry = held.find((candidate) => candidate.command_id === command);
  if (!entry) return false;
  const missing = to === "missing";
  if (
    (to === "uncertain" || missing) &&
    entry.uncertain &&
    !!entry.receiptMissing === missing
  )
    return true;
  const next = held.flatMap((candidate) => {
    if (candidate !== entry) return [candidate];
    if (to === "posted") return [{ ...entry, posted: true }];
    if (to === "uncertain" || missing)
      return [{ ...entry, uncertain: true, receiptMissing: missing }];
    return [];
  });
  if (to === "posted" || to === "draft") {
    const parts = postedParts(record);
    record.posted = JSON.stringify(
      to === "posted"
        ? [...parts, { command_id: command, text: entry.text, posted: true }]
        : parts.filter((part) => part.command_id !== command),
    );
  }
  const draft =
    to === "draft" && !entry.draftEdited && !record.draft?.includes(entry.text)
      ? restoreToDraft([entry.text], record.draft ?? "")
      : record.draft;
  return saveBoundRecord(key, record, next, draft);
}

export function forgetFirstMessages(
  identity: string,
  agent: string,
  commands: Set<string>,
  admitted = false,
) {
  if (!commands.size) return;
  for (const key of records(identity)) {
    const record = parsePendingRecord(localGet(key));
    if (record?.agentId !== agent) continue;
    const held = parseHeld(record.held);
    const keep = held.filter((entry) => !commands.has(entry.command_id));
    if (keep.length !== held.length) {
      // A status that already reports the command as held proves the daemon
      // took it before its send reply arrived. Keep its words as the opening
      // bubble so a refusal without native history can still restore them.
      if (admitted)
        for (const entry of held)
          if (commands.has(entry.command_id))
            rememberAdmittedBubble(identity, agent, entry);
      saveBoundRecord(key, record, keep);
    }
  }
}

function postedParts(record: PendingRecord) {
  return parseHeld(record.posted ?? record.held).filter((part) => part.posted);
}

/** An unrelated prompt that merely contains this text is not evidence. */
export function heldTextAppears(
  entry: LocalHeld,
  native: HistoryEntry,
  text = entry.text,
) {
  const wanted = text.trim();
  if (
    !wanted ||
    native.kind !== "user" ||
    !native.content?.complete ||
    native.agent_message ||
    native.scheduled_run ||
    native.participant_message ||
    entry.preexisting?.includes(native.entry_key)
  )
    return false;
  const shown = native.content.text?.trim();
  return shown === wanted || shown?.startsWith(`${wanted}\nAttachment path: `);
}

export function joinedOpeningAppears(
  parts: LocalHeld[],
  entry: LocalHeld,
  native: HistoryEntry,
) {
  const at = parts.findIndex((part) => part.command_id === entry.command_id);
  for (let first = 0; first <= at; first++) {
    for (let end = Math.max(at + 1, first + 2); end <= parts.length; end++) {
      // The daemon joins consecutive held messages in POST order, with two
      // newlines. A known sibling remains proof even after its own receipt.
      const joined = parts
        .slice(first, end)
        .map((part) => part.text)
        .join("\n\n");
      if (heldTextAppears(entry, native, joined)) return true;
    }
  }
  return false;
}

export function confirmFirstMessagesInHistory(
  identity: string,
  agent: string,
  entries: HistoryEntry[],
) {
  for (const key of records(identity)) {
    const record = parsePendingRecord(localGet(key));
    if (record?.agentId !== agent) continue;
    const parts = postedParts(record);
    for (const entry of parseHeld(record.held)) {
      if (
        entry.posted &&
        entries.some(
          (native) =>
            heldTextAppears(entry, native) ||
            joinedOpeningAppears(parts, entry, native),
        )
      )
        changeBoundMessage(key, agent, entry.command_id, null);
    }
  }
}

/** Retire only a draft that the replacement has already taken over. An
 * unknown command is not a returned draft and cannot be retired this way. */
export function retireFirstMessageDraft(
  identity: string,
  agent: string,
  text: string,
) {
  for (const key of records(identity)) {
    const record = parsePendingRecord(localGet(key));
    if (
      record?.agentId === agent &&
      record.draft &&
      text.includes(record.draft.trim())
    )
      saveBoundRecord(key, record, parseHeld(record.held), null);
  }
}

function draftWords(record: PendingRecord) {
  const texts = parseHeld(record.held)
    .filter(
      (entry) => record.returned || (entry.uncertain && !entry.draftEdited),
    )
    .map((entry) => entry.text);
  return record.draft && record.draft !== texts.join("\n\n")
    ? [...texts, record.draft]
    : texts;
}

export function recoveredCreationDraft(
  identity: string,
  workspaceId: string,
  agentId: string | undefined,
  value: string,
  source?: Map<string, string>,
) {
  const words = records(identity).flatMap((key) => {
    const raw = localGet(key);
    const record = parsePendingRecord(raw);
    if (!record) return [];
    const ownsField = agentId
      ? record.agentId === agentId
      : record.returned &&
        !record.agentId &&
        record.workspaceId === workspaceId;
    if (!ownsField) return [];
    if (!agentId && raw !== null) source?.set(key, raw);
    return draftWords(record);
  });
  const missing = [...new Set(words)].filter((text) => !value.includes(text));
  return missing.length ? restoreToDraft(missing, value) : value;
}

export function recoveredCreationChoice(
  identity: string,
  workspaceId: string,
  agentId?: string,
) {
  for (const key of records(identity).reverse()) {
    const record = parsePendingRecord(localGet(key));
    if (!record) continue;
    const owns = agentId
      ? record.agentId === agentId
      : record.returned &&
        !record.agentId &&
        record.workspaceId === workspaceId;
    if (!owns) continue;
    const choice = recordChoice(record);
    if (choice) return choice;
  }
}

/** Called when the person edits the field. Untouched recovered words do not
 * become a tab-only copy just because a field showed them. */
export function editRecoveredConversationDraft(
  identity: string,
  agentId: string,
  value: string,
) {
  for (const key of records(identity)) {
    const record = parsePendingRecord(localGet(key));
    if (record?.agentId !== agentId) continue;
    const old = parseHeld(record.held);
    // An edit changes the field, not evidence about whether the command ran.
    const held = old.map((entry) =>
      entry.uncertain && !entry.draftEdited && !value.includes(entry.text)
        ? { ...entry, draftEdited: true }
        : entry,
    );
    if (record.draft || held.some((entry, index) => entry !== old[index]))
      saveBoundRecord(key, record, held, record.draft ? value || null : null);
  }
}

export function editReturnedCreationDraft(
  identity: string,
  workspaceId: string,
  source: ReturnedDraft,
  value: string,
) {
  if (!source.size) return Promise.resolve(undefined);
  return withReturnedDraft(identity, workspaceId, () => {
    // An edit and a send compete for the same displayed versions. If they
    // have already been spent, this edit remains in its tab, not in a record
    // that would let another tab send the source again.
    if (!matchesReturnedDraft(source)) return;
    const next = new Map<string, string>();
    const [first, ...rest] = [...source];
    if (!first) return;
    const [key, raw] = first;
    const edited = value
      ? JSON.stringify({
          ...parsePendingRecord(raw),
          choice: recoveredCreationChoice(identity, workspaceId),
          held: null,
          draft: value,
        })
      : null;
    if (!localSet(key, edited)) return;
    if (edited) next.set(key, edited);
    for (const [other] of rest) localSet(other, null);
    return next;
  });
}

/** The reply binds its own attempt. A later view transition without an
 * attempt can move tab-local drafts, but cannot take another tab's record. */
export function adoptCreation(
  identity: string,
  workspaceId: string,
  agentId: string,
  creationKey?: string,
) {
  const heldKey = `nah:${identity}:held:${agentId}`;
  if (creationKey) {
    const key = attemptRecordKey(identity, creationKey);
    const record = parsePendingRecord(localGet(key));
    if (record?.agentId === agentId) return true;
    if (
      record &&
      owners.has(key) &&
      bindCreation(identity, key, record, workspaceId, agentId, true)
    )
      return true;
    // The existing bytes stay in their opening record. The exact creation
    // key in a later snapshot lets even the living owner try binding again.
    releasePendingCreation(identity, creationKey);
    return false;
  }
  // A stale view transition has no creation key. It cannot bind an active
  // attempt, or take the tab's temporary copy of that attempt's messages.
  if (activeByWorkspace.has(workspaceScope(identity, workspaceId)))
    return false;
  const from = creationKeys(identity, workspaceId);
  const held = parseHeld(sessionStorage.getItem(from.held));
  if (held.length) {
    const existing = parseHeld(sessionStorage.getItem(heldKey));
    // With no creation key, only an unspent press in this document is
    // eligible for dispatch. An inherited copy can only be checked.
    const known = new Set(existing.map((entry) => entry.command_id));
    sessionStorage.setItem(
      heldKey,
      JSON.stringify([
        ...existing,
        ...held
          .filter((entry) => !known.has(entry.command_id))
          .map((entry) => ({
            ...entry,
            posted: entry.posted || !canPostTabHeld(entry.command_id),
          })),
      ]),
    );
  }
  sessionStorage.removeItem(from.held);
  const draft = sessionStorage.getItem(from.draft);
  if (draft) sessionStorage.setItem(`nah:${identity}:draft:${agentId}`, draft);
  sessionStorage.removeItem(from.draft);
  return true;
}
