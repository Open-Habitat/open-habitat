import {
  type AgentPresentation,
  type WaitingOn,
  waitedFor,
} from "./agentPresentation";
import type { MarkAsk, MarkState, MarkWait, MarkWorkers } from "./HabitatMark";
import type { WorkerMarkKind } from "./WorkerMark";

// One mapping from the product's states to the mark's, so every place that
// draws an agent's state draws the same thing for it.

/** A conversation's state as the rail and the home cards know it. */
export function agentMark(agent: {
  failed?: boolean;
  attentionLabel?: string;
  question?: boolean;
  turnMark?: "raised" | "read";
  activity?: AgentPresentation["activity"];
  spinoffWorking?: boolean;
  spinoffIdle?: boolean;
  /** What it waits for besides the person, in preference order after the
   * person and another person: worker, process, wake. */
  waitTarget?: MarkWait;
}): MarkState {
  if (agent.failed) return "error";
  // A raise is the person's own act, not the agent's state.
  if (agent.question || agent.attentionLabel)
    return agent.turnMark === "read" && !agent.question ? "read" : "waiting";
  if (agent.turnMark === "read") return "read";
  if (agent.activity === "working") return "working";
  // The person outranks what else the agent waits for: a worker at rest at
  // its prompt, or a reply and question the person has not answered.
  if (agent.spinoffIdle) return "waiting";
  if (agent.waitTarget) return "background";
  if (agent.activity === "waiting_background") return "background";
  if (agent.spinoffWorking) return "background";
  return activityMark(agent.activity);
}

/** What the agent waits for besides the person, from snapshot facts. The
 * person is handled by agentMark's waiting/read states; another person's wait
 * has no snapshot fact yet, so the caller may pass it where one exists. The
 * preference order is another person, a worker, a process, a wake. */
export function waitTargetOf(input: {
  anotherPerson?: boolean;
  waitingOn?: WaitingOn[];
  spinoffWorking?: boolean | number;
  wakeAt?: number;
  now?: number;
}): MarkWait | undefined {
  const waiting = (input.waitingOn ?? []).filter(waitedFor);
  const workers =
    (typeof input.spinoffWorking === "number"
      ? input.spinoffWorking > 0
      : !!input.spinoffWorking) ||
    waiting.some((item) => item.kind === "taskfleet_wait");
  const processes = waiting.some((item) => item.kind === "process");
  const wake =
    input.wakeAt !== undefined &&
    Number.isFinite(input.wakeAt) &&
    input.wakeAt > (input.now ?? Date.now());
  if (input.anotherPerson) return "another_person";
  if (workers) return "worker";
  if (processes) return "process";
  if (wake) return "wake";
  return undefined;
}

/** An agent's observed activity alone. */
export function activityMark(
  activity: AgentPresentation["activity"] | undefined,
): MarkState {
  switch (activity) {
    case "working":
      return "working";
    case "waiting_background":
      return "background";
    case "waiting":
    case "closed":
      return "done";
    default:
      return "unknown";
  }
}

/** A worker run's mark. `waited` means the main agent waits for it. A worker
 * in waiting_parent waits for its main agent and does nothing itself, so it
 * rests like the logo. */
export function workerMark(kind: WorkerMarkKind, waited = false): MarkState {
  switch (kind) {
    case "working":
    case "checking":
      return waited ? "awaited" : "working";
    case "idle":
    case "answer":
      return "waiting";
    case "merged":
    case "reported":
      return "done";
    case "failed":
    case "unfinished":
      return "error";
    case "waiting_parent":
      return waited ? "awaited" : "idle";
    default:
      return "unknown";
  }
}

/** The workers the mark draws, from the snapshot's counts. */
export function markWorkers(counts?: {
  working?: number;
  idle?: number;
}): MarkWorkers | undefined {
  if (!counts) return undefined;
  const working = Math.max(0, counts.working ?? 0);
  const idle = Math.max(0, counts.idle ?? 0);
  return working + idle ? { working, idle } : undefined;
}

/** The corner disc of a question the agent asks: a key for a tool
 * permission, a question mark for anything else it asks. */
export function markAsk(
  question: boolean | undefined,
  kind: string | undefined,
): MarkAsk | undefined {
  if (!question) return undefined;
  return kind === "permission" ? "permission" : "question";
}
