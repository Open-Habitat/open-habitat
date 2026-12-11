import schema from "../../../contracts/v1/microsoft-companion.schema.json";
import { holdMicrosoft, Refused } from "./integrations";
import { LazyAjv } from "./lazyAjv";
import { jsonWrite } from "./mutations";
import { boundedJSON } from "./speech";

// The person's Microsoft connections held in their secrets companion
// (ADR 0042), through the gateway's companion routes. The companion is the
// session's own; nothing here names a person, socket or token.

export type CompanionLevel = "full" | "nosend" | "drafts" | "read";
export type CompanionConnection = {
  name: string;
  level: CompanionLevel;
  /** signin_required: a token rotation may not have reached disk before
   * the server went down, so only a fresh sign-in uses it again. */
  state: "ready" | "unavailable" | "signin_required";
};
export type CompanionSignIn = {
  state: "starting" | "waiting" | "completing" | "done" | "failed" | "busy";
  connection?: string;
  level?: CompanionLevel;
  reason?:
    | "declined"
    | "expired"
    | "consent_required"
    | "account_mismatch"
    | "nothing_granted"
    | "application_missing"
    | "failed";
  user_code?: string;
  verification_uri?: string;
  expires_in?: number;
};
export type CompanionView = {
  schema_version: 1;
  connections: CompanionConnection[];
  sign_in?: CompanionSignIn;
};
export type CompanionOp =
  | { op: "status" | "cancel" | "activate" }
  | { op: "signin"; connection: string; level: CompanionLevel }
  | { op: "disconnect"; connection: string };

const ajv = new LazyAjv({ strict: false, addFormats: true });
ajv.addSchema(schema);
const validView = ajv.compile<CompanionView>({
  $ref: `${schema.$id}#/$defs/view`,
});

/** A refusal (409 microsoft_refused) changed nothing; any other failure,
 * status 0 included, is unknown. */
export class CompanionError extends Error {
  constructor(readonly status: number) {
    super("microsoft companion unavailable");
  }
}

export async function microsoftCompanion(
  csrf: string,
  action: CompanionOp,
  signal: AbortSignal,
): Promise<CompanionView> {
  const { op, ...body } = action;
  const response = await jsonWrite(
    "integrations.microsoft_companion",
    `/api/v1/account/microsoft/companion/${op}`,
    op === "signin" || op === "disconnect" ? body : undefined,
    csrf,
    {
      // The broker's start of the use socket may take most of a minute.
      signal: AbortSignal.any([
        signal,
        AbortSignal.timeout(op === "activate" ? 110_000 : 15_000),
      ]),
      redirect: "error",
    },
  );
  if (!response.ok) throw new CompanionError(response.status);
  const value = await boundedJSON(response, 64 << 10);
  if (!validView(value)) throw new CompanionError(0);
  return value;
}

/** A connection's name, as the daemon and the companion both name it. */
export const connectionName = (address: string, tenantID: string) =>
  `${address}~${tenantID.toLowerCase()}`;

export const nameParts = (name: string) => {
  const i = name.lastIndexOf("~");
  return { address: name.slice(0, i), tenantID: name.slice(i + 1) };
};

export type MoveOutcome =
  | { ok: true; kept: string[] }
  | { ok: false; reason: "activate" | "notHeld" | "uncertain" };

type MoveDeps = {
  companion: typeof microsoftCompanion;
  hold: typeof holdMicrosoft;
};
const deps: MoveDeps = { companion: microsoftCompanion, hold: holdMicrosoft };

/** The cutover after the companion holds the fresh sign-in: the broker
 * starts the use socket (activate), then the daemon points the connection's
 * entries at the companion and retires the legacy copies (hold). Neither is
 * retried here: a repeat from the tile continues where this stopped, and a
 * failure before hold leaves the legacy connection working. */
export async function finishMove(
  csrf: string,
  name: string,
  signal: AbortSignal,
  use: MoveDeps = deps,
): Promise<MoveOutcome> {
  try {
    await use.companion(csrf, { op: "activate" }, signal);
  } catch {
    return { ok: false, reason: "activate" };
  }
  const { address, tenantID } = nameParts(name);
  try {
    const change = await use.hold(csrf, "hold", address, tenantID);
    return { ok: true, kept: change.kept_directories ?? [] };
  } catch (e) {
    // A refusal changed nothing; anything else may have.
    return {
      ok: false,
      reason: e instanceof Refused ? "notHeld" : "uncertain",
    };
  }
}

/** Removes a held connection: the companion disconnects it, then the
 * daemon removes its entries. Entries already gone are no failure. */
export async function removeHeld(
  csrf: string,
  name: string,
  inCompanion: boolean,
  signal: AbortSignal,
  use: MoveDeps = deps,
): Promise<void> {
  if (inCompanion)
    await use.companion(csrf, { op: "disconnect", connection: name }, signal);
  const { address, tenantID } = nameParts(name);
  try {
    await use.hold(csrf, "unhold", address, tenantID);
  } catch (e) {
    if (!(e instanceof Refused && e.code === "account_missing")) throw e;
  }
}
