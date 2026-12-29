import schema from "../../../contracts/v1/site-rules.schema.json";
import { signInDeclined } from "./adminConfirmation";
import { LazyAjv } from "./lazyAjv";
import { type DeclinedWrite, jsonWrite, writeOutcome } from "./mutations";
import { readJSON } from "./readJSON";
import { errorCode } from "./speech";

export type RuleId =
  | "scheduled_runs"
  | "editor.extensions"
  | "editor"
  | "server_browser"
  | "read_page"
  | "own_machines"
  | "server_history"
  | "public_links"
  | "file_offers.max_bytes"
  | "ai.providers"
  | "ai.own_keys"
  | "mail_accounts"
  | "microsoft.max_level"
  | "google.max_level"
  | "dropbox.max_level"
  | "shared_conversations"
  | "experiments";
/** A list is in the host's own order; an empty one allows none. */
export type RuleValue =
  | number
  | boolean
  | "gallery"
  | "builtin"
  | "nosave"
  | "all"
  | MicrosoftLevel
  | CloudLevel
  | "talk"
  | string[];
export const microsoftLevels = [
  "full",
  "nosend",
  "drafts",
  "read",
  "off",
] as const;
export type MicrosoftLevel = (typeof microsoftLevels)[number];
export const googleLevels = ["full", "read", "off"] as const;
export const dropboxLevels = ["full", "read", "app_folder", "off"] as const;
export type CloudLevel = (typeof dropboxLevels)[number];
export type RuleRoute = {
  id: string;
  payment: "subscription" | "subscription_key" | "api_key";
};
export const sameRuleValue = (a: RuleValue, b: RuleValue) =>
  JSON.stringify(a) === JSON.stringify(b);
export type RuleRow = {
  for: "everyone";
  id: RuleId;
  value: RuleValue;
  source: "declared" | "browser" | "default";
  locked: boolean;
  available: boolean;
  allowed:
    | { min: number; max: number }
    | { choices: RuleValue[] }
    | { routes: RuleRoute[] }
    | { members: string[] };
  enforcement: "habitat_only";
  by?: string;
  at?: string;
};
export type RuleList = { schema_version: 1; revision: string; rows: RuleRow[] };
export type RuleChange = {
  revision: string;
  for: "everyone";
  id: RuleId;
  value?: RuleValue;
};
export type RulePreview = {
  schema_version: 1;
  revision: string;
  id: RuleId;
  value: RuleValue;
  narrowing: boolean;
  affected: number | null;
};

const path = "/api/v1/server/site-rules";
const ajv = new LazyAjv({ strict: false, addFormats: true });
const validList = ajv.compile<RuleList>(schema);
const validPreview = new LazyAjv({ strict: false }).compile<RulePreview>({
  ...schema,
  $ref: `${schema.$id}#/$defs/preview`,
});

/** The host holds an earlier release's rules until host apply publishes this
 * release's; reloading does not help. */
export class RulesApplyRequired extends Error {}
export const rulesApplyCommand =
  "sudo open-habitat host apply --site /etc/open-habitat/site.json --dry-run --json";

async function list(response: Response): Promise<RuleList> {
  if (!response.ok) {
    if ((await errorCode(response)) === "site_rules_apply_required")
      throw new RulesApplyRequired();
    throw new Error("site rules unavailable");
  }
  const value = await readJSON(response, 32 << 10);
  if (
    !validList(value) ||
    new Set(value.rows.map((r) => r.id)).size !== value.rows.length
  )
    throw new Error("invalid site rules");
  return value;
}

export async function readRules(signal?: AbortSignal) {
  return list(
    await fetch(path, {
      credentials: "same-origin",
      cache: "no-store",
      signal,
    }),
  );
}

type RuleResult<T> =
  | { kind: "ok"; data: T }
  | { kind: "conflict" | "unavailable" }
  /** The change would strand the site's own AI key or onboarding offer. */
  | { kind: "strandsKey" | "strandsOffer" };

async function refusedRule(
  response: Response,
): Promise<{ kind: "conflict" | "strandsKey" | "strandsOffer" }> {
  const outcome = await writeOutcome(response);
  const code = outcome.kind === "refused" ? outcome.code : "";
  return {
    kind:
      code === "site_rule_strands_site_key"
        ? "strandsKey"
        : code === "site_rule_strands_onboarding"
          ? "strandsOffer"
          : "conflict",
  };
}

export async function previewRule(
  change: RuleChange,
  csrf: string,
  signal?: AbortSignal,
): Promise<RuleResult<RulePreview>> {
  try {
    const response = await jsonWrite(
      "server.site_rule",
      `${path}/preview`,
      change,
      csrf,
      { signal },
    );
    if (response.status === 409) return await refusedRule(response);
    if (!response.ok) return { kind: "unavailable" };
    const preview = await readJSON(response, 1024);
    if (
      !validPreview(preview) ||
      preview.id !== change.id ||
      preview.revision !== change.revision ||
      (change.value !== undefined &&
        !sameRuleValue(preview.value, change.value))
    )
      return { kind: "unavailable" };
    return { kind: "ok", data: preview };
  } catch {
    return { kind: "unavailable" };
  }
}

export async function saveRule(
  change: RuleChange,
  csrf: string,
): Promise<RuleResult<RuleList> | DeclinedWrite> {
  try {
    const response = await jsonWrite("server.site_rule", path, change, csrf, {
      method: change.value === undefined ? "DELETE" : "PUT",
    });
    if (signInDeclined(response)) return { kind: "declined" };
    if (response.status === 409) return await refusedRule(response);
    return { kind: "ok", data: await list(response) };
  } catch {
    return { kind: "unavailable" };
  }
}
