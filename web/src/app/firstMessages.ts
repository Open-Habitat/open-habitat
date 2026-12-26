// Opening: the creating document owns its attempt lock and mirrors unsent words.
// Bound: a create reply or a matching creation key binds the shared record to
// one conversation. The record itself moves, not its text into a tab's store.
// Posting: the lock holder spends each command ID before POST; only server
// evidence removes it. Unproven or refused words can instead be edited as a draft.
import { NotAdmitted, send, sendReceipt } from "./conversations";
import type { LocalHeld } from "./heldMessages";

export function parseHeld(raw: string | null): LocalHeld[] {
  try {
    const value: unknown = JSON.parse(raw ?? "[]");
    return Array.isArray(value)
      ? value.filter(
          (v): v is LocalHeld =>
            !!v &&
            typeof v.command_id === "string" &&
            typeof v.text === "string" &&
            typeof v.posted === "boolean",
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
  held: string | null;
  draft: string | null;
};
export class FirstMessageStorageError extends Error {}

export type PendingCreationSeed = {
  held?: LocalHeld[];
  draft?: string;
  uiWorkspaceId?: string;
  workspaceName?: string;
  firstMessage?: boolean;
  /** The create reply was already received before the first Send. */
  agentId?: string;
};
const workspaceScope = (identity: string, workspaceId: string) =>
  `${identity}\u0000${workspaceId}`;
const attemptRecordKey = (identity: string, creationKey: string) =>
  `nah:${identity}:creating:${creationKey}`;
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
      held: typeof record.held === "string" ? record.held : null,
      draft: typeof record.draft === "string" ? record.draft : null,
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
async function claimFallback<T>(
  key: string,
  run: () => T,
): Promise<T | undefined> {
  if (!fallbackCandidates.has(key) || !window.indexedDB) return;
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
        const record = parsePendingRecord(localGet(key));
        if (
          record &&
          record.owner === fallbackCandidates.get(key) &&
          !fallbackSeen.has(record.owner ?? "")
        )
          result = run();
      };
    });
  } catch {
    // Without an exclusive claim, leave foreign words where they are.
    return undefined;
  }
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
): Promise<string> {
  const keys = creationKeys(identity, workspaceId);
  const creationKey = crypto.randomUUID();
  const recordKey = attemptRecordKey(identity, creationKey);
  const ownership = ownAttempt(recordKey);
  if (workspaceId && !seed?.agentId)
    activeByWorkspace.set(workspaceScope(identity, workspaceId), creationKey);
  if (seed?.uiWorkspaceId && seed.uiWorkspaceId !== workspaceId)
    activeByWorkspace.set(
      workspaceScope(identity, seed.uiWorkspaceId),
      creationKey,
    );
  let held: string | null = null;
  let draft: string | null = null;
  try {
    held = sessionStorage.getItem(keys.held);
    draft = sessionStorage.getItem(keys.draft);
  } catch {
    /* Storage may be unavailable; the attempt still lets a draft recover. */
  }
  if (seed?.held) held = JSON.stringify(seed.held);
  if (seed?.draft !== undefined) draft = seed.draft || null;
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
        held,
        draft: seed?.agentId ? null : draft,
      }),
    )
  ) {
    await ownership;
    endAttempt(identity, creationKey);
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
  // If Send was pressed on words returned to the new field, the new
  // attempt is durable before retiring that older draft. Never resend it
  // from two records, and never retire a draft merely because it was shown.
  const sent = parseHeld(opened.held)
    .map((entry) => entry.text)
    .join("\n\n");
  if (sent && !seed?.agentId) {
    const draftWorkspace = seed?.uiWorkspaceId ?? workspaceId;
    for (const key of records(identity)) {
      const returned = parsePendingRecord(localGet(key));
      if (
        returned?.returned &&
        returned.workspaceId === draftWorkspace &&
        draftWords(returned).every((word) => sent.includes(word))
      )
        localSet(key, null);
    }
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
export function returnPendingCreation(identity: string, creationKey: string) {
  const key = attemptRecordKey(identity, creationKey);
  const record = parsePendingRecord(localGet(key));
  if (record?.owner !== documentId || record.agentId) return;
  const workspaceId = record.uiWorkspaceId ?? record.workspaceId;
  if (
    localSet(
      key,
      record.held || record.draft
        ? JSON.stringify({ ...record, workspaceId, returned: true })
        : null,
    )
  ) {
    clearOpeningCopy(identity, record, workspaceId);
    endAttempt(identity, creationKey);
  }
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
export type PendingCreationRecovery = { workspaceId: string; agentId?: string };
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
              )
            )
              recovered.push({ workspaceId, agentId });
            return;
          }
          // A living owner can see a snapshot taken before its create completed.
          // Only an orphan can be returned without proof of a conversation.
          if (owners.has(key)) return;
          const returned = parseHeld(record.held).length || record.draft;
          if (
            localSet(
              key,
              returned
                ? JSON.stringify({ ...record, workspaceId, returned: true })
                : null,
            ) &&
            returned
          ) {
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
        return checkOrphans ? claimFallback(key, recover) : undefined;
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

/** A background page can finish every proven creation, even when only one
 * of the resulting conversations is open. An ID is spent before the network
 * write; a lost send reply is reconciled, never replayed. */
export async function flushFirstMessages(
  identity: string,
  csrf: string,
  current: () => boolean,
  agentId?: string,
) {
  await Promise.all(
    records(identity).map((key) => {
      const record = parsePendingRecord(localGet(key));
      if (
        !record?.agentId ||
        (agentId && record.agentId !== agentId) ||
        !parseHeld(record.held).length
      )
        return undefined;
      const running = inDelivery.get(key);
      if (running) return running;
      const work = (async () => {
        if (!navigator.locks && record.owner !== documentId) {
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
          if (!claimed) return;
        }
        await withAttempt(key, async () => {
          const bound = parsePendingRecord(localGet(key));
          if (!bound?.agentId || bound.returned || !current()) return;
          const agent = bound.agentId;
          const change = (
            command: string,
            update: (entry: LocalHeld) => LocalHeld | null,
          ) => {
            const latest = parsePendingRecord(localGet(key));
            if (latest?.agentId !== agent) return false;
            const held = parseHeld(latest.held).flatMap((entry) =>
              entry.command_id === command ? (update(entry) ?? []) : entry,
            );
            const saved = localSet(
              key,
              held.length || latest.draft
                ? JSON.stringify({ ...latest, held: JSON.stringify(held) })
                : null,
            );
            if (saved && !held.length) releaseOwner(key);
            return saved;
          };
          for (const entry of parseHeld(bound.held)) {
            if (!current()) return;
            const command = entry.command_id;
            try {
              if (!entry.posted) {
                if (!change(command, (value) => ({ ...value, posted: true })))
                  return;
                await send(
                  agent,
                  entry.text,
                  command,
                  csrf,
                  entry.choice,
                  entry.reply_to,
                  AbortSignal.timeout(30000),
                  undefined,
                  entry.replaces,
                );
                // Both successful replies are written after the daemon has
                // durably admitted this command into its unsent ledger.
                change(command, () => null);
                continue;
              }
              const receipt = await sendReceipt(
                agent,
                command,
                AbortSignal.timeout(15000),
              );
              if (
                receipt === "accepted" ||
                receipt === "held" ||
                receipt === "pending" ||
                receipt === "kept"
              )
                change(command, () => null);
              else if (!entry.uncertain)
                change(command, (value) => ({ ...value, uncertain: true }));
            } catch (error) {
              if ((error as Error).message === "identity_lost") return;
              if (error instanceof NotAdmitted)
                change(command, (value) => ({ ...value, uncertain: true }));
              // Transport failure is not evidence. The next observation reads
              // the receipt; if it is absent the record resurfaces in the field.
            }
          }
        });
      })().finally(() => inDelivery.delete(key));
      inDelivery.set(key, work);
      return work;
    }),
  );
}

function draftWords(record: PendingRecord) {
  const texts = parseHeld(record.held)
    .filter((entry) => record.returned || entry.uncertain)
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
) {
  const words = records(identity).flatMap((key) => {
    const record = parsePendingRecord(localGet(key));
    if (!record) return [];
    const ownsField = agentId
      ? record.agentId === agentId
      : record.returned &&
        !record.agentId &&
        record.workspaceId === workspaceId;
    return ownsField ? draftWords(record) : [];
  });
  const missing = [...new Set(words)].filter((text) => !value.includes(text));
  return missing.length ? restoreToDraft(missing, value) : value;
}

/** Called when the person edits the field. Untouched recovered words do not
 * become a tab-only copy just because a field showed them. */
export function editRecoveredCreationDraft(
  identity: string,
  workspaceId: string,
  agentId: string | undefined,
  value: string,
) {
  let savedNewDraft = false;
  for (const key of records(identity)) {
    const record = parsePendingRecord(localGet(key));
    if (!record) continue;
    if (agentId && record.agentId === agentId) {
      const old = parseHeld(record.held);
      const held = old.filter(
        (entry) => !entry.uncertain || value.includes(entry.text),
      );
      if (record.draft || held.length !== old.length) {
        const saved = localSet(
          key,
          held.length || value
            ? JSON.stringify({
                ...record,
                held: JSON.stringify(held),
                draft: value || null,
              })
            : null,
        );
        if (saved && !held.length) releaseOwner(key);
      }
    } else if (
      !agentId &&
      record.returned &&
      record.workspaceId === workspaceId &&
      !record.agentId
    ) {
      // Consolidate the edited text before discarding the originals projected
      // into the same field. Closing the tab can't lose the edited version.
      if (
        !localSet(
          key,
          value && !savedNewDraft
            ? JSON.stringify({ ...record, held: null, draft: value })
            : null,
        )
      )
        return;
      savedNewDraft = true;
    }
  }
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
    if (record && owners.has(key))
      bindCreation(identity, key, record, workspaceId, agentId, true);
    return;
  }
  // A stale view transition has no creation key. It cannot bind an active
  // attempt, or take the tab's temporary copy of that attempt's messages.
  if (activeByWorkspace.has(workspaceScope(identity, workspaceId))) return;
  const from = creationKeys(identity, workspaceId);
  const held = parseHeld(sessionStorage.getItem(from.held));
  if (held.length) {
    const existing = parseHeld(sessionStorage.getItem(heldKey));
    sessionStorage.setItem(heldKey, JSON.stringify([...existing, ...held]));
  }
  sessionStorage.removeItem(from.held);
  const draft = sessionStorage.getItem(from.draft);
  if (draft) sessionStorage.setItem(`nah:${identity}:draft:${agentId}`, draft);
  sessionStorage.removeItem(from.draft);
}
