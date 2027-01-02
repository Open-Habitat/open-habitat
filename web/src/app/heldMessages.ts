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
import {
  canPostTabHeld,
  confirmFirstMessagesInHistory,
  creationKeys,
  creationMessages,
  flushFirstMessages,
  forgetFirstMessages,
  heldTextAppears,
  holdAfterCreateReply,
  joinedOpeningAppears,
  mirrorPendingHeld,
  parseHeld,
  recoveredCreationDraft,
  rememberTabPress,
  restoreToDraft,
  retireFirstMessageDraft,
  spendTabPress,
  watchFirstMessages,
} from "./firstMessages";
import type { HistoryEntry } from "./history";
import { messageContentRefused, refusalReason } from "./mutations";
import type { ReturnedItem } from "./returnedMessages";

/** A message this tab sent while Pi was not running. The daemon owns it once
 * posted; the browser keeps the text only to draw it and to recover it. */
const txt = liveText(heldMessagesText);

export { creationKeys, restoreToDraft };

export type LocalHeld = {
  command_id: string;
  text: string;
  /** The POST was attempted; background recovery checks it, not repeats it. */
  posted: boolean;
  /** No daemon evidence remains (for example after a daemon restart). */
  uncertain?: boolean;
  /** The most recent opening receipt request returned 404. */
  receiptMissing?: boolean;
  /** The person edited the projected draft, not the command's outcome. */
  draftEdited?: boolean;
  /** This tab projected an uncertain held send ahead of this exact draft. */
  draftBeforeRecovery?: string;
  /** Pi accepted it; drawn until native history shows the message. */
  delivered?: number;
  /** An admitted opening message, still shown as the conversation's first row. */
  opening?: boolean;
  /** Native user entries that already showed these words when it was sent;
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
  /** Still drawn for continuity; it no longer says the message is on its way. */
  presentationOnly?: true;
};

/** States in which Pi is not running and a send is held by the daemon. */
export function piNotRunning(state?: string) {
  return (
    state === "starting" || state === "stopped" || state === "start_failed"
  );
}

const DELIVERY_GRACE_MS = 10000;

function readTabHeld(key: string): LocalHeld[] {
  const held = parseHeld(sessionStorage.getItem(key));
  if (key.includes(":held:new:")) return held;
  return held.map((entry) =>
    entry.posted || canPostTabHeld(entry.command_id)
      ? entry
      : { ...entry, posted: true },
  );
}
export function readHeld(key: string): LocalHeld[] {
  const match = /^nah:(.+):held:(pi:.+)$/.exec(key);
  return [
    ...new Map(
      [
        ...readTabHeld(key),
        ...(match ? creationMessages(match[1], match[2]) : []),
      ].map((entry) => [entry.command_id, entry]),
    ).values(),
  ];
}
export function writeHeld(key: string, value: LocalHeld[]) {
  const raw = value.length ? JSON.stringify(value) : null;
  if (!mirrorPendingHeld(key, raw)) return false;
  if (raw) sessionStorage.setItem(key, raw);
  else sessionStorage.removeItem(key);
  return true;
}

/** The waiting bubbles: the daemon's held list first (it is authoritative and
 * includes other tabs), then this tab's messages it has not reported yet. A
 * message Pi accepted stays until native history shows it (or the delivery
 * grace ends for a non-opening send): the native message replaces the
 * bubble, with no gap between. A message whose outcome is unknown is not
 * drawn: its text is back in the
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
      .filter((l) => {
        if (known.has(l.command_id) || l.uncertain) return false;
        known.add(l.command_id);
        return true;
      })
      .map((l) => ({
        command_id: l.command_id,
        text: l.text,
        state: failed && l.posted ? ("failed" as const) : ("waiting" as const),
        ...(l.delivered ? { presentationOnly: true as const } : {}),
      })),
  ];
}

export function joinedHeldInHistory(
  waiting: readonly WaitingView[],
  local: readonly LocalHeld[],
  entries: readonly HistoryEntry[],
): ReadonlyMap<string, string> {
  const joined = new Map<string, string>();
  if (waiting.length < 2) return joined;
  const posted = new Map(
    local
      .filter((entry) => entry.posted)
      .map((entry) => [entry.command_id, entry]),
  );
  if (posted.size < 2) return joined;
  const users = entries.filter((entry) => entry.kind === "user");
  for (let start = 0; start < waiting.length - 1; start++) {
    const first = posted.get(waiting[start].command_id);
    if (!first) continue;
    const parts = [first];
    let text = first.text;
    for (let end = start + 1; end < waiting.length; end++) {
      const next = posted.get(waiting[end].command_id);
      if (!next) break;
      text += `\n\n${next.text}`;
      parts.push(next);
      const native = users.find((entry) => heldTextAppears(first, entry, text));
      if (native) {
        for (const part of parts)
          if (!part.preexisting?.includes(native.entry_key))
            joined.set(part.command_id, native.entry_key);
      }
    }
  }
  return joined;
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
  openingTarget,
  assignmentRevision,
  alreadyDrafted,
  onOwned,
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
  openingTarget?: () => { agentId: string; creationKey: string } | undefined;
  assignmentRevision?: number;
  alreadyDrafted?: (command: string, text: string) => boolean;
  onOwned?: (command: string) => void;
}) {
  // Before the conversation has an ID, its messages wait under the
  // workspace's creation key; the created conversation adopts them.
  const key = id
    ? `nah:${identity}:held:${id}`
    : creationKeys(identity, workspaceId).held;
  const [local, setLocalState] = useState<LocalHeld[]>(() => readTabHeld(key));
  const [first, setFirst] = useState<LocalHeld[]>(() =>
    id ? creationMessages(identity, id) : [],
  );
  const [heldScope, setHeldScope] = useState(key);
  if (key !== heldScope) {
    // The opening bubble must keep its command key in the first render
    // with an ID, not vanish until the storage subscriptions run.
    setHeldScope(key);
    setLocalState(readTabHeld(key));
    setFirst(id ? creationMessages(identity, id) : []);
  }
  useEffect(() => {
    const update = () => {
      if (id) {
        setFirst(creationMessages(identity, id));
        setLocalState(readTabHeld(key));
      } else if (!openingTarget?.() && !sessionStorage.getItem(key))
        setLocalState((old) => (old.length ? [] : old));
    };
    if (!id) setFirst([]);
    update();
    return watchFirstMessages(update);
  }, [identity, id, key, openingTarget]);
  const recheck = useCallback(async () => {
    if (id && csrf)
      await flushFirstMessages(
        identity,
        csrf,
        () => latest.current.csrf === csrf && latest.current.id === id,
        id,
      );
  }, [identity, id, csrf]);
  const uncertainOpening = first.find((entry) => entry.uncertain);
  const [openingBusyCommand, setOpeningBusyCommand] = useState<string>();
  const [openingResolution, setOpeningResolution] = useState<
    "resend" | "remove"
  >();
  const resolveOpening = async (action: "resend" | "remove") => {
    if (!id || !csrf || !uncertainOpening || openingResolution) return;
    setOpeningResolution(action);
    setOpeningBusyCommand(undefined);
    try {
      await flushFirstMessages(
        identity,
        csrf,
        () => latest.current.csrf === csrf && latest.current.id === id,
        id,
        {
          command: uncertainOpening.command_id,
          action,
          onBusy: () => setOpeningBusyCommand(uncertainOpening.command_id),
        },
      );
      if (action === "resend" && latest.current.id === id) await refresh();
    } finally {
      setOpeningResolution(undefined);
    }
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: new daemon status can resolve a spent first-message ID.
  useEffect(() => {
    void recheck();
  }, [recheck, current]);
  useEffect(() => {
    if (!id || !first.some((entry) => entry.posted)) return;
    const held = new Set(
      (current?.held ?? []).map((entry) => entry.command_id),
    );
    forgetFirstMessages(identity, id, held, true);
    forgetFirstMessages(
      identity,
      id,
      new Set((current?.undelivered ?? []).map((entry) => entry.message_id)),
    );
    confirmFirstMessagesInHistory(identity, id, entries);
  }, [identity, id, first, entries, current]);
  // An outcome the person must not miss (undelivered) stays until the next
  // send; other notices pass (BrowserConversation).
  const [notice, setNoticeState] = useState<{
    text: string;
    lasting: boolean;
    replyTo?: ReplyTo;
  }>({ text: "", lasting: false });
  const setNotice = useCallback(
    (text: string, lasting = false, replyTo?: ReplyTo) =>
      setNoticeState({ text, lasting, replyTo }),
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
    assignmentRevision,
    alreadyDrafted,
    onOwned,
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
      assignmentRevision,
      alreadyDrafted,
      onOwned,
    };
  }, [
    key,
    draftNow,
    changeDraft,
    restoreReturned,
    csrf,
    id,
    refresh,
    entries,
    assignmentRevision,
    alreadyDrafted,
    onOwned,
  ]);
  useEffect(() => {
    setLocalState(readTabHeld(key));
    setNotice("");
    chain.current = Promise.resolve();
  }, [key, setNotice]);
  const update = useCallback(
    (forKey: string, change: (old: LocalHeld[]) => LocalHeld[]) => {
      const next = change(readTabHeld(forKey));
      if (!writeHeld(forKey, next)) return false;
      if (forKey === latest.current.key) setLocalState(next);
      return true;
    },
    [],
  );
  const giveBack = useCallback((texts: string[]) => {
    if (!texts.length) return;
    const { draftNow, changeDraft: set } = latest.current;
    set(restoreToDraft(texts, draftNow()));
  }, []);
  const retractRecovery = useCallback((entries: LocalHeld[]) => {
    const { draftNow, changeDraft: set } = latest.current;
    for (const entry of [...entries].reverse()) {
      const before = entry.draftBeforeRecovery;
      if (
        entry.uncertain &&
        before !== undefined &&
        draftNow() === restoreToDraft([entry.text], before)
      )
        set(before);
    }
  }, []);
  const markUnknown = useCallback(
    (forKey: string, entry: LocalHeld) => {
      if (entry.uncertain) return;
      const field = latest.current.draftNow();
      const restore =
        forKey === latest.current.key &&
        !latest.current.alreadyDrafted?.(entry.command_id, entry.text) &&
        !field.includes(entry.text.trim());
      if (
        update(forKey, (old) =>
          old.map((l) =>
            l.command_id === entry.command_id
              ? {
                  ...l,
                  uncertain: true,
                  draftBeforeRecovery: restore ? field : undefined,
                }
              : l,
          ),
        ) &&
        restore
      )
        giveBack([entry.text]);
    },
    [update, giveBack],
  );

  // Post every not-yet-posted message for this conversation, in order.
  const flush = useCallback(() => {
    const forKey = latest.current.key;
    const agent = latest.current.id;
    const token = latest.current.csrf;
    const revision = latest.current.assignmentRevision;
    if (!agent || !token) return chain.current;
    chain.current = chain.current.then(async () => {
      await flushFirstMessages(
        identity,
        token,
        () => latest.current.csrf === token,
        agent,
      );
      for (;;) {
        const next = readTabHeld(forKey).find((l) => !l.posted);
        if (!next) return;
        try {
          if (
            !update(forKey, (old) =>
              old.map((l) =>
                l.command_id === next.command_id ? { ...l, posted: true } : l,
              ),
            )
          )
            return;
        } catch {
          setNotice(txt.notSent);
          return;
        }
        spendTabPress(next.command_id);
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
            next.replaces,
            ...(revision === undefined ? [] : [revision]),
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
                if (
                  !latest.current.alreadyDrafted?.(next.command_id, next.text)
                )
                  giveBack([next.text]);
                setNotice(
                  error.code === "capability_off"
                    ? refusalReason(error.code, 409, error.rule)
                    : messageContentRefused(error.code)
                      ? refusalReason(error.code, 400)
                      : txt.notSent,
                  false,
                  next.reply_to,
                );
              }
            }
          } else {
            // Until a receipt or observed delivery says otherwise, this is
            // not a refusal and the field cannot submit the text again.
            markUnknown(forKey, next);
          }
        } finally {
          inFlight.current.delete(next.command_id);
        }
      }
    });
    void chain.current.then(() => latest.current.refresh());
    return chain.current;
  }, [identity, update, giveBack, markUnknown, onLogin, setNotice]);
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
      onHandoff?: () => void,
    ) => {
      if (
        !text.trim() ||
        (id && readHeld(key).some((entry) => entry.uncertain))
      )
        return;
      const entry: LocalHeld = {
        command_id: commandId ?? crypto.randomUUID(),
        text,
        posted: false,
        preexisting: latest.current.entries
          .filter((e) => e.kind === "user" && e.content?.text?.includes(text))
          .map((e) => e.entry_key),
        ...(choice && !readTabHeld(key).length ? { choice } : {}),
        ...(replyTo ? { reply_to: replyTo } : {}),
        ...(replaces?.length ? { replaces } : {}),
        ...(replacesOnly ? { replaces_only: true } : {}),
      };
      const target = !id && openingTarget?.();
      if (target && csrf) {
        void holdAfterCreateReply(
          identity,
          workspaceId,
          target.agentId,
          target.creationKey,
          entry,
        )
          .then(async () => {
            if (!keepDraft && latest.current.draftNow() === text)
              latest.current.changeDraft("");
            setNotice("");
            await flushFirstMessages(
              identity,
              csrf,
              () => latest.current.csrf === csrf,
              target.agentId,
            );
            void latest.current.refresh();
          })
          .catch(() => setNotice(txt.notSent));
        return;
      }
      rememberTabPress(entry.command_id);
      if (!update(key, (old) => [...old, entry])) {
        spendTabPress(entry.command_id);
        setNotice(txt.notSent);
        return;
      }
      onHandoff?.();
      if (onSendOutcome) {
        onSendOutcome("pending");
        ownSends.current.set(entry.command_id, onSendOutcome);
      }
      if (!keepDraft) {
        if (id) retireFirstMessageDraft(identity, id, text);
        changeDraft("");
      }
      setNotice("");
      void flush();
    },
    [
      openingTarget,
      id,
      csrf,
      identity,
      workspaceId,
      key,
      update,
      changeDraft,
      flush,
      onSendOutcome,
      setNotice,
    ],
  );
  /** Before anything was posted, taking the messages back is local and
   * exact: they go back into the field. Returns how many went back. */
  const takeBack = useCallback(() => {
    const texts = readTabHeld(key)
      .filter((l) => !l.posted)
      .map((l) => l.text);
    if (!texts.length) return 0;
    const draft = latest.current.draftNow();
    const recovered = recoveredCreationDraft(
      identity,
      workspaceId,
      undefined,
      "",
    );
    const missing = recovered
      ? texts.filter(
          (text) => !recovered.includes(text) || !draft.includes(text),
        )
      : texts;
    // Put the words in the field before clearing their held slot. For an
    // opening attempt the draft change is mirrored into the same record.
    giveBack(missing);
    if (!update(key, (old) => old.filter((l) => l.posted))) return 0;
    return texts.length;
  }, [identity, workspaceId, key, update, giveBack]);
  // Adopt messages written before this conversation existed (or before a
  // reload) that were never posted.
  // biome-ignore lint/correctness/useExhaustiveDependencies: post once per conversation key and session token.
  useEffect(() => {
    if (id && csrf && readTabHeld(key).some((l) => !l.posted)) void flush();
  }, [key, csrf]);
  // Resolve posted messages the daemon no longer reports as held.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new status observation drives reconciliation.
  useEffect(() => {
    if (!id || !current) return;
    const held = new Set((current.held ?? []).map((h) => h.command_id));
    // The conversation shows these as not delivered, from the daemon's own
    // copy: no second one stays here or in an untouched field.
    const kept = new Set((current.undelivered ?? []).map((m) => m.message_id));
    const owned = readTabHeld(key).filter((l) => kept.has(l.command_id));
    if (owned.length) {
      for (const entry of owned) latest.current.onOwned?.(entry.command_id);
      retractRecovery(owned);
      update(key, (old) => old.filter((l) => !kept.has(l.command_id)));
    }
    const confirmedHeld = readTabHeld(key).filter(
      (l) => l.uncertain && held.has(l.command_id),
    );
    if (confirmedHeld.length) {
      retractRecovery(confirmedHeld);
      update(key, (old) =>
        old.map((l) =>
          held.has(l.command_id) && l.uncertain
            ? { ...l, uncertain: false }
            : l,
        ),
      );
    }
    const open = readTabHeld(key).filter(
      (l) =>
        l.posted &&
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
        if (!readTabHeld(key).some((l) => l.command_id === entry.command_id))
          continue;
        // A successful cancel reply restores the text itself. A lost reply
        // is reconciled from the fresh status the cancel reads on completion.
        if (outcome === "cancelled" && cancelling.current) continue;
        if (outcome === "held" || outcome === "pending") {
          if (entry.uncertain) {
            retractRecovery([entry]);
            update(key, (old) =>
              old.map((l) =>
                l.command_id === entry.command_id
                  ? { ...l, uncertain: false }
                  : l,
              ),
            );
          }
          continue;
        }
        if (outcome === "accepted") {
          latest.current.onOwned?.(entry.command_id);
          retractRecovery([entry]);
          update(key, (old) =>
            old.map((l) =>
              l.command_id === entry.command_id
                ? { ...l, uncertain: false, delivered: Date.now() }
                : l,
            ),
          );
        } else if (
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
          if (!latest.current.alreadyDrafted?.(entry.command_id, entry.text)) {
            if (outcome === "cancelled" && latest.current.restoreReturned)
              latest.current.restoreReturned(
                [{ message_id: entry.command_id, text: entry.text }],
                (draft, restored) => restoreToDraft([restored], draft),
              );
            else if (!entry.uncertain) giveBack([entry.text]);
          }
          setNotice(
            outcome === "undelivered"
              ? txt.undelivered
              : outcome === "rejected"
                ? txt.rejected
                : txt.notDelivered,
            outcome === "undelivered",
            entry.reply_to,
          );
        } else if (outcome === "kept") {
          // Shown as not delivered from the next status on.
          latest.current.onOwned?.(entry.command_id);
          retractRecovery([entry]);
          update(key, (old) =>
            old.filter((l) => l.command_id !== entry.command_id),
          );
        } else markUnknown(key, entry);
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
    const now = Date.now();
    // The daemon joins messages it held for a starting Pi into one prompt.
    // A receipt already proves a delivered message, so its words inside that
    // prompt take its place; an unknown one needs the exact joined text.
    const shown = (l: LocalHeld) =>
      entries.some(
        (u) =>
          heldTextAppears(l, u) ||
          joinedOpeningAppears(local, l, u) ||
          (!!l.delivered &&
            u.kind === "user" &&
            !l.preexisting?.includes(u.entry_key) &&
            !!l.text.trim() &&
            (u.content?.text ?? "").includes(l.text.trim())),
      );
    // A provider can refuse the opening turn before history is readable.
    // Keep its visible, non-posting bubble until history replaces it, so
    // the composer can still recover the refused command's exact words.
    const expired = (l: LocalHeld, at: number) =>
      !l.opening && !!l.delivered && at - l.delivered >= DELIVERY_GRACE_MS;
    const recorded = settled.filter(shown);
    for (const entry of recorded) latest.current.onOwned?.(entry.command_id);
    const gone = settled.filter((l) => recorded.includes(l) || expired(l, now));
    if (gone.length)
      update(key, (old) =>
        old.filter((l) => !gone.some((g) => g.command_id === l.command_id)),
      );
    // An unknown message that arrived after all leaves the field again,
    // unless the person has changed what it gave back.
    retractRecovery(recorded);
    // The grace ends at an absolute deadline: re-renders do not extend it.
    const due = Math.min(
      ...settled
        .filter((l) => !l.opening && !!l.delivered && !gone.includes(l))
        .map((l) => (l.delivered as number) + DELIVERY_GRACE_MS),
    );
    if (!Number.isFinite(due)) return;
    const timer = window.setTimeout(
      () => update(key, (old) => old.filter((l) => !expired(l, Date.now()))),
      Math.max(0, due - now),
    );
    return () => window.clearTimeout(timer);
  }, [local, entries, key, update, retractRecovery]);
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
        await flushFirstMessages(
          identity,
          csrf,
          () => latest.current.csrf === csrf,
          id,
        );
        const returned = await cancelHeld(
          id,
          crypto.randomUUID(),
          csrf,
          target,
        );
        const ids = new Set(returned.map((r) => r.command_id));
        forgetFirstMessages(identity, id, ids);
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
          for (const l of readTabHeld(forKey))
            if (l.posted) ids.add(l.command_id);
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
              forgetFirstMessages(identity, id, ids);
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
      identity,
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
  const retry = useCallback(
    async (choice?: Parameters<typeof continueConversation>[3]) => {
      if (!id || !csrf || busy) return;
      setBusy(true);
      try {
        await continueConversation(id, workspaceId, csrf, choice);
        setNotice("");
      } catch (error) {
        if ((error as Error).message === "identity_lost") onLogin();
        else setNotice(txt.restartFailed);
      } finally {
        setBusy(false);
        void refresh();
      }
    },
    [id, csrf, busy, workspaceId, onLogin, refresh, setNotice],
  );
  const displayed = [...local, ...first];
  const waiting = waitingMessages(displayed, current?.held, current?.state);
  return {
    waiting,
    // One native row takes the presentation identity of the first held
    // message. Its joined siblings must disappear in that same render, even
    // if a status read still lists them as held. Do not retire their records
    // here: the send controller still owns delivery and recovery.
    joinedInHistory: joinedHeldInHistory(waiting, displayed, entries),
    firstPending: first.length > 0,
    recheck,
    uncertainOpening,
    openingBusyElsewhere:
      !!uncertainOpening && openingBusyCommand === uncertainOpening.command_id,
    openingResolution,
    resolveOpening,
    /** Texts of messages whose outcome is unknown. */
    uncertain: displayed.filter((l) => l.uncertain).map((l) => l.text),
    local: displayed,
    notice: notice.text,
    noticeLasts: notice.lasting,
    noticeReplyTo: notice.replyTo,
    setNotice,
    busy,
    submit,
    takeBack,
    cancel,
    retry,
  };
}
