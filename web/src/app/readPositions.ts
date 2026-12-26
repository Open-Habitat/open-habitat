import common from "../../../contracts/v1/common.schema.json";
import schema from "../../../contracts/v1/read-position.schema.json";
import { LazyAjv } from "./lazyAjv";
import { jsonWrite } from "./mutations";
import { readJSON } from "./readJSON";

/** The person's own daemon keeps what they have read (ADR 0054). This module
 * is the browser contract only: the reading and reset logic lives with the
 * conversation views. A missing record is nothing chosen. */
export const readPositionsPath = "/api/v1/account/read-positions";

/** One row read after a gap: its start and through entry keys. */
export type SeenRow = readonly [string, string];

export type ReadPosition = {
  /** Identifies the stored record's lifetime; a recreated record gets a new one. */
  generation?: string;
  /** Zero means there is no record yet. */
  rev: number;
  /** Increments only on an explicit Palauta lukemattomaksi. */
  put_back: number;
  checkpoint?: string;
  seen?: readonly SeenRow[];
  reply_seen?: string;
};

export type ReadPositionWrite = {
  base_rev: number;
  base_put_back: number;
  base_generation?: string;
  /** Only true for an explicit Palauta lukemattomaksi. */
  reset?: true;
  checkpoint?: string;
  seen?: readonly SeenRow[];
  reply_seen?: string;
};

export type ReadPositionResult = {
  schema_version: 1;
  conversation_id: string;
  applied: boolean;
  read_position: ReadPosition;
  event_cursor?: string;
};

export type ReadPositionEntry = {
  conversation_id: string;
  read_position: ReadPosition;
};

export type ReadPositionList = {
  schema_version: 1;
  positions: readonly ReadPositionEntry[];
};

export const emptyReadPosition: ReadPosition = { rev: 0, put_back: 0 };

const ajv = new LazyAjv({ strict: false, addFormats: true });
ajv.addSchema(common);
ajv.addSchema(schema);
const validResult = ajv.getSchema<ReadPositionResult>(
  `${schema.$id}#/$defs/result`,
);
const validList = ajv.getSchema<ReadPositionList>(`${schema.$id}#/$defs/list`);

export const readPositionPath = (conversationId: string) =>
  `${readPositionsPath}/${conversationId}`;

/** The bounded list of stored positions. A missing file is an empty list. */
export async function loadReadPositions(
  signal?: AbortSignal,
): Promise<ReadPositionList> {
  const response = await fetch(readPositionsPath, {
    credentials: "same-origin",
    cache: "no-store",
    signal,
  });
  if (!response.ok) throw new Error("read positions unavailable");
  // The daemon bounds its file at 1 MiB for 2,000 records; the response adds
  // the envelope and conversation ids around the same positions.
  const value = await readJSON(response, 2 << 20);
  if (!validList(value)) throw new Error("invalid read positions");
  return value;
}

/** One complete position write guarded by the counters it was based on. */
export async function writeReadPosition(
  conversationId: string,
  write: ReadPositionWrite,
  csrf: string,
  signal?: AbortSignal,
  keepalive = false,
): Promise<ReadPositionResult> {
  const response = await jsonWrite(
    "account.read_position",
    readPositionPath(conversationId),
    write,
    csrf,
    { method: "PUT", signal, ...(keepalive ? { keepalive: true } : {}) },
  );
  if (!response.ok) throw new Error("read position unavailable");
  const value = await readJSON(response, 64 * 1024);
  if (!validResult(value) || value.conversation_id !== conversationId)
    throw new Error("invalid read position");
  return value;
}
