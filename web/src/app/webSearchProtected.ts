import schema from "../../../contracts/v1/web-search-protected.schema.json";
import { LazyAjv } from "./lazyAjv";
import { jsonWrite } from "./mutations";
import { boundedJSON, errorCode } from "./speech";

// The person's Brave Search key in protected storage (ADR 0042,
// experimental). The key goes to the gateway once, in a write; nothing here
// or anywhere reads it back. The reply names only the companion's state.

export type ProtectedState = "absent" | "ready" | "unavailable";
export type ProtectedView = { schema_version: 1; state: ProtectedState };
export type ProtectedOp =
  | { op: "status" }
  | { op: "disconnect" }
  | { op: "key"; key: string };

const ajv = new LazyAjv({ strict: false, addFormats: true });
ajv.addSchema(schema);
const validView = ajv.compile<ProtectedView>({
  $ref: `${schema.$id}#/$defs/view`,
});

/** code: the contract's error code ("" when the reply had none). */
export class ProtectedError extends Error {
  constructor(readonly code: string) {
    super("protected storage unavailable");
  }
}

export async function protectedSearch(
  csrf: string,
  action: ProtectedOp,
  signal: AbortSignal,
): Promise<ProtectedView> {
  const response = await jsonWrite(
    "web_search.protected",
    `/api/v1/account/web-search/protected/${action.op}`,
    action.op === "key" ? { key: action.key } : undefined,
    csrf,
    {
      // A replacement stops the serving proxy before the new one starts.
      signal: AbortSignal.any([signal, AbortSignal.timeout(40_000)]),
      redirect: "error",
    },
  );
  if (!response.ok) throw new ProtectedError((await errorCode(response)) || "");
  const value = await boundedJSON(response, 4 << 10);
  if (!validView(value)) throw new ProtectedError("contract");
  return value;
}
