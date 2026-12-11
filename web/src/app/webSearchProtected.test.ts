import { afterEach, describe, expect, it, vi } from "vitest";
import { ProtectedError, protectedSearch } from "./webSearchProtected";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

function stub(...replies: Response[]) {
  const sent: { url: string; body: string | undefined }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit) => {
      sent.push({ url, body: init.body as string | undefined });
      return replies.shift() ?? json(503, {});
    }),
  );
  return sent;
}

afterEach(() => vi.unstubAllGlobals());

describe("protected web search key", () => {
  it("sends the key only in a key write and reads back only a state", async () => {
    const sent = stub(
      json(200, { schema_version: 1, state: "ready" }),
      json(200, { schema_version: 1, state: "absent" }),
    );
    const signal = new AbortController().signal;
    const key = "BSAprotected0000000000000Pq34";
    expect((await protectedSearch("c", { op: "key", key }, signal)).state).toBe(
      "ready",
    );
    expect((await protectedSearch("c", { op: "status" }, signal)).state).toBe(
      "absent",
    );
    expect(sent[0]).toEqual({
      url: "/api/v1/account/web-search/protected/key",
      body: JSON.stringify({ key }),
    });
    expect(sent[1].url).toBe("/api/v1/account/web-search/protected/status");
    expect(sent[1].body).toBeUndefined();
  });

  it("refuses a reply that carries more than a state, and keeps the error code", async () => {
    stub(
      json(200, { schema_version: 1, state: "ready", key: "x" }),
      json(503, {
        schema_version: 1,
        error: {
          code: "native_unavailable",
          message: "x",
          retryable: true,
          correlation_id: "req_1",
        },
      }),
    );
    const signal = new AbortController().signal;
    await expect(
      protectedSearch("c", { op: "status" }, signal),
    ).rejects.toEqual(new ProtectedError("contract"));
    const e = await protectedSearch("c", { op: "disconnect" }, signal).catch(
      (x: unknown) => x,
    );
    expect(e).toBeInstanceOf(ProtectedError);
    expect((e as ProtectedError).code).toBe("native_unavailable");
  });
});
