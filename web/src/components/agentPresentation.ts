import { liveText } from "../i18n";
import { factSeparator, listComma } from "../i18n/facts";
import { statusText } from "../text/status";
import { wakeFull, wakeShort } from "./wakeTime";

const txt = liveText(statusText);
/** Derive UI channels only from observed host facts, never from translated labels. */
export interface WaitingOn {
  spinoff?: import("../app/processes").ProcessSpinoff[];
  process_id: string;
  name: string;
  kind: "process" | "taskfleet_wait";
  run_ids: string[];
  before_turn?: true;
  started_at?: number;
  command_preview?: string;
}
/**
 * Whether the conversation waits for this process. A Taskfleet wait always
 * means the agent waits for its worker. A plain process the agent started
 * before the person began the latest turn is something it left running (a
 * file server, a watcher): the agent has answered the person since and handed
 * the turn back, so it is a background service, not work the person waits
 * for (rail-background-service-not-running, Jari 12.11.2026).
 */
export const waitedFor = (item: WaitingOn) =>
  item.kind === "taskfleet_wait" || !item.before_turn;
/** The processes left running behind an ended turn (see waitedFor). */
export const backgroundServices = (waitingOn: WaitingOn[] | undefined) =>
  (waitingOn ?? []).filter((item) => !waitedFor(item));
export interface AgentFacts {
  runActive?: boolean;
  waitingOn?: WaitingOn[];
  process: string;
  control?: string;
  history?: string;
  command?: string;
  connectionLost?: boolean;
  /** Explicit local close, not a process exit or interrupted turn. */
  intentionallyClosed?: boolean;
  pendingQuestion?: boolean;
  /** Only a confirmed native event and its visited marker can set attention. */
  attention?: "new" | "seen";
}

export interface AgentPresentation {
  activity: "working" | "waiting" | "waiting_background" | "closed" | "unknown";
  activityLabel: string;
  activityShortLabel: string;
  backgroundWait?: BackgroundWait;
  controlLabel: string;
  attentionLabel?: string;
  operationLabel?: string;
  running: boolean;
}

export function agentPresentation(facts: AgentFacts): AgentPresentation {
  const running =
    facts.process === "daemon_managed_live" ||
    facts.process === "terminal_observed_live";
  // Pi-started runs (including wake-ups) are authoritative; old hosts use command state.
  const working =
    running &&
    (facts.runActive ?? facts.command === "accepted") &&
    !facts.pendingQuestion &&
    !facts.connectionLost;
  const waiting =
    running &&
    (facts.pendingQuestion ||
      facts.runActive === false ||
      facts.command === "idle");
  // A background process and a Taskfleet worker are one state for the
  // person: the agent continues by itself, nothing is asked of them.
  const background =
    running &&
    !working &&
    !facts.pendingQuestion &&
    !facts.connectionLost &&
    facts.runActive !== true &&
    !facts.intentionallyClosed
      ? summarizeWaits(facts.waitingOn)
      : undefined;
  const activity = facts.intentionallyClosed
    ? "closed"
    : working
      ? "working"
      : background
        ? "waiting_background"
        : waiting
          ? "waiting"
          : "unknown";
  const activityLabel = facts.intentionallyClosed
    ? txt.activity.done
    : working
      ? txt.activity.working
      : background
        ? txt.activity.background
        : waiting
          ? txt.activity.waiting
          : txt.activity.unknown;
  const operationLabel = facts.connectionLost
    ? txt.operation.disconnected
    : facts.command === "uncertain"
      ? txt.operation.uncertain
      : facts.command === "rejected"
        ? txt.operation.rejected
        : facts.command === "pending"
          ? txt.operation.pending
          : facts.command === "stopping"
            ? txt.operation.stopping
            : undefined;
  return {
    activity,
    activityLabel,
    activityShortLabel: facts.intentionallyClosed
      ? txt.activity.doneShort
      : working
        ? txt.activity.workingShort
        : background
          ? txt.activity.background
          : waiting
            ? txt.activity.waitingShort
            : txt.activity.unknown,
    backgroundWait: background,
    controlLabel:
      facts.control === "read_only"
        ? txt.control.readOnly
        : facts.control === "unavailable"
          ? txt.control.unavailable
          : facts.control === "unknown"
            ? txt.control.unknown
            : "",
    attentionLabel: facts.attention === "new" ? txt.newAttention : undefined,
    operationLabel,
    running,
  };
}

export interface BackgroundWait {
  label: string;
  since?: number;
  first: WaitingOn;
}

function summarizeWaits(
  items: WaitingOn[] | undefined,
): BackgroundWait | undefined {
  const waiting = items?.filter(waitedFor) ?? [];
  const first =
    waiting.find((wait) => wait.kind === "taskfleet_wait") ?? waiting[0];
  if (!first) return;

  const workers = new Map<string, string>();
  const processNames: string[] = [];
  let since: number | undefined;
  for (const wait of waiting) {
    if (
      wait.started_at !== undefined &&
      (since === undefined || wait.started_at < since)
    ) {
      since = wait.started_at;
    }
    if (wait.kind === "taskfleet_wait") {
      for (const id of wait.run_ids) {
        const title = wait.spinoff?.find((run) => run.run_id === id)?.title;
        if (title || !workers.has(id)) workers.set(id, title || "");
      }
    } else {
      processNames.push(wait.name.trim());
    }
  }
  const workerLabel =
    workers.size > 1
      ? txt.wait.workers(workers.size)
      : workers.values().next().value ||
        (first.kind === "taskfleet_wait" ? txt.wait.worker : "");
  const processLabel =
    processNames.length > 1
      ? txt.wait.processes(processNames.length)
      : processNames.length === 1
        ? processNames[0] || txt.wait.process
        : undefined;
  return {
    label: txt.wait.for(
      [workerLabel, processLabel].filter(Boolean).join(factSeparator()),
    ),
    since,
    first,
  };
}

export function waitCaption(wait: BackgroundWait, now?: number): string {
  return [wait.label, waitSinceCaption(wait.since, now)]
    .filter(Boolean)
    .join(factSeparator());
}

export function waitSinceCaption(
  since: number | undefined,
  now = Date.now(),
  compact = false,
): string | undefined {
  return since === undefined
    ? undefined
    : txt.wait.since(compact ? wakeShort(since, now) : wakeFull(since, now));
}

export function waitingName(item: WaitingOn): string {
  return item.kind === "taskfleet_wait" && item.spinoff?.length
    ? item.spinoff.map((run) => run.title || run.run_id).join(listComma())
    : item.name;
}

/** Whether a background wait includes a Taskfleet worker (`run wait`). */
export function waitsOnWorker(waitingOn: WaitingOn[] | undefined): boolean {
  return !!waitingOn?.some((item) => item.kind === "taskfleet_wait");
}
