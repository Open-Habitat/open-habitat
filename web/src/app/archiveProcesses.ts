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
};

export type ArchiveProcessStop = { id: string; process_token: string };

export type ArchiveRefusalDetails = {
  processes?: ArchiveProcessInstance[];
  stopped_processes?: ArchiveProcessInstance[];
  remaining_processes?: ArchiveProcessInstance[];
};

const ajv = new LazyAjv({ strict: false });
ajv.addSchema(common);
ajv.addSchema(archiveSchema);
const validProcess = ajv.compile({
  $ref: `${archiveSchema.$id}#/$defs/processInstance`,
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

/** The reply's stopped list, when the host sent a valid one. */
export function readStoppedProcesses(
  value: unknown,
): ArchiveProcessInstance[] | undefined {
  if (value === undefined) return undefined;
  return validList(value);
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
  return out;
}

/** How one process is named to the person: its name and command preview. */
export function archiveProcessLabel(p: ArchiveProcessInstance): string {
  return p.command_preview && p.command_preview !== p.name
    ? `${p.name} (${p.command_preview})`
    : p.name;
}

export function archiveProcessNames(
  processes: readonly ArchiveProcessInstance[],
): string {
  const labels = processes.map(archiveProcessLabel);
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

export function stoppedProcessesNotice(
  processes: readonly ArchiveProcessInstance[],
): string {
  return textNow(processArchiveText).stopped(archiveProcessNames(processes));
}

/** A refusal of the archive that has its own words in this conversation's
 * process life; absent when the caller should use the general refusal text. */
export function archiveProcessRefusal(
  code: string,
  details: unknown,
): string | undefined {
  const t = textNow(processArchiveText);
  if (code === "process_state_unknown") return t.stateUnknown;
  if (code === "archive_in_progress") return t.inProgress;
  if (code === "process_stop_required") return undefined;
  const parsed = readArchiveRefusalDetails(details);
  if (code === "archive_process_stop_failed") {
    const stopped = parsed?.stopped_processes ?? [];
    const remaining = parsed?.remaining_processes ?? [];
    if (stopped.length && remaining.length)
      return t.stopFailedBoth(
        archiveProcessNames(stopped),
        archiveProcessNames(remaining),
      );
    if (remaining.length)
      return t.stopFailedRemaining(archiveProcessNames(remaining));
    if (stopped.length)
      return t.stopFailedStopped(archiveProcessNames(stopped));
    return undefined;
  }
  if (code === "archive_pi_stop_failed") {
    const stopped = parsed?.stopped_processes ?? [];
    if (parsed?.stopped_processes && stopped.length)
      return t.piStopFailed(archiveProcessNames(stopped));
    if (parsed?.stopped_processes) return t.piStopFailed("");
    return undefined;
  }
  if (code === "archive_commit_failed") {
    const stopped = parsed?.stopped_processes ?? [];
    if (parsed?.stopped_processes && stopped.length)
      return t.commitFailed(archiveProcessNames(stopped));
    if (parsed?.stopped_processes) return t.commitFailed("");
    return undefined;
  }
  return undefined;
}
