import common from "../../../contracts/v1/common.schema.json";
import login from "../../../contracts/v1/workspace-subscription-login.schema.json";
import subscriptions from "../../../contracts/v1/workspace-subscriptions.schema.json";
import { LazyAjv } from "./lazyAjv";
import { hostRequest } from "./mutations";

export type WorkspaceSignInChoice = {
  workspace_id: string;
  choice: "personal" | "assigned" | "choose";
  revision: number;
  subscription_id?: string;
};
export type WorkspaceSignIn = {
  id: string;
  label: string;
  status: "ready" | "reconnect_required" | "disconnected" | "exhausted";
  usage: "unknown";
};
export type WorkspaceSubscriptions = {
  schema_version: 1;
  recovery_only?: true;
  subscriptions: WorkspaceSignIn[];
  workspaces: WorkspaceSignInChoice[];
};
export type ConversationSubscription = {
  send_state: "ready" | "read_only" | "blocked";
  label?: string;
  assignment_revision?: number;
  reason?: string;
};
export type SubscriptionAttempt = {
  id: string;
  status:
    | "pending"
    | "code"
    | "connected"
    | "refused"
    | "expired"
    | "cancelled";
  user_code?: string;
  verification_uri?: string;
  reason?: string;
};

const ajv = new LazyAjv({ strict: false, addFormats: true });
for (const schema of [common, subscriptions, login]) ajv.addSchema(schema);
const validAttempt = ajv.getSchema(`${login.$id}#/$defs/result`);
const path = "/api/v1/account/workspace-subscriptions";
const csrfHeader = "X-Agent-Host-CSRF";

async function call(
  url: string,
  method: "POST" | "PUT" | "GET" | "DELETE",
  csrf: string,
  body?: unknown,
  signal?: AbortSignal,
) {
  const headers: Record<string, string> = {};
  if (method !== "GET") headers[csrfHeader] = csrf;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const response = await hostRequest(
    method === "PUT"
      ? "account.workspace_subscriptions"
      : "account.workspace_subscription_login",
    url,
    {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: "same-origin",
      cache: "no-store",
      signal,
    },
  );
  if (response.status === 401) throw new Error("identity_lost");
  if (!response.ok) {
    const reply = await response.json().catch(() => undefined);
    throw new Error(
      typeof reply?.error?.code === "string"
        ? reply.error.code
        : "subscription_enforcement_unavailable",
    );
  }
  return response;
}

export async function chooseWorkspaceSignIn(
  choice: WorkspaceSignInChoice,
  subscription: string | null,
  csrf: string,
) {
  await call(path, "PUT", csrf, {
    workspace_id: choice.workspace_id,
    expected_revision: choice.revision,
    subscription_id: subscription,
  });
}

export async function deviceAttempt(
  csrf: string,
  request:
    | { intent: "add"; label: string }
    | { intent: "reconnect"; subscription_id: string }
    | string,
  cancel = false,
  signal?: AbortSignal,
): Promise<SubscriptionAttempt> {
  const read = typeof request === "string";
  const response = await call(
    `${path}/login${read ? `/${encodeURIComponent(request)}` : ""}`,
    read ? (cancel ? "DELETE" : "GET") : "POST",
    csrf,
    read ? undefined : request,
    signal,
  );
  const reply: unknown = await response.json();
  if (!validAttempt?.(reply))
    throw new Error("subscription_enforcement_unavailable");
  return reply as SubscriptionAttempt;
}

export function choiceForWorkspace(
  state: WorkspaceSubscriptions | undefined,
  workspace: {
    workspace_id: string;
    place?: { parent: { workspace_id: string } };
  },
) {
  const id = workspace.place?.parent.workspace_id ?? workspace.workspace_id;
  return state?.workspaces.find((choice) => choice.workspace_id === id);
}
