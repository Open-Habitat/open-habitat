import schema from "../../../contracts/v1/site-text.schema.json";
import { signInDeclined } from "./adminConfirmation";
import { LazyAjv } from "./lazyAjv";
import { type DeclinedWrite, jsonWrite } from "./mutations";
import { readJSON } from "./readJSON";

export type SiteTextView = {
  schema_version: 1;
  web_identity_id: string;
  revision: string;
  text: string;
  acknowledged_at?: string;
};

const valid = new LazyAjv({
  strict: false,
  addFormats: true,
}).compile<SiteTextView>({
  ...schema,
  $ref: `${schema.$id}#/$defs/view`,
  oneOf: undefined,
});
const personPath = "/api/v1/site/text";
const adminPath = "/api/v1/server/site-text";
export const maxSiteTextBytes = 600;

async function viewOf(
  response: Response,
  identity: string,
): Promise<SiteTextView> {
  if (!response.ok) throw new Error("site text unavailable");
  const value = await readJSON(response, 4096);
  if (!valid(value) || value.web_identity_id !== identity)
    throw new Error("site text unavailable");
  return value;
}

export async function readSiteText(
  identity: string,
  admin = false,
  signal?: AbortSignal,
) {
  return viewOf(
    await fetch(admin ? adminPath : personPath, {
      credentials: "same-origin",
      cache: "no-store",
      signal,
    }),
    identity,
  );
}

export type SiteTextResult =
  | DeclinedWrite
  | { kind: "saved"; view: SiteTextView }
  | { kind: "conflict" | "unavailable" };

export async function writeSiteText(
  view: SiteTextView,
  csrf: string,
  text?: string,
): Promise<SiteTextResult> {
  const ack = text === undefined;
  try {
    const response = await jsonWrite(
      ack ? "account.site_text_ack" : "server.site_text",
      ack ? personPath : adminPath,
      ack ? { revision: view.revision } : { revision: view.revision, text },
      csrf,
      { method: ack ? "POST" : "PUT" },
    );
    if (signInDeclined(response)) return { kind: "declined" };
    if (response.status === 409) return { kind: "conflict" };
    const next = await viewOf(response, view.web_identity_id);
    if (ack && !next.acknowledged_at) return { kind: "unavailable" };
    return { kind: "saved", view: next };
  } catch {
    return { kind: "unavailable" };
  }
}
