import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { liveText } from "../i18n";
import { heldMessagesText } from "../text/heldMessages";
import type { ReplyTo } from "./conversations";
import {
  cancelHeld,
  continueConversation,
  type HeldMessage,
  type HeldStopTarget,
  NotAdmitted,
  type Status,
  send,
  sendReceipt,
  status,
} from "./conversations";
import type { HistoryEntry } from "./history";
import { messageContentRefused, refusalReason } from "./mutations";
import type { ReturnedItem } from "./returnedMessages";

/** A message this tab sent while Pi was not running. The daemon owns it once
 * posted; the browser keeps the text only to draw it and to recover it. */
const txt = liveText(heldMessagesText);

export type LocalHeld = {
  command_id: string;
  text: string;
  /** The POST was attempted. Its command ID is spent and never posted again. */
  posted: boolean;
  /** No daemon evidence remains (for example after a daemon restart). */
  uncertain?: boolean;
  /** Pi accepted it; drawn until native history shows the message. */
  delivered?: number;
  /** Native user entries that already contained this text when it was sent;
   * they cannot show that this message arrived. */
  preexisting?: string[];
  /** The first message's model intent for a still-empty new conversation. */
  choice?: { provider?: string; model: string; thinking?: string };
  /** The agent message or offer it answers (reply-to-message). */
  reply_to?: ReplyTo;
  /** Undelivered records this held message sends in their place. */
  replaces?: string[];
  replaces_only?: boolean;
};

export type WaitingView = {
  command_id: string;
  text: string;
  state: "waiting" | "failed";
};

/** States in which Pi is not running and a send is held by the daemon. */
export function piNotRunning(state?: string) {
  return (
    state === "starting" || state === "stopped" || state === "start_failed"
  );
}

const DELIVERY_GRACE_MS = 10000;

function parseHeld(raw: string | null): LocalHeld[] {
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
export function readHeld(key: string): LocalHeld[] {
  return parseHeld(sessionStorage.getItem(key));
}
export function writeHeld(key: string, value: LocalHeld[]) {
  const raw = value.length ? JSON.stringify(value) : null;
  if (raw) sessionStorage.setItem(key, raw);
  else sessionStorage.removeItem(key);
  mirrorPendingHeld(key, raw);
}

const pendingMarkerKey = (identity: string, workspaceId: string) =>
  `nah:${identity}:creating:${workspaceId}`;
// Creations this page is still waiting on, keyed by their attempt record;
// only another page may recover them.
const activeCreations = new Set<string>();
const activeByWorkspace = new Map<string, string>();
type PendingRecord = {
  workspaceId: string;
  creationKey: string;
  uiWorkspaceId?: string;
  workspaceName?: string;
  firstMessage?: boolean;
  known: string[];
  held: string | null;
  draft: string | null;
  at: number;
};
export type PendingCreationSeed = {
  held?: LocalHeld[];
  draft?: string;
  uiWorkspaceId?: string;
  workspaceName?: string;
  firstMessage?: boolean;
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
      !(value as { creationKey: string }).creationKey ||
      !Array.isArray((value as { known?: unknown }).known) ||
      !(value as { known: unknown[] }).known.every(
        (id) => typeof id === "string",
      )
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
      known: record.known,
      held: typeof record.held === "string" ? record.held : null,
      draft: typeof record.draft === "string" ? record.draft : null,
      at: typeof record.at === "number" ? record.at : 0,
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
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    /* A refused local write leaves the tab's own copy in place. */
  }
}
function updateActiveRecord(
  identity: string,
  workspaceId: string,
  change: (record: PendingRecord) => PendingRecord,
) {
  const creationKey = activeByWorkspace.get(
    workspaceScope(identity, workspaceId),
  );
  if (!creationKey) return;
  const key = attemptRecordKey(identity, creationKey);
  const record = parsePendingRecord(localGet(key));
  if (!record) return;
  localSet(key, JSON.stringify(change(record)));
}
function mirrorPendingHeld(key: string, raw: string | null) {
  const match = /^(nah:.+):held:new:(.+)$/.exec(key);
  if (!match) return;
  const identity = match[1].slice(4);
  updateActiveRecord(identity, match[2], (record) => ({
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
function endAttempt(identity: string, creationKey: string, remove: boolean) {
  const recordKey = attemptRecordKey(identity, creationKey);
  activeCreations.delete(recordKey);
  for (const [scope, key] of activeByWorkspace)
    if (key === creationKey && scope.startsWith(`${identity}\u0000`))
      activeByWorkspace.delete(scope);
  if (remove) localSet(recordKey, null);
}
/** Stops claiming this tab still owns an attempt while keeping its record for
 * a later snapshot to recover. */
export function releasePendingCreation(identity: string, creationKey: string) {
  endAttempt(identity, creationKey, false);
}
/** A creation in flight whose first words must outlive this tab. Returns the
 * creation_key carried by the create request, which the daemon keeps with the
 * new conversation so recovery can prove which conversation the attempt made. */
export function rememberPendingCreation(
  identity: string,
  workspaceId: string,
  known: Iterable<string>,
  seed?: PendingCreationSeed,
): string {
  const keys = creationKeys(identity, workspaceId);
  const creationKey = crypto.randomUUID();
  const recordKey = attemptRecordKey(identity, creationKey);
  activeCreations.add(recordKey);
  if (workspaceId)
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
  localSet(
    recordKey,
    JSON.stringify({
      workspaceId,
      creationKey,
      ...(seed?.uiWorkspaceId ? { uiWorkspaceId: seed.uiWorkspaceId } : {}),
      ...(seed?.workspaceName ? { workspaceName: seed.workspaceName } : {}),
      ...(seed?.firstMessage ? { firstMessage: true } : {}),
      known: [...new Set(known)],
      held,
      draft,
      at: Date.now(),
    }),
  );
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
  if (!record) return;
  localSet(recordKey, JSON.stringify({ ...record, workspaceId }));
  activeByWorkspace.set(workspaceScope(identity, workspaceId), creationKey);
}
/** Deletes one creation attempt's record, or the legacy workspace marker when
 * no attempt owns it. Never another attempt's record. */
export function forgetPendingCreation(
  identity: string,
  workspaceId: string,
  creationKey?: string,
) {
  const target =
    creationKey ?? activeByWorkspace.get(workspaceScope(identity, workspaceId));
  if (target) {
    endAttempt(identity, target, true);
    return;
  }
  const marker = pendingMarkerKey(identity, workspaceId);
  const keys = creationKeys(identity, workspaceId);
  activeCreations.delete(marker);
  localSet(marker, null);
  localSet(keys.held, null);
  localSet(keys.draft, null);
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
      if (key.includes(":creating:")) activeCreations.delete(key);
      s.removeItem(key);
    }
  }
}
export type PendingCreationRecovery = { workspaceId: string; agentId?: string };
/** Restores an unproven creation's words as an unsent draft in the workspace's
 * new conversation, without sending them anywhere. */
function restorePendingWords(
  identity: string,
  workspaceId: string,
  heldRaw: string | null,
  draftRaw: string | null,
) {
  const keys = creationKeys(identity, workspaceId);
  const texts = parseHeld(heldRaw).map((m) => m.text);
  const draft = draftRaw || "";
  const existing = (() => {
    try {
      return sessionStorage.getItem(keys.draft) ?? "";
    } catch {
      return "";
    }
  })();
  const words =
    draft && draft !== texts.join("\n\n") ? [...texts, draft] : texts;
  const fresh = words.filter((word) => word.trim() && word !== existing);
  const restored = restoreToDraft(fresh, existing);
  try {
    if (restored.trim()) sessionStorage.setItem(keys.draft, restored);
  } catch {
    /* Storage may be unavailable; nothing more can be shown here. */
  }
}
/** Recovers creations whose tab closed before the host answered. A creation
 * is adopted only when a snapshot conversation carries its creation_key; any
 * other words come back as an unsent draft in the workspace's new
 * conversation, and nothing is sent by itself. Each attempt's record is
 * separate, so completing or losing one never erases another tab's. */
export function recoverPendingCreations(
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
): PendingCreationRecovery[] {
  const prefix = `nah:${identity}:creating:`;
  const keys: string[] = [];
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (key?.startsWith(prefix) && !activeCreations.has(key)) keys.push(key);
    }
  } catch {
    return [];
  }
  const recovered: PendingCreationRecovery[] = [];
  for (const key of keys) {
    const raw = localGet(key);
    if (!raw) continue;
    const record = parsePendingRecord(raw);
    if (record && record.creationKey === key.slice(prefix.length)) {
      let workspaceId = record.workspaceId;
      if (!workspaceId && record.workspaceName) {
        const named = workspaces?.find(
          (w) => w.name === record.workspaceName && w.presence !== "missing",
        );
        workspaceId =
          named?.workspace_id ?? record.uiWorkspaceId ?? record.workspaceName;
      }
      workspaceId = workspaceId || record.uiWorkspaceId || "muistiinpanot";
      const candidates = agents.filter(
        (a) =>
          a.creation_key === record.creationKey &&
          (a.workspace_id === workspaceId || a.worktree_id === workspaceId) &&
          a.archive !== "archived",
      );
      if (candidates.length === 1) {
        const agentId = candidates[0].agent_id;
        adoptCreation(identity, workspaceId, agentId, record.creationKey);
        recovered.push({ workspaceId, agentId });
        continue;
      }
      restorePendingWords(identity, workspaceId, record.held, record.draft);
      endAttempt(identity, record.creationKey, true);
      recovered.push({ workspaceId });
      continue;
    }
    // A pre-upgrade workspace marker: no creation key, so it cannot prove a
    // conversation. Keep the words as a draft and never adopt or send.
    const workspaceId = key.slice(prefix.length);
    const oldKeys = creationKeys(identity, workspaceId);
    restorePendingWords(
      identity,
      workspaceId,
      localGet(oldKeys.held),
      localGet(oldKeys.draft),
    );
    activeCreations.delete(key);
    localSet(key, null);
    localSet(oldKeys.held, null);
    localSet(oldKeys.draft, null);
    recovered.push({ workspaceId });
  }
  return recovered;
}

/** Joins texts given back to the person ahead of what is already in the field. */
export function restoreToDraft(returned: string[], draft: string) {
  return [...returned, draft].filter((t) => t.trim()).join("\n\n");
}

/** The waiting bubbles: the daemon's held list first (it is authoritative and
 * includes other tabs), then this tab's messages it has not reported yet. A
 * message Pi accepted stays until native history shows it (or the delivery
 * grace ends): the native message replaces the bubble, with no gap between.
 * A message whose outcome is unknown is not drawn: its text is back in the
 * field, and one warning says so (Jari 9.11.2026). */
export function waitingMessages(
  local: LocalHeld[],
  held: HeldMessage[] | undefined,
  state?: string,
): WaitingView[] {
  const failed = state === "start_failed";
  const daemon = held ?? [];
  const known = new Set(daemon.map((h) => h.command_id));
  return [
    ...daemon.map((h) => ({
      command_id: h.command_id,
      text: h.text,
      state: failed ? ("failed" as const) : ("waiting" as const),
    })),
    ...local
      .filter((l) => !known.has(l.command_id) && !l.uncertain)
      .map((l) => ({
        command_id: l.command_id,
        text: l.text,
        state: failed && l.posted ? ("failed" as const) : ("waiting" as const),
      })),
  ];
}

// Messages sent while Pi is not running are posted one at a time, in order, so
// the daemon joins them in the order the person wrote them. A spent command ID
// is never posted again; after a lost reply only its receipt can resolve it.
export function useHeldMessages({
  id,
  identity,
  workspaceId,
  csrf,
  current,
  entries,
  draftNow,
  changeDraft,
  restoreReturned,
  refresh,
  onLogin,
  onSendOutcome,
}: {
  id?: string;
  identity: string;
  workspaceId: string;
  csrf?: string;
  current?: Status;
  entries: HistoryEntry[];
  draftNow: () => string;
  changeDraft: (value: string) => void;
  restoreReturned?: (
    items: ReturnedItem[],
    merge: (draft: string, returned: string) => string,
  ) => void;
  refresh: () => Promise<void>;
  onLogin: () => void;
  onSendOutcome?: (event: import("./nextWaiting").SendWindowEvent) => void;
}) {
  // Before the conversation has an ID, its messages wait under the
  // workspace's creation key; the created conversation adopts them.
  const key = id
    ? `nah:${identity}:held:${id}`
    : creationKeys(identity, workspaceId).held;
  const [local, setLocalState] = useState<LocalHeld[]>(() => readHeld(key));
  // An outcome the person must not miss (undelivered) stays until the next
  // send; other notices pass (BrowserConversation).
  const [notice, setNoticeState] = useState({ text: "", lasting: false });
  const setNotice = useCallback(
    (text: string, lasting = false) => setNoticeState({ text, lasting }),
    [],
  );
  const [busy, setBusy] = useState(false);
  const cancelling = useRef(false);
  const chain = useRef<Promise<void>>(Promise.resolve());
  const ownSends = useRef(
    new Map<string, (event: import("./nextWaiting").SendWindowEvent) => void>(),
  );
  // Command IDs whose POST has not answered; only their reply resolves them.
  const inFlight = useRef(new Set<string>());
  const latest = useRef({
    key,
    draftNow,
    changeDraft,
    restoreReturned,
    csrf,
    id,
    refresh,
    entries,
  });
  // The still-mounted creation view must not post through an ID that only
  // exists in a speculative render. Adoption commits before the passive flush.
  useLayoutEffect(() => {
    latest.current = {
      key,
      draftNow,
      changeDraft,
      restoreReturned,
      csrf,
      id,
      refresh,
      entries,
    };
  }, [key, draftNow, changeDraft, restoreReturned, csrf, id, refresh, entries]);
  useEffect(() => {
    setLocalState(readHeld(key));
    setNotice("");
    chain.current = Promise.resolve();
  }, [key, setNotice]);
  const update = useCallback(
    (forKey: string, change: (old: LocalHeld[]) => LocalHeld[]) => {
      const next = change(readHeld(forKey));
      writeHeld(forKey, next);
      if (forKey === latest.current.key) setLocalState(next);
    },
    [],
  );
  const giveBack = useCallback((texts: string[]) => {
    if (!texts.length) return;
    const { draftNow, changeDraft: set } = latest.current;
    set(restoreToDraft(texts, draftNow()));
  }, []);
  /** A message carrying the text of one whose outcome is unknown is that one
   * sent again by the person: its record ends, so no warning claims its text
   * is still in the field. */
  const release = useCallback(
    (text: string) => {
      const sent = (l: LocalHeld) =>
        l.uncertain && !!l.text.trim() && text.includes(l.text.trim());
      if (readHeld(key).some(sent))
        update(key, (old) => old.filter((l) => !sent(l)));
    },
    [key, update],
  );
  // Post every not-yet-posted message for this conversation, in order.
  const flush = useCallback(() => {
    const forKey = latest.current.key;
    const agent = latest.current.id;
    const token = latest.current.csrf;
    if (!agent || !token) return chain.current;
    chain.current = chain.current.then(async () => {
      for (;;) {
        const next = readHeld(forKey).find((l) => !l.posted);
        if (!next) return;
        update(forKey, (old) =>
          old.map((l) =>
            l.command_id === next.command_id ? { ...l, posted: true } : l,
          ),
        );
        inFlight.current.add(next.command_id);
        try {
          await send(
            agent,
            next.text,
            next.command_id,
            token,
            next.choice,
            next.reply_to,
            undefined,
            undefined,
            next.replaces,
          );
          ownSends.current.get(next.command_id)?.("accepted");
        } catch (error) {
          ownSends.current.get(next.command_id)?.("failed");
          ownSends.current.delete(next.command_id);
          if ((error as Error).message === "identity_lost") {
            onLogin();
            return;
          }
          if (error instanceof NotAdmitted) {
            // A definite refusal: nothing was held. The text goes back,
            // unless another tab already sent or removed the returned text.
            update(forKey, (old) =>
              old.filter((l) => l.command_id !== next.command_id),
            );
            if (forKey === latest.current.key) {
              if (error.code === "replaces_gone" && next.replaces_only) {
                setNotice("");
              } else {
                giveBack([next.text]);
                setNotice(
                  error.code === "capability_off"
                    ? refusalReason(error.code, 409, error.rule)
                    : messageContentRefused(error.code)
                      ? refusalReason(error.code, 400)
                      : txt.notSent,
                );
              }
            }
          }
          // Otherwise the outcome is unknown; the receipt decides it.
        } finally {
          inFlight.current.delete(next.command_id);
        }
      }
    });
    void chain.current.then(() => latest.current.refresh());
    return chain.current;
  }, [update, giveBack, onLogin, setNotice]);
  const submit = useCallback(
    // A message not typed in the field (the editor's note) keeps the draft.
    (
      text: string,
      choice?: LocalHeld["choice"],
      keepDraft = false,
      commandId?: string,
      replyTo?: ReplyTo,
      replaces?: string[],
      replacesOnly?: boolean,
    ) => {
      if (!text.trim()) return;
      const entry: LocalHeld = {
        command_id: commandId ?? crypto.randomUUID(),
        text,
        posted: false,
        preexisting: latest.current.entries
          .filter((e) => e.kind === "user" && e.content?.text?.includes(text))
          .map((e) => e.entry_key),
        ...(choice && !readHeld(key).length ? { choice } : {}),
        ...(replyTo ? { reply_to: replyTo } : {}),
        ...(replaces?.length ? { replaces } : {}),
        ...(replacesOnly ? { replaces_only: true } : {}),
      };
      if (onSendOutcome) {
        onSendOutcome("pending");
        ownSends.current.set(entry.command_id, onSendOutcome);
      }
      release(text);
      update(key, (old) => [...old, entry]);
      if (!keepDraft) changeDraft("");
      setNotice("");
      void flush();
    },
    [key, update, changeDraft, flush, onSendOutcome, release, setNotice],
  );
  /** Before anything was posted, taking the messages back is local and
   * exact: they go back into the field. Returns how many went back. */
  const takeBack = useCallback(() => {
    const texts = readHeld(key)
      .filter((l) => !l.posted)
      .map((l) => l.text);
    if (!texts.length) return 0;
    update(key, (old) => old.filter((l) => l.posted));
    giveBack(texts);
    return texts.length;
  }, [key, update, giveBack]);
  // Adopt messages written before this conversation existed (or before a
  // reload) that were never posted.
  // biome-ignore lint/correctness/useExhaustiveDependencies: post once per conversation key and session token.
  useEffect(() => {
    if (id && csrf && readHeld(key).some((l) => !l.posted)) void flush();
  }, [key, csrf]);
  // Resolve posted messages the daemon no longer reports as held.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new status observation drives reconciliation.
  useEffect(() => {
    if (!id || !current) return;
    const held = new Set((current.held ?? []).map((h) => h.command_id));
    // The conversation shows these as not delivered, from the daemon's own
    // copy: no second one stays here or in an untouched field.
    const kept = new Set((current.undelivered ?? []).map((m) => m.message_id));
    const owned = readHeld(key).filter((l) => kept.has(l.command_id));
    if (owned.length) {
      const { draftNow, changeDraft: set } = latest.current;
      if (owned.some((l) => l.uncertain && draftNow() === l.text)) set("");
      update(key, (old) => old.filter((l) => !kept.has(l.command_id)));
    }
    const open = readHeld(key).filter(
      (l) =>
        l.posted &&
        !l.uncertain &&
        !l.delivered &&
        !held.has(l.command_id) &&
        !inFlight.current.has(l.command_id),
    );
    if (!open.length) return;
    let live = true;
    void (async () => {
      for (const entry of open) {
        let outcome: string | undefined;
        try {
          outcome = await sendReceipt(id, entry.command_id);
        } catch (error) {
          if ((error as Error).message === "identity_lost") onLogin();
          return; // Transport failure is not evidence; try on the next status.
        }
        if (!live) return;
        if (!readHeld(key).some((l) => l.command_id === entry.command_id))
          continue;
        // A successful cancel reply restores the text itself. A lost reply
        // is reconciled from the fresh status the cancel reads on completion.
        if (outcome === "cancelled" && cancelling.current) continue;
        if (outcome === "held" || outcome === "pending") continue;
        if (outcome === "accepted")
          update(key, (old) =>
            old.map((l) =>
              l.command_id === entry.command_id
                ? { ...l, delivered: Date.now() }
                : l,
            ),
          );
        else if (
          outcome === "rejected" ||
          outcome === "cancelled" ||
          outcome === "undelivered"
        ) {
          ownSends.current.get(entry.command_id)?.("failed");
          // Never delivered: the text goes back to the field. A cancel whose
          // reply was lost is only learnt here, so this is its one restore.
          update(key, (old) =>
            old.filter((l) => l.command_id !== entry.command_id),
          );
          if (outcome === "cancelled" && latest.current.restoreReturned)
            latest.current.restoreReturned(
              [{ message_id: entry.command_id, text: entry.text }],
              (draft, restored) => restoreToDraft([restored], draft),
            );
          else giveBack([entry.text]);
          if (outcome === "undelivered") setNotice(txt.undelivered, true);
          else
            setNotice(outcome === "rejected" ? txt.rejected : txt.notDelivered);
        } else if (outcome === "kept") {
          // Shown as not delivered from the next status on.
          update(key, (old) =>
            old.filter((l) => l.command_id !== entry.command_id),
          );
        } else {
          // Unknown (a lost write, a restarted daemon): as for a direct send,
          // the text goes back to the field and one warning says the outcome
          // is unknown; native history showing it ends that.
          update(key, (old) =>
            old.map((l) =>
              l.command_id === entry.command_id ? { ...l, uncertain: true } : l,
            ),
          );
          if (
            key === latest.current.key &&
            !latest.current.draftNow().includes(entry.text.trim())
          )
            giveBack([entry.text]);
        }
        ownSends.current.delete(entry.command_id);
      }
    })();
    return () => {
      live = false;
    };
  }, [id, key, current]);
  // A delivered message is drawn until native history shows it. An uncertain
  // one stays (its text is the only copy) until native history shows it.
  useEffect(() => {
    const settled = local.filter((l) => l.delivered || l.uncertain);
    if (!settled.length) return;
    const users = entries.filter((e) => e.kind === "user");
    const now = Date.now();
    // Only a native user entry that appeared after the send shows it arrived.
    const shown = (l: LocalHeld) =>
      users.some(
        (u) =>
          !l.preexisting?.includes(u.entry_key) &&
          (u.content?.text ?? "").includes(l.text),
      );
    const gone = settled.filter(
      (l) =>
        shown(l) || (!!l.delivered && now - l.delivered >= DELIVERY_GRACE_MS),
    );
    if (gone.length)
      update(key, (old) =>
        old.filter((l) => !gone.some((g) => g.command_id === l.command_id)),
      );
    // An unknown message that arrived after all leaves the field again,
    // unless the person has changed what it gave back.
    const { draftNow, changeDraft: set } = latest.current;
    const field = draftNow();
    if (gone.some((l) => l.uncertain && shown(l) && field === l.text)) set("");
    // The grace ends at an absolute deadline: re-renders do not extend it.
    const due = Math.min(
      ...settled
        .filter((l) => !!l.delivered && !gone.includes(l))
        .map((l) => (l.delivered as number) + DELIVERY_GRACE_MS),
    );
    if (!Number.isFinite(due)) return;
    const timer = window.setTimeout(
      () =>
        update(key, (old) =>
          old.filter(
            (l) => !l.delivered || Date.now() - l.delivered < DELIVERY_GRACE_MS,
          ),
        ),
      Math.max(0, due - now),
    );
    return () => window.clearTimeout(timer);
  }, [local, entries, key, update]);
  /** Stop before Pi runs: the daemon gives back exactly what it held. With a
   * target, resolves once a status read after the cancel has come, to the
   * command IDs given back; none means what is held is no longer the target.
   * Resolves to undefined when the outcome has already been told. */
  const cancel = useCallback(
    async (target?: HeldStopTarget): Promise<string[] | undefined> => {
      if (!id || !csrf || busy || cancelling.current) return;
      cancelling.current = true;
      setBusy(true);
      const forKey = key;
      let back: string[] | undefined;
      let recover: string[] | undefined;
      try {
        // A message still being posted must reach the daemon before the cancel,
        // or it would be held after the cancel and start Pi.
        await chain.current;
        const returned = await cancelHeld(
          id,
          crypto.randomUUID(),
          csrf,
          target,
        );
        const ids = new Set(returned.map((r) => r.command_id));
        back = [...ids];
        for (const command of ids) {
          ownSends.current.get(command)?.("failed");
          ownSends.current.delete(command);
        }
        update(forKey, (old) => old.filter((l) => !ids.has(l.command_id)));
        if (forKey === latest.current.key) {
          if (returned.length && restoreReturned)
            restoreReturned(
              returned.map((r) => ({
                message_id: r.command_id,
                text: r.text,
              })),
              (draft, restored) => restoreToDraft([restored], draft),
            );
          else giveBack(returned.map((r) => r.text));
          setNotice(
            returned.length > 1
              ? txt.manyNotDelivered
              : returned.length
                ? txt.notDelivered
                : txt.alreadyTaken,
          );
        }
      } catch (error) {
        if ((error as Error).message === "identity_lost") onLogin();
        else if (target && error instanceof NotAdmitted) {
          if (error.code === "stop_target_changed") back = [];
          else setNotice(txt.stopNotDone, true);
        } else {
          setNotice(txt.stopUncertain);
          // The cancel may have reached the daemon although its reply did
          // not: ask what the daemon returned so the text still comes back
          // once, with the daemon's copy behind it.
          const ids = new Set<string>(target?.messages ?? []);
          for (const l of readHeld(forKey)) if (l.posted) ids.add(l.command_id);
          for (const h of current?.held ?? []) ids.add(h.command_id);
          recover = [...ids];
        }
      } finally {
        cancelling.current = false;
        setBusy(false);
        const read = refresh();
        if (target || recover) await read;
        if (recover?.length && id) {
          try {
            const currentStatus = await status(id);
            const mine = (currentStatus.undelivered ?? []).filter((m) =>
              recover?.includes(m.message_id),
            );
            if (mine.length) {
              const ids = new Set(mine.map((m) => m.message_id));
              const items = mine.map((m) => ({
                message_id: m.message_id,
                text: m.text,
              }));
              for (const command of ids) {
                ownSends.current.get(command)?.("failed");
                ownSends.current.delete(command);
              }
              update(forKey, (old) =>
                old.filter((l) => !ids.has(l.command_id)),
              );
              if (forKey === latest.current.key) {
                if (latest.current.restoreReturned)
                  latest.current.restoreReturned(items, (draft, restored) =>
                    restoreToDraft([restored], draft),
                  );
                else giveBack(items.map((i) => i.text));
                setNotice(
                  items.length > 1 ? txt.manyNotDelivered : txt.notDelivered,
                );
              }
            }
          } catch {
            /* The next status still shows the daemon's copy. */
          }
        }
      }
      return back;
    },
    [
      id,
      csrf,
      busy,
      key,
      update,
      giveBack,
      restoreReturned,
      onLogin,
      refresh,
      setNotice,
      current?.held,
    ],
  );
  /** Start Pi again after a failed start; the held messages go with it. */
  const retry = useCallback(async () => {
    if (!id || !csrf || busy) return;
    setBusy(true);
    try {
      await continueConversation(id, workspaceId, csrf);
      setNotice("");
    } catch (error) {
      if ((error as Error).message === "identity_lost") onLogin();
      else setNotice(txt.restartFailed);
    } finally {
      setBusy(false);
      void refresh();
    }
  }, [id, csrf, busy, workspaceId, onLogin, refresh, setNotice]);
  return {
    waiting: waitingMessages(local, current?.held, current?.state),
    /** Texts of this tab's messages whose outcome is unknown. */
    uncertain: local.filter((l) => l.uncertain).map((l) => l.text),
    release,
    local,
    notice: notice.text,
    noticeLasts: notice.lasting,
    setNotice,
    busy,
    submit,
    takeBack,
    cancel,
    retry,
  };
}

/** Storage for messages written while a new conversation has no ID yet. */
export function creationKeys(identity: string, workspaceId: string) {
  return {
    held: `nah:${identity}:held:new:${workspaceId}`,
    draft: `nah:${identity}:draft:new:${workspaceId}`,
  };
}
/** The created conversation takes over what was written while it was being
 * created; it posts the messages to the daemon in order. */
export function adoptCreation(
  identity: string,
  workspaceId: string,
  agentId: string,
  creationKey?: string,
) {
  const heldKey = `nah:${identity}:held:${agentId}`;
  const attempt =
    creationKey ?? activeByWorkspace.get(workspaceScope(identity, workspaceId));
  let record: PendingRecord | null = null;
  let from = creationKeys(identity, workspaceId);
  let held: string | null;
  let draft: string | null;
  if (attempt) {
    record = parsePendingRecord(localGet(attemptRecordKey(identity, attempt)));
    from = creationKeys(identity, record?.uiWorkspaceId ?? workspaceId);
    const live = [...activeByWorkspace.values()].includes(attempt);
    held = live
      ? (sessionStorage.getItem(from.held) ?? record?.held ?? null)
      : (record?.held ?? sessionStorage.getItem(from.held));
    draft = live
      ? (sessionStorage.getItem(from.draft) ?? record?.draft ?? null)
      : (record?.draft ?? sessionStorage.getItem(from.draft));
  } else {
    const pending = localGet(pendingMarkerKey(identity, workspaceId)) !== null;
    held =
      sessionStorage.getItem(from.held) ??
      (pending ? localGet(from.held) : null);
    draft =
      sessionStorage.getItem(from.draft) ??
      (pending ? localGet(from.draft) : null);
  }
  const movedHeld = parseHeld(held);
  writeHeld(heldKey, [...readHeld(heldKey), ...movedHeld]);
  sessionStorage.removeItem(from.held);
  const sentText = movedHeld.map((m) => m.text).join("\n\n");
  const keepDraft = !(record?.firstMessage && draft === sentText);
  if (draft && keepDraft)
    sessionStorage.setItem(`nah:${identity}:draft:${agentId}`, draft);
  sessionStorage.removeItem(from.draft);
  if (attempt) endAttempt(identity, attempt, true);
  else forgetPendingCreation(identity, workspaceId);
}
