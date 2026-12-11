import { describe, expect, it } from "vitest";
import { protectedRows } from "../components/MicrosoftProtected";
import type { Account, IntegrationChange } from "./integrations";
import { Refused } from "./integrations";
import {
  type CompanionView,
  finishMove,
  type microsoftCompanion,
  removeHeld,
} from "./microsoftCompanion";

const tenant = "00000000-0000-4000-8000-0000000000aa";
const name = `aino@example.test~${tenant}`;
const account = (address: string, tenantID?: string): Account => ({
  provider: "microsoft",
  address,
  services: [],
  checked_at: "2026-01-01T00:00:00Z",
  level: "full",
  ...(tenantID ? { tenant_id: tenantID } : {}),
});
const view = (
  connections: CompanionView["connections"] = [],
): CompanionView => ({ schema_version: 1, connections });

function fakes(script: {
  activate?: () => never | undefined;
  hold?: (action: string) => IntegrationChange;
  disconnect?: () => never | undefined;
}) {
  const calls: string[] = [];
  const companion = (async (_csrf, action) => {
    calls.push(
      action.op + ("connection" in action ? ` ${action.connection}` : ""),
    );
    if (action.op === "activate") script.activate?.();
    if (action.op === "disconnect") script.disconnect?.();
    return view();
  }) as typeof microsoftCompanion;
  const hold = async (
    _csrf: string,
    action: "hold" | "unhold",
    address: string,
    tenantID: string,
  ) => {
    calls.push(`${action} ${address} ${tenantID}`);
    return (
      script.hold?.(action) ?? { schema_version: 1 as const, skill: "current" }
    );
  };
  return { calls, use: { companion, hold } };
}

describe("protected rows", () => {
  it("labels every legacy connection and shows each held one once", () => {
    const rows = protectedRows(
      [
        account("aino@example.test", tenant),
        account("old@example.test"),
        account("eero@example.test", tenant),
      ],
      [
        `eero@example.test~${tenant}`,
        `ilona@example.test~${tenant}`,
        `gone@example.test~${tenant}`,
      ],
      view([
        { name: `eero@example.test~${tenant}`, level: "full", state: "ready" },
        { name: `ilona@example.test~${tenant}`, level: "full", state: "ready" },
        { name: `new@example.test~${tenant}`, level: "read", state: "ready" },
      ]),
    );
    expect(rows.map((r) => [r.kind, r.name, "wired" in r && r.wired])).toEqual([
      // Held entries beside a legacy store that is still there: unfinished.
      ["held", `eero@example.test~${tenant}`, false],
      ["held", `ilona@example.test~${tenant}`, true],
      ["held", `new@example.test~${tenant}`, false],
      ["held", `gone@example.test~${tenant}`, true],
      ["legacy", `aino@example.test~${tenant}`, false],
    ]);
    // A connection without an organisation cannot be named in the
    // companion and is not offered.
    expect(rows.some((r) => r.name.startsWith("old@"))).toBe(false);
  });

  it("keeps a connection that needs a fresh sign-in with its level", () => {
    const rows = protectedRows(
      [],
      [name],
      view([{ name, level: "read", state: "signin_required" }]),
    );
    expect(rows).toEqual([
      {
        kind: "held",
        name,
        state: "signin_required",
        level: "read",
        wired: true,
      },
    ]);
  });

  it("does not guess about held entries while the companion is unread", () => {
    const rows = protectedRows(
      [account("aino@example.test", tenant)],
      [`gone@example.test~${tenant}`],
      undefined,
    );
    expect(rows.map((r) => r.kind)).toEqual(["legacy"]);
  });
});

describe("finishing a move", () => {
  it("starts the use socket before the daemon cuts over", async () => {
    const { calls, use } = fakes({
      hold: () => ({
        schema_version: 1,
        skill: "current",
        held: true,
        kept_directories: ["~/cloud/onedrive/aino@example.test"],
      }),
    });
    const out = await finishMove("c", name, new AbortController().signal, use);
    expect(out).toEqual({
      ok: true,
      kept: ["~/cloud/onedrive/aino@example.test"],
    });
    expect(calls).toEqual(["activate", `hold aino@example.test ${tenant}`]);
  });

  it("never cuts over when the use socket could not start", async () => {
    const { calls, use } = fakes({
      activate: () => {
        throw new Error("503");
      },
    });
    const out = await finishMove("c", name, new AbortController().signal, use);
    expect(out).toEqual({ ok: false, reason: "activate" });
    expect(calls).toEqual(["activate"]);
  });

  it("tells a refused cutover from an unknown one", async () => {
    const refused = fakes({
      hold: () => {
        throw new Refused(409, "not_held");
      },
    });
    expect(
      await finishMove("c", name, new AbortController().signal, refused.use),
    ).toEqual({ ok: false, reason: "notHeld" });
    const lost = fakes({
      hold: () => {
        throw new Error("uncertain");
      },
    });
    expect(
      await finishMove("c", name, new AbortController().signal, lost.use),
    ).toEqual({ ok: false, reason: "uncertain" });
  });
});

describe("removing a held connection", () => {
  it("disconnects in the companion before removing the entries", async () => {
    const { calls, use } = fakes({});
    await removeHeld("c", name, true, new AbortController().signal, use);
    expect(calls).toEqual([
      `disconnect ${name}`,
      `unhold aino@example.test ${tenant}`,
    ]);
  });

  it("keeps the entries when the companion did not disconnect", async () => {
    const { calls, use } = fakes({
      disconnect: () => {
        throw new Error("503");
      },
    });
    await expect(
      removeHeld("c", name, true, new AbortController().signal, use),
    ).rejects.toThrow();
    expect(calls).toEqual([`disconnect ${name}`]);
  });

  it("treats entries already gone as removed", async () => {
    const { use } = fakes({
      hold: () => {
        throw new Refused(409, "account_missing");
      },
    });
    await expect(
      removeHeld("c", name, false, new AbortController().signal, use),
    ).resolves.toBeUndefined();
  });
});
