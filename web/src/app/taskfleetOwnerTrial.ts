import eventSchema from "../../../contracts/v1/event.schema.json";
import contract from "../../../contracts/v1/taskfleet-owner-trial.schema.json";
import type { Permission } from "../components/PermissionQuestion";
import { LazyAjv } from "./lazyAjv";
import { jsonWrite } from "./mutations";
import { readJSON } from "./readJSON";

const base = "/api/v1/conversations/taskfleet-pi";
export const trialId = /^tfpi_[0-9a-f]{32}$/;
export type TrialStatus = {
  pi: "available" | "unavailable" | "chatgpt_sign_in_required";
  claude: "unavailable";
  codex: "unavailable";
  agy: "unavailable";
};
export type TrialView = {
  id: string;
  workspace_id: string;
  state:
    | "unavailable"
    | "ready"
    | "busy"
    | "stopping"
    | "ending"
    | "ended"
    | "invocation_dead"
    | "invocation_uncertain"
    | "supervisor_replacement_required"
    | "parked_resume_available";
  target?: string;
  retry_create?: boolean;
  can_end?: boolean;
  history: "unavailable" | "available" | "truncated" | "gap";
  messages: Array<{ key: string; role: "user" | "assistant"; text: string }>;
  approval?: { id: string; permission: Permission };
  operation?: TrialOperation;
  displaced_input?: TrialOperation;
  displaced_send?: TrialOperation;
  displaced_stop?: TrialOperation;
  displaced_recovery?: TrialOperation;
};
export type TrialOperationState =
  | "unknown"
  | "pending"
  | "acknowledged"
  | "written_unconfirmed"
  | "refused"
  | "settled"
  | "not_admitted"
  | "retired"
  | "uncertain"
  | "operator_required";
export type TrialVerb =
  | "send"
  | "reply"
  | "stop"
  | "end"
  | "resume"
  | "replace-supervisor";
export type TrialOperation = {
  id: string;
  verb: TrialVerb;
  state: TrialOperationState;
  admission?:
    | "not_admitted"
    | "pending"
    | "accepted"
    | "refused"
    | "uncertain"
    | "retired";
  settlement?:
    | "acknowledged"
    | "completed"
    | "failed"
    | "interrupted"
    | "rejected"
    | "settled"
    | "ended"
    | "sent_without_ack"
    | "withdrawn_before_dispatch"
    | "same_invocation_verified"
    | "parking_supervisor_verified"
    | "bound_session_verified";
};
// This view uses the event's preview, not the event journal's schema graph.
const schemas = new LazyAjv()
  .addSchema({
    $id: eventSchema.$id,
    $defs: { permissionPreview: eventSchema.$defs.permissionPreview },
  })
  .addSchema(contract);
const statusSchema = schemas.getSchema<{ harnesses: TrialStatus }>(
  contract.$id,
);
const viewSchema = schemas.getSchema<TrialView>(`${contract.$id}#/$defs/view`);
const opSchema = schemas.getSchema<{ state: TrialOperationState }>(
  `${contract.$id}#/$defs/operation`,
);

export async function trialStatus(signal: AbortSignal) {
  const res = await fetch(base, { signal, cache: "no-store" });
  const data = await readJSON(res, 4096);
  if (!res.ok || !statusSchema(data)) throw new Error("unavailable");
  return data.harnesses;
}

export async function trialView(
  id: string,
  workspace: string,
  signal: AbortSignal,
) {
  if (!trialId.test(id)) throw new Error("unavailable");
  const res = await fetch(`${base}/${id}/open`, { signal, cache: "no-store" });
  return readView(res, id, workspace);
}

export async function trialCreate(id: string, workspace: string, csrf: string) {
  const res = await jsonWrite(
    "conversation.create",
    base,
    { id, workspace_id: workspace },
    csrf,
  );
  return readView(res, id, workspace);
}

async function readView(res: Response, id: string, workspace: string) {
  const data = await readJSON(res, 4 << 20);
  if (
    !res.ok ||
    !viewSchema(data) ||
    data.id !== id ||
    data.workspace_id !== workspace
  )
    throw new Error("unavailable");
  return data;
}

export async function trialOperate(
  route: string,
  verb: TrialVerb | "reconcile",
  body: object,
  csrf: string,
): Promise<TrialOperationState> {
  if (!trialId.test(route)) throw new Error("unavailable");
  const command =
    verb === "send"
      ? "conversation.send"
      : verb === "reply"
        ? "conversation.question"
        : "conversation.stop";
  const res = await jsonWrite(command, `${base}/${route}/${verb}`, body, csrf);
  if ([400, 409].includes(res.status))
    return verb === "reconcile" ? "unknown" : "refused";
  const data = await readJSON(res, 4096);
  if (!res.ok || !opSchema(data)) throw new Error("unavailable");
  return data.state;
}
