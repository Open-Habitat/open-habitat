import { formatDate, liveText } from "../i18n";
import { clauseComma } from "../i18n/facts";
import { workerRequestsText } from "../text/workerRequests";
import type { HistoryEntry } from "./history";
import type { Spinoff } from "./spinoffs";

// The request to handle an ended worker is the person's own message through
// the composer's send path. It names the Taskfleet run, so the conversation
// itself is the record of which rows are being handled.

/** Where a row's request is: waiting in the queue, sent but not yet in the
 * history, the agent checking, waiting for the person's answer, or the
 * agent acting on that answer. */
export type RequestPhase = "queued" | "sent" | "checking" | "answer" | "acting";

/** Whether an ended row is one the agent is asked about: its branch or
 * worktree is still on disk. */
export function askable(run: Spinoff) {
  return (
    run.preserved &&
    (run.state === "unmerged" ||
      run.state === "failed" ||
      run.state === "merged")
  );
}

export function handledFailure(run: Spinoff) {
  return run.state === "failed" && !run.preserved;
}

/** Work that has not reached the source branch: the row's red ball. */
export function unfinished(run: Spinoff) {
  return askable(run) && run.state !== "merged";
}

const txt = liveText(workerRequestsText);

const marker = (run: Spinoff) => txt.marker(run.run_id);
// A request written in the other language still names the same run.
const markers = (run: Spinoff) =>
  [workerRequestsText.fi, workerRequestsText.en].map((t) =>
    t.marker(run.run_id),
  );

const clock = (iso?: string) => {
  const ms = iso ? Date.parse(iso) : Number.NaN;
  return Number.isFinite(ms)
    ? formatDate(new Date(ms), { hour: "2-digit", minute: "2-digit" })
    : "";
};

function oneLine(run: Spinoff) {
  const at = clock(run.ended_at);
  const when = at ? txt.at(at) : "";
  const what =
    run.state === "merged"
      ? txt.merged
      : run.state === "failed"
        ? txt.failed(when)
        : txt.ended(when);
  const facts = [
    marker(run),
    run.branch ? txt.branch(run.branch) : "",
    run.worktree ? txt.worktree(run.worktree) : "",
  ]
    .filter(Boolean)
    .join(clauseComma());
  return txt.line(run.title || run.run_id, facts, what);
}

/** The request as the person's message. `parent` names the conversation
 * that started the workers when the request goes elsewhere. */
export function requestText(runs: Spinoff[], parent?: string) {
  if (runs.length === 1) {
    const [run] = runs;
    return txt.one(oneLine(run), parent ? txt.startedBy(parent) : "");
  }
  return txt.many(
    runs.length,
    runs.map((r, i) => `${i + 1}. ${oneLine(r)}`).join("\n"),
    parent ? txt.manyStartedBy(parent) : "",
  );
}

/**
 * Each askable row's phase, read from the conversation that received the
 * request: its queue, the daemon's held messages and a send not yet in the
 * history, then the newest user message naming the run after it ended.
 * Once a worker no longer needs handling, its row can leave without a user
 * reply. For a row still on disk, a finished turn with a reply is treated as
 * waiting for a decision: history has no structured signal for whether the
 * agent asked one. The next user turn clears that phase.
 */
export function requestPhases({
  runs,
  entries,
  queued = [],
  sent = [],
  working,
}: {
  runs: Spinoff[];
  entries: HistoryEntry[];
  /** Texts in Pi's steering and follow-up queues. */
  queued?: string[];
  /** Texts held by the daemon until Pi runs, or a send not yet in history. */
  sent?: string[];
  /** The conversation is in a turn. */
  working: boolean;
}): Record<string, RequestPhase> {
  const phases: Record<string, RequestPhase> = {};
  const users = entries
    .map((e, i) => ({ e, i }))
    .filter(({ e }) => e.kind === "user");
  const delivered = new Set(users.map(({ e }) => e.content.text));
  for (const run of runs) {
    if (!askable(run)) continue;
    const names = markers(run);
    const named = (text: string) => names.some((n) => text.includes(n));
    if (queued.some(named)) {
      phases[run.run_id] = "queued";
      continue;
    }
    // A send the history already shows is no longer on its way.
    if (sent.some((t) => named(t) && !delivered.has(t))) {
      phases[run.run_id] = "sent";
      continue;
    }
    const ended = run.ended_at ? Date.parse(run.ended_at) : Number.NaN;
    const request = users.findLast(({ e }) => {
      if (!named(e.content.text)) return false;
      const at = e.timestamp ? Date.parse(e.timestamp) : Number.NaN;
      // A message from before the run ended is not a request about it.
      return !(Number.isFinite(at) && Number.isFinite(ended) && at < ended);
    });
    if (!request) continue;
    const later = users.filter(({ i }) => i > request.i);
    if (later.length) {
      // Only the turn on the person's answer, still the newest message,
      // acts on it; a later unrelated message is no handling of this row.
      if (working && later.length === 1) phases[run.run_id] = "acting";
      continue;
    }
    if (working) phases[run.run_id] = "checking";
    else
      phases[run.run_id] = entries
        .slice(request.i + 1)
        .some((e) => e.kind === "assistant")
        ? "answer"
        : "sent";
  }
  return phases;
}
