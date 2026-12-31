import {
  type AgentFacts,
  type AgentPresentation,
  agentPresentation,
  backgroundServices,
  waitingName,
  waitsOnWorker,
} from "../components/agentPresentation";
import { markAsk, waitTargetOf } from "../components/markState";
import type { AgentNavModel, WorkspaceHint } from "../components/Navigation";
import type { WorkspaceIconModel } from "../components/WorkspaceIcon";
import { liveText } from "../i18n";
import { factSeparator, listComma } from "../i18n/facts";
import { statusText } from "../text/status";
import { agentTitle } from "./agentTitle";
import {
  type ConversationMetadata,
  heldStatus,
  replyAheadOfSnapshot,
  unreadableHistory,
} from "./conversationStore";
import type { Session } from "./conversations";
import {
  type Agent,
  browserOwned,
  type Snapshot,
  type Workspace,
  worktreeMerged,
} from "./snapshot";
import type { RootState } from "./store";
import { workerReason } from "./workerAttention";
import { placeWorkClause } from "./workSentence";

/** The kind of a pending question, as far as the snapshot says. */
function questionKind(question: unknown): string | undefined {
  if (typeof question !== "object" || question === null) return undefined;
  const kind = (question as { question_kind?: unknown }).question_kind;
  return typeof kind === "string" ? kind : undefined;
}

const txt = liveText(statusText);

export type ConversationStatus = Pick<AgentFacts, "command" | "runActive"> & {
  activity: AgentPresentation["activity"];
  label: string;
  yourTurn: boolean;
  newReply: boolean;
};

export type WorkspaceTurns = {
  yours: number;
  working: number;
  background: number;
  waiting: number;
};

export interface RailNow {
  /** A new reply, a question or a new conversation: the person's turn. */
  yours: AgentNavModel[];
  /** Work going on without the person: working, or waiting on background
   * work (a process or a worker). */
  running: AgentNavModel[];
  /** Every other listed conversation (Hiljaiset), newest first. */
  quiet: AgentNavModel[];
  hints: ReadonlyMap<string, WorkspaceHint>;
}

/** The sidebar and cards use one projection of conversation state. */
export interface RailProjection extends RailNow {
  statuses: ReadonlyMap<string, ConversationStatus>;
  counts: ReadonlyMap<string, WorkspaceTurns>;
}

/**
 * Sorts visible conversations into attention, ongoing work and the rest.
 * Catalog order is kept within the first two lists even though
 * each row carries its last change: a row that jumps on every turn is harder
 * to hit than one that stays.
 */
export function railNow({
  agents,
  snapshot,
  workspaces,
  metadata,
  daemonSessions,
  phase,
  closing = new Set(),
  selectedAgentId,
  selectedId,
  search = "",
  icons,
  creations = [],
}: {
  agents: Agent[];
  /** This tab's in-flight creations bridge the interval before the catalog
   * can name them. Drafts and creation outcomes remain owned by App. */
  creations?: {
    workspaceId: string;
    agentId?: string;
    route?: "new" | "new-worktree";
  }[];
  snapshot: Snapshot;
  workspaces: Workspace[];
  metadata: ConversationMetadata;
  daemonSessions: Session[];
  phase: RootState["connection"]["phase"];
  closing?: ReadonlySet<string>;
  selectedAgentId?: string;
  selectedId?: string;
  search?: string;
  /** Workspace icons by workspace_id (workspace-icons, experimental). */
  icons?: ReadonlyMap<string, WorkspaceIconModel>;
}): RailProjection {
  const yours: AgentNavModel[] = [];
  const running: AgentNavModel[] = [];
  const quiet: AgentNavModel[] = [];
  const statuses = new Map<string, ConversationStatus>();
  const counts = new Map<string, WorkspaceTurns>();
  const openConversation = new URLSearchParams(search).get("conversation");
  const raisedTimes = new Map<string, number>();
  for (const a of agents) {
    const w = workspaces.find((w) => w.workspace_id === a.workspace_id);
    // The snapshot carries the person's unconfirmed archive and mark.
    const current = snapshot.agents.find((c) => c.agent_id === a.agent_id);
    if (!w || a.archive === "archived" || current?.archive === "archived")
      continue;
    const status = metadata.statuses.get(a.agent_id);
    // The newest observation of the turn: an invalidated status still
    // counts until a snapshot read after it arrives (heldStatus).
    const turnStatus = heldStatus(metadata, a.agent_id);
    // A worktree conversation started under its place's ID.
    const managed = daemonSessions.some(
      (s) =>
        s.agent_id === a.agent_id &&
        s.workspace_id === (a.worktree_id ?? w.workspace_id),
    );
    // The tab's read model can outlive a conversation the catalog no longer
    // has; one this tab just started is not in the catalog yet.
    if (
      !managed &&
      !snapshot.agents.some((current) => current.agent_id === a.agent_id)
    )
      continue;
    const facts = {
      runActive: turnStatus?.run_active ?? a.run_active,
      waitingOn: a.waiting_on,
      process: managed ? "daemon_managed_live" : a.process,
      control: managed ? "writable" : a.control,
      command:
        turnStatus?.state ??
        (a.activity === "running"
          ? "accepted"
          : a.activity === "idle"
            ? "idle"
            : undefined),
      attention: metadata.attention.get(a.agent_id),
      pendingQuestion:
        !!a.pending_question || turnStatus?.pending_question != null,
      intentionallyClosed:
        phase !== "stale" && a.process === "confirmed_exited",
    };
    // Membership follows the last observation, so a lost connection marks
    // the rows rather than emptying the lists.
    const observed = agentPresentation(facts);
    const presentation = agentPresentation({
      ...facts,
      process: phase === "stale" ? "stale" : facts.process,
      connectionLost: phase === "stale",
    });
    // Starting a new turn supersedes its previous reply, even while the
    // snapshot still names it. Reading alone never changes turn ownership.
    const replyCanClaimTurn = observed.activity !== "working";
    // A live process whose turn state is not known still runs, and so does
    // an agent whose worker works on after the agent's own turn ended.
    const workerBusy = (a.spinoffs_working ?? 0) > 0;
    // A worker whose Pi waits at its own prompt (an interactive run left for
    // review) keeps the conversation in sight without pulsing.
    const workerIdle = !workerBusy && (a.spinoffs_idle ?? 0) > 0;
    // A Pi left open after its turn ended waits for a message: the
    // conversation is finished until someone writes to it, so it leaves
    // Käynnissä and returns when its agent works again.
    const live =
      (observed.running &&
        observed.activity !== "closed" &&
        observed.activity !== "waiting") ||
      workerBusy;
    // The agent's own choice for its settled turn (agent section update):
    // quiet keeps its reply from claiming the person's turn, and so does
    // running while Habitat sees its work going on (a worker waiting for a
    // person does not count). Once the work ends, the reply claims the turn
    // as any reply does. The person's marks, a question and a failed turn or
    // worker win.
    const choice =
      replyCanClaimTurn && !a.failure
        ? (current ?? a).agent_section?.section
        : undefined;
    const reply = (current ?? a).last_reply;
    const settledReply =
      replyCanClaimTurn &&
      !a.failure &&
      !a.interrupted_turn &&
      !facts.pendingQuestion &&
      !!reply &&
      (!turnStatus?.turn_settled?.native_key ||
        turnStatus.turn_settled.native_key === reply.id);
    const waitLive =
      settledReply &&
      facts.process === "daemon_managed_live" &&
      current?.reply_wait === "live";
    // A scheduled wake survives without a live Pi, but is not work. It
    // suppresses the fallback reply in Your turn without holding Running.
    // An explicit Running choice may still be held by the wake.
    const pendingWake =
      settledReply && !!(current ?? a).wakes?.length && !facts.runActive;
    const defaultHeld = !choice && (waitLive || pendingWake);
    const agentHeld =
      defaultHeld ||
      choice === "quiet" ||
      (choice === "running" && (live || waitLive || pendingWake));
    // Settlement can reach the tab before the snapshot that checks its
    // waits. Don't briefly move the row or announce that reply in between.
    const checkingWaits =
      !facts.pendingQuestion &&
      !a.failure &&
      !a.interrupted_turn &&
      current?.reply_wait !== undefined &&
      (current.reply_wait === "pending" ||
        replyAheadOfSnapshot(metadata, current, snapshot.event_cursor));
    // Raise and Ei nyt: the person's own mark, kept by their
    // daemon, decides with the replies. Opening a reply no longer answers
    // it; it waits, read, until the person replies or says Ei nyt, which
    // holds until a reply with another ID. A raise waits until the person
    // replies or lowers it; a reply after it takes its place, and work on
    // the conversation shows it in Käynnissä meanwhile.
    const mark = (current ?? a).turn_mark;
    const dismissed = mark?.state === "not_now" && mark.reply_id === reply?.id;
    const questions = ((current ?? a).open_questions ?? []).filter(
      (q) => !q.withdrawn,
    );
    const answeredHere = metadata.questionAnswers?.get(a.agent_id);
    const openQuestions = questions.filter(
      (q) =>
        !q.answer_pending &&
        q.pending_answer === undefined &&
        !answeredHere?.has(q.entry_key),
    );
    const questionSetAside =
      mark?.state === "not_now" &&
      openQuestions.length > 0 &&
      openQuestions.every(
        (q) => Date.parse(q.opened_at) <= Date.parse(mark.at),
      );
    // While the person's own turn runs, a question opened before it does not
    // hold the row; one asked during the turn raises it at once. An answer on
    // its way lets its question stay open without holding the row too, whoever
    // began the turn; a newly asked question still raises it.
    // A newer status that says the turn ended is authoritative over the
    // snapshot's older before_turn mark.
    const holdingQuestion =
      openQuestions.length > 0 &&
      (facts.runActive === false
        ? true
        : openQuestions.some((q) => !q.before_turn));
    const awaitingQuestion =
      questions.length > 0 && !questionSetAside && choice !== "quiet";
    const openQuestion =
      openQuestions.length > 0 && awaitingQuestion && holdingQuestion;
    // A routine reply while the same question waits is not a second ask.
    // A separate result can still claim the turn through explicit yours.
    const replyAllowed = questions.length === 0 || choice === "yours";
    const attention =
      replyAllowed &&
      replyCanClaimTurn &&
      facts.attention === "new" &&
      !agentHeld &&
      !checkingWaits;
    const raised =
      mark?.state === "raised" &&
      (openQuestions.length > 0 ||
        (!checkingWaits &&
          (!live || defaultHeld) &&
          !(
            reply &&
            !defaultHeld &&
            Date.parse(reply.at) > Date.parse(mark.at)
          )));
    // Read means a reply the snapshot still names: a stale entry of a reply
    // that is gone (its turn was cut, say) does not wait.
    const read =
      replyAllowed &&
      replyCanClaimTurn &&
      !!reply &&
      facts.attention === "seen" &&
      !dismissed &&
      !agentHeld &&
      !checkingWaits;
    // A conversation opened with + waits for the person until its first
    // message is written, as a reply does (Jari 7.11.2026): Pi has written
    // no history yet. Ei nyt, which has no reply to name, moves it to
    // Hiljaiset; a Pi that crashed before writing stays failed.
    const unanswered =
      (current ?? a).history === "missing" &&
      !live &&
      !reply &&
      !dismissed &&
      !agentHeld &&
      !facts.pendingQuestion &&
      !a.failure &&
      !(a.rest?.cause === "crash" && !a.rest.awake);
    // A surviving worker does not erase the parent's interrupted work.
    // Keep the existing crash/cut handling unless a reply or personal mark
    // already claims the turn.
    const parentDown =
      !!a.rest &&
      !a.rest.awake &&
      (a.rest.cause === "crash" ||
        (a.rest.cause !== "person" && !!a.interrupted_turn));
    const workerAttention = replyCanClaimTurn
      ? (current ?? a).worker_attention
      : undefined;
    const turn =
      !!workerAttention ||
      (attention && !dismissed) ||
      read ||
      raised ||
      openQuestion ||
      unanswered ||
      (!live &&
        !dismissed &&
        !parentDown &&
        (workerIdle || a.failure === "worker_failed")) ||
      // The person's own words wait for their press.
      (!dismissed && a.failure === "undelivered") ||
      (facts.pendingQuestion && observed.running);
    // Pi ended unasked: the conversation rests until the person writes, and
    // stays in Käynnissä as failed so it is not silently gone. The snapshot's
    // rest says so; liveness cannot, because a browser conversation's
    // reaped handle is still listed and so still counts as managed.
    const crashed = !turn && a.rest?.cause === "crash" && !a.rest.awake;
    // Pi stopped mid-turn, for example when the daemon restarted for an
    // upgrade: the work was cut off and nobody has continued it. It stays in
    // sight like a crash until the person writes or archives it; the
    // conversation's rest card says what was cut and wakes it. A stop the
    // person (or their agent) asked for cut it by choice and is not news.
    const cut =
      !turn &&
      !crashed &&
      !!a.rest &&
      !a.rest.awake &&
      a.rest.cause !== "person" &&
      !!a.interrupted_turn;
    // A settled failed turn is not running work. Keep its failure marker
    // in the quiet list; a failed worker needs the person's turn, not a
    // running-work slot. A new turn supersedes the old failure.
    const failure = observed.activity === "working" ? undefined : a.failure;
    const failed = crashed || cut || failure !== undefined;
    // Hiljaiset lists every other conversation, finished worktree
    // conversations included (Jari 1.11.2026).
    const runningHeld =
      (waitLive && (!choice || choice === "running")) ||
      (pendingWake && choice === "running" && !dismissed);
    const isQuiet =
      !turn && !live && !runningHeld && !checkingWaits && !crashed && !cut;
    const name = w.display_name ?? w.name;
    const wait = presentation.backgroundWait;
    // Scheduled wake: a waiting conversation shows when it wakes. A wake
    // that fired is Habitat's line in the conversation, not the row's.
    const nextWake = (current ?? a).wakes?.[0];
    const wakeAt = nextWake ? Date.parse(nextWake.at) : Number.NaN;
    const wakeSetAt = nextWake ? Date.parse(nextWake.set_at) : Number.NaN;
    const nowMs = Date.now();
    const wakeWaiting = Number.isFinite(wakeAt) && wakeAt > nowMs;
    const waitTarget =
      phase === "stale"
        ? undefined
        : waitTargetOf({
            waitingOn: a.waiting_on,
            spinoffWorking: workerBusy,
            wakeAt: Number.isFinite(wakeAt) ? wakeAt : undefined,
            now: nowMs,
          });
    const ordinaryState =
      failure === "undelivered"
        ? txt.rail.undelivered
        : failure === "turn_error"
          ? txt.rail.turnError
          : failure === "worker_failed"
            ? txt.rail.workerFailed
            : attention && turn
              ? txt.rail.newReply
              : raised
                ? txt.rail.raised
                : read
                  ? txt.rail.readReply
                  : facts.pendingQuestion || openQuestion
                    ? txt.rail.asks
                    : unanswered
                      ? txt.activity.waiting
                      : crashed
                        ? txt.rail.crashed
                        : cut
                          ? txt.rail.turnCut
                          : observed.activity === "working"
                            ? txt.rail.working
                            : observed.activity === "waiting_background"
                              ? (wait?.label ?? txt.rail.background)
                              : workerBusy
                                ? txt.rail.workerWorking
                                : workerIdle
                                  ? txt.rail.workerWaiting
                                  : wakeWaiting
                                    ? txt.rail.waitingWake
                                    : observed.activityLabel;
    const state = workerAttention
      ? workerReason(workerAttention)
      : ordinaryState;
    const workersClause =
      waitTarget === "worker" &&
      workerBusy &&
      observed.activity !== "working" &&
      !waitsOnWorker(a.waiting_on)
        ? txt.wait.for(txt.wait.workers(a.spinoffs_working ?? 0))
        : undefined;
    const waitDetail =
      [wait && state !== wait.label ? wait.label : undefined, workersClause]
        .filter(Boolean)
        .join(factSeparator()) || undefined;
    // A process the agent left running behind an ended turn does not keep
    // the conversation in Käynnissä; the row still says it runs.
    // A process that does not wake the agent is one too: it runs on the
    // server whether or not anyone waits for it.
    const services =
      phase === "stale" || !observed.running
        ? []
        : [
            ...backgroundServices(a.waiting_on).map(waitingName),
            ...(a.non_waking_processes ?? []).map((p) => p.name),
          ];
    // The processes of the conversation that run: waited for, left running
    // or not waking the agent. The mark draws one arc of its spindle for
    // each; a worker the agent waits for is a worker, not a process.
    const processCount =
      phase !== "stale" && observed.running
        ? (a.waiting_on ?? []).filter((item) => item.kind === "process")
            .length + (a.non_waking_processes?.length ?? 0)
        : 0;
    const servicesClause = services.length
      ? txt.rail.backgroundService(services.join(listComma()))
      : "";
    const pendingLabel = closing.has(a.agent_id) ? txt.rail.closing : undefined;
    const changedAt = a.changed_at ? Date.parse(a.changed_at) : Number.NaN;
    const openQuestionReady =
      awaitingQuestion &&
      !raised &&
      !(attention && !dismissed && turn) &&
      !(facts.pendingQuestion && observed.running && turn);
    const model: AgentNavModel = {
      agentId: a.agent_id,
      href: browserOwned(a, daemonSessions)
        ? `/workspaces/${w.workspace_id}?conversation=${a.agent_id}`
        : `/agents/${a.agent_id}`,
      title: agentTitle(a.title),
      workspaceId: w.workspace_id,
      workspaceName: name,
      workspaceIcon: icons?.get(w.workspace_id),
      changedAt: Number.isFinite(changedAt) ? changedAt : undefined,
      wakeAt: Number.isFinite(wakeAt) ? wakeAt : undefined,
      wakeSetAt: Number.isFinite(wakeSetAt) ? wakeSetAt : undefined,
      waitSince: wait?.since,
      waitTarget,
      failed: failed || undefined,
      detail: [
        name,
        state,
        waitDetail,
        servicesClause,
        presentation.operationLabel,
      ]
        .filter(Boolean)
        .join(factSeparator()),
      pendingLabel,
      worktree: a.worktree_id
        ? (() => {
            const place = w.worktrees?.find(
              (p) => p.worktree_id === a.worktree_id,
            );
            const merged = worktreeMerged(place);
            return {
              merged,
              work: !merged ? placeWorkClause(place?.git_summary) : undefined,
            };
          })()
        : undefined,
      question:
        workerAttention?.kind === "question" ||
        (!attention && (facts.pendingQuestion || openQuestion)),
      activity: workerAttention ? "waiting" : presentation.activity,
      workerAttention,
      workerReason: workerAttention && workerReason(workerAttention, true),
      activityLabel: state,
      activityShortLabel: presentation.activityShortLabel,
      controlLabel: presentation.controlLabel,
      operationLabel: presentation.operationLabel,
      historyLabel: unreadableHistory(a, managed, status)
        ? txt.rail.historyUnreadable
        : metadata.historyReadFailures.has(a.agent_id) ||
            a.history === "unavailable" ||
            status?.native_history === "unavailable"
          ? txt.rail.historyUnknown
          : undefined,
      readyKey: workerAttention
        ? `worker-attention:${workerAttention.key}`
        : attention && !dismissed && turn
          ? `reply:${reply?.id ?? ""}`
          : facts.pendingQuestion && observed.running && turn
            ? "question"
            : openQuestionReady
              ? "open-question"
              : undefined,
      readyKeys:
        !workerAttention && openQuestionReady
          ? questions.map((q) => `open-question:${q.entry_key}`)
          : undefined,
      // Ei nyt said on another device answers a reply this one has not shown.
      attentionLabel:
        attention && !dismissed ? presentation.attentionLabel : undefined,
      turnMark: raised ? "raised" : read ? "read" : undefined,
      turnAction: workerAttention
        ? undefined
        : raised
          ? "lower"
          : isQuiet ||
              ((defaultHeld || runningHeld || questionSetAside) &&
                !turn &&
                !checkingWaits)
            ? "raise"
            : turn && !facts.pendingQuestion
              ? "not_now"
              : undefined,
      // A sub-agent at work, whether or not the parent still waits for it:
      // a daemon restart ends the wait, not the run.
      spinoffWorking: phase !== "stale" && (a.spinoffs_working ?? 0) > 0,
      spinoffIdle: phase !== "stale" && workerIdle,
      spinoffCounts:
        phase !== "stale"
          ? {
              working: a.spinoffs_working ?? 0,
              idle: a.spinoffs_idle ?? 0,
            }
          : undefined,
      processCount: processCount || undefined,
      askKind: markAsk(
        workerAttention?.kind === "question" ||
          (!attention && (facts.pendingQuestion || openQuestion)),
        facts.pendingQuestion
          ? questionKind(a.pending_question ?? turnStatus?.pending_question)
          : "question",
      ),
      spinoffWaited:
        phase !== "stale" &&
        observed.activity === "waiting_background" &&
        waitsOnWorker(a.waiting_on),
      selected:
        a.agent_id === selectedAgentId ||
        (selectedId === w.workspace_id && openConversation === a.agent_id),
    };
    statuses.set(a.agent_id, {
      command: facts.command,
      runActive: facts.runActive,
      activity: turn ? "waiting" : presentation.activity,
      label: state,
      yourTurn: turn,
      newReply: attention && !dismissed && turn,
    });
    // Hidden workspaces still have pages but don't contribute rows or hints
    // to the rail. Their cards use the same observation as everything else.
    const listed = w.visibility !== "hidden";
    if (raised && mark) raisedTimes.set(a.agent_id, Date.parse(mark.at));
    if (isQuiet) {
      if (listed) quiet.push(model);
      continue;
    }
    const count = counts.get(w.workspace_id) ?? {
      yours: 0,
      working: 0,
      background: 0,
      waiting: 0,
    };
    counts.set(w.workspace_id, count);
    if (turn) {
      if (listed) yours.push(model);
      count.yours++;
    } else {
      if (listed) running.push(model);
      if (failed) continue;
      if (observed.activity === "working") count.working++;
      else if (observed.activity === "waiting_background") count.background++;
      else if (workerBusy) count.background++;
      else if (workerIdle) count.waiting++;
    }
  }
  for (const creation of creations) {
    const w = workspaces.find((w) => w.workspace_id === creation.workspaceId);
    if (!w || w.visibility === "hidden") continue;
    const id = creation.agentId ?? `new:${w.workspace_id}`;
    if ([...yours, ...running, ...quiet].some((row) => row.agentId === id))
      continue;
    const conversation = creation.agentId ?? creation.route ?? "new";
    yours.push({
      agentId: id,
      href: `/workspaces/${w.workspace_id}?conversation=${conversation}`,
      title: txt.newConversation,
      workspaceId: w.workspace_id,
      workspaceName: w.display_name ?? w.name,
      workspaceIcon: icons?.get(w.workspace_id),
      // The row's description and tooltip name the workspace; the row
      // shows only its icon.
      detail: w.display_name ?? w.name,
      activityLabel: "",
      controlLabel: "",
      selected:
        selectedId === w.workspace_id && openConversation === conversation,
    });
    const count = counts.get(w.workspace_id) ?? {
      yours: 0,
      working: 0,
      background: 0,
      waiting: 0,
    };
    count.yours++;
    counts.set(w.workspace_id, count);
  }
  const hints = new Map<string, WorkspaceHint>();
  for (const [id, c] of counts) {
    const live = c.working + c.background + c.waiting;
    if (
      (!c.yours && !live) ||
      workspaces.find((w) => w.workspace_id === id)?.visibility === "hidden"
    )
      continue;
    hints.set(
      id,
      c.yours
        ? {
            kind: "attention",
            count: c.yours,
            text: txt.rail.hintYours(c.yours),
          }
        : c.working
          ? { kind: "working", count: live, text: txt.rail.hintWorking(live) }
          : c.background
            ? {
                kind: "background",
                count: live,
                text: txt.rail.hintBackground(live),
              }
            : {
                kind: "waiting",
                count: live,
                text: txt.rail.hintWaiting(live),
              },
    );
  }
  // The newest raise leads Sinun vuorosi, and so the next-waiting round.
  const raisedAt = (row: AgentNavModel) =>
    row.turnMark === "raised" ? (raisedTimes.get(row.agentId) ?? 0) : -1;
  yours.sort((a, b) => raisedAt(b) - raisedAt(a));
  quiet.sort(
    (a, b) =>
      (b.changedAt ?? 0) - (a.changedAt ?? 0) ||
      a.agentId.localeCompare(b.agentId),
  );
  return { yours, running, quiet, hints, statuses, counts };
}
