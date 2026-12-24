import contract from "../../../contracts/v1/antigravity.schema.json";
import { LazyAjv } from "./lazyAjv";
import { jsonWrite } from "./mutations";
import { readJSON } from "./readJSON";

const base = "/api/v1/conversations/antigravity";
export const acpFeature = "antigravity-conversations";
export const acpRoute = /^agy:([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/;
export const acpHref = (workspace: string, id: string) =>
  `/workspaces/${workspace}?conversation=agy:${id}`;

export type ACPSession = {
  id: string;
  workspace_id: string;
  created_at: string;
};
export type ACPBlock = {
  key: number;
  kind: "user" | "assistant" | "thinking" | "tool";
  text?: string;
  title?: string;
  detail?: string;
  status?: "pending" | "in_progress" | "completed" | "failed";
};
export type ACPView = {
  instance: string;
  state:
    | "loading"
    | "idle"
    | "working"
    | "waiting"
    | "cancelling"
    | "configuring"
    | "interrupted"
    | "closed";
  problem?: string;
  turn?: string;
  blocks: ACPBlock[];
  settings: {
    id: string;
    category: "model" | "thought_level";
    current: string;
    options: { name: string; value: string }[];
  }[];
  permission?: { token: string; title: string; detail: string; allow: boolean };
  truncated: boolean;
  images: boolean;
  text_files: boolean;
};

const schemas = new LazyAjv({ addFormats: true }).addSchema(contract);
const opened = schemas.getSchema<{ session: ACPSession }>(
  `${contract.$id}#/$defs/opened`,
);
const list = schemas.getSchema<{ sessions: ACPSession[] }>(
  `${contract.$id}#/$defs/list`,
);
const accepted = schemas.getSchema(`${contract.$id}#/$defs/accepted`);
export const acpView = schemas.getSchema<ACPView>(
  `${contract.$id}#/$defs/view`,
);

export async function listACP(signal: AbortSignal) {
  const response = await fetch(base, { cache: "no-store", signal });
  const data = await readJSON(response, 128 * 1024);
  if (!response.ok || !list(data)) throw new Error("acp_unavailable");
  return data.sessions;
}

export async function openACP(workspace: string, csrf: string, id?: string) {
  const response = await jsonWrite(
    "conversation.create",
    id ? `${base}/${id}/open` : base,
    { workspace_id: workspace },
    csrf,
  );
  const data = await result(response);
  if (
    !opened(data) ||
    data.session.workspace_id !== workspace ||
    (id && data.session.id !== id)
  )
    throw new Error("uncertain");
  return data.session;
}

export async function controlACP(
  id: string,
  csrf: string,
  action: "prompt" | "permission" | "cancel" | "config",
  body: object,
) {
  const command =
    action === "prompt"
      ? "conversation.send"
      : action === "permission"
        ? "conversation.question"
        : action === "cancel"
          ? "conversation.abort"
          : "pi.default_model";
  const response = await jsonWrite(
    command,
    `${base}/${id}/${action}`,
    body,
    csrf,
  );
  const data = await result(response);
  if (!accepted(data)) throw new Error("uncertain");
}

export const watchACP = (id: string) =>
  new EventSource(`${base}/${id}/updates`);

async function result(response: Response) {
  const data = await readJSON(response, 4096);
  if (response.ok) return data;
  if (
    data &&
    typeof data === "object" &&
    "error" in data &&
    data.error &&
    typeof data.error === "object" &&
    "code" in data.error &&
    typeof data.error.code === "string" &&
    /^(acp_[a-z_]+|capability_off|invalid_request|resource_not_found)$/.test(
      data.error.code,
    )
  )
    throw new Error(data.error.code);
  throw new Error("uncertain");
}

export const acpProblemCode = (error: unknown) =>
  error instanceof Error &&
  /^(acp_[a-z_]+|capability_off|invalid_request|resource_not_found)$/.test(
    error.message,
  )
    ? error.message
    : "uncertain";
