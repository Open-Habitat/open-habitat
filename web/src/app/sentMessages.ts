import { useCallback, useEffect, useRef, useState } from "react";
import type { ReplyTo, Status } from "./conversations";
import { restoreToDraft } from "./heldMessages";
import type { HistoryEntry } from "./history";

// A message the person sends is drawn at once, before Pi's own record of it
// can reach this page: that record arrives only after Pi has taken the
// message, written it, and the page has read native history again, which on
// a remote host is up to a second. The text is always in exactly one place:
// the conversation (or Pi's queue card) while it is on its way, the field
// again if it was refused or its outcome is unknown, and Pi's native message
// once history shows it.

// This document's sends and queued messages whose request has not been
// answered yet. A status or receipt read meanwhile may have been taken before
// the host had them, so it cannot make their outcome unknown. Kept outside
// the view: a send outlives switching away from its conversation.
const unanswered = new Set<string>();
export const ownWrites = {
  begin: (command: string) => {
    unanswered.add(command);
  },
  end: (command: string) => {
    unanswered.delete(command);
  },
  /** The commands still on their way now. */
  snapshot: (): ReadonlySet<string> => new Set(unanswered),
};

/** What is known of this tab's latest send. `kind` comes from the send
 * itself and is absent after a reload. */
export type SendObservationValue = {
  text: string;
  state: "pending" | "accepted" | "rejected" | "uncertain";
  command?: string;
  kind?: "send" | "queue";
  /** The command the status named when this direct send went: a status
   * still naming it was read before the host took this send. */
  supersedes?: string;
  /** What it answers, so a resend carries it too. */
  replyTo?: ReplyTo;
  /** The question projection this direct send started after. */
  questionSnapshot?: string;
  /** Another tab (or the person there) already sent or removed the
   * undelivered text this send replaced; do not put it back in the field. */
  gone?: boolean;
};

/** Where the outstanding send's reply target is kept beside its text, so a
 * recovery after a reload carries it too (reply-to-message). Every send
 * writes or clears it. */
export const replyKeyOf = (submittedKey: string) => `${submittedKey}:reply`;
export function rememberReply(submittedKey: string, replyTo?: ReplyTo) {
  if (replyTo)
    sessionStorage.setItem(replyKeyOf(submittedKey), JSON.stringify(replyTo));
  else sessionStorage.removeItem(replyKeyOf(submittedKey));
}
export function rememberedReply(submittedKey: string): ReplyTo | undefined {
  try {
    const v: unknown = JSON.parse(
      sessionStorage.getItem(replyKeyOf(submittedKey)) ?? "null",
    );
    if (
      v &&
      typeof v === "object" &&
      typeof (v as ReplyTo).entry_key === "string" &&
      ((v as ReplyTo).path === undefined ||
        typeof (v as ReplyTo).path === "string")
    )
      return v as ReplyTo;
  } catch {}
  return undefined;
}

/** A direct send this tab made, drawn until Pi's own message replaces it. */
export type OwnSend = {
  command: string;
  text: string;
  /** The native user messages present when it was sent (`userKeys`). */
  before: string[];
};

/** The person's native messages present when a message was sent. */
export function userKeys(entries: readonly HistoryEntry[]) {
  return entries.filter((e) => e.kind === "user").map((e) => e.entry_key);
}

/** A direct send starts the next turn, so the newest native user message
 * that was not there when it was sent is that message, whatever Pi made of
 * its text (a skill's expansion, attachment paths). An older history page
 * only adds earlier messages, never a newer one. */
export function sendArrived(
  entries: readonly HistoryEntry[],
  before: readonly string[],
) {
  const last = entries.findLast((e) => e.kind === "user");
  return !!last && !before.includes(last.entry_key);
}

/** The newest native user message when a message is sent, kept with the
 * send so that a reload or a host restart can still tell whether it
 * arrived; "" when there was none. */
export function lastUserKey(entries: readonly HistoryEntry[]) {
  return entries.findLast((e) => e.kind === "user")?.entry_key ?? "";
}

/** Whether native history shows a message whose outcome was lost (a host
 * restart forgets its acknowledgement, not Pi's record of it): a native
 * user message newer than `after` (`lastUserKey` at sending) that carries
 * its text. History that no longer reaches `after`, or a send kept without
 * it (`markSent`), proves nothing. */
export function lostSendArrived(
  entries: readonly HistoryEntry[],
  text: string,
  after: string | null,
) {
  const wanted = text.trim();
  if (!wanted || after === null) return false;
  const start = after ? entries.findIndex((e) => e.entry_key === after) : -1;
  if (after && start < 0) return false;
  return entries
    .slice(start + 1)
    .some((e) => e.kind === "user" && (e.content?.text ?? "").includes(wanted));
}

/** What a send whose outcome was lost and which the host does not know
 * (its receipt is gone) comes to (Jari 8.11.2026). The no-resend rule
 * guards against Pi doing the work twice; once it is proven that Pi never
 * received the message, that reason is gone:
 * - `not-started`: the idle conversation has never taken a command and
 *   has no native history to read. Return the first message for an explicit
 *   retry, not an automatic new opening.
 * - `resend`: native history, read after the host was found not to know the
 *   command, holds no user message newer than `after`, Pi's queue and the
 *   daemon's held messages are empty and the agent is idle, or stopped: no
 *   Pi runs that could still take it (a daemon restart stops every child
 *   with it). Pi never got it.
 * - `moved-on`: a newer user message (any tab's) that does not carry the
 *   text, or a rewind: sending it now would land out of context.
 * - `read-history`: the shown history may predate that finding or the status
 *   held now, and the agent looks settled; read it again.
 * - undefined: nothing is proven (history unreadable, no mark, the agent
 *   busy, or history shows the message, which settles it elsewhere). */
export function lostSendVerdict({
  text,
  command,
  after,
  entries,
  status,
  historyCurrent,
}: {
  text: string;
  command: string;
  /** `lastUserKey` at sending; null when the send kept no mark. */
  after: string | null;
  entries: readonly HistoryEntry[];
  status?: Status;
  /** The shown history comes from a read begun after the host was found not
   * to know the command and after the status held now arrived. */
  historyCurrent: boolean;
}): "not-started" | "resend" | "moved-on" | "read-history" | undefined {
  const wanted = text.trim();
  if (!wanted || after === null || !status || status.command_id === command)
    return undefined;
  const queue = status.queue;
  const idle =
    status.run_active !== true &&
    (status.state === "idle" ||
      status.state === "rejected" ||
      status.state === "stopped") &&
    !queue?.steering.length &&
    !queue?.follow_up.length &&
    !status.held?.length;
  if (status.native_history === "missing") {
    // As with an offline opening, a positive observation of absence is
    // different from a failed history read. Never use it to settle a later
    // send, a stopped agent or a conversation another tab already started.
    return idle &&
      status.state === "idle" &&
      status.run_active === false &&
      !status.command_id &&
      !status.held_others?.length &&
      !status.undelivered?.length &&
      after === "" &&
      !entries.length
      ? "not-started"
      : undefined;
  }
  if (status.native_history !== "present") return undefined;
  // Only a settled agent can prove anything, so only then is history read
  // again for it.
  if (!historyCurrent) return idle ? "read-history" : undefined;
  const start = after ? entries.findIndex((e) => e.entry_key === after) : -1;
  if (after && start < 0) return undefined;
  const later = entries.slice(start + 1);
  const newer = later
    .filter((e) => e.kind === "user")
    .map((e) => e.content?.text ?? "");
  if (newer.some((t) => t.includes(wanted))) return undefined;
  // A rewind since then may have taken the delivered message off the
  // conversation's branch: absence proves nothing, and the conversation has
  // moved anyway.
  if (newer.length || later.some((e) => e.kind === "rewind")) return "moved-on";
  if (!idle) return undefined;
  return "resend";
}

/** A steering or follow-up message this tab sent while Pi works. */
export type QueuedSend = {
  command: string;
  kind: "steer" | "follow_up";
  text: string;
  /** What it answers, so its question goes from the press until it arrives. */
  replyTo?: ReplyTo;
  /** The question projection this queued send started after. */
  questionSnapshot?: string;
  /** Native user entries that cannot show this send arrived: already there
   * when it was sent, or already matched to another queued send. */
  preexisting: string[];
  /** Pi acknowledged it. */
  accepted?: boolean;
  /** Since when an acknowledged message has been missing from Pi's queue:
   * Pi has delivered it and native history does not show it yet. */
  left?: number;
};

/** How long a delivered message is drawn at most if native history never
 * shows it under its own text (a skill's expansion, for example). */
export const DELIVERY_GRACE_MS = 10000;

type Queue = { steering: string[]; follow_up: string[] };

/** Pi's queue decides; equal texts may repeat in it, so this tab's messages
 * are matched to its entries one by one, oldest first. */
function inQueue(local: readonly QueuedSend[], queue: Queue) {
  const left = new Map<string, number>();
  for (const [kind, texts] of [
    ["steer", queue.steering],
    ["follow_up", queue.follow_up],
  ] as const)
    for (const text of texts)
      left.set(`${kind}\n${text}`, (left.get(`${kind}\n${text}`) ?? 0) + 1);
  return local.map((m) => {
    const key = `${m.kind}\n${m.text}`;
    const n = left.get(key) ?? 0;
    if (n) left.set(key, n - 1);
    return n > 0;
  });
}

/** Pi's queue as the card shows it: Pi's own (it includes other tabs'
 * messages), then this tab's messages Pi does not show: not yet, because
 * its acknowledgement is still on its way, or no longer, because Pi has
 * delivered them and native history does not show them yet. */
export function shownQueue(
  queue: Queue | undefined,
  local: readonly QueuedSend[],
): Queue | undefined {
  if (!local.length) return queue;
  const base = queue ?? { steering: [], follow_up: [] };
  const shown = inQueue(local, base);
  const extra = local.filter((_, i) => !shown[i]);
  return {
    ...base,
    steering: [
      ...base.steering,
      ...extra.filter((m) => m.kind === "steer").map((m) => m.text),
    ],
    follow_up: [
      ...base.follow_up,
      ...extra.filter((m) => m.kind === "follow_up").map((m) => m.text),
    ],
  };
}

/** Advances this tab's queued messages over a new observation of Pi's
 * queue and native history. Only a message Pi has acknowledged and no
 * longer queues can have arrived, and each native message shows one. */
export function reconcileQueued(
  local: readonly QueuedSend[],
  queue: Queue | undefined,
  entries: readonly HistoryEntry[],
  now: number,
  daemonHas: ReadonlySet<string> = new Set(),
): QueuedSend[] {
  // After a restart the daemon holds what waited in Pi's queue, or shows it
  // as not delivered: it is drawn from there.
  local = local.filter((m) => !daemonHas.has(m.command));
  if (!queue) return [...local];
  const queued = inQueue(local, queue);
  const users = entries.filter((e) => e.kind === "user");
  const used = new Set<string>();
  const remaining = local.flatMap((m, i) => {
    if (!m.accepted) return [m];
    if (queued[i])
      return m.left === undefined ? [m] : [{ ...m, left: undefined }];
    const native = users.find(
      (u) =>
        !used.has(u.entry_key) &&
        !m.preexisting.includes(u.entry_key) &&
        (u.content?.text ?? "").includes(m.text),
    );
    if (native) {
      used.add(native.entry_key);
      return [];
    }
    if (m.left === undefined) return [{ ...m, left: now }];
    return now - m.left >= DELIVERY_GRACE_MS ? [] : [m];
  });
  // An entry that settled one send cannot settle another on the next
  // observation, even if its acknowledgement had not arrived yet.
  return used.size
    ? remaining.map((m) => ({
        ...m,
        preexisting: [...new Set([...m.preexisting, ...used])],
      }))
    : remaining;
}

/** This tab's messages on their way in one conversation, and the field's
 * part in a send's outcome: a refused or unknown message goes back to the
 * field, and only text given back that way is cleared again once accepted. */
export function useSentMessages({
  scope,
  entries,
  queue,
  sendObservation,
  draftNow,
  changeDraft,
  restorationKey,
  daemonHas,
  alreadyDrafted,
}: {
  /** The person and conversation; another scope starts empty. */
  scope: string;
  /** Per-tab key for an untouched draft before the outstanding send was restored. */
  restorationKey?: string;
  entries: HistoryEntry[];
  queue: Queue | undefined;
  /** Commands the daemon itself holds or shows as not delivered. */
  daemonHas?: ReadonlySet<string>;
  sendObservation: SendObservationValue | undefined;
  /** The field as it is now, including typing not yet rendered: an outcome
   * effect must not clear or replace text the person typed meanwhile. */
  draftNow: () => string;
  changeDraft: (value: string) => void;
  /** Another field kept this exact text while it was on its way. */
  alreadyDrafted?: (command: string, text: string) => boolean;
}) {
  const [state, setState] = useState<{
    scope: string;
    own?: OwnSend;
    queued: QueuedSend[];
  }>({ scope, queued: [] });
  const current = state.scope === scope ? state : { scope, queued: [] };
  const queued = current.queued;
  const update = useCallback(
    (change: (old: QueuedSend[]) => QueuedSend[]) =>
      setState((old) => {
        const now = old.scope === scope ? old : { scope, queued: [] };
        const next = change(now.queued);
        return old === now &&
          next.length === now.queued.length &&
          next.every((m, i) => m === now.queued[i])
          ? old
          : { ...now, queued: next };
      }),
    [scope],
  );
  const onQueued = useCallback(
    (message: QueuedSend | "clear") =>
      update((old) => (message === "clear" ? [] : [...old, message])),
    [update],
  );
  const onSent = useCallback(
    (own: OwnSend) =>
      setState((old) => ({
        scope,
        queued: old.scope === scope ? old.queued : [],
        own,
      })),
    [scope],
  );
  const [tick, setTick] = useState(0);
  const acceptedCommand =
    sendObservation?.state === "accepted" ? sendObservation.command : undefined;
  useEffect(() => {
    void tick; // a delivery grace ended
    update((old) => {
      if (!old.length) return old;
      const acknowledged = acceptedCommand
        ? old.map((m) =>
            m.command === acceptedCommand && !m.accepted
              ? { ...m, accepted: true }
              : m,
          )
        : old;
      return reconcileQueued(
        acknowledged,
        queue,
        entries,
        Date.now(),
        daemonHas,
      );
    });
  }, [queue, entries, tick, update, daemonHas, acceptedCommand]);
  // The grace ends at an absolute deadline: re-renders do not extend it.
  useEffect(() => {
    const due = Math.min(
      ...queued.flatMap((m) =>
        m.left === undefined ? [] : [m.left + DELIVERY_GRACE_MS],
      ),
    );
    if (!Number.isFinite(due)) return;
    const timer = window.setTimeout(
      () => setTick((n) => n + 1),
      Math.max(0, due - Date.now()),
    );
    return () => window.clearTimeout(timer);
  }, [queued]);
  const restored = useRef<
    { scope: string; command: string; before?: string } | undefined
  >(undefined);
  const recovery = () => {
    if (restored.current?.scope === scope) return restored.current;
    if (!restorationKey) return;
    try {
      const saved = JSON.parse(
        sessionStorage.getItem(restorationKey) ?? "null",
      );
      if (
        typeof saved?.command === "string" &&
        (saved.before === undefined || typeof saved.before === "string")
      )
        return {
          scope,
          command: saved.command as string,
          before: saved.before as string | undefined,
        };
    } catch {
      /* Without a record, never remove draft text. */
    }
  };
  const remember = (record?: { command: string; before?: string }) => {
    restored.current = record && { scope, ...record };
    if (!restorationKey) return;
    try {
      if (record)
        sessionStorage.setItem(restorationKey, JSON.stringify(record));
      else sessionStorage.removeItem(restorationKey);
    } catch {
      /* The in-memory record still protects this view. */
    }
  };
  const retractRestored = (command: string, text: string, final = true) => {
    const previous = recovery();
    if (previous?.command !== command) return;
    // Take back only the exact field recovery wrote, including the case
    // where it merged the restored text into an independent draft.
    const { before } = previous;
    const untouched =
      before !== undefined && draftNow() === restoreToDraft([text], before);
    if (untouched) changeDraft(before);
    // A retry can lose its outcome too. Restore again only if this retry
    // took the text out of the field.
    if (final || untouched) remember();
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: an outcome, not a draft edit, moves the text.
  useEffect(() => {
    const command = sendObservation?.command;
    if (!sendObservation || !command) return;
    const { state, text } = sendObservation;
    if (state === "accepted") {
      retractRestored(command, text);
      return;
    }
    if (state === "pending") {
      retractRestored(command, text, false);
      return;
    }
    if (state !== "rejected" && state !== "uncertain") return;
    update((old) => old.filter((m) => m.command !== command));
    setState((old) =>
      old.own?.command === command ? { ...old, own: undefined } : old,
    );
    if (sendObservation.gone) return;
    if (recovery()?.command === command || alreadyDrafted?.(command, text))
      return;
    const field = draftNow();
    if (field.includes(text)) remember({ command });
    else {
      remember({ command, before: field });
      changeDraft(restoreToDraft([text], field));
    }
  }, [sendObservation, update, scope, restorationKey]);
  // Once Pi's message has replaced the bubble, the send is done: a later
  // history without it (Palaa tähän went back before it) must not draw it
  // again.
  const arrived = !!current.own && sendArrived(entries, current.own.before);
  useEffect(() => {
    if (!arrived) return;
    setState((old) =>
      old.scope === scope && old.own && sendArrived(entries, old.own.before)
        ? { ...old, own: undefined }
        : old,
    );
  }, [arrived, entries, scope]);
  // The bubble belongs to its own send, not to whichever send is latest.
  const own =
    current.own &&
    !daemonHas?.has(current.own.command) &&
    !sendArrived(entries, current.own.before)
      ? {
          ...current.own,
          pending:
            sendObservation?.command === current.own.command &&
            sendObservation.state === "pending",
        }
      : undefined;
  return { own, onSent, queued, onQueued, retractRestored };
}
