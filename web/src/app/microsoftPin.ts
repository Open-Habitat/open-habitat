import schema from "../../../contracts/v1/microsoft-pin.schema.json";
import { Refused } from "./integrations";
import { LazyAjv } from "./lazyAjv";
import { readJSON } from "./readJSON";

const valid = new LazyAjv({ strict: false, addFormats: true }).compile(schema);
const path = "/api/v1/integrations/microsoft-pin";

export type PinIssue =
  | "uncertain"
  | "changed"
  | "connection"
  | "space"
  | "pending"
  | "retry"
  | "attention";
export type PinStatus = {
  phase:
    | "none"
    | "copying"
    | "published"
    | "waiting"
    | "stopping"
    | "retired"
    | "stopped"
    | "invalidated";
  destination?: string;
  folder?: string;
  transaction?: string;
  stop_mode?: StopMode;
  archive: boolean;
  uncertain: boolean;
  issue?: PinIssue;
  last_pass?: string;
  pending?: number;
  separate?: number;
};
type PinFolder = {
  choice: string;
  name: string;
  service: "onedrive" | "sharepoint";
};
export type PinPage = {
  folders: PinFolder[];
  selected?: PinFolder;
  limited: boolean;
};
export type PinOffer = {
  confirm?: string;
  destination: string;
  files: number;
  bytes: number;
  additional: number;
  room: number;
  children?: {
    choice: string;
    name: string;
    files: number;
    bytes: number;
    additional: number;
  }[];
};
export type StopMode = "keep" | "remove";

type PinWrite =
  | { action: "browse"; choice?: string }
  | { action: "quote" | "quote_child" | "confirm"; choice: string }
  | { action: "stop"; mode: StopMode; transaction: string }
  | { action: "archive"; transaction: string };
type Results = {
  status: PinStatus;
  browse: PinPage;
  quote: PinOffer;
  quote_child: PinOffer;
  confirm: undefined;
  stop: undefined;
  archive: string;
};

async function pinRequest<A extends keyof Results>(
  url: string,
  action: A,
  init: RequestInit,
) {
  const response = await fetch(url, {
    credentials: "same-origin",
    cache: "no-store",
    ...init,
  });
  if (!response.ok) {
    let code = "";
    try {
      const body = (await readJSON(response, 4096)) as {
        error?: { code?: unknown };
      };
      if (typeof body?.error?.code === "string") code = body.error.code;
    } catch {}
    throw new Refused(response.status, code);
  }
  const value = await readJSON(response, 1024 * 1024);
  if (!valid(value)) throw Error("invalid");
  const envelope = value as {
    schema_version?: number;
    action: string;
    result: Results[A];
  };
  if (envelope.schema_version !== 1 || envelope.action !== action)
    throw Error("invalid");
  return envelope.result;
}

export function readPin(account: string, signal: AbortSignal) {
  return pinRequest(`${path}?${new URLSearchParams({ account })}`, "status", {
    signal,
  });
}

export function writePin<T extends PinWrite>(
  account: string,
  csrf: string,
  signal: AbortSignal,
  request: T,
): Promise<Results[T["action"]]> {
  return pinRequest(path, request.action, {
    method: "POST",
    signal,
    headers: { "Content-Type": "application/json", "X-Agent-Host-CSRF": csrf },
    body: JSON.stringify({ account, ...request }),
  }) as Promise<Results[T["action"]]>;
}
