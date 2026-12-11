import schema from "../../../contracts/v1/microsoft-cli.schema.json";
import { LazyAjv } from "./lazyAjv";
import type { CompanionLevel } from "./microsoftCompanion";
import { jsonWrite } from "./mutations";
import { boundedJSON } from "./speech";

// The person's side of the trusted CLI (ADR 0042): a CLI prints a code, and
// the person claims it here to see the one operation it asks for, then
// confirms or denies exactly that. The confirmation runs the operation once
// for that CLI; nothing here names a person, transaction or token.

export type CliOperation =
  | "status"
  | "move"
  | "disconnect"
  | "web-search-status"
  | "web-search-key"
  | "web-search-disconnect";
export type CliClaim = {
  schema_version: 1;
  operation: CliOperation;
  connection?: string;
  level?: CompanionLevel;
  expires_in: number;
};
export type CliDecision = {
  schema_version: 1;
  outcome: "confirmed" | "denied" | "failed";
  reason?: string;
};

const ajv = new LazyAjv({ strict: false, addFormats: true });
ajv.addSchema(schema);
const validClaim = ajv.compile<CliClaim>({
  $ref: `${schema.$id}#/$defs/claimView`,
});
const validDecision = ajv.compile<CliDecision>({
  $ref: `${schema.$id}#/$defs/decisionView`,
});

/** 404: no such code for this session (wrong, expired or already used);
 * 429: too many wrong codes; anything else, status 0 included, is unknown. */
export class CliError extends Error {
  constructor(readonly status: number) {
    super("cli confirmation unavailable");
  }
}

const alphabet = "BCDFGHJKLMNPQRSTVWXZ23456789";

/** The code as the CLI prints it, from what the person typed: case,
 * spaces and the separator do not matter. undefined when it cannot be one. */
export function normalCliCode(typed: string): string | undefined {
  const s = typed.toUpperCase().replace(/[\s-]/g, "");
  if (s.length !== 8 || [...s].some((c) => !alphabet.includes(c)))
    return undefined;
  return `${s.slice(0, 4)}-${s.slice(4)}`;
}

async function send(
  csrf: string,
  body: Record<string, string>,
  signal: AbortSignal,
): Promise<unknown> {
  const response = await jsonWrite(
    "integrations.microsoft_cli",
    "/api/v1/account/microsoft/cli",
    body,
    csrf,
    {
      // A confirmation runs the operation; a disconnect waits for the
      // companion and the daemon.
      signal: AbortSignal.any([signal, AbortSignal.timeout(45_000)]),
      redirect: "error",
    },
  );
  if (!response.ok) throw new CliError(response.status);
  return boundedJSON(response, 16 << 10);
}

export async function claimCli(
  csrf: string,
  code: string,
  signal: AbortSignal,
): Promise<CliClaim> {
  const value = await send(csrf, { action: "claim", code }, signal);
  if (!validClaim(value)) throw new CliError(0);
  return value;
}

/** Confirms or denies exactly the claim that was shown. */
export async function decideCli(
  csrf: string,
  code: string,
  claim: CliClaim,
  action: "confirm" | "deny",
  signal: AbortSignal,
): Promise<CliDecision> {
  const body: Record<string, string> = { action, code };
  if (action === "confirm") {
    body.operation = claim.operation;
    if (claim.connection) body.connection = claim.connection;
    if (claim.level) body.level = claim.level;
  }
  const value = await send(csrf, body, signal);
  if (!validDecision(value)) throw new CliError(0);
  return value;
}
