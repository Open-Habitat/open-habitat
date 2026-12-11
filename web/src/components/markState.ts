import type { AgentPresentation } from "./agentPresentation";
import type { MarkAsk, MarkState, MarkWorkers } from "./HabitatMark";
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
}): MarkState {
  if (agent.failed) return "error";
  // A raise is the person's own act, not the agent's state.
  if (agent.question || agent.attentionLabel)
    return agent.turnMark === "read" && !agent.question ? "read" : "waiting";
  if (agent.turnMark === "read") return "read";
  if (agent.activity === "working") return "working";
  if (agent.activity === "waiting_background") return "background";
  // A worker at rest at its prompt waits for the person, which outranks
  // the workers that are still at work: the row is the person's turn and the
  // others keep orbiting on it.
  if (agent.spinoffIdle) return "waiting";
  if (agent.spinoffWorking) return "working";
  return activityMark(agent.activity);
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
