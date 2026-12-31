import {
  type Dispatch,
  type RefObject,
  type SetStateAction,
  useEffect,
  useRef,
  useState,
} from "react";
import type { NavigateFunction } from "react-router";
import { ControlButton } from "../components/ControlElements";
import { Icon } from "../components/Icon";
import { WarningBanner } from "../components/WarningBanner";
import { workspaceSubscriptionReason } from "../components/WorkspaceSubscriptions";
import { type Language, liveText } from "../i18n";
import { conversationActionsText } from "../text/conversationActions";
import { heldMessagesText } from "../text/heldMessages";
import { useConversationText } from "../text/useConversation";
import {
  clearQueue,
  closeEmpty,
  createTracked,
  type HeldStopTarget,
  NotAdmitted,
  queueMessage,
  type ReplyTo,
  type Session,
  type Status,
  send,
  status,
} from "./conversations";
import { piNotRunning } from "./heldMessages";
import type { HistoryEntry } from "./history";
import {
  messageContentRefused,
  refusalReason,
  WriteRefused,
} from "./mutations";
import { retryDelay, statusInstance } from "./outbox";
import type { ReturnedItem } from "./returnedMessages";
import {
  lastUserKey,
  type SendObservationValue as Observation,
  type OwnSend,
  ownWrites,
  type QueuedSend,
  rememberedReply,
  rememberReply,
  userKeys,
} from "./sentMessages";
import type { Workspace } from "./snapshot";

const txt = liveText(conversationActionsText);
const heldText = liveText(heldMessagesText);

/** How many times a send that failed in transit is repeated (retryDelay
 * apart) before its outcome is called unknown. */
const sendRetries = 4;

// A receipt or problem stays in the language it was written in, so a check
// against one accepts both.
function inEitherLanguage(
  message: string,
  messages: (language: Language) => string[],
) {
  return (["fi", "en"] as const).some((l) => messages(l).includes(message));
}

/** Progress receipts that need no notice of their own. */
const quietReceipt = (receipt: string) =>
  inEitherLanguage(receipt, (l) => [
    conversationActionsText[l].awaitingAck,
    conversationActionsText[l].awaitingNative,
    conversationActionsText[l].queueEmpty,
    useConversationText[l].pending,
  ]);

/** Why the host refused a message and what the person can do. A refusal
 * means nothing was written: the text is back in the field. (A message the
 * host already took and is sent again is not refused; the daemon answers
 * it as the same message.) */
function messageRefusal({ code, rule }: NotAdmitted, kind: "send" | "queue") {
  if (code === "capability_off") return refusalReason(code, 409, rule);
  if (code === "read_only_history") return txt.readOnlyRefusal;
  if (code.startsWith("subscription_"))
    return workspaceSubscriptionReason(code);
  if (messageContentRefused(code)) return refusalReason(code, 400);
  return kind === "send" ? txt.sendRefusal : txt.queueRefusal;
}
/** One Stop press on a running turn. Its outcome is read from status: the
 * turn ending is the success, so success needs no message of its own. */
export type StopAttempt = {
  id: string;
  command: string;
  phase: "pending" | "rejected" | "uncertain";
};
/** Queue texts already put back into the field, by the queue revision they
 * were removed from, so a status read from before the removal does not show
 * them a second time beside the field. */
export type RestoredQueue = { id: string; revision: number };
// Write outcomes stay distinct: an unacknowledged send must not be retried automatically.
export function useConversationActions({
  firstChoice,
  assignmentRevision,
  workspace,
  id,
  csrf,
  ambiguous,
  busy,
  current,
  entries,
  questionSnapshot,
  draftNow,
  receipt,
  sendObservation,
  problem,
  problemAwaitingRetry = false,
  serverUnavailable,
  connectionQuiet = false,
  alive,
  generation,
  submittedKey,
  sendKey,
  uncertainKey,
  answeredKey,
  sentAfterKey,
  resentKey,
  lostSend,
  setBusy,
  setReceipt,
  setSendObservation,
  setConfirmStop,
  changeDraft,
  restoreReturned,
  onQueueRestored,
  onSent,
  onQueued,
  queued = [],
  onSendOutcome,
  refresh,
  onLogin,
  onSessionCreated,
  navigate,
}: {
  firstChoice?: { provider?: string; model: string; thinking?: string };
  assignmentRevision?: number;
  workspace: Workspace;
  id?: string;
  csrf?: string;
  ambiguous: string | null;
  busy: boolean;
  current?: Status;
  /** Native history as this page shows it. */
  entries: HistoryEntry[];
  questionSnapshot?: string;
  draftNow: () => string;
  receipt: string;
  sendObservation?: Observation;
  problem: string;
  problemAwaitingRetry?: boolean;
  serverUnavailable: boolean;
  /** An outage episode is open (connectionNotice.ts). */
  connectionQuiet?: boolean;
  alive: RefObject<boolean>;
  generation: RefObject<number>;
  submittedKey: string;
  sendKey: string;
  uncertainKey: string;
  answeredKey: string;
  sentAfterKey: string;
  resentKey: string;
  /** This tab's lost send, proven never to have reached Pi (useConversation). */
  lostSend?: { command: string; text: string; replyTo?: ReplyTo };
  setBusy: Dispatch<SetStateAction<boolean>>;
  setReceipt: Dispatch<SetStateAction<string>>;
  setSendObservation: Dispatch<SetStateAction<Observation | undefined>>;
  setConfirmStop: Dispatch<SetStateAction<boolean>>;
  changeDraft: (value: string) => void;
  /** Puts texts the daemon returned into the field, tied to its copies. */
  restoreReturned?: (
    items: ReturnedItem[],
    merge: (draft: string, returned: string) => string,
  ) => void;
  /** An explicit Restore, not the queue cleanup that accompanies Stop. */
  onQueueRestored?: () => void;
  /** Draws a direct send as the person's message. */
  onSent: (message: OwnSend) => void;
  /** Draws a steering or follow-up message, or with `clear` drops them all. */
  onQueued: (message: QueuedSend | "clear") => void;
  /** This tab's queued messages Pi has not shown in history yet. */
  queued?: readonly QueuedSend[];
  /** This visit's send window; never inferred from restored receipts. */
  onSendOutcome?: (
    event: import("./nextWaiting").SendWindowEvent,
    command?: string,
    keptMessage?: string,
  ) => void;
  refresh: (proof?: boolean, history?: boolean) => Promise<void>;
  onLogin: () => void;
  onSessionCreated: (session: Session) => void;
  navigate: NavigateFunction;
}) {
  // The daemon incarnation that may know this tab's command IDs: it forgets
  // them when it restarts, and a request repeated after that could deliver a
  // message the first one already did.
  const latestInstance = useRef("");
  latestInstance.current = statusInstance(current);
  // A request that failed in transit is repeated under its own command ID
  // while the same daemon incarnation answers: the daemon takes a repeated ID
  // as the same message, so this cannot double it, and a link that comes
  // back within a few seconds loses nothing. Once the outcome moves to
  // receipt/history reconciliation, another transit retry budget would
  // delay returning a draft even after that path has spent its one replay.
  const healthy = useRef(true);
  healthy.current = !connectionQuiet && !serverUnavailable;
  const retrying = async (
    request: () => Promise<unknown>,
    command: string,
    agent: string,
  ) => {
    const started = latestInstance.current;
    // Only a request the browser could not deliver at all (fetch itself
    // rejects), while the connection looks fine: a host that answered with
    // an error answered, and a link known to be down is the receipt's
    // business.
    const retryable = (error: unknown, attempt: number) =>
      error instanceof TypeError &&
      attempt <= sendRetries &&
      !!started &&
      healthy.current;
    let failure: unknown;
    try {
      return await request();
    } catch (error) {
      failure = error;
    }
    for (let attempt = 1; retryable(failure, attempt); attempt++) {
      await new Promise((r) => window.setTimeout(r, retryDelay(attempt)));
      if (
        !alive.current ||
        !healthy.current ||
        // Settled meanwhile by a status or receipt read.
        sessionStorage.getItem(sendKey) !== command
      )
        break;
      // The daemon forgets command IDs when it restarts, and a repeat it
      // does not know would be a second message. Ask which daemon answers
      // now; if that cannot be told, the repeat waits for the next try.
      let now = "";
      try {
        now = statusInstance(await status(agent));
      } catch {
        continue;
      }
      if (now !== started) break;
      try {
        return await request();
      } catch (error) {
        failure = error;
      }
    }
    throw failure;
  };
  const [stopAttempt, setStopAttempt] = useState<StopAttempt>();
  const [restoredQueue, setRestoredQueue] = useState<RestoredQueue>();
  // Any other revision is newer truth about Pi's queue; the mark is spent.
  const queueRevision = current?.queue?.revision;
  useEffect(() => {
    if (restoredQueue && restoredQueue.revision !== queueRevision)
      setRestoredQueue(undefined);
  }, [restoredQueue, queueRevision]);
  const start = async (
    choice?: { model: string; thinking?: string },
    replaceEmpty = false,
  ) => {
    if (busy || !csrf || ambiguous || serverUnavailable) return;
    setBusy(true);
    let handedOff = false;

    try {
      const token = csrf;
      if (!alive.current) return;
      const version = generation.current;
      setReceipt(txt.creating);
      const result = await createTracked(
        workspace.workspace_id,
        token,
        uncertainKey,
        () => alive.current && generation.current === version,
        choice,
      );
      if (!result) return;
      // Stop old status callbacks before closing the replaced child. React's
      // route effect cleanup can otherwise lose to its expected late 404.
      setBusy(false);
      handedOff = true;
      alive.current = false;
      ++generation.current;
      onSessionCreated(result);
      navigate(
        `/workspaces/${workspace.workspace_id}?conversation=${result.agent_id}`,
      );
      // Only the composer's explicitly empty replacement asks for cleanup.
      // The daemon rechecks emptiness/writers; another tab's message must not
      // be removed even if this view still looks empty.
      if (replaceEmpty && id) {
        try {
          await closeEmpty(id, token);
        } catch {
          if (alive.current) setReceipt(txt.closeEmptyFailed);
        }
      }
    } catch (error) {
      if ((error as Error).message === "identity_lost") onLogin();
      if (alive.current) {
        setReceipt(
          error instanceof WriteRefused
            ? txt.createRefused(
                refusalReason(error.code, error.status, error.rule),
              )
            : sessionStorage.getItem(uncertainKey)
              ? txt.createUncertain
              : txt.createUnconfirmed,
        );
      }
    } finally {
      if (alive.current && !handedOff) setBusy(false);
    }
  };
  // The host answered: it holds the command, whose outcome is now pending
  // whether or not this view is still there to read it (useConversation).
  const answered = (command: string) => {
    ownWrites.end(command);
    if (sessionStorage.getItem(sendKey) === command)
      sessionStorage.setItem(answeredKey, command);
  };
  // History can later show that a send whose outcome was lost arrived, but
  // only if nothing else could be the newer message carrying its text: no
  // message in Pi's queue (another tab's included) and none of this tab's
  // delivered but not yet in history. Otherwise the send keeps no mark and
  // only its receipt or a status can settle it.
  const markSent = () => {
    const queue = current?.queue;
    if (queued.length || queue?.steering.length || queue?.follow_up.length)
      sessionStorage.removeItem(sentAfterKey);
    else sessionStorage.setItem(sentAfterKey, lastUserKey(entries));
  };
  const nextMessageCommand = (text: string, replyTo?: ReplyTo) => {
    const returned = sessionStorage.getItem(resentKey);
    if (
      returned &&
      !sessionStorage.getItem(sendKey) &&
      sessionStorage.getItem(submittedKey) === text
    ) {
      const target = rememberedReply(submittedKey);
      if (
        target?.entry_key === replyTo?.entry_key &&
        target?.path === replyTo?.path &&
        !!target?.clarify === !!replyTo?.clarify
      )
        return returned;
    }
    return crypto.randomUUID();
  };
  const recordAttempt = (command: string) => {
    if (sessionStorage.getItem(resentKey) !== command)
      sessionStorage.removeItem(resentKey);
    sessionStorage.setItem(sendKey, command);
    sessionStorage.setItem(uncertainKey, command);
    markSent();
  };
  // One direct send of a command already recorded as this tab's outstanding
  // one: drawn at once, then settled by its reply, receipt or status.
  const post = async (
    agent: string,
    command: string,
    text: string,
    token: string,
    choice: typeof firstChoice,
    report: boolean,
    replyTo?: ReplyTo,
    replaces?: string[],
    silentGone?: boolean,
  ) => {
    try {
      ownWrites.begin(command);
      setSendObservation({
        text,
        state: "pending",
        command,
        kind: "send",
        supersedes: current?.command_id,
        replyTo,
        questionSnapshot:
          replyTo && !replyTo.clarify ? questionSnapshot : undefined,
      });
      onSent({ command, text, before: userKeys(entries) });
      setReceipt(txt.awaitingAck);
      const request = () =>
        send(
          agent,
          text,
          command,
          token,
          choice,
          replyTo,
          undefined,
          replaces,
          ...(assignmentRevision === undefined ? [] : [assignmentRevision]),
        );
      if (sessionStorage.getItem(resentKey) === command) await request();
      else await retrying(request, command, agent);
      answered(command);
      if (report) onSendOutcome?.("accepted");
      if (!alive.current) return;
      setReceipt(txt.awaitingNative);
      await refresh();
    } catch (error) {
      if (report) onSendOutcome?.("failed");
      ownWrites.end(command);
      if ((error as Error).message === "identity_lost") onLogin();
      else if (
        alive.current &&
        sessionStorage.getItem(sendKey) === command &&
        error instanceof NotAdmitted
      ) {
        sessionStorage.removeItem(sendKey);
        sessionStorage.removeItem(uncertainKey);
        sessionStorage.removeItem(resentKey);
        if (error.code === "replaces_gone" && silentGone) {
          // Another tab sent or removed exactly the returned text this send
          // replaced; there is no other wording to give back.
          setSendObservation({ text, state: "rejected", command, gone: true });
          setReceipt("");
        } else {
          setSendObservation({ text, state: "rejected", command, replyTo });
          setReceipt(messageRefusal(error, "send"));
        }
        void refresh();
      } else if (alive.current && sessionStorage.getItem(sendKey) === command) {
        // A status read while the reply was on its way may have settled the
        // command already; a reply lost after that (a host restart) does not
        // make a known outcome unknown again.
        sessionStorage.setItem(uncertainKey, command);
        setSendObservation({
          text,
          state: "uncertain",
          command,
          supersedes: current?.command_id,
          replyTo,
        });
        setReceipt(txt.sendError);
        void refresh();
      }
    } finally {
      if (alive.current) setBusy(false);
    }
  };
  // A lost send proven never to have reached Pi goes again by itself, once
  // (Jari 8.11.2026), under its own command ID; to a stopped Pi it goes held
  // instead, as the composer would send it then (BrowserConversation). Within one daemon life the
  // daemon answers an ID it already took as that same message and never
  // runs it twice, so another tab holding the same record (a duplicated tab)
  // or a late original request cannot double it. (Its record does not
  // survive a daemon restart; a request still on its way across one is the
  // residual case, as for any send.) The once is recorded before the
  // request can fail.
  useEffect(() => {
    if (
      !lostSend ||
      busy ||
      !current ||
      piNotRunning(current.state) ||
      !csrf ||
      serverUnavailable ||
      sessionStorage.getItem(sendKey) !== lostSend.command ||
      sessionStorage.getItem(resentKey) === lostSend.command
    )
      return;
    sessionStorage.setItem(resentKey, lostSend.command);
    setBusy(true);
    void post(
      current.agent_id,
      lostSend.command,
      lostSend.text,
      csrf,
      undefined,
      false,
      lostSend.replyTo,
    );
  });
  // The text leaves the field at once and is drawn where it is going; a
  // refused or unknown outcome gives it back (see sentMessages.ts). A message
  // not typed in the field (the editor's note) keeps the draft.
  // A message that waited for an AI sign-in brings its own command ID
  // (aiSignIn.ts). Resolves false when the view could not send it now.
  // replyTo: the agent message or offer this one answers (reply-to-message).
  const submit = async (
    text = draftNow(),
    keepDraft = false,
    commandId?: string,
    replyTo?: ReplyTo,
    // Another editor can hand off its draft once the ordinary send path owns
    // the text, without waiting for a receipt that may never reach this view.
    onHandoff?: (command: string) => void,
    replaces?: string[],
    replacesOnly?: boolean,
  ): Promise<boolean> => {
    if (
      busy ||
      !current ||
      current.run_active === true ||
      (current.state !== "idle" && current.state !== "rejected") ||
      !text.trim() ||
      ambiguous ||
      serverUnavailable ||
      problem ||
      sessionStorage.getItem(sendKey) ||
      !csrf
    )
      return false;
    const command =
      commandId ??
      (replaces?.length
        ? crypto.randomUUID()
        : nextMessageCommand(text, replyTo));
    setBusy(true);
    if (!alive.current) return false;
    sessionStorage.setItem(submittedKey, text);
    rememberReply(submittedKey, replyTo);
    recordAttempt(command);
    if (!keepDraft) changeDraft("");
    onHandoff?.(command);
    onSendOutcome?.("direct-send", command);
    await post(
      current.agent_id,
      command,
      text,
      csrf,
      firstChoice,
      true,
      replyTo,
      replaces,
      replacesOnly,
    );
    return true;
  };
  const submitQueue = async (
    kind: "steer" | "follow_up",
    text = draftNow(),
    keepDraft = false,
    replyTo?: ReplyTo,
    commandId?: string,
    replaces?: string[],
    replacesOnly?: boolean,
    onHandoff?: (command: string) => void,
    keptMessage?: string,
  ) => {
    if (
      busy ||
      !current ||
      !(current.run_active ?? current.state === "accepted") ||
      !text.trim() ||
      ambiguous ||
      serverUnavailable ||
      problem ||
      sessionStorage.getItem(sendKey) ||
      !csrf
    )
      return;
    const command =
      commandId ??
      (replaces?.length
        ? crypto.randomUUID()
        : nextMessageCommand(text, replyTo));
    setBusy(true);
    try {
      const token = csrf;
      if (!alive.current) return;
      recordAttempt(command);
      ownWrites.begin(command);
      setSendObservation({
        text,
        state: "pending",
        command,
        kind: "queue",
        replyTo,
      });
      sessionStorage.setItem(submittedKey, text);
      rememberReply(submittedKey, replyTo);
      onQueued({
        command,
        kind,
        text,
        replyTo,
        questionSnapshot:
          replyTo && !replyTo.clarify ? questionSnapshot : undefined,
        preexisting: entries
          .filter((e) => e.kind === "user" && e.content?.text?.includes(text))
          .map((e) => e.entry_key),
      });
      if (!keepDraft) changeDraft("");
      onHandoff?.(command);
      setReceipt(txt.awaitingAck);
      onSendOutcome?.("pending", undefined, keptMessage);
      const agent = current.agent_id;
      const request = () =>
        queueMessage(
          agent,
          text,
          command,
          token,
          kind,
          replyTo,
          replaces,
          ...(assignmentRevision === undefined ? [] : [assignmentRevision]),
        );
      if (sessionStorage.getItem(resentKey) === command) await request();
      else await retrying(request, command, agent);
      answered(command);
      onSendOutcome?.("accepted");
      if (alive.current) await refresh();
    } catch (error) {
      onSendOutcome?.("failed");
      ownWrites.end(command);
      if ((error as Error).message === "identity_lost") onLogin();
      if (
        alive.current &&
        sessionStorage.getItem(sendKey) === command &&
        error instanceof NotAdmitted
      ) {
        sessionStorage.removeItem(sendKey);
        sessionStorage.removeItem(uncertainKey);
        sessionStorage.removeItem(submittedKey);
        sessionStorage.removeItem(resentKey);
        if (error.code === "replaces_gone" && replacesOnly) {
          setSendObservation({ text, state: "rejected", command, gone: true });
          onQueued("clear");
          setReceipt("");
          void refresh();
        } else {
          setSendObservation({ text, state: "rejected", command, replyTo });
          if (alive.current) {
            setReceipt(messageRefusal(error, "queue"));
            void refresh();
          }
        }
      } else if (
        alive.current &&
        (error as Error).message !== "identity_lost" &&
        sessionStorage.getItem(sendKey) === command
      ) {
        sessionStorage.setItem(uncertainKey, command);
        setSendObservation({ text, state: "uncertain", command, replyTo });
        setReceipt(txt.sendError);
        void refresh();
      }
    } finally {
      if (alive.current) setBusy(false);
    }
  };
  // Put what the daemon returned into the field; returned names the daemon's
  // undelivered copies so this tab shows the text once and another tab's
  // send or removal takes it back.
  const restoreRemoved = (
    removed: Awaited<ReturnType<typeof clearQueue>>,
  ): boolean => {
    const raw = [
      ...removed.unanswered,
      ...removed.steering,
      ...removed.follow_up,
    ];
    const items = removed.returned ?? [];
    const restored = (items.length ? items.map((i) => i.text) : raw).join(
      "\n\n",
    );
    if (!restored) return false;
    const merge = (draft: string, returned: string) =>
      draft ? `${draft}\n\n${returned}` : returned;
    if (items.length && restoreReturned) restoreReturned(items, merge);
    else changeDraft(merge(draftNow(), restored));
    return true;
  };
  const clearNativeQueue = async () => {
    if (
      busy ||
      !current ||
      !csrf ||
      ambiguous ||
      current.state === "pending" ||
      current.state === "uncertain" ||
      current.state === "stopping"
    )
      return;
    setBusy(true);
    let sent = false;
    try {
      const token = csrf;
      if (!alive.current) return;
      sent = true;
      const removed = await clearQueue(
        current.agent_id,
        crypto.randomUUID(),
        token,
        false,
      );
      if (!alive.current) return;
      onQueueRestored?.();
      const restored = restoreRemoved(removed);
      // Pi's answer is the whole truth about its queue now; a delivered
      // message this tab still drew is in native history or soon will be.
      onQueued("clear");
      if (current.queue)
        setRestoredQueue({
          id: current.agent_id,
          revision: current.queue.revision,
        });
      setReceipt(restored ? txt.queueRestored : txt.queueEmpty);
      void refresh();
    } catch (error) {
      if ((error as Error).message === "identity_lost") onLogin();
      else if (alive.current)
        setReceipt(sent ? txt.clearUncertain : txt.sessionUnconfirmed);
    } finally {
      if (alive.current) setBusy(false);
    }
  };
  // Stop is immediate and asks nothing (Jari 13.10.). Pi keeps its queue over
  // an abort, so the queued messages are first taken back into the field, as
  // Pi's TUI does on Esc, instead of waiting for the next turn. Pi is asked
  // even when this view shows no queue: a message queued a moment ago, or one
  // Pi just delivered that the stopped turn will never answer, is only in
  // Pi's answer (Jari 25.10.2026). The composer
  // shows the stop in progress until status shows the turn ended; only a
  // refused or unknown outcome gets a message, and only while the turn
  // still runs (a turn that ended on its own needs no stop).
  // A press is only recorded here; the effect below, which always sees this
  // render's state, runs it. A Stop pressed while the person's message is
  // still on its way, or sent and not yet taken, waits for that instead of
  // being dropped: the message may be in Pi's queue by then, and Pi refuses
  // to clear a queue while a command is pending.
  const stopWanted = useRef<
    (StopAttempt & { target?: HeldStopTarget }) | undefined
  >(undefined);
  useEffect(() => {
    const wanted = stopWanted.current;
    if (!wanted) return;
    if (wanted.id !== current?.agent_id) {
      stopWanted.current = undefined;
      return;
    }
    // A pending observation is read from this render even when the command
    // was just settled: this render's guards still see it outstanding.
    const command = sessionStorage.getItem(sendKey);
    if (
      busy ||
      sendObservation?.state === "pending" ||
      (command && ownWrites.snapshot().has(command))
    )
      return;
    stopWanted.current = undefined;
    void runStop(wanted.command, wanted.target);
  });
  const runStop = async (command: string, target?: HeldStopTarget) => {
    if (!current || !csrf) return;
    const settle = (phase: StopAttempt["phase"]) =>
      setStopAttempt((attempt) =>
        attempt?.command === command ? { ...attempt, phase } : attempt,
      );
    let sent = false;
    let phase: "rejected" | "uncertain" | undefined;
    setBusy(true);
    try {
      const token = csrf;
      if (!alive.current) return;
      sent = true;
      // Clear and abort travel in one request so that closing the tab right
      // after the press stops the turn and the daemon keeps the texts.
      const removed = await clearQueue(
        current.agent_id,
        command,
        token,
        true,
        target,
      );
      if (!alive.current) return;
      restoreRemoved(removed);
      onQueued("clear");
      if (current.queue)
        setRestoredQueue({
          id: current.agent_id,
          revision: current.queue.revision,
        });
      if (removed.stop === "rejected") {
        if (target) setReceipt(heldText.stopNotDone);
        phase = "rejected";
      }
    } catch (error) {
      if ((error as Error).message === "identity_lost") onLogin();
      else if (alive.current) {
        if (
          error instanceof NotAdmitted &&
          error.code === "stop_target_changed"
        ) {
          if (target) setReceipt(heldText.stopNotDone);
          phase = "rejected";
        } else if (error instanceof NotAdmitted) {
          setReceipt(sent ? txt.clearUncertain : txt.sessionUnconfirmed);
          phase = "rejected";
        } else {
          if (target) setReceipt(heldText.stopUncertain);
          phase = "uncertain";
        }
      }
    } finally {
      if (alive.current) {
        setBusy(false);
        setConfirmStop(false);
      }
    }
    if (!alive.current) return;
    await refresh();
    if (!alive.current) return;
    if (phase) settle(phase);
  };
  // A Stop waiting for this tab's send to settle still has to reach the
  // server if the tab closes first; the keepalive request outlives the page.
  const flushStop = useRef(runStop);
  flushStop.current = runStop;
  useEffect(() => {
    const flush = () => {
      const wanted = stopWanted.current;
      if (!wanted) return;
      stopWanted.current = undefined;
      void flushStop.current(wanted.command, wanted.target);
    };
    window.addEventListener("pagehide", flush);
    return () => window.removeEventListener("pagehide", flush);
  }, []);
  const stopNow = (target?: HeldStopTarget) => {
    if (!current || !csrf || stopWanted.current) return;
    const wanted = {
      id: current.agent_id,
      command: crypto.randomUUID(),
      phase: "pending",
      target,
    } as const;
    stopWanted.current = wanted;
    setStopAttempt(wanted);
    // Start before React's effect when nothing is in flight, so a tab closed
    // right after this press still sends the Stop.
    const pending = sessionStorage.getItem(sendKey);
    if (
      !busy &&
      sendObservation?.state !== "pending" &&
      !(pending && ownWrites.snapshot().has(pending))
    ) {
      stopWanted.current = undefined;
      void runStop(wanted.command, wanted.target);
    }
  };
  const clearStopAttempt = () => setStopAttempt(undefined);
  const sendFailed = inEitherLanguage(receipt, (l) => [
    conversationActionsText[l].sendError,
  ]);
  const notices = (
    <>
      {receipt &&
      sendObservation?.state !== "uncertain" &&
      !quietReceipt(receipt) ? (
        <WarningBanner
          data-testid="send-receipt"
          subject="send"
          lifetime="event"
          tone="danger"
          actions={
            <ControlButton
              data-testid="notice-close"
              size="inline"
              variant="quiet"
              presentation="icon"
              aria-label={txt.dismissNotice}
              onPress={(event) => {
                event.target
                  .closest(".ah-conversation-frame")
                  ?.querySelector<HTMLTextAreaElement>(
                    '[data-testid="message-input"]',
                  )
                  ?.focus();
                setReceipt("");
              }}
            >
              <Icon name="cross" />
            </ControlButton>
          }
        >
          {receipt}
        </WarningBanner>
      ) : null}
      {/* During an outage a read that got no answer is the connection's
          problem, which its banner says (connectionNotice.ts); the read is
          retried by itself. A reply the view could not use still shows. */}
      {problem &&
      !problemAwaitingRetry &&
      (!(serverUnavailable || connectionQuiet) ||
        !inEitherLanguage(problem, (l) => [
          useConversationText[l].disconnected,
        ])) ? (
        <WarningBanner
          data-testid="conversation-problem"
          lifetime="event"
          tone="danger"
        >
          {problem}
        </WarningBanner>
      ) : null}
    </>
  );
  return {
    start,
    submit,
    submitQueue,
    nextMessageCommand,
    clearNativeQueue,
    stopNow,
    stopAttempt,
    clearStopAttempt,
    restoredQueue,
    notices,
    // One warning, drawn with its check by the view, says that a send's
    // outcome is unknown; `failed` when this tab's own request just failed.
    sendUncertain:
      ambiguous && sendObservation?.state === "uncertain"
        ? sendFailed
          ? ("failed" as const)
          : ("unknown" as const)
        : undefined,
  };
}
