import { afterEach, describe, expect, it, vi } from "vitest";
import {
  type CliClaim,
  CliError,
  claimCli,
  decideCli,
  normalCliCode,
} from "./microsoftCli";

const name = "aino@example.test~00000000-0000-4000-8000-0000000000aa";
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

function stub(...replies: Response[]) {
  const sent: { url: string; body: unknown; csrf: string | null }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit) => {
      sent.push({
        url,
        body: JSON.parse(String(init.body)),
        csrf: new Headers(init.headers).get("X-Agent-Host-CSRF"),
      });
      return replies.shift() ?? json(503, {});
    }),
  );
  return sent;
}

afterEach(() => vi.unstubAllGlobals());

describe("trusted CLI confirmation", () => {
  it("reads the code as typed", () => {
    expect(normalCliCode(" bcdf 2345 ")).toBe("BCDF-2345");
    expect(normalCliCode("BCDF-2345")).toBe("BCDF-2345");
    // Vowels, 0, 1 and wrong lengths are never part of a code.
    expect(normalCliCode("AEIO-2345")).toBeUndefined();
    expect(normalCliCode("BCDF-0123")).toBeUndefined();
    expect(normalCliCode("BCDF-234")).toBeUndefined();
  });

  it("confirms exactly the claim that was shown, and denies by code alone", async () => {
    const claim: CliClaim = {
      schema_version: 1,
      operation: "move",
      connection: name,
      level: "read",
      expires_in: 200,
    };
    const sent = stub(
      json(200, claim),
      json(200, { schema_version: 1, outcome: "confirmed" }),
      json(200, { schema_version: 1, outcome: "denied" }),
    );
    const signal = new AbortController().signal;
    const shown = await claimCli("csrf-a", "BCDF-2345", signal);
    expect(shown).toEqual(claim);
    await decideCli("csrf-a", "BCDF-2345", shown, "confirm", signal);
    await decideCli("csrf-a", "BCDF-2345", shown, "deny", signal);
    expect(sent.map((s) => s.body)).toEqual([
      { action: "claim", code: "BCDF-2345" },
      {
        action: "confirm",
        code: "BCDF-2345",
        operation: "move",
        connection: name,
        level: "read",
      },
      { action: "deny", code: "BCDF-2345" },
    ]);
    expect(
      sent.every(
        (s) => s.url === "/api/v1/account/microsoft/cli" && s.csrf === "csrf-a",
      ),
    ).toBe(true);
  });

  it("keeps refusals apart from unknown replies", async () => {
    stub(
      json(404, { error: { code: "not_found" } }),
      json(200, {
        schema_version: 1,
        operation: "move",
        expires_in: 1,
        token: "x",
      }),
    );
    const signal = new AbortController().signal;
    await expect(claimCli("c", "BCDF-2345", signal)).rejects.toEqual(
      new CliError(404),
    );
    const e = await claimCli("c", "BCDF-2345", signal).catch((x) => x);
    expect(e).toBeInstanceOf(CliError);
    expect((e as CliError).status).toBe(0);
  });
});
