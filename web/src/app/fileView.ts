// Read-only views of files and folders by absolute or `~/` path. The daemon
// opens them under the person's Unix user; the browser bounds and validates
// the reply before showing it.

import common from "../../../contracts/v1/common.schema.json";
import schema from "../../../contracts/v1/file-view.schema.json";
import { LazyAjv } from "./lazyAjv";

const ajv = new LazyAjv({ strict: false, addFormats: true });
ajv.addSchema(common);
ajv.addSchema(schema);
const validView = ajv.compile({ $ref: `${schema.$id}#/$defs/viewResult` });
const validListing = ajv.compile({ $ref: `${schema.$id}#/$defs/listResult` });
const prefix = "/api/v1/files/";
const textLimit = 8 * 1024 * 1024;
const imageLimit = 32 * 1024 * 1024;

/** Why a file did not show: the person may not read it, it is not there,
 * it is too large, it is no text or image, or the read failed. */
export type FileViewProblem =
  | "not_readable"
  | "missing"
  | "too_large"
  | "unsupported"
  | "unavailable";

export class FileViewError extends Error {
  constructor(public problem: FileViewProblem) {
    super("file view unavailable");
  }
}

/** The path as the daemon accepts it: absolute or `~/`, written out. */
export function validViewPath(path: string): boolean {
  if (new TextEncoder().encode(path).byteLength > 4096) return false;
  const rest = path.startsWith("~/")
    ? path.slice(2)
    : path.startsWith("/")
      ? path.slice(1)
      : undefined;
  if (rest === undefined) return false;
  return rest.split("/").every(
    (part) =>
      part !== "" &&
      part !== "." &&
      part !== ".." &&
      ![...part].some((c) => {
        const n = c.codePointAt(0) ?? 0;
        return n < 32 || (n >= 127 && n <= 159);
      }),
  );
}

async function problemOf(response: Response): Promise<FileViewProblem> {
  // The daemon's code tells "not yours to read" from "not there"; the status
  // alone is enough for the rest.
  let code = "";
  try {
    const body = (await response.json()) as { error?: { code?: unknown } };
    if (typeof body?.error?.code === "string") code = body.error.code;
  } catch {
    /* A body that is no error document says nothing more. */
  }
  if (code === "file_not_readable") return "not_readable";
  if (code === "file_missing") return "missing";
  if (response.status === 413) return "too_large";
  if (response.status === 415) return "unsupported";
  return "unavailable";
}

async function bytes(response: Response, limit: number) {
  if (!response.body) throw new FileViewError("unavailable");
  const reader = response.body.getReader();
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) throw new FileViewError("too_large");
      chunks.push(new Uint8Array(value));
    }
  } finally {
    await reader.cancel();
    reader.releaseLock();
  }
  return chunks;
}

async function get(
  op: "view" | "image" | "list",
  path: string,
  signal?: AbortSignal,
) {
  if (!validViewPath(path)) throw new FileViewError("unavailable");
  let response: Response;
  try {
    response = await fetch(`${prefix}${op}?${new URLSearchParams({ path })}`, {
      credentials: "same-origin",
      cache: "no-store",
      signal,
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new FileViewError("unavailable");
  }
  if (!response.ok) throw new FileViewError(await problemOf(response));
  return response;
}

export interface FileView {
  path: string;
  content: string;
  size_bytes: number;
}

export interface FileViewListing {
  path: string;
  entries: string[];
  truncated: boolean;
}

async function json(response: Response, limit: number): Promise<unknown> {
  if (
    response.headers.get("content-type")?.split(";")[0] !== "application/json"
  )
    throw new FileViewError("unavailable");
  const chunks = await bytes(response, limit);
  try {
    return JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(
        await new Blob(chunks).arrayBuffer(),
      ),
    );
  } catch {
    throw new FileViewError("unavailable");
  }
}

export async function readFileView(
  path: string,
  signal?: AbortSignal,
): Promise<FileView> {
  const value = await json(await get("view", path, signal), textLimit);
  if (!validView(value) || (value as FileView).path !== path)
    throw new FileViewError("unavailable");
  return value as FileView;
}

export async function listFileView(
  path: string,
  signal?: AbortSignal,
): Promise<FileViewListing> {
  const value = await json(await get("list", path, signal), 1024 * 1024);
  if (!validListing(value) || (value as FileViewListing).path !== path)
    throw new FileViewError("unavailable");
  return value as FileViewListing;
}

export async function readFileViewImage(
  path: string,
  signal?: AbortSignal,
): Promise<Blob> {
  const response = await get("image", path, signal);
  const type = response.headers.get("content-type") ?? "";
  if (!/^image\/(png|jpeg|gif|webp|avif)$/.test(type))
    throw new FileViewError("unsupported");
  return new Blob(await bytes(response, imageLimit), { type });
}
