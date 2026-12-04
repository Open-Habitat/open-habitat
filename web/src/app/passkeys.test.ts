import { afterEach, expect, it, vi } from "vitest";
import {
  assertPasskey,
  createPasskey,
  passkeyPost,
  readPasskeys,
  signInSource,
} from "./passkeys";
import { accountSession } from "./pi";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
afterEach(() => vi.unstubAllGlobals());
it("an unknown site source cannot fall back to GitHub", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(json({ schema_version: 1, source: "other" })),
  );
  await expect(signInSource()).rejects.toThrow();
});
it("local sessions pass the same strict identity and CSRF checks as GitHub", async () => {
  const session = {
    schema_version: 1,
    provider: "local",
    csrf: "a".repeat(43),
    web_identity_id: "wid_abcdefgh",
    profile: { name: "Example", email: "", avatar_url: "" },
  };
  const fetcher = vi.fn().mockResolvedValue(json(session));
  vi.stubGlobal("fetch", fetcher);
  await expect(accountSession()).resolves.toMatchObject({
    provider: "local",
    webIdentityId: "wid_abcdefgh",
  });
  fetcher.mockResolvedValue(json({ ...session, csrf: "short" }));
  await expect(accountSession()).rejects.toThrow();
});
it("rejects malformed or oversized key lists and never surfaces response prose", async () => {
  const fetcher = vi.fn().mockResolvedValue(
    json({
      schema_version: 1,
      passkeys: [],
      session_method: "github",
      change: "allowed",
    }),
  );
  vi.stubGlobal("fetch", fetcher);
  await expect(readPasskeys()).rejects.toThrow("unavailable");
  fetcher.mockResolvedValue(json({ value: "x".repeat(140 * 1024) }));
  await expect(readPasskeys()).rejects.toThrow();
  fetcher.mockResolvedValue(
    json(
      { error: { code: "last_passkey", message: "private response detail" } },
      409,
    ),
  );
  await expect(
    passkeyPost("/auth/passkeys/revoke", { id: "a" }),
  ).rejects.toMatchObject({ code: "last_passkey", message: "last_passkey" });
});
it("creation serializes only the protocol fields, without unsolicited extensions", async () => {
  const credential = {
    id: "a",
    rawId: "a",
    type: "public-key",
    authenticatorAttachment: "platform",
    clientExtensionResults: { unexpected: "not-on-wire" },
    response: {
      clientDataJSON: "data",
      attestationObject: "attestation",
      transports: ["internal"],
      publicKey: "not-on-wire",
      publicKeyAlgorithm: -7,
    },
  };
  const create = vi.fn().mockResolvedValue({ toJSON: () => credential });
  vi.stubGlobal("navigator", { credentials: { create } });
  vi.stubGlobal("PublicKeyCredential", {
    parseCreationOptionsFromJSON: (value: unknown) => value,
  });
  const result = await createPasskey({
    ceremony: "b",
    options: {} as PublicKeyCredentialCreationOptionsJSON,
  });
  expect(result).toEqual({
    ceremony: "b",
    credential: {
      id: "a",
      rawId: "a",
      type: "public-key",
      authenticatorAttachment: "platform",
      response: {
        clientDataJSON: "data",
        attestationObject: "attestation",
        transports: ["internal"],
      },
    },
  });
});
it("canceling a native assertion sends no finish and begin has no JSON body", async () => {
  const fetcher = vi.fn().mockResolvedValue(
    json({
      schema_version: 1,
      ceremony: "a".repeat(43),
      options: {
        challenge: "a".repeat(43),
        timeout: 300000,
        rpId: "example.test",
        userVerification: "required",
      },
    }),
  );
  vi.stubGlobal("fetch", fetcher);
  vi.stubGlobal("PublicKeyCredential", {
    parseRequestOptionsFromJSON: (value: unknown) => value,
  });
  vi.stubGlobal("navigator", {
    credentials: {
      get: vi.fn().mockRejectedValue(new DOMException("", "NotAllowedError")),
    },
  });
  await expect(assertPasskey("verify", "session-csrf")).rejects.toMatchObject({
    name: "NotAllowedError",
  });
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(fetcher.mock.calls[0]).toEqual([
    "/auth/passkey/verify/begin",
    expect.objectContaining({
      body: undefined,
      credentials: "same-origin",
      headers: expect.objectContaining({ "X-Agent-Host-CSRF": "session-csrf" }),
    }),
  ]);
});
