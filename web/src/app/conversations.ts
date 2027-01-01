import common from "../../../contracts/v1/common.schema.json";
import editorSchema from "../../../contracts/v1/editor.schema.json";
import fileOfferSchema from "../../../contracts/v1/file-offer.schema.json";
import historySchema from "../../../contracts/v1/history.schema.json";
import noticeSchema from "../../../contracts/v1/notice.schema.json";
import heldSchema from "../../../contracts/v1/pi-held.schema.json";
import startupChoiceSchema from "../../../contracts/v1/pi-startup-choice.schema.json";
import processEventSchema from "../../../contracts/v1/process-event.schema.json";
import recapSchema from "../../../contracts/v1/recap.schema.json";
import turnMarkSchema from "../../../contracts/v1/turn-mark.schema.json";
import viewSchema from "../../../contracts/v1/view.schema.json";
import type { PiProvider } from "../components/ModelPicker";
import type { Permission } from "../components/PermissionQuestion";
import { isPermissionWarning } from "../text/permissionQuestion";
import {
  type ArchiveParticipantInstance,
  type ArchiveProcessInstance,
  type ArchiveProcessStop,
  type ArchiveWorkerInstance,
  type ArchiveWorkerStop,
  readSharingEnded,
  readStoppedWorkers,
  validArchiveReply,
} from "./archiveProcesses";
import { validBashReply, validBashStatus } from "./composerContract";
import { conversationName } from "./conversationName";
import { LazyAjv } from "./lazyAjv";
import {
  type AIRuleRefusal,
  jsonWrite,
  type MutationCommand,
  messageContentRefused,
  mutationFetch,
  readRefusal,
  WriteRefused,
  writeOutcome,
} from "./mutations";
import type { TurnMark } from "./snapshot";
import { readFetch, readTransport } from "./transportFailure";

/** What a message answers (reply-to-message): an agent
 * message's or an offer notice's native entry, and for an offer optionally
 * one file of it. The daemon writes the quote from these. */
export type ReplyTo = { entry_key: string; path?: string; clarify?: true };

const validStartupChoice = new LazyAjv({
  strict: false,
  addFormats: true,
}).compile(startupChoiceSchema);

const heldValidator = new LazyAjv({ strict: false, addFormats: true });
heldValidator.addSchema(common);
heldValidator.addSchema(heldSchema);
const validHeldList = heldValidator.compile({
  $ref: `${heldSchema.$id}#/$defs/heldList`,
});
const validHeldOthers = heldValidator.compile({
  $ref: `${heldSchema.$id}#/$defs/heldOthersList`,
});

const validUndelivered = heldValidator.compile({
  $ref: `${heldSchema.$id}#/$defs/undeliveredList`,
});
const validUndeliveredReply = heldValidator.compile({
  $ref: `${heldSchema.$id}#/$defs/undeliveredReply`,
});

const validTurnMark = new LazyAjv({ strict: false, addFormats: true });
validTurnMark.addSchema(common);
validTurnMark.addSchema(turnMarkSchema);

const recapValidator = new LazyAjv({ strict: false, addFormats: true });
recapValidator.addSchema(processEventSchema);
recapValidator.addSchema(common);
recapValidator.addSchema(noticeSchema);
recapValidator.addSchema(viewSchema);
recapValidator.addSchema(fileOfferSchema);
recapValidator.addSchema(editorSchema);
recapValidator.addSchema(historySchema);
recapValidator.addSchema(recapSchema);

// The private provisional controller protocol is validated independently of the
// published snapshot contract. No host-supplied HTML or error text is rendered.
export type Session = {
  agent_id: string;
  workspace_id: string;
  /** A new worktree agent: workspace_id is its place, this its workspace. */
  worktree_of?: string;
  /** Proof of the creating attempt, available in the daemon's live catalog. */
  creation_key?: string;
  state: string;
  goal_model_unavailable?: boolean;
  startup_choice?: {
    provider?: PiProvider;
    model: string;
    thinking?: string;
    source?: "workspace" | "goal";
  } | null;
};
export type Status = Session & {
  run_active?: boolean;
  /** The route this scheduled attempt borrowed, not the owner's setting. */
  active_schedule_model?: NonNullable<Session["startup_choice"]>;
  /** This daemon retains a handle that accepts activity reports. */
  presence_available?: boolean;
  command_id: string;
  ack: string;
  event_cursor: number;
  /** The journal position the daemon read this status at: it reflects every
   * event up to that cursor. Absent without a journal. */
  journal_cursor?: string;
  events: unknown[];
  event_loss: boolean;
  auth_error?:
    | ""
    | "pi_auth_failed"
    | "pi_model_unsupported"
    | "subscription_quota_exhausted"
    | "subscription_request_failed";
  native_history: string;
  continuation:
    | "eligible"
    | "writer_present"
    | "read_only_history"
    | "history_damaged"
    | "unproven";
  native_revision: string;
  history_query: string;
  queue?: { revision: number; steering: string[]; follow_up: string[] };
  /** Messages the daemon holds until Pi runs, in send order. */
  held?: HeldMessage[];
  /** Held messages that are not the person's (another agent's, a scheduled
   * run's): never drawn as theirs, but they make the conversation nonempty
   * and wait for the same start. */
  held_others?: HeldOther[];
  /** What the person sent that did not reach the agent before it or Habitat
   * stopped. Nothing sends these by itself; the daemon owns their text. */
  undelivered?: Undelivered[];
  /** Fixed code of a failed Pi start; the held messages are kept. */
  start_problem?: string;
  /** Pi ended during a turn; whether that work finished is not known. */
  interrupted?: boolean;
  /** The conversation's last `!` command in this daemon incarnation. */
  bash?: BashStatus | null;
  /** Why the newest recap attempt failed, for the message it was about. */
  recap_failure?: RecapFailure | null;
  /** undelivered: Pi never received it whole (handing it over was cut
   * off); its text goes back to the person. */
  send_receipt?:
    | ""
    | "pending"
    | "accepted"
    | "rejected"
    | "uncertain"
    | "undelivered"
    | "kept";
  turn_settled?: {
    state: "settled" | "no_reply" | "unknown";
    observed_at: string;
    native_key: string;
  } | null;
  pending_question?: {
    request_id: string;
    question_kind:
      | "input"
      | "editor"
      | "confirm"
      | "select"
      | "permission"
      | "approval"
      | "unknown";
    prompt: string;
    choices: string[];
    /** Present exactly when question_kind is "editor". */
    editor?: { prefill: string; truncated: boolean };
    /** Present exactly when question_kind is "permission". */
    permission?: Permission;
    /** Present exactly when question_kind is "approval" (ADR 0038): one
     * tool call the owner approves, with its complete arguments. */
    approval?: Approval;
  } | null;
};
export type HeldMessage = { command_id: string; text: string };
export type HeldOther = {
  command_id: string;
  source: "agent" | "schedule";
  from_agent_id?: string | null;
  text: string;
};
export type Undelivered = {
  message_id: string;
  kind: "message" | "answer" | "command";
  source: "person" | "agent" | "schedule";
  /** History proves the agent never got it; false when it cannot tell. */
  certain: boolean;
  sent_at: string;
  text: string;
  /** What an answer answered. */
  question?: string;
};
/** The daemon's reasons a recap was not written (recap_linux.go). */
export const recapFailureReasons = [
  "no_message",
  "no_model",
  "model_interactive_only",
  "capability_off",
  "model_error",
  "model_timeout",
  "model_incomplete",
  "invalid_response",
  "superseded",
  "busy",
  "write_failed",
  "history_unavailable",
  "command_unavailable",
  "controller_unavailable",
  "outcome_unknown",
  "not_written",
] as const;
export type RecapFailureReason = (typeof recapFailureReasons)[number];
export type RecapFailure = {
  reason: RecapFailureReason;
  through: string;
  trigger: "automatic" | "manual";
};
const recapFailureReason = (v: unknown): v is RecapFailureReason =>
  (recapFailureReasons as readonly unknown[]).includes(v);
export type BashStatus = {
  command_id: string;
  command: string;
  exclude_from_context: boolean;
  state:
    | "held"
    | "running"
    | "finished"
    | "cancelled"
    | "failed"
    | "not_started"
    | "uncertain";
  exit_code?: number;
  truncated: boolean;
  started_at?: string;
};
const uuid = /^[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$/;
const agent = /^pi:[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$/;
const ws = /^ws_[A-Za-z0-9_-]{8,64}$/;
const states = [
  "idle",
  "pending",
  "accepted",
  "rejected",
  "uncertain",
  "stopping",
  // Pi is not running: being started, never started in this daemon
  // incarnation, or its start failed. A send is held and starts it.
  "starting",
  "stopped",
  "start_failed",
];
const acks = ["", "pending", "accepted", "rejected", "uncertain"];
const object = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
function session(v: unknown): v is Session & Record<string, unknown> {
  return (
    object(v) &&
    typeof v.agent_id === "string" &&
    agent.test(v.agent_id) &&
    typeof v.workspace_id === "string" &&
    ws.test(v.workspace_id) &&
    (v.worktree_of === undefined ||
      (typeof v.worktree_of === "string" && ws.test(v.worktree_of))) &&
    (v.creation_key === undefined ||
      (typeof v.creation_key === "string" && uuid.test(v.creation_key))) &&
    typeof v.state === "string" &&
    states.includes(v.state) &&
    (v.goal_model_unavailable === undefined ||
      typeof v.goal_model_unavailable === "boolean") &&
    (v.startup_choice === undefined || validStartupChoice(v.startup_choice))
  );
}
/** A definite refusal: nothing was written. `code` is the host's fixed
 * error code, or "" when the reply did not carry one. */
export class NotAdmitted extends Error {
  constructor(
    readonly code = "",
    readonly rule?: AIRuleRefusal,
  ) {
    super("state changed");
  }
}
export class ConversationNotFound extends Error {}
export type ContinueRefusal =
  | "writer_conflict"
  | "read_only_history"
  | "control_uncertain"
  | "history_damaged"
  | "quota_full"
  | "storage_full"
  | "capacity_exceeded"
  | "session_records_exhausted";
export class ContinuationRefused extends Error {
  constructor(readonly code: ContinueRefusal) {
    super(code);
  }
}
async function json(
  response: Response,
  transport?: { signal: AbortSignal | undefined },
): Promise<unknown> {
  if (response.status === 401) throw new Error("identity_lost");
  if (response.status === 404) throw new ConversationNotFound("not found");
  if (response.status === 409) {
    const { code, rule } = await readRefusal(response);
    throw new NotAdmitted(code, rule);
  }
  if (response.status === 400) {
    const code = await refusalCode(response);
    if (messageContentRefused(code)) throw new NotAdmitted(code);
    throw new Error("unavailable");
  }
  if (
    !response.ok ||
    response.headers.get("content-type")?.split(";")[0] !== "application/json"
  )
    throw new Error("unavailable");
  return readBody(response, transport);
}
async function refusalCode(response: Response) {
  try {
    const v = await readBody(response);
    const code = object(v) && object(v.error) ? v.error.code : undefined;
    return typeof code === "string" && /^[a-z_]{1,64}$/.test(code) ? code : "";
  } catch {
    return "";
  }
}
async function readBody(
  response: Response,
  transport?: { signal: AbortSignal | undefined },
): Promise<unknown> {
  const reader = response.body?.getReader();
  if (!reader) throw new Error("unavailable");
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await (transport
        ? readTransport(() => reader.read(), transport.signal)
        : reader.read());
      if (done) break;
      size += value.byteLength;
      if (size > 1048576) {
        await reader.cancel();
        throw new Error("unavailable");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return JSON.parse(
    new TextDecoder("utf-8", { fatal: true }).decode(bytes),
  ) as unknown;
}
// Writes are named by their path: one command per control endpoint.
const writeCommands: [RegExp, MutationCommand][] = [
  [/\/question$/, "conversation.question"],
  [/\/recap$/, "conversation.recap"],
  [/\/presence$/, "conversation.presence"],
  [/\/name$/, "conversation.name"],
  [/\/send$/, "conversation.send"],
  [/\/(steer|follow_up)$/, "conversation.queue"],
  [/\/cancel_held$/, "conversation.cancel_held"],
  [/\/undelivered$/, "conversation.undelivered"],
  [/\/clear_queue$/, "conversation.clear_queue"],
  [/\/abort$/, "conversation.abort"],
  [/\/bash$/, "conversation.bash"],
  [/\/abort_bash$/, "conversation.abort_bash"],
  [/\/stop$/, "conversation.stop"],
  [/\/wake$/, "conversation.wake"],
  [/^\/api\/v1\/conversations$/, "conversation.create"],
];
function fetchRead(
  path: string,
  signal?: AbortSignal,
  headers?: Record<string, string>,
) {
  return readFetch(path, {
    credentials: "same-origin",
    cache: "no-store",
    signal,
    headers,
  });
}
async function request(
  path: string,
  signal?: AbortSignal,
  body?: object,
  csrf?: string,
  init?: { keepalive?: boolean },
) {
  let response: Response;
  if (body || csrf) {
    const command = writeCommands.find(([pattern]) => pattern.test(path))?.[1];
    if (!command || !csrf) throw new Error("unknown write");
    response = await jsonWrite(command, path, body, csrf, { signal, ...init });
  } else response = await fetchRead(path, signal);
  if (response.status === 401) throw new Error("identity_lost");
  return json(response);
}
const base = "/api/v1/conversations";
// Leave headroom for the request ID and JSON envelope under the daemon's 66000-byte limit.
export function questionTextFits(value: string): boolean {
  return new TextEncoder().encode(JSON.stringify(value)).length <= 60000;
}
export async function respondQuestion(
  id: string,
  requestId: string,
  action: "answer" | "cancel",
  csrf: string,
  value?: string | boolean,
): Promise<void> {
  if (
    !requestId ||
    requestId.length > 200 ||
    !csrf ||
    (action === "answer" &&
      (value === undefined ||
        (typeof value === "string" && !questionTextFits(value))))
  )
    throw new Error("invalid question");
  const result = await request(
    `${path(id)}/question`,
    undefined,
    action === "cancel"
      ? { request_id: requestId, action }
      : { request_id: requestId, action, value },
    csrf,
  );
  if (
    !object(result) ||
    result.schema_version !== 1 ||
    result.request_id !== requestId ||
    result.state !== "uncertain"
  )
    throw new Error("invalid question reply");
}
export type Recap = {
  recap: string;
  next: string;
  through: string;
  generated_at: number;
  trigger?: "manual" | "automatic";
};
// A recap describes the native branch only up to the message it was made
// through. A later message or a running turn makes it a description of the
// past, so it is not shown as the current situation; the daemon writes a new
// one once the conversation has been idle (Jari 25.10.2026).
export function currentRecap(
  recap: Recap | null,
  latest: string,
  running = false,
): Recap | null {
  return recap && !running && recap.through === latest ? recap : null;
}
/** Whether Pi may be taking a turn that outdates the recap. A resting,
 * starting or stopping Pi is not: its recap stays current, and a stopped
 * conversation is exactly where the person returns to read it (Jari
 * 29.10.2026). An uncertain controller may still be running a turn. */
export function turnUnderway(state?: string, runActive?: boolean): boolean {
  return (
    runActive === true ||
    state === "pending" ||
    state === "accepted" ||
    state === "uncertain"
  );
}
export type RecapRead = {
  recap: Recap | null;
  latest_message: string;
  // The native time of latest_message: the recap card counts from it, not
  // from when the recap was written (Jari 27.10.2026).
  latest_message_at: string | null;
};
export async function readRecap(id: string): Promise<RecapRead> {
  const reply = await request(
    `/api/v1/agents/${encodeURIComponent(id).replace("%3A", ":")}/recap`,
  );
  if (!recapValidator.getSchema(recapSchema.$id)(reply))
    throw new Error("invalid recap");
  const result = reply as RecapRead;
  return {
    recap: result.recap,
    latest_message: result.latest_message,
    latest_message_at: result.latest_message_at,
  };
}
/** The daemon answered that no recap was written, and why. */
export class RecapGenerationFailed extends Error {
  constructor(readonly reason: RecapFailureReason | undefined) {
    super("recap generation failed");
  }
}
export async function requestRecap(id: string, csrf: string): Promise<void> {
  const reply = await request(`${path(id)}/recap`, undefined, undefined, csrf);
  if (object(reply) && reply.schema_version === 1 && reply.state === "done")
    return;
  throw new RecapGenerationFailed(
    object(reply) && recapFailureReason(reply.reason)
      ? reply.reason
      : undefined,
  );
}
/** Tells the daemon the person is writing or reading here, which postpones
 * its automatic recap. Nothing depends on the answer. */
export async function notePresence(id: string, csrf: string): Promise<void> {
  await request(`${path(id)}/presence`, undefined, undefined, csrf);
}
export class NativeNameWriteFailed extends Error {
  constructor(readonly reason: string) {
    super("native name write failed");
  }
}
function validateNameWrite(reply: unknown): void {
  if (object(reply) && reply.schema_version === 1) {
    if (reply.state === "done") return;
    if (
      reply.state === "failed" &&
      typeof reply.reason === "string" &&
      ["controller_unavailable", "name_write_failed"].includes(reply.reason)
    )
      throw new NativeNameWriteFailed(reply.reason);
  }
  throw new Error("invalid name reply");
}

/**
 * Name a conversation by hand. Pi records it as the session's native name,
 * so it is the title everywhere and an agent cannot override it with title set. A Pi
 * still starting writes it once ready ("held").
 */
export async function renameConversation(
  id: string,
  workspace: string,
  name: string,
  csrf: string,
): Promise<"done" | "held"> {
  if (!ws.test(workspace)) throw new Error("invalid workspace");
  if (!name || conversationName(name) !== name) throw new Error("invalid name");
  const reply = await request(
    `${path(id)}/name`,
    undefined,
    { workspace_id: workspace, name },
    csrf,
  );
  return nameReply(reply).state;
}

export function sendConversationName(
  id: string,
  workspace: string,
  name: string,
  csrf: string,
  signal: AbortSignal,
): Promise<Response> {
  if (!ws.test(workspace) || !name || conversationName(name) !== name)
    throw new Error("invalid name request");
  return jsonWrite(
    "conversation.name",
    `${path(id)}/name`,
    { workspace_id: workspace, name },
    csrf,
    { signal },
  );
}

export async function readConversationName(response: Response) {
  try {
    const reply = nameReply(await readJSON(response));
    // Held is an acknowledgement, not a durable name. Read host state
    // again rather than publishing it as a confirmed change ourselves.
    if (reply.state === "held") throw new Error("name held");
    return reply;
  } catch (error) {
    if (error instanceof NativeNameWriteFailed)
      throw new WriteRefused(response.status, error.reason);
    throw error;
  }
}

function nameReply(reply: unknown): {
  state: "done" | "held";
  event_cursor?: string;
} {
  if (!object(reply) || reply.schema_version !== 1)
    throw new Error("invalid name reply");
  if (reply.state !== "held") validateNameWrite(reply);
  if (
    reply.event_cursor !== undefined &&
    reply.event_cursor !== "" &&
    !(typeof reply.event_cursor === "string" && cursor.test(reply.event_cursor))
  )
    throw new Error("invalid name cursor");
  return {
    state: reply.state as "done" | "held",
    event_cursor: reply.event_cursor as string | undefined,
  };
}

export async function list(signal?: AbortSignal): Promise<Session[]> {
  const v = await request(base, signal);
  if (
    !object(v) ||
    v.schema_version !== 1 ||
    !Array.isArray(v.sessions) ||
    v.sessions.length > 128 ||
    !v.sessions.every(session)
  )
    throw new Error("invalid list");
  return v.sessions;
}
const pendingCreations = new Set<string>();
export function canRecheckCreation(key: string): boolean {
  const marker = sessionStorage.getItem(key) ?? "";
  return /^create(?::|$)/.test(marker) && !pendingCreations.has(marker);
}

/** Existing identity-scoped uncertainty marker shared by every creation surface.
 * Never clear it from a response belonging to an abandoned login/view. */
export async function createTracked(
  workspace: string,
  csrf: string,
  uncertainKey: string,
  stillCurrent: () => boolean,
  choice?: Parameters<typeof create>[2],
  newWorktree?: string,
  name?: string,
  signal?: AbortSignal,
  creationKey?: string,
  assignmentRevision?: number,
): Promise<Session | undefined> {
  if (!stillCurrent()) return;
  const marker = `create:${creationKey ?? crypto.randomUUID()}`;
  sessionStorage.setItem(uncertainKey, marker);
  pendingCreations.add(marker);
  const clearOwnMarker = () => {
    if (sessionStorage.getItem(uncertainKey) === marker)
      sessionStorage.removeItem(uncertainKey);
  };
  try {
    const result = await create(
      workspace,
      csrf,
      choice,
      newWorktree,
      name,
      signal,
      creationKey,
      ...(assignmentRevision === undefined ? [] : [assignmentRevision]),
    );
    if (!stillCurrent()) return;
    clearOwnMarker();
    return result;
  } catch (error) {
    // The host said no: nothing was created, so nothing is uncertain.
    if (error instanceof WriteRefused && stillCurrent()) clearOwnMarker();
    throw error;
  } finally {
    pendingCreations.delete(marker);
  }
}

export async function create(
  workspace: string,
  csrf: string,
  choice?:
    | { provider?: PiProvider; model: string; thinking?: string }
    | { goal_model: string; thinking?: string }
    | { multiplayer: true },
  newWorktree?: string,
  /** The conversation's name from the start, such as a goal's. */
  name?: string,
  signal?: AbortSignal,
  creationKey?: string,
  assignmentRevision?: number,
): Promise<Session> {
  if (!ws.test(workspace)) throw new Error("invalid workspace");
  if (name !== undefined && (!name || conversationName(name) !== name))
    throw new Error("invalid name");
  if (newWorktree !== undefined && !worktreeName.test(newWorktree))
    throw new Error("invalid worktree name");
  let response: Response | undefined;
  try {
    response = await jsonWrite(
      "conversation.create",
      base,
      {
        workspace_id: workspace,
        ...choice,
        ...(newWorktree !== undefined
          ? { new_worktree: { name: newWorktree } }
          : {}),
        ...(name !== undefined ? { name } : {}),
        ...(creationKey !== undefined ? { creation_key: creationKey } : {}),
        ...(assignmentRevision !== undefined
          ? { expected_assignment_revision: assignmentRevision }
          : {}),
      },
      csrf,
      { signal },
    );
  } catch {
    response = undefined;
  }
  // A typed 4xx such as 429 capacity_exceeded is a definite "not created";
  // only a lost reply or a 5xx may have created something.
  const outcome = await writeOutcome(response);
  if (outcome.kind === "login") throw new Error("identity_lost");
  if (outcome.kind === "refused")
    throw new WriteRefused(
      outcome.status,
      outcome.code,
      outcome.rule,
      outcome.details,
    );
  if (outcome.kind === "uncertain") throw new Error("unavailable");
  const v = await json(outcome.response);
  if (
    !object(v) ||
    v.schema_version !== 1 ||
    !session(v) ||
    (v.run_active !== undefined && typeof v.run_active !== "boolean") ||
    (newWorktree === undefined
      ? v.workspace_id !== workspace || v.worktree_of !== undefined
      : v.worktree_of !== workspace || v.workspace_id === workspace) ||
    (v.state !== "starting" && v.state !== "idle")
  )
    throw new Error("invalid create");
  return v;
}

const worktreeName = /^[a-z0-9][a-z0-9-]{0,39}$/;
/** The name a worktree agent's branch and directory start from: the first
 * words of its first message. The daemon makes it unique. */
export function worktreeNameFrom(text: string): string {
  const words = text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean);
  let name = "";
  for (const word of words.slice(0, 4)) {
    const next = name ? `${name}-${word}` : word;
    if (next.length > 40) break;
    name = next;
  }
  if (!name && words[0]) name = words[0].slice(0, 40);
  return worktreeName.test(name) ? name : "agentti";
}
function path(id: string) {
  if (!agent.test(id)) throw new Error("invalid agent");
  return `${base}/${id.slice(3)}`;
}
export async function historyEligibility(
  id: string,
  signal?: AbortSignal,
): Promise<{
  process: "writer_present" | "not_observed" | "unknown";
  continuation: Status["continuation"];
}> {
  const v = await request(`${path(id)}/eligibility`, signal);
  if (
    !object(v) ||
    v.schema_version !== 1 ||
    v.agent_id !== id ||
    !["writer_present", "not_observed", "unknown"].includes(
      String(v.process),
    ) ||
    ![
      "eligible",
      "writer_present",
      "read_only_history",
      "history_damaged",
      "unproven",
    ].includes(String(v.continuation))
  )
    throw new Error("invalid eligibility");
  return {
    process: v.process as "writer_present" | "not_observed" | "unknown",
    continuation: v.continuation as Status["continuation"],
  };
}

export async function status(
  id: string,
  signal?: AbortSignal,
  continuation = false,
): Promise<Status> {
  const response = await fetchRead(
    `${path(id)}/status${continuation ? "?continuation=true" : ""}`,
    signal,
    { "X-Open-Habitat-Schedule-Continuation": "1" },
  );
  return parseStatus(await json(response, { signal }), id);
}
export function parseStatus(v: unknown, id: string): Status {
  if (!agent.test(id)) throw new Error("invalid agent");
  if (
    !session(v) ||
    (v.run_active !== undefined && typeof v.run_active !== "boolean") ||
    !object(v) ||
    v.schema_version !== 1 ||
    v.agent_id !== id ||
    (v.active_schedule_model !== undefined &&
      (v.active_schedule_model === null ||
        !validStartupChoice(v.active_schedule_model))) ||
    (v.presence_available !== undefined &&
      typeof v.presence_available !== "boolean") ||
    typeof v.command_id !== "string" ||
    (v.command_id !== "" && !uuid.test(v.command_id)) ||
    typeof v.ack !== "string" ||
    !acks.includes(v.ack) ||
    !Number.isSafeInteger(v.event_cursor) ||
    (v.event_cursor as number) < 0 ||
    !Array.isArray(v.events) ||
    v.events.length > 64 ||
    !v.events.every(
      (e: unknown) => object(e) && JSON.stringify(e).length <= 8192,
    ) ||
    typeof v.event_loss !== "boolean" ||
    (v.auth_error !== undefined &&
      v.auth_error !== "" &&
      v.auth_error !== "pi_auth_failed" &&
      v.auth_error !== "pi_model_unsupported" &&
      v.auth_error !== "subscription_quota_exhausted" &&
      v.auth_error !== "subscription_request_failed") ||
    !["missing", "unavailable", "present"].includes(String(v.native_history)) ||
    ![
      "eligible",
      "writer_present",
      "read_only_history",
      "history_damaged",
      "unproven",
    ].includes(String(v.continuation)) ||
    (v.journal_cursor !== undefined &&
      v.journal_cursor !== "" &&
      (typeof v.journal_cursor !== "string" ||
        !/^ev1:[0-9a-fA-F-]{36}:(0|[1-9][0-9]*)$/.test(v.journal_cursor))) ||
    typeof v.native_revision !== "string" ||
    v.native_revision.length > 256 ||
    (v.queue !== undefined &&
      (!object(v.queue) ||
        !Number.isSafeInteger(v.queue.revision) ||
        (v.queue.revision as number) < 0 ||
        !Array.isArray(v.queue.steering) ||
        !Array.isArray(v.queue.follow_up) ||
        v.queue.steering.length + v.queue.follow_up.length > 128 ||
        ![...v.queue.steering, ...v.queue.follow_up].every(
          (t: unknown) =>
            typeof t === "string" &&
            new TextEncoder().encode(t).length <= 65536,
        ))) ||
    v.history_query !== `/api/v1/agents/${id}/history` ||
    (v.held !== undefined && !validHeldList(v.held)) ||
    (v.held_others !== undefined && !validHeldOthers(v.held_others)) ||
    (v.undelivered !== undefined && !validUndelivered(v.undelivered)) ||
    (v.bash !== undefined && !validBashStatus(v.bash)) ||
    (v.interrupted !== undefined && typeof v.interrupted !== "boolean") ||
    (v.recap_failure != null &&
      (!object(v.recap_failure) ||
        !recapFailureReason(v.recap_failure.reason) ||
        typeof v.recap_failure.through !== "string" ||
        v.recap_failure.through.length > 128 ||
        !["automatic", "manual"].includes(String(v.recap_failure.trigger)))) ||
    (v.start_problem !== undefined &&
      (typeof v.start_problem !== "string" ||
        !/^(|[a-z][a-z0-9_]{2,63})$/.test(v.start_problem))) ||
    (v.send_receipt !== undefined &&
      ![
        "",
        "pending",
        "accepted",
        "rejected",
        "uncertain",
        "undelivered",
        "kept",
      ].includes(String(v.send_receipt))) ||
    (v.turn_settled != null &&
      (!object(v.turn_settled) ||
        !["settled", "no_reply", "unknown"].includes(
          String(v.turn_settled.state),
        ) ||
        typeof v.turn_settled.observed_at !== "string" ||
        !Number.isFinite(Date.parse(v.turn_settled.observed_at)) ||
        typeof v.turn_settled.native_key !== "string" ||
        v.turn_settled.native_key.length > 128 ||
        (v.turn_settled.state !== "unknown" && !v.turn_settled.native_key))) ||
    (v.pending_question != null &&
      (!object(v.pending_question) ||
        typeof v.pending_question.request_id !== "string" ||
        !v.pending_question.request_id ||
        v.pending_question.request_id.length > 200 ||
        ![
          "input",
          "editor",
          "confirm",
          "select",
          "permission",
          "approval",
          "unknown",
        ].includes(String(v.pending_question.question_kind)) ||
        (v.pending_question.question_kind === "editor") !==
          (v.pending_question.editor !== undefined) ||
        (v.pending_question.editor !== undefined &&
          !validQuestionEditor(v.pending_question.editor)) ||
        (v.pending_question.question_kind === "approval") !==
          (v.pending_question.approval !== undefined) ||
        (v.pending_question.approval !== undefined &&
          !validApproval(v.pending_question.approval)) ||
        (v.pending_question.question_kind === "permission") !==
          (v.pending_question.permission !== undefined) ||
        (v.pending_question.permission !== undefined &&
          !validPermission(v.pending_question.permission)) ||
        typeof v.pending_question.prompt !== "string" ||
        !v.pending_question.prompt ||
        v.pending_question.prompt.length > 1000 ||
        !Array.isArray(v.pending_question.choices) ||
        v.pending_question.choices.length > 100 ||
        !v.pending_question.choices.every(
          (c: unknown) => typeof c === "string" && c.length <= 500,
        )))
  )
    throw new Error("invalid status");
  return v as Status;
}
function validQuestionEditor(v: unknown): boolean {
  return (
    object(v) &&
    typeof v.prefill === "string" &&
    v.prefill.length <= 8192 &&
    new TextEncoder().encode(v.prefill).length <= 8192 &&
    typeof v.truncated === "boolean" &&
    Object.keys(v).length === 2
  );
}
export type Approval = {
  call_id: string;
  tool: string;
  arguments: string;
  parent_call_id?: string;
  request?: string;
};
// event.schema.json $defs/question approval: bounded plain text.
function validApproval(p: unknown): p is Approval {
  const text = (s: unknown, max: number, min = 1) =>
    typeof s === "string" && [...s].length >= min && [...s].length <= max;
  return (
    object(p) &&
    text(p.call_id, 200) &&
    text(p.tool, 120) &&
    text(p.arguments, 32768, 0) &&
    (p.parent_call_id === undefined || text(p.parent_call_id, 200)) &&
    (p.request === undefined ||
      (typeof p.request === "string" && /^[0-9a-fA-F-]{36}$/.test(p.request)))
  );
}
// event.schema.json $defs/question permission: every part bounded plain text.
function validPermission(p: unknown): p is Permission {
  const text = (s: unknown, max: number, min = 1) =>
    typeof s === "string" && [...s].length >= min && [...s].length <= max;
  if (!object(p) || !text(p.action, 300) || !text(p.consequence, 600))
    return false;
  if (
    !object(p.call) ||
    !text(p.call.area, 80) ||
    !text(p.call.tool, 120) ||
    !text(p.call.arguments, 2000, 0)
  )
    return false;
  if (p.preview !== undefined) {
    const preview = p.preview;
    if (
      !object(preview) ||
      !text(preview.text, 4000, 0) ||
      !Array.isArray(preview.warnings) ||
      !preview.warnings.every(isPermissionWarning) ||
      new Set(preview.warnings).size !== preview.warnings.length
    )
      return false;
  }
  return (
    p.account === undefined ||
    (object(p.account) &&
      text(p.account.provider, 60) &&
      text(p.account.address, 320))
  );
}
const receipts = [
  "pending",
  "accepted",
  "rejected",
  "uncertain",
  "held",
  "cancelled",
  "undelivered",
  "kept",
];
/** held: the daemon keeps it until Pi runs. cancelled: taken back before Pi
 * ran. undelivered: Pi never received it whole; nothing of it ran.
 * kept: it did not arrive, and the conversation shows it as not delivered. */
export type Receipt =
  | "pending"
  | "accepted"
  | "rejected"
  | "uncertain"
  | "held"
  | "cancelled"
  | "undelivered"
  | "kept";
// A 404 is absence of evidence, not rejection or proof that a repeat is safe.
export async function sendReceipt(
  id: string,
  commandId: string,
  signal?: AbortSignal,
): Promise<Receipt | undefined> {
  if (!uuid.test(commandId)) throw new Error("invalid command");
  const response = await fetch(
    `${path(id)}/receipt?command_id=${encodeURIComponent(commandId)}`,
    {
      credentials: "same-origin",
      cache: "no-store",
      signal,
    },
  );
  if (response.status === 401) throw new Error("identity_lost");
  if (response.status === 404) return undefined;
  const v = await json(response);
  if (
    !object(v) ||
    v.schema_version !== 1 ||
    v.command_id !== commandId ||
    !receipts.includes(String(v.state))
  )
    throw new Error("invalid receipt");
  return v.state as Receipt;
}
export const messageByteLimit = 65536;
// Browsers keep a keepalive fetch alive after the page closes only while all
// in-flight keepalive bodies stay within 64 KiB; leave room for a Stop or
// queue request sent meanwhile. A larger message goes as an ordinary request.
const keepaliveBodyLimit = 64 * 1024 - 4096;
function keepaliveBody(body: object) {
  return (
    new TextEncoder().encode(JSON.stringify(body)).length <= keepaliveBodyLimit
  );
}

export async function send(
  id: string,
  message: string,
  commandId: string,
  csrf: string,
  choice?: { provider?: string; model: string; thinking?: string },
  /** The agent message or offer this one answers (reply-to-message). */
  replyTo?: ReplyTo,
  signal?: AbortSignal,
  replaces?: string[],
  assignmentRevision?: number,
): Promise<"pending" | "held"> {
  if (
    !message ||
    new TextEncoder().encode(message).length > messageByteLimit ||
    !uuid.test(commandId) ||
    (replaces !== undefined &&
      (replaces.length > 128 ||
        new Set(replaces).size !== replaces.length ||
        !replaces.every((r) => uuid.test(r))))
  )
    throw new Error("invalid message");
  const body = {
    message,
    command_id: commandId,
    ...(choice ? { first_choice: choice } : {}),
    ...(assignmentRevision !== undefined
      ? { expected_assignment_revision: assignmentRevision }
      : {}),
    ...(replyTo ? { reply_to: replyTo } : {}),
    ...(replaces?.length ? { replaces } : {}),
  };
  const v = await request(
    `${path(id)}/send`,
    signal,
    body,
    csrf,
    keepaliveBody(body) ? { keepalive: true } : undefined,
  );
  if (
    !object(v) ||
    v.schema_version !== 1 ||
    v.command_id !== commandId ||
    (v.state !== "pending" && v.state !== "held")
  )
    throw new Error("invalid send");
  return v.state;
}
export type HeldStopTarget = { instance: string; messages: string[] };

/** Take back every held message; returns exactly the texts Pi never received. */
export async function cancelHeld(
  id: string,
  commandId: string,
  csrf: string,
  target?: HeldStopTarget,
): Promise<HeldMessage[]> {
  if (!uuid.test(commandId)) throw new Error("invalid command");
  const v = await request(
    `${path(id)}/cancel_held`,
    undefined,
    { command_id: commandId, stop_target: target },
    csrf,
    { keepalive: true },
  );
  if (
    !heldValidator.getSchema(heldSchema.$id)(v) ||
    (v as { command_id: string }).command_id !== commandId
  )
    throw new Error("invalid cancel");
  return (v as { returned: HeldMessage[] }).returned;
}
/** The person's press on a message that did not arrive. False: another press
 * already took it, so there is nothing left to do. */
export async function resolveUndelivered(
  id: string,
  messageId: string,
  action: "send" | "discard",
  csrf: string,
): Promise<boolean> {
  if (!uuid.test(messageId)) throw new Error("invalid message");
  let v: unknown;
  try {
    v = await request(
      `${path(id)}/undelivered`,
      undefined,
      { message_id: messageId, action },
      csrf,
    );
  } catch (error) {
    if (error instanceof ConversationNotFound) return false;
    throw error;
  }
  if (
    !validUndeliveredReply(v) ||
    (v as { message_id: string }).message_id !== messageId
  )
    throw new Error("invalid reply");
  return true;
}
export async function continueConversation(
  id: string,
  workspace: string,
  csrf: string,
  recovery?: { provider: string; model: string; thinking?: string },
): Promise<void> {
  if (!ws.test(workspace)) throw new Error("invalid workspace");
  // An ordinary wake has no body. A lost response is never replayed.
  const response = await mutationFetch(
    "conversation.continue",
    `${path(id)}/continue`,
    {
      method: "POST",
      credentials: "same-origin",
      cache: "no-store",
      headers: {
        "X-Agent-Host-CSRF": csrf,
        Origin: window.location.origin,
        ...(recovery ? { "Content-Type": "application/json" } : {}),
      },
      ...(recovery
        ? { body: JSON.stringify({ schedule_owner_choice: recovery }) }
        : {}),
    },
  );
  if (
    response.status === 409 ||
    response.status === 429 ||
    response.status === 507
  ) {
    const error = await readJSON(response);
    if (
      object(error) &&
      error.schema_version === 1 &&
      object(error.error) &&
      ((response.status === 409 &&
        [
          "writer_conflict",
          "read_only_history",
          "control_uncertain",
          "history_damaged",
        ].includes(String(error.error.code))) ||
        (response.status === 429 &&
          ["capacity_exceeded", "session_records_exhausted"].includes(
            String(error.error.code),
          )) ||
        (response.status === 507 &&
          ["quota_full", "storage_full"].includes(String(error.error.code))))
    )
      throw new ContinuationRefused(error.error.code as ContinueRefusal);
    throw new Error("invalid refusal");
  }
  if (response.status === 401) throw new Error("identity_lost");
  const v = await json(response);
  if (
    !object(v) ||
    v.schema_version !== 1 ||
    !session(v) ||
    (v.run_active !== undefined && typeof v.run_active !== "boolean") ||
    v.agent_id !== id ||
    v.workspace_id !== workspace ||
    // A wake is idempotent: an already running Pi is the answer.
    (v.state !== "starting" && v.state !== "idle" && v.state !== "running") ||
    v.prior_outcome !== "uncertain"
  )
    throw new Error("invalid continuation");
}

// The same bounded read used for successes also protects error parsing.
async function readJSON(response: Response): Promise<unknown> {
  if (
    response.headers.get("content-type")?.split(";")[0] !== "application/json"
  )
    throw new Error("unavailable");
  return readBody(response);
}
export async function abortTurn(
  id: string,
  commandId: string,
  csrf: string,
  target?: HeldStopTarget,
) {
  if (!uuid.test(commandId)) throw new Error("invalid command");
  const v = await request(
    `${path(id)}/abort`,
    undefined,
    { command_id: commandId, stop_target: target },
    csrf,
  );
  if (
    !object(v) ||
    v.schema_version !== 1 ||
    v.command_id !== commandId ||
    v.state !== "pending"
  )
    throw new Error("invalid abort");
}

export async function closeEmpty(id: string, csrf: string): Promise<void> {
  await readCloseResult(await sendCloseEmpty(id, csrf));
}
export function sendCloseEmpty(
  id: string,
  csrf: string,
  signal?: AbortSignal,
): Promise<Response> {
  return jsonWrite(
    "conversation.close_empty",
    `${path(id)}/close`,
    undefined,
    csrf,
    { signal },
  );
}
export async function readCloseResult(
  response: Response,
): Promise<{ event_cursor?: string }> {
  const v = await json(response);
  if (
    !object(v) ||
    v.schema_version !== 1 ||
    v.state !== "closed" ||
    (v.event_cursor !== undefined &&
      !(typeof v.event_cursor === "string" && cursor.test(v.event_cursor)))
  )
    throw new Error("invalid close result");
  return { event_cursor: v.event_cursor as string | undefined };
}

const wakeIdPattern = /^wk_[0-9a-f]{16}$/;
/** The person's Muuta aikaa… (move to `at`) or Peru herätys (cancel) on a
 * pending scheduled wake (agent-wake.schema.json#/$defs/personRequest). The
 * agent hears of a move at the wake and of a cancel with the person's next
 * message. Never retried: a lost reply is read back from the snapshot. */
export async function changeWake(
  id: string,
  wakeId: string,
  action: "move" | "cancel",
  csrf: string,
  at?: Date,
): Promise<void> {
  if (!wakeIdPattern.test(wakeId) || (action === "move") !== !!at)
    throw new Error("invalid wake change");
  const v = await request(
    `${path(id)}/wake`,
    undefined,
    at
      ? { action, wake_id: wakeId, at: at.toISOString() }
      : { action, wake_id: wakeId },
    csrf,
  );
  if (
    !object(v) ||
    v.schema_version !== 1 ||
    v.agent_id !== id ||
    !object(v.wake) ||
    v.wake.id !== wakeId
  )
    throw new Error("invalid wake change");
}
export async function stop(id: string, csrf: string) {
  const v = await request(`${path(id)}/stop`, undefined, undefined, csrf);
  if (!object(v) || v.schema_version !== 1 || v.state !== "termination_unknown")
    throw new Error("invalid stop");
}

/** Relay a typed `!` (or `!!`, exclude) command to the conversation's Pi.
 * held: Pi is not running; the command runs once the Pi this starts is ready. */
export async function runBash(
  id: string,
  command: string,
  excludeFromContext: boolean,
  commandId: string,
  csrf: string,
): Promise<"running" | "held"> {
  if (
    !command.trim() ||
    new TextEncoder().encode(command).length > 8192 ||
    !uuid.test(commandId)
  )
    throw new Error("invalid command");
  const v = await request(
    `${path(id)}/bash`,
    undefined,
    {
      command,
      command_id: commandId,
      exclude_from_context: excludeFromContext,
    },
    csrf,
  );
  if (
    !validBashReply(v) ||
    (v as { command_id: string }).command_id !== commandId ||
    (v as { state: string }).state === "accepted"
  )
    throw new Error("invalid bash");
  return (v as { state: "running" | "held" }).state;
}
/** Stop the conversation's `!` command; Pi's turn is not touched. */
export async function abortBash(id: string, commandId: string, csrf: string) {
  if (!uuid.test(commandId)) throw new Error("invalid command");
  const v = await request(
    `${path(id)}/abort_bash`,
    undefined,
    { command_id: commandId },
    csrf,
  );
  if (
    !validBashReply(v) ||
    (v as { command_id: string }).command_id !== commandId ||
    (v as { state: string }).state !== "accepted"
  )
    throw new Error("invalid abort");
}

export async function queueMessage(
  id: string,
  message: string,
  commandId: string,
  csrf: string,
  kind: "steer" | "follow_up",
  replyTo?: ReplyTo,
  replaces?: string[],
  assignmentRevision?: number,
) {
  if (
    !message ||
    new TextEncoder().encode(message).length > 65536 ||
    !uuid.test(commandId) ||
    (replaces !== undefined &&
      (replaces.length > 128 ||
        new Set(replaces).size !== replaces.length ||
        !replaces.every((r) => uuid.test(r))))
  )
    throw new Error("invalid message");
  const body = {
    message,
    command_id: commandId,
    ...(replyTo ? { reply_to: replyTo } : {}),
    ...(replaces?.length ? { replaces } : {}),
  };
  const v = await request(
    `${path(id)}/${kind}`,
    undefined,
    assignmentRevision === undefined
      ? body
      : { ...body, expected_assignment_revision: assignmentRevision },
    csrf,
    keepaliveBody(body) ? { keepalive: true } : undefined,
  );
  if (
    !object(v) ||
    v.schema_version !== 1 ||
    v.command_id !== commandId ||
    v.state !== "pending"
  )
    throw new Error("invalid queue send");
}
export type ReturnedReply = {
  entry_key: string;
  excerpt: string;
  question?: boolean;
};
export type ReturnedMessage = {
  message_id: string;
  text: string;
  reply_to?: ReturnedReply;
};
/** Takes Pi's queued messages back. A Stop also asks for the queued messages
 * Pi delivered that the model has not answered yet: the stopped turn never
 * will, so they go back to the person too. With stop the daemon also
 * interrupts the turn in the same request, so closing the tab cannot leave
 * half of it unsent. The daemon keeps the returned texts as undelivered
 * messages; returned names them so the page can show them once. */
export async function clearQueue(
  id: string,
  commandId: string,
  csrf: string,
  stop = false,
  target?: HeldStopTarget,
): Promise<{
  steering: string[];
  follow_up: string[];
  unanswered: string[];
  returned?: ReturnedMessage[];
  stop?: "pending" | "rejected";
}> {
  if (!uuid.test(commandId)) throw new Error("invalid command");
  const v = await request(
    `${path(id)}/clear_queue`,
    undefined,
    stop
      ? {
          command_id: commandId,
          unanswered: true,
          stop: true,
          stop_target: target,
        }
      : { command_id: commandId },
    csrf,
    stop ? { keepalive: true } : undefined,
  );
  if (
    !object(v) ||
    v.schema_version !== 1 ||
    v.command_id !== commandId ||
    v.state !== "accepted" ||
    !object(v.removed_queue)
  )
    throw new Error("invalid clear");
  const q = v.removed_queue;
  const unanswered = stop ? v.unanswered : [];
  const returned = v.returned;
  const stopped = v.stop;
  if (
    !Array.isArray(q.steering) ||
    !Array.isArray(q.follow_up) ||
    !Array.isArray(unanswered) ||
    q.steering.length + q.follow_up.length > 128 ||
    unanswered.length > 128 ||
    ![...q.steering, ...q.follow_up, ...unanswered].every(
      (t: unknown) =>
        typeof t === "string" && new TextEncoder().encode(t).length <= 65536,
    ) ||
    (stopped !== undefined &&
      stopped !== "pending" &&
      stopped !== "rejected") ||
    (returned !== undefined &&
      (!Array.isArray(returned) ||
        returned.length > 128 ||
        !returned.every((r: unknown) => {
          if (
            !object(r) ||
            typeof r.message_id !== "string" ||
            !uuid.test(r.message_id) ||
            typeof r.text !== "string" ||
            new TextEncoder().encode(r.text).length > 65536
          )
            return false;
          const reply = r.reply_to;
          return (
            reply === undefined ||
            (object(reply) &&
              typeof reply.entry_key === "string" &&
              reply.entry_key.length > 0 &&
              reply.entry_key.length <= 128 &&
              typeof reply.excerpt === "string" &&
              new TextEncoder().encode(reply.excerpt).length <= 2048 &&
              (reply.question === undefined ||
                typeof reply.question === "boolean"))
          );
        })))
  )
    throw new Error("invalid clear");
  return {
    steering: q.steering as string[],
    follow_up: q.follow_up as string[],
    unanswered: unanswered as string[],
    ...(returned ? { returned: returned as ReturnedMessage[] } : {}),
    ...(stopped ? { stop: stopped as "pending" | "rejected" } : {}),
  };
}

// Annotation writes are never retried automatically after a lost reply. The
// reply carries the new archive fact and its journal position (ADR 0023).
export function sendArchive(
  id: string,
  workspace: string,
  observation: string,
  archived: boolean,
  csrf: string,
  commandId: string,
  signal?: AbortSignal,
  restoreWakes = false,
  stopProcesses?: ArchiveProcessStop[],
  stopWorkers?: ArchiveWorkerStop[],
  skipWorkers = false,
  endSharing?: string[],
): Promise<Response> {
  if (!agent.test(id) || !ws.test(workspace) || !observation)
    throw new Error("invalid archive target");
  return jsonWrite(
    "conversation.archive",
    "/api/v1/workspaces",
    {
      action: "conversation_archive",
      agent_id: id,
      workspace_id: workspace,
      observation_token: observation,
      archived,
      // The button names the transition, so the prior state is its opposite;
      // a queued restore after an archive is checked against that archive.
      previous_archive: archived ? "active" : "archived",
      client_command_id: commandId,
      // The archive notice's undo brings back the scheduled wakes the
      // archive cancelled; a later restore does not.
      ...(restoreWakes ? { restore_wakes: true } : {}),
      // The exact process-tool instances the person agreed to stop. A
      // restore or an ordinary archive agrees to nothing.
      ...(archived && stopProcesses?.length
        ? { stop_processes: stopProcesses }
        : {}),
      ...(archived && stopWorkers?.length ? { stop_workers: stopWorkers } : {}),
      ...(archived && endSharing?.length ? { end_sharing: endSharing } : {}),
      ...(archived && skipWorkers ? { skip_workers: true } : {}),
    },
    csrf,
    { signal },
  );
}
const cursor = /^ev1:[0-9a-fA-F-]{36}:[0-9]+$/;
/** Nosta or Ei nyt (raise-to-your-turn): the person's daemon keeps the mark.
 * `reply` names the last reply Ei nyt is said to. */
export function sendTurnMark(
  id: string,
  mark: "raised" | "not_now",
  reply: string | undefined,
  csrf: string,
  signal?: AbortSignal,
): Promise<Response> {
  return jsonWrite(
    "conversation.turn",
    `${path(id)}/turn`,
    mark === "not_now" && reply ? { mark, reply_id: reply } : { mark },
    csrf,
    { signal },
  );
}
export async function readTurnMarkResult(
  response: Response,
  id: string,
  mark: "raised" | "not_now",
): Promise<{ turn_mark: TurnMark; event_cursor?: string }> {
  const value = await json(response);
  if (
    !validTurnMark.getSchema(turnMarkSchema.$id)(value) ||
    (value as { agent_id: string }).agent_id !== id ||
    (value as { turn_mark: TurnMark }).turn_mark.state !== mark
  )
    throw new Error("invalid turn mark result");
  return value as { turn_mark: TurnMark; event_cursor?: string };
}
export async function readArchiveResult(
  response: Response,
  id: string,
  archived: boolean,
  commandId: string,
): Promise<{
  archive: "active" | "archived";
  event_cursor?: string;
  stopped_processes?: ArchiveProcessInstance[];
  stopped_workers?: ArchiveWorkerInstance[];
  sharing_ended?: ArchiveParticipantInstance[];
  workers_skipped?: true;
}> {
  const value = await json(response);
  if (
    !object(value) ||
    !validArchiveReply(value) ||
    value.schema_version !== 1 ||
    value.agent_id !== id ||
    value.archive !== (archived ? "archived" : "active") ||
    (value.client_command_id !== undefined &&
      value.client_command_id !== commandId) ||
    (value.event_cursor !== undefined &&
      !(
        typeof value.event_cursor === "string" &&
        cursor.test(value.event_cursor)
      ))
  )
    throw new Error("invalid archive result");
  return {
    archive: value.archive as "active" | "archived",
    event_cursor: value.event_cursor as string | undefined,
    ...(value.stopped_processes !== undefined
      ? {
          stopped_processes:
            value.stopped_processes as ArchiveProcessInstance[],
        }
      : {}),
    ...(value.stopped_workers !== undefined
      ? {
          stopped_workers: readStoppedWorkers(value.stopped_workers) ?? [],
        }
      : {}),
    ...(value.sharing_ended !== undefined
      ? {
          sharing_ended: readSharingEnded(value.sharing_ended) ?? [],
        }
      : {}),
    ...(value.workers_skipped === true ? { workers_skipped: true } : {}),
  };
}
