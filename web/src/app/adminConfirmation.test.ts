import { afterEach, describe, expect, it, vi } from "vitest";
import {
  awaitConfirmation,
  hostConfirmations,
  rememberForReturn,
  settleWaiting,
  signInDeclined,
  takeConfirmationReturn,
  waitingWrite,
} from "./adminConfirmation";
import { mutationFetch } from "./mutations";

const refusal = (purpose = "/api/v1/server/access/remove-person") =>
  new Response(
    JSON.stringify({
      schema_version: 1,
      error: {
        code: "reauthentication_required",
        message: "Request could not be completed",
        retryable: false,
        correlation_id: "req_00000000",
        details: { sign_in: "passkey", purpose },
      },
    }),
    { status: 403, headers: { "Content-Type": "application/json" } },
  );
const init = {
  method: "POST" as const,
  headers: { "X-Agent-Host-CSRF": "c" },
  body: JSON.stringify({ id: "43", login: "bob", when: "now" }),
};

afterEach(() => {
  vi.unstubAllGlobals();
  sessionStorage.clear();
  window.history.replaceState(null, "", "/");
});

describe("an administrator write the gateway holds for a sign-in", () => {
  it("is sent once more after the sign-in, and only once", async () => {
    const release = hostConfirmations();
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(refusal())
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetch);
    const sent = mutationFetch(
      "server.access",
      "/api/v1/server/access/remove-person",
      init,
    );
    await vi.waitFor(() => expect(waitingWrite()).toBeDefined());
    settleWaiting("confirmed");
    expect((await sent).status).toBe(204);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(fetch.mock.calls[1]).toEqual(fetch.mock.calls[0]);
    release();
  });

  it("does not mistake a second refusal after confirmation for Back", async () => {
    const release = hostConfirmations();
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(refusal())
      .mockResolvedValueOnce(refusal());
    vi.stubGlobal("fetch", fetch);
    try {
      const sent = mutationFetch(
        "server.access",
        "/api/v1/server/access/remove-person",
        init,
      );
      await vi.waitFor(() => expect(waitingWrite()).toBeDefined());
      settleWaiting("confirmed");
      expect(signInDeclined(await sent)).toBe(false);
      expect(fetch).toHaveBeenCalledTimes(2);
    } finally {
      release();
    }
  });

  it("marks the original refusal as declined when the person goes back", async () => {
    const release = hostConfirmations();
    const fetch = vi.fn().mockResolvedValueOnce(refusal());
    vi.stubGlobal("fetch", fetch);
    const sent = mutationFetch(
      "server.access",
      "/api/v1/server/access/remove-person",
      init,
    );
    await vi.waitFor(() => expect(waitingWrite()).toBeDefined());
    settleWaiting("declined");
    const response = await sent;
    expect(response.status).toBe(403);
    expect(signInDeclined(response)).toBe(true);
    expect(fetch).toHaveBeenCalledTimes(1);
    release();
  });

  it("is not held when nothing can show the sheet, or for another refusal", async () => {
    const fetch = vi.fn().mockResolvedValue(refusal());
    vi.stubGlobal("fetch", fetch);
    const noSheet = await mutationFetch(
      "server.access",
      "/api/v1/server/access/role",
      init,
    );
    expect(noSheet.status).toBe(403);
    expect(signInDeclined(noSheet)).toBe(false);
    const release = hostConfirmations();
    fetch.mockResolvedValueOnce(
      new Response(
        JSON.stringify({ schema_version: 1, error: { code: "csrf_denied" } }),
        { status: 403 },
      ),
    );
    expect(
      (await mutationFetch("server.access", "/api/v1/server/access/role", init))
        .status,
    ).toBe(403);
    expect(fetch).toHaveBeenCalledTimes(2);
    release();
  });

  it("never queues an Antigravity one-time code behind another sign-in", async () => {
    const release = hostConfirmations();
    const path = "/api/v1/conversations/antigravity/account";
    const fetch = vi.fn().mockResolvedValueOnce(refusal(path));
    vi.stubGlobal("fetch", fetch);
    let completed = false;
    const result = mutationFetch("antigravity.login", path, {
      ...init,
      method: "PUT",
      body: JSON.stringify({ code: "fixture/one-time-code" }),
    }).then((response) => {
      completed = true;
      return response;
    });
    try {
      await vi.waitFor(() => expect(completed || !!waitingWrite()).toBe(true));
      expect(waitingWrite()).toBeUndefined();
      expect((await result).status).toBe(403);
      expect(fetch).toHaveBeenCalledTimes(1);
    } finally {
      settleWaiting("declined");
      release();
    }
  });

  it("lets one write wait at a time", async () => {
    const release = hostConfirmations();
    const write = {
      signIn: "passkey" as const,
      purpose: "/api/v1/server/access/role",
      command: "server.access",
      url: "/api/v1/server/access/role",
      init,
    };
    const first = awaitConfirmation(write);
    expect(await awaitConfirmation(write)).toBe("unavailable");
    settleWaiting("confirmed");
    expect(await first).toBe("confirmed");
    release();
  });
});

describe("a GitHub confirmation's return", () => {
  const write = (purpose: string, body: string) => ({
    signIn: "github" as const,
    purpose,
    command: "server.access",
    url: purpose,
    init: { method: "POST", body },
  });

  it("offers the remembered write to the same person on the same page", () => {
    window.history.replaceState(null, "", "/settings/users");
    rememberForReturn(
      write("/api/v1/server/access/remove-person", init.body),
      "wid_alice",
    );
    window.history.replaceState(
      null,
      "",
      "/settings/users?confirmation=confirmed",
    );
    const back = takeConfirmationReturn("wid_alice");
    expect(back?.outcome).toBe("confirmed");
    expect(back?.write?.body).toBe(init.body);
    expect(window.location.search).toBe("");
    expect(takeConfirmationReturn("wid_alice")).toBeUndefined();
  });

  it("never stores a key, and forgets the write for another person", () => {
    window.history.replaceState(null, "", "/settings/ai-key");
    const secret = JSON.stringify({ key: "sk-synthetic" });
    rememberForReturn(
      write("/api/v1/server/onboarding/ai-key/set", secret),
      "wid_alice",
    );
    expect(JSON.stringify(sessionStorage)).not.toContain("sk-synthetic");
    window.history.replaceState(
      null,
      "",
      "/settings/ai-key?confirmation=confirmed",
    );
    const back = takeConfirmationReturn("wid_alice");
    expect(back?.write?.purpose).toBe("/api/v1/server/onboarding/ai-key/set");
    expect(back?.write?.body).toBeUndefined();

    rememberForReturn(
      write("/api/v1/server/access/role", init.body),
      "wid_alice",
    );
    window.history.replaceState(
      null,
      "",
      "/settings/ai-key?confirmation=confirmed",
    );
    expect(takeConfirmationReturn("wid_bob")?.write).toBeUndefined();
  });

  it.each(["test", "save"])(
    "does not remember a site key %s body",
    (action) => {
      const purpose = `/api/v1/server/site-api-keys/${action}`;
      window.history.replaceState(null, "", "/settings/server");
      const body = JSON.stringify({ draft: { secret: "SYNTHETIC-DEMO-KEY" } });
      rememberForReturn(write(purpose, body), "wid_alice");
      expect(JSON.stringify(sessionStorage)).not.toContain(
        "SYNTHETIC-DEMO-KEY",
      );
      window.history.replaceState(
        null,
        "",
        "/settings/server?confirmation=confirmed",
      );
      const back = takeConfirmationReturn("wid_alice");
      expect(back?.write?.purpose).toBe(purpose);
      expect(back?.write?.body).toBeUndefined();
    },
  );

  it("passes on only a GitHub login as the other account", () => {
    window.history.replaceState(
      null,
      "",
      "/settings/users?account=%3Cb%3Ex&confirmation=wrong_account",
    );
    expect(takeConfirmationReturn("wid_alice")).toEqual({
      outcome: "wrong_account",
      account: undefined,
      write: undefined,
    });
    window.history.replaceState(
      null,
      "",
      "/settings/users?account=bob-1&confirmation=wrong_account",
    );
    expect(takeConfirmationReturn("wid_alice")?.account).toBe("bob-1");
  });
});
