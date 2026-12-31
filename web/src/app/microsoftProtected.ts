import schema from "../../../contracts/v1/microsoft-protected.schema.json";
import type { MicrosoftLimit } from "./integrations";
import { LazyAjv } from "./lazyAjv";
import { jsonWrite } from "./mutations";
import { boundedJSON } from "./speech";

// Protected Microsoft connections (ADR 0049). The person's secrets companion
// holds the login and enforces the choice; this page asks the gateway for
// both and shows only what it has confirmed.

/** What this release can enforce. An operation that is not here does not
 * exist for the agent, so the page never shows it as a disabled choice. */
export type MicrosoftSwitch =
  | "files_read"
  | "files_content"
  | "mail_read"
  | "mail_drafts"
  | "calendar_read";

export type MicrosoftConnection = {
  id: string;
  tenant_id?: string;
  address?: string;
  state: "ready" | "sign_in_required" | "blocked" | "application_changed";
  granted: MicrosoftSwitch[];
  allowed: MicrosoftSwitch[];
  /** Came with a release after the person's last choice; off until chosen. */
  new: MicrosoftSwitch[];
  generation?: string;
};

export type MicrosoftSignIn =
  | "connected"
  | "declined"
  | "expired"
  | "site_limit"
  | "application"
  | "account_mismatch"
  | "unavailable"
  | "failed";

export type MicrosoftView = {
  available: boolean;
  microsoft_max_level?: MicrosoftLimit;
  organisations: { tenant_id: string; label: string }[];
  connections: MicrosoftConnection[];
  sign_in?: MicrosoftSignIn;
};

type Change =
  | { op: "status" }
  | {
      op: "allow";
      body: {
        connection: string;
        generation: string;
        allowed: MicrosoftSwitch[];
      };
    }
  | { op: "disconnect"; body: { connection: string } };

const ajv = new LazyAjv({ strict: false, addFormats: true });
ajv.addSchema(schema);
const validView = ajv.compile<MicrosoftView>({
  $ref: `${schema.$id}#/$defs/view`,
});
const validLocation = ajv.compile<{ location: string }>({
  $ref: `${schema.$id}#/$defs/location`,
});

/** `status` is the HTTP status, 0 for a reply this page does not accept. A
 * 409 changed nothing: the page was looking at an older state. */
export class MicrosoftError extends Error {
  constructor(readonly status: number) {
    super("protected Microsoft unavailable");
  }
}

async function post(
  op: string,
  body: object | undefined,
  csrf: string,
  signal: AbortSignal,
) {
  const response = await jsonWrite(
    "integrations.microsoft_protected",
    `/api/v1/account/microsoft/${op}`,
    body,
    csrf,
    {
      // Closing a connection waits for the calls already on their way.
      signal: AbortSignal.any([signal, AbortSignal.timeout(30_000)]),
      redirect: "error",
    },
  );
  if (!response.ok) throw new MicrosoftError(response.status);
  return boundedJSON(response, 256 << 10);
}

export async function microsoftProtected(
  change: Change,
  csrf: string,
  signal: AbortSignal,
): Promise<MicrosoftView> {
  const value = await post(
    change.op,
    change.op === "status" ? undefined : change.body,
    csrf,
    signal,
  );
  if (!validView(value)) throw new MicrosoftError(0);
  return value;
}

/** Where this browser goes to sign in, on Microsoft's own host. */
export async function microsoftSignInLocation(
  tenant: string,
  csrf: string,
  signal: AbortSignal,
): Promise<string> {
  const value = await post("connect", { tenant_id: tenant }, csrf, signal);
  if (!validLocation(value)) throw new MicrosoftError(0);
  return value.location;
}

/** What is wrong with a connection, in the terms of what the person does
 * next. A withdrawn organisation and a replaced application are the same
 * state on the wire: the organisations list tells them apart. */
export type MicrosoftProblem =
  | "sign_in"
  | "withdrawn"
  | "application"
  | "unsaved"
  | "unreadable";

export function microsoftProblem(
  view: MicrosoftView,
  connection: MicrosoftConnection,
): MicrosoftProblem | undefined {
  switch (connection.state) {
    case "ready":
      return undefined;
    case "sign_in_required":
      return "sign_in";
    case "application_changed":
      return view.organisations.some(
        (o) => o.tenant_id === connection.tenant_id,
      )
        ? "application"
        : "withdrawn";
    case "blocked":
      return connection.generation ? "unsaved" : "unreadable";
  }
}
