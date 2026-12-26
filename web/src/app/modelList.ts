import common from "../../../contracts/v1/common.schema.json";
import schema from "../../../contracts/v1/pi-model-list.schema.json";
import { LazyAjv } from "./lazyAjv";
import { jsonWrite, type WriteOutcome, writeOutcome } from "./mutations";
import { readJSON } from "./readJSON";

/** The person's own model list (contracts/v1/pi-model-list.schema.json):
 * types and calls only; the page and picker belong to @quick-model-choice. */

export type ThinkingLevel =
  | "off"
  | "minimal"
  | "low"
  | "medium"
  | "high"
  | "xhigh"
  | "max";

export type ModelListUsedBy = {
  schedules: { id: string; name: string }[];
  workspaces: { id: string; name: string }[];
};

export type ModelListUpdate = {
  provider: string;
  model: string;
  name: string;
  thinking_levels?: ThinkingLevel[];
};

export type ModelListEntry = {
  provider: string;
  model: string;
  thinking: ThinkingLevel;
  used_by: ModelListUsedBy;
  update?: ModelListUpdate;
};

export type ModelListEntryWrite = {
  provider: string;
  model: string;
  thinking: ThinkingLevel;
};

export type ModelList = {
  schema_version: 1;
  chosen: boolean;
  revision: string;
  entries: ModelListEntry[];
  kept_old: string[];
  has_unrepresented_patterns: boolean;
};

export type ModelListAction =
  | { action: "keep_old"; provider: string; model: string }
  | { action: "forget_old"; provider: string; model: string };

export type ModelListOutcome =
  | { kind: "ok"; list: ModelList }
  | Exclude<WriteOutcome, { kind: "ok" }>;

const validate = new LazyAjv({ strict: false, addFormats: true })
  .addSchema(common)
  .compile<ModelList>(schema);
const url = "/api/v1/pi/model-list";
const maxReply = 4 * 1024 * 1024;

async function readList(response: Response): Promise<ModelList> {
  if (
    !response.ok ||
    response.headers.get("content-type")?.split(";")[0] !== "application/json"
  )
    throw new Error("model list unavailable");
  const value = await readJSON(response, maxReply);
  if (!validate(value)) throw new Error("invalid model list");
  return value;
}

export async function loadModelList(signal?: AbortSignal): Promise<ModelList> {
  return readList(
    await fetch(url, {
      credentials: "same-origin",
      cache: "no-store",
      signal,
    }),
  );
}

async function send(
  method: "PUT" | "POST",
  body: object,
  csrf: string,
  signal?: AbortSignal,
): Promise<ModelListOutcome> {
  let response: Response;
  try {
    response = await jsonWrite("pi.model_list", url, body, csrf, {
      method,
      signal,
    });
  } catch {
    return { kind: "uncertain" };
  }
  const outcome = await writeOutcome(response);
  if (outcome.kind !== "ok") return outcome;
  try {
    return { kind: "ok", list: await readList(outcome.response) };
  } catch {
    return { kind: "uncertain" };
  }
}

/** Replace the complete ordered list in Pi's own settings when the revision
 * still matches the list and levels it was built from. */
export function writeModelList(
  entries: readonly ModelListEntryWrite[],
  revision: string,
  csrf: string,
  signal?: AbortSignal,
): Promise<ModelListOutcome> {
  return send("PUT", { entries, revision }, csrf, signal);
}

/** Remember that the person kept the old version of this listed model. */
export function keepModelUpdate(
  provider: string,
  model: string,
  csrf: string,
  signal?: AbortSignal,
): Promise<ModelListOutcome> {
  return send("POST", { action: "keep_old", provider, model }, csrf, signal);
}

/** Undo a kept-old answer so the newer version is offered again. */
export function forgetModelUpdate(
  provider: string,
  model: string,
  csrf: string,
  signal?: AbortSignal,
): Promise<ModelListOutcome> {
  return send("POST", { action: "forget_old", provider, model }, csrf, signal);
}

export function applyModelListAction(
  action: ModelListAction,
  csrf: string,
  signal?: AbortSignal,
): Promise<ModelListOutcome> {
  return send("POST", action, csrf, signal);
}
