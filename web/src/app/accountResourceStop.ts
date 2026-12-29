import schema from "../../../contracts/v1/account-resource-stop.schema.json";
import { accountResourcesPath } from "./accountResources";
import { LazyAjv } from "./lazyAjv";
import { mutationFetch } from "./mutations";
import { readJSON } from "./readJSON";

export type ResourceStopResult =
  | { result: "pending" | "stopped" | "already_ended" | "refused" | "unknown" }
  | { result: "remaining"; programs: string[] };

type Reply = ResourceStopResult & {
  schema_version: 1;
  operation_id: string;
};

const valid = new LazyAjv({ strict: false }).compile<Reply>(schema);
const path = `${accountResourcesPath}/stop`;

function wait(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve) => {
    if (signal.aborted) return resolve();
    const timer = setTimeout(finish, ms);
    function finish() {
      clearTimeout(timer);
      signal.removeEventListener("abort", finish);
      resolve();
    }
    signal.addEventListener("abort", finish, { once: true });
  });
}

/** A press makes exactly one write. Every recovery request only reads that
 * operation, including when a 200 reply or its body was lost. */
export async function stopAccountResource({
  target,
  csrf,
  signal,
  onLogin,
  onRoleLost,
}: {
  target: string;
  csrf: string;
  signal: AbortSignal;
  onLogin?: () => void;
  onRoleLost?: () => void;
}): Promise<ResourceStopResult> {
  const operation_id = crypto.randomUUID();
  const read = async (send: boolean) => {
    try {
      const init: RequestInit = {
        credentials: "same-origin",
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.any([signal, AbortSignal.timeout(4500)]),
      };
      const response = send
        ? await mutationFetch("account.resource_stop", path, {
            ...init,
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-Agent-Host-CSRF": csrf,
            },
            body: JSON.stringify({ target, operation_id }),
          })
        : await fetch(`${path}?operation_id=${operation_id}`, init);
      if (response.status === 401 && !signal.aborted) onLogin?.();
      if (response.status === 403 && onRoleLost) {
        const refusal = (await readJSON(response, 4096).catch(
          () => undefined,
        )) as { error?: { code?: string } } | undefined;
        if (!signal.aborted && refusal?.error?.code === "admin_required")
          onRoleLost();
      }
      if (response.status === 401 || response.status === 403)
        return {
          result: send ? ("refused" as const) : ("unknown" as const),
          closed: true,
        };
      if (send && response.status === 400)
        return { result: "refused" as const, closed: true };
      if (response.status === 429) {
        const delay = Number(response.headers.get("Retry-After"));
        return {
          result: send ? ("refused" as const) : ("unknown" as const),
          closed: send,
          delay: Number.isFinite(delay)
            ? Math.min(15000, Math.max(1000, delay * 1000))
            : 2000,
        };
      }
      if (response.status !== 200) return { result: "unknown" as const };
      const data = await readJSON(response, 4096);
      if (await valid(data)) {
        const reply = data as Reply;
        if (reply.operation_id === operation_id)
          return reply.result === "remaining"
            ? { result: reply.result, programs: reply.programs, known: true }
            : { result: reply.result, known: true };
      }
    } catch {
      /* The other side may already have the request. */
    }
    return { result: "unknown" as const };
  };
  if (signal.aborted) return { result: "unknown" };
  const deadline = performance.now() + 16000;
  let reply = await read(true);
  let unknownReads = 0;
  while (!signal.aborted) {
    if (reply.result !== "pending" && reply.result !== "unknown") return reply;
    if (reply.closed || performance.now() >= deadline) break;
    await wait(reply.delay ?? 1300, signal);
    if (signal.aborted) break;
    reply = await read(false);
    unknownReads =
      reply.known && reply.result === "unknown" ? unknownReads + 1 : 0;
    if (unknownReads >= 2) break;
  }
  return { result: "unknown" };
}
