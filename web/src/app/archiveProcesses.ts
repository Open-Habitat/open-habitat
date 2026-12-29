import common from "../../../contracts/v1/common.schema.json";
import archiveSchema from "../../../contracts/v1/conversation-archive.schema.json";
import { currentLanguage, localeOf, textNow } from "../i18n";
import { processArchiveText } from "../text/processArchive";
import { LazyAjv } from "./lazyAjv";

/** One running process-tool instance, as the archive contract names it. */
export type ArchiveProcessInstance = {
  id: string;
  name: string;
  command_preview: string;
  process_token: string;
  status: "running" | "terminating" | "terminate_timeout" | "exited" | "killed";
  wait?: "own" | "other" | "unknown";
};

export type ArchiveProcessStop = { id: string; process_token: string };

/** One unfinished Taskfleet worker, named by its title and round, and the
 * live workers it started below it that stop with it. */
export type ArchiveWorkerInstance = {
  run_id: string;
  title: string;
  round: number;
  started_workers: number;
};

export type ArchiveWorkerStop = { run_id: string; round: number };

/** One person whose access or pending invitation ends with the archive. */
export type ArchiveParticipantInstance = {
  subject: string;
  display_name: string;
  state: "invited" | "joined";
};

export type ArchiveRefusalDetails = {
  processes?: ArchiveProcessInstance[];
  workers?: ArchiveWorkerInstance[];
  participants?: ArchiveParticipantInstance[];
  stopped_processes?: ArchiveProcessInstance[];
  stopped_workers?: ArchiveWorkerInstance[];
  remaining_processes?: ArchiveProcessInstance[];
  remaining_workers?: ArchiveWorkerInstance[];
};

const ajv = new LazyAjv({ strict: false });
ajv.addSchema(common);
ajv.addSchema(archiveSchema);
const validProcess = ajv.compile({
  $ref: `${archiveSchema.$id}#/$defs/processInstance`,
});
const validWorker = ajv.compile({
  $ref: `${archiveSchema.$id}#/$defs/workerInstance`,
});
const validParticipant = ajv.compile({
  $ref: `${archiveSchema.$id}#/$defs/participant`,
});
const validRefusal = ajv.compile({
  $ref: `${archiveSchema.$id}#/$defs/refusal`,
});
const validReply = ajv.compile({
  $ref: `${archiveSchema.$id}#/$defs/reply`,
});

export function validArchiveReply(value: unknown): boolean {
  return validReply(value);
}

function validList(value: unknown): ArchiveProcessInstance[] | undefined {
  if (!Array.isArray(value) || value.length > 200) return undefined;
  if (!value.every((item) => validProcess(item))) return undefined;
  return value as ArchiveProcessInstance[];
}

function validWorkers(value: unknown): ArchiveWorkerInstance[] | undefined {
  if (!Array.isArray(value) || value.length > 200) return undefined;
  if (!value.every((item) => validWorker(item))) return undefined;
  return value as ArchiveWorkerInstance[];
}

function validParticipants(
  value: unknown,
): ArchiveParticipantInstance[] | undefined {
  if (!Array.isArray(value) || value.length > 16) return undefined;
  if (!value.every((item) => validParticipant(item))) return undefined;
  return value as ArchiveParticipantInstance[];
}

/** The reply's stopped list, when the host sent a valid one. */
export function readStoppedProcesses(
  value: unknown,
): ArchiveProcessInstance[] | undefined {
  if (value === undefined) return undefined;
  return validList(value);
}

/** The reply's stopped workers, when the host sent a valid one. */
export function readStoppedWorkers(
  value: unknown,
): ArchiveWorkerInstance[] | undefined {
  if (value === undefined) return undefined;
  return validWorkers(value);
}

/** The reply's ended sharing list, when the host sent a valid one. */
export function readSharingEnded(
  value: unknown,
): ArchiveParticipantInstance[] | undefined {
  if (value === undefined) return undefined;
  return validParticipants(value);
}

/** Refusal details the browser can show; anything malformed is ignored. */
export function readArchiveRefusalDetails(
  details: unknown,
): ArchiveRefusalDetails | undefined {
  if (!validRefusal(details)) return undefined;
  const record = details as Record<string, unknown>;
  const out: ArchiveRefusalDetails = {};
  if (record.processes !== undefined) {
    const list = validList(record.processes);
    if (!list) return undefined;
    out.processes = list;
  }
  if (record.stopped_processes !== undefined) {
    const list = validList(record.stopped_processes);
    if (!list) return undefined;
    out.stopped_processes = list;
  }
  if (record.remaining_processes !== undefined) {
    const list = validList(record.remaining_processes);
    if (!list) return undefined;
    out.remaining_processes = list;
  }
  if (record.workers !== undefined) {
    const list = validWorkers(record.workers);
    if (!list) return undefined;
    out.workers = list;
  }
  if (record.stopped_workers !== undefined) {
    const list = validWorkers(record.stopped_workers);
    if (!list) return undefined;
    out.stopped_workers = list;
  }
  if (record.remaining_workers !== undefined) {
    const list = validWorkers(record.remaining_workers);
    if (!list) return undefined;
    out.remaining_workers = list;
  }
  if (record.participants !== undefined) {
    const list = validParticipants(record.participants);
    if (!list) return undefined;
    out.participants = list;
  }
  return out;
}

/** How one process is named to the person: its name and command preview. */
export function archiveProcessLabel(p: ArchiveProcessInstance): string {
  return p.command_preview && p.command_preview !== p.name
    ? `${p.name} (${p.command_preview})`
    : p.name;
}

function joinLabels(labels: readonly string[]): string {
  if (!labels.length) return "";
  try {
    return new Intl.ListFormat(localeOf(currentLanguage()), {
      style: "long",
      type: "conjunction",
    }).format(labels);
  } catch {
    return labels.join(", ");
  }
}

export function archiveProcessNames(
  processes: readonly ArchiveProcessInstance[],
): string {
  return joinLabels(processes.map(archiveProcessLabel));
}

export function archiveWorkerNames(
  workers: readonly ArchiveWorkerInstance[],
): string {
  return joinLabels(workers.map((worker) => worker.title));
}

export function archiveParticipantNames(
  participants: readonly ArchiveParticipantInstance[],
): string {
  return joinLabels(
    participants.map((participant) => participant.display_name),
  );
}

function stoppedNames(
  processes: readonly ArchiveProcessInstance[],
  workers: readonly ArchiveWorkerInstance[],
): string {
  return joinLabels([
    ...processes.map(archiveProcessLabel),
    ...workers.map((worker) => worker.title),
  ]);
}

export function stoppedProcessesNotice(
  processes: readonly ArchiveProcessInstance[],
): string {
  return textNow(processArchiveText).stopped(archiveProcessNames(processes));
}

export function archiveStoppedNotice(
  processes: readonly ArchiveProcessInstance[],
  workers: readonly ArchiveWorkerInstance[],
  sharing: readonly ArchiveParticipantInstance[] = [],
): string {
  const t = textNow(processArchiveText);
  const ordinary = workers.filter((worker) => worker.round === 0);
  const helpers = workers.filter((worker) => worker.round > 0);
  const parts: string[] = [];
  if (processes.length && ordinary.length)
    parts.push(
      t.stoppedBoth(
        archiveProcessNames(processes),
        archiveWorkerNames(ordinary),
      ),
    );
  else if (ordinary.length)
    parts.push(t.stoppedWorkers(archiveWorkerNames(ordinary)));
  else if (processes.length)
    parts.push(t.stopped(archiveProcessNames(processes)));
  if (helpers.length) parts.push(t.stoppedHelpers(archiveWorkerNames(helpers)));
  if (sharing.length)
    parts.push(t.sharingEnded(archiveParticipantNames(sharing)));
  return parts.join(" ");
}

export function workersSkippedNotice(): string {
  return textNow(processArchiveText).workersSkipped;
}

/** A refusal of the archive that has its own words in this conversation's
 * process life; absent when the caller should use the general refusal text. */
export function archiveProcessRefusal(
  code: string,
  details: unknown,
): string | undefined {
  const t = textNow(processArchiveText);
  if (code === "process_state_unknown") return t.stateUnknown;
  if (code === "worker_state_unknown") return t.workersUnknown;
  if (code === "archive_in_progress") return t.inProgress;
  if (code === "process_stop_required" || code === "worker_stop_required")
    return undefined;
  const parsed = readArchiveRefusalDetails(details);
  if (code === "archive_worker_stop_failed") {
    const stopped = stoppedNames(
      parsed?.stopped_processes ?? [],
      parsed?.stopped_workers ?? [],
    );
    const remaining = archiveWorkerNames(parsed?.remaining_workers ?? []);
    if (!stopped && !remaining) return undefined;
    return t.workerStopFailed(stopped, remaining);
  }
  if (code === "archive_process_stop_failed") {
    const stopped = stoppedNames(
      parsed?.stopped_processes ?? [],
      parsed?.stopped_workers ?? [],
    );
    const remaining = archiveProcessNames(parsed?.remaining_processes ?? []);
    if (stopped && remaining) return t.stopFailedBoth(stopped, remaining);
    if (remaining) return t.stopFailedRemaining(remaining);
    if (stopped) return t.stopFailedStopped(stopped);
    return undefined;
  }
  if (code === "archive_pi_stop_failed") {
    const stopped = stoppedNames(
      parsed?.stopped_processes ?? [],
      parsed?.stopped_workers ?? [],
    );
    if (parsed?.stopped_processes || parsed?.stopped_workers)
      return t.piStopFailed(stopped);
    return undefined;
  }
  if (code === "archive_commit_failed") {
    const stopped = stoppedNames(
      parsed?.stopped_processes ?? [],
      parsed?.stopped_workers ?? [],
    );
    if (parsed?.stopped_processes || parsed?.stopped_workers)
      return t.commitFailed(stopped);
    return undefined;
  }
  return undefined;
}
