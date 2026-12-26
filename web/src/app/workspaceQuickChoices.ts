import schema from "../../../contracts/v1/workspace-quick-choices.schema.json";
import common from "../../../contracts/v1/common.schema.json";
import { LazyAjv } from "./lazyAjv";
import { jsonWrite } from "./mutations";

/** Day use of one workspace, computed by the daemon (UTC calendar days). */
export type WorkspaceUse = {
  days_used: number;
  last_used_days?: number;
};

/** GET /api/v1/account/workspace-quick-choices */
export type WorkspaceQuickChoices = {
  schema_version: 1;
  /** The saved ordered list, or null when none is saved. */
  list: string[] | null;
  /** Offers of a newly common workspace already answered. */
  answered: string[];
  /** Visible choices to show, in order, at most five. */
  quick: string[];
  /** Suggested workspace, or null when no workspace is visible. */
  default: string | null;
  /** One visible newly common workspace to offer, or null. */
  offer: string | null;
  usage: Readonly<Record<string, WorkspaceUse>>;
};

/** One PUT change. */
export type WorkspaceQuickChoicesChange =
  | { list: string[] | null }
  | { offer: { workspace_id: string; answer: "add" | "no" } };

const ajv = new LazyAjv({ strict: false, allErrors: false, addFormats: true });
ajv.addSchema(common);
const validate = ajv.compile<WorkspaceQuickChoices>({
  ...schema,
  $ref: `${schema.$id}#/$defs/result`,
});
export const url = "/api/v1/account/workspace-quick-choices";

async function readReply(response: Response): Promise<WorkspaceQuickChoices> {
  if (
    !response.ok ||
    response.headers.get("content-type")?.split(";")[0] !== "application/json"
  )
    throw new Error("quick choices unavailable");
  const text = await response.text();
  if (text.length > 262144) throw new Error("quick choices unavailable");
  const result: unknown = JSON.parse(text);
  if (!validate(result)) throw new Error("quick choices unavailable");
  return result;
}

/** Reads the daemon's current quick choices. */
export async function loadWorkspaceQuickChoices(
  signal?: AbortSignal,
): Promise<WorkspaceQuickChoices> {
  const response = await fetch(url, {
    credentials: "same-origin",
    cache: "no-store",
    signal,
  });
  return readReply(response);
}

/** Saves one change and returns the confirmed result. */
export async function writeWorkspaceQuickChoices(
  csrf: string,
  change: WorkspaceQuickChoicesChange,
  signal?: AbortSignal,
): Promise<WorkspaceQuickChoices> {
  const response = await jsonWrite(
    "account.workspace_quick_choices",
    url,
    change,
    csrf,
    { method: "PUT", signal },
  );
  return readReply(response);
}
