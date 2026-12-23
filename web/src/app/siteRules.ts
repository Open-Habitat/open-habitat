import schema from "../../../contracts/v1/site-rules.schema.json";
import { LazyAjv } from "./lazyAjv";
import { jsonWrite } from "./mutations";
import { readJSON } from "./readJSON";

export type RuleId =
  | "scheduled_runs"
  | "editor.extensions"
  | "public_links"
  | "file_offers.max_bytes";
export type RuleValue = number | "gallery" | "builtin";
export type RuleRow = {
  for: "everyone";
  id: RuleId;
  value: RuleValue;
  source: "declared" | "browser" | "default";
  locked: boolean;
  available: boolean;
  allowed: { min: number; max: number } | { choices: RuleValue[] };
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

async function list(response: Response): Promise<RuleList> {
  if (!response.ok) throw new Error("site rules unavailable");
  const value = await readJSON(response, 8192);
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
  | { kind: "conflict" | "unavailable" };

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
    if (response.status === 409) return { kind: "conflict" };
    if (!response.ok) return { kind: "unavailable" };
    const preview = await readJSON(response, 1024);
    if (
      !validPreview(preview) ||
      preview.id !== change.id ||
      preview.revision !== change.revision ||
      (change.value !== undefined && preview.value !== change.value)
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
): Promise<RuleResult<RuleList>> {
  try {
    const response = await jsonWrite("server.site_rule", path, change, csrf, {
      method: change.value === undefined ? "DELETE" : "PUT",
    });
    if (response.status === 409) return { kind: "conflict" };
    return { kind: "ok", data: await list(response) };
  } catch {
    return { kind: "unavailable" };
  }
}
