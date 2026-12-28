import { describe, expect, it, vi } from "vitest";
import {
  ContinuationRefused,
  canRecheckCreation,
  clearQueue,
  continueConversation,
  createTracked,
  currentRecap,
  questionTextFits,
  queueMessage,
  readRecap,
  renameConversation,
  send,
  turnUnderway,
} from "./conversations";

describe("current recap", () => {
  const recap = {
    recap: "Work complete",
    next: "Check tests",
    through: "two",
    generated_at: 1750000000000,
  };
  it("stays current while Pi rests, starts or stops", () => {
    for (const state of [
      "idle",
      "rejected",
      "stopped",
      "starting",
      "stopping",
      "start_failed",
    ])
      expect(currentRecap(recap, "two", turnUnderway(state, false))).toBe(
        recap,
      );
  });
  it("is hidden while a turn may run or once a later message exists", () => {
    for (const state of ["pending", "accepted", "uncertain"])
      expect(currentRecap(recap, "two", turnUnderway(state))).toBeNull();
    expect(currentRecap(recap, "two", turnUnderway("idle", true))).toBeNull();
    expect(currentRecap(recap, "three")).toBeNull();
  });
});

describe("native recap read", () => {
  it("accepts bounded native data and rejects unknown fields", async () => {
    const recap = {
      recap: "Work complete",
      next: "Check tests",
      through: "two",
      generated_at: 1750000000000,
    };
    const fetch = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          schema_version: 1,
          recap,
          latest_message: "two",
          latest_message_at: "2026-10-27T08:00:00.000Z",
        }),
        { headers: { "Content-Type": "application/json" } },
      ),
    );
    await expect(
      readRecap("pi:11111111-1111-4111-8111-111111111111"),
    ).resolves.toEqual({
      recap,
      latest_message: "two",
      latest_message_at: "2026-10-27T08:00:00.000Z",
    });
    fetch.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          schema_version: 1,
          recap: { ...recap, secret: "no" },
          latest_message: "two",
          latest_message_at: null,
        }),
        { headers: { "Content-Type": "application/json" } },
      ),
    );
    await expect(
      readRecap("pi:11111111-1111-4111-8111-111111111111"),
    ).rejects.toThrow("invalid recap");
    fetch.mockRestore();
  });
});

describe("native continuation refusals", () => {
  it.each([
    ["writer_conflict", 409],
    ["read_only_history", 409],
    ["control_uncertain", 409],
    ["capacity_exceeded", 429],
    ["session_records_exhausted", 429],
    ["history_damaged", 409],
    ["quota_full", 507],
    ["storage_full", 507],
  ] as const)(
    "preserves %s from the host instead of retrying",
    async (code, status) => {
      const fetch = vi.spyOn(globalThis, "fetch").mockResolvedValue(
        new Response(JSON.stringify({ schema_version: 1, error: { code } }), {
          status,
          headers: { "Content-Type": "application/json" },
        }),
      );
      try {
        try {
          await continueConversation(
            "pi:11111111-1111-4111-8111-111111111111",
            "ws_abcdefgh",
            "csrf",
          );
          throw new Error("continuation was accepted");
        } catch (error) {
          expect(error).toBeInstanceOf(ContinuationRefused);
          expect((error as ContinuationRefused).code).toBe(code);
        }
        expect(fetch).toHaveBeenCalledOnce();
      } finally {
        fetch.mockRestore();
      }
    },
  );
});

describe("Pi dialog request body", () => {
  it("rejects escaped text before a question attempt is recorded", () => {
    expect(questionTextFits("Jatka")).toBe(true);
    // Quotes double in JSON, so 40 KiB of text is larger than the daemon's
    // 66 KiB request cap even though it is shorter than the text-field cap.
    expect(questionTextFits('"'.repeat(40000))).toBe(false);
    expect(questionTextFits("x".repeat(59998))).toBe(true);
    expect(questionTextFits("x".repeat(59999))).toBe(false);
  });
});

describe("creation uncertainty", () => {
  it("allows read-only recheck only after the write settles, never for an outstanding send", async () => {
    const key = "nah:synthetic:uncertain:ws_abcdefgh";
    let reply!: (value: Response) => void;
    const fetch = vi.spyOn(globalThis, "fetch").mockImplementation(
      () =>
        new Promise((resolve) => {
          reply = resolve;
        }),
    );
    try {
      const creation = createTracked("ws_abcdefgh", "csrf", key, () => true);
      const failed = expect(creation).rejects.toThrow();
      expect(canRecheckCreation(key)).toBe(false);
      reply(new Response("{}", { status: 503 }));
      await failed;
      expect(canRecheckCreation(key)).toBe(true);
      sessionStorage.setItem(key, "outstanding-send-id");
      expect(canRecheckCreation(key)).toBe(false);
    } finally {
      sessionStorage.removeItem(key);
      fetch.mockRestore();
    }
  });

  it("keeps a second create in flight when an older write for the same workspace settles", async () => {
    const workspace = "ws_abcdefgh";
    const key = `nah:synthetic:uncertain:${workspace}`;
    const replies: ((value: Response) => void)[] = [];
    const fetch = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(
        () => new Promise((resolve) => replies.push(resolve)),
      );
    try {
      const first = createTracked(workspace, "csrf", key, () => true);
      const attempt = "22222222-2222-4222-8222-222222222222";
      const second = createTracked(
        workspace,
        "csrf",
        key,
        () => true,
        undefined,
        undefined,
        undefined,
        undefined,
        attempt,
      );
      expect(sessionStorage.getItem(key)).toBe(`create:${attempt}`);
      replies[0](
        new Response(
          JSON.stringify({
            schema_version: 1,
            agent_id: "pi:11111111-1111-4111-8111-111111111111",
            workspace_id: workspace,
            state: "starting",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );
      await first;
      expect(sessionStorage.getItem(key)).toBe(`create:${attempt}`);
      expect(canRecheckCreation(key)).toBe(false);
      const failed = expect(second).rejects.toThrow();
      replies[1](new Response("{}", { status: 503 }));
      await failed;
      expect(canRecheckCreation(key)).toBe(true);
    } finally {
      sessionStorage.removeItem(key);
      fetch.mockRestore();
    }
  });
});

it("accepts fixed rename failure codes without leaking native errors or retrying", async () => {
  const fetch = vi.spyOn(globalThis, "fetch");
  const rename = () =>
    renameConversation(
      "pi:11111111-1111-4111-8111-111111111111",
      "ws_fixture123",
      "Chosen title",
      "csrf",
    );
  const fail = (reason: string) =>
    new Response(
      JSON.stringify({ schema_version: 1, state: "failed", reason }),
      { headers: { "Content-Type": "application/json" } },
    );
  try {
    fetch.mockResolvedValueOnce(fail("name_write_failed"));
    await expect(rename()).rejects.toMatchObject({
      reason: "name_write_failed",
    });
    fetch.mockResolvedValueOnce(fail("native-private-detail"));
    await expect(rename()).rejects.toThrow("invalid name reply");
    expect(fetch).toHaveBeenCalledTimes(2);
  } finally {
    fetch.mockRestore();
  }
});

describe("ordinary sends outlive a closing tab where keepalive allows", () => {
  const id = "pi:11111111-1111-4111-8111-111111111111";
  const command = "22222222-2222-4222-8222-222222222222";

  it("keeps a send and a queued message alive while their body fits 64 KiB", async () => {
    const fetch = vi.spyOn(globalThis, "fetch").mockImplementation(
      async (_url, _init) =>
        new Response(
          JSON.stringify({
            schema_version: 1,
            command_id: command,
            state: "pending",
          }),
          { headers: { "Content-Type": "application/json" } },
        ),
    );
    try {
      await send(id, "short", command, "csrf");
      await queueMessage(id, "short", command, "csrf", "steer");
      expect(fetch).toHaveBeenCalledTimes(2);
      for (const [, init] of fetch.mock.calls)
        expect(init?.keepalive).toBe(true);

      fetch.mockClear();
      const small = "x".repeat(60 * 1024 - 256);
      const large = "x".repeat(60 * 1024);
      await send(id, small, command, "csrf");
      await send(id, large, command, "csrf");
      expect(fetch.mock.calls[0][1]?.keepalive).toBe(true);
      expect(fetch.mock.calls[1][1]?.keepalive).toBeUndefined();
    } finally {
      fetch.mockRestore();
    }
  });

  it("keeps the returned reply target through the clear reply and refuses a malformed one", async () => {
    const reply = {
      schema_version: 1,
      command_id: command,
      state: "accepted",
      removed_queue: { steering: ["Musta"], follow_up: [] },
      unanswered: [],
      returned: [
        {
          message_id: "33333333-3333-4333-8333-333333333333",
          text: "Musta",
          reply_to: {
            entry_key: "q1",
            excerpt: "Which colour?",
            question: true,
          },
        },
      ],
      stop: "pending",
    };
    const fetch = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify(reply), {
        headers: { "Content-Type": "application/json" },
      }),
    );
    try {
      const got = await clearQueue(id, command, "csrf", true);
      expect(got.returned?.[0]?.reply_to).toEqual({
        entry_key: "q1",
        excerpt: "Which colour?",
        question: true,
      });
      expect(fetch.mock.calls[0][1]?.keepalive).toBe(true);
    } finally {
      fetch.mockRestore();
    }
    const bad = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ...reply,
          returned: [
            { ...reply.returned[0], reply_to: { entry_key: "", excerpt: 3 } },
          ],
        }),
        { headers: { "Content-Type": "application/json" } },
      ),
    );
    try {
      await expect(clearQueue(id, command, "csrf", true)).rejects.toThrow(
        "invalid clear",
      );
    } finally {
      bad.mockRestore();
    }
  });
});
