import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  MutationLayer,
  mutationClasses,
  slowConfirmationMs,
  startProblemReason,
  WriteRefused,
  writeOutcome,
} from "./mutations";

// Jari 29.10.2026: a failed start said only start_failed / unproven.
describe("start problems in words", () => {
  it.each([
    "history_damaged",
    "quota_full",
    "storage_full",
    "writer_present",
    "read_only_history",
    "source_unavailable",
    "pi_start_failed",
    "capacity_exceeded",
    "unproven",
    "something_new",
    undefined,
  ])("says why for %s", (code) => {
    const reason = startProblemReason(code);
    expect(reason.length).toBeGreaterThan(20);
    expect(reason).not.toMatch(/[a-z]+_[a-z]+/);
  });
});

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

// ADR 0023: every write goes through the layer. A `fetch(` whose options name
// a method anywhere else is a write that skipped it (fetch defaults to GET).
describe("the mutation layer guard", () => {
  const root = join(__dirname, "..");
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const path = join(dir, name);
      if (statSync(path).isDirectory())
        return name === "test" || name === "contracts" ? [] : files(path);
      return /\.(ts|tsx)$/.test(name) &&
        !/\.(test|stories)\.tsx?$/.test(name) &&
        !path.endsWith(join("app", "mutations.ts"))
        ? [path]
        : [];
    });
  it("finds no write sent directly with fetch", () => {
    const offenders: string[] = [];
    for (const path of files(root)) {
      const text = readFileSync(path, "utf8");
      for (
        let at = text.indexOf("fetch(");
        at >= 0;
        at = text.indexOf("fetch(", at + 1)
      ) {
        if (/[A-Za-z]$/.test(text.slice(at - 1, at))) continue; // reconnectFetch, mutationFetch
        let depth = 0;
        let end = at + 5;
        for (; end < text.length; end++) {
          if (text[end] === "(") depth++;
          else if (text[end] === ")" && --depth === 0) break;
        }
        if (/\bmethod\b/.test(text.slice(at, end)))
          offenders.push(
            `${path.slice(root.length + 1)}:${text.slice(0, at).split("\n").length}`,
          );
      }
    }
    expect(offenders).toEqual([]);
  });
  it("keeps XMLHttpRequest uploads in the mutation layer", () => {
    expect(
      files(root).filter((path) =>
        /new\s+XMLHttpRequest\s*\(/.test(readFileSync(path, "utf8")),
      ),
    ).toEqual([]);
  });
  it("classifies every command", () => {
    for (const value of Object.values(mutationClasses))
      expect(["optimistic", "pending", "confirmed"]).toContain(value);
  });
});

describe("writeOutcome", () => {
  it("reads a typed 4xx as a definite refusal, not uncertainty", async () => {
    await expect(
      writeOutcome(
        json(429, {
          schema_version: 1,
          error: { code: "capacity_exceeded", message: "x" },
        }),
      ),
    ).resolves.toEqual({
      kind: "refused",
      status: 429,
      code: "capacity_exceeded",
    });
  });
  it("keeps transport loss, 5xx and partial writes uncertain", async () => {
    expect((await writeOutcome(undefined)).kind).toBe("uncertain");
    expect((await writeOutcome(json(503, {}))).kind).toBe("uncertain");
    expect(
      (
        await writeOutcome(
          json(409, {
            schema_version: 1,
            error: { code: "workspace_partial" },
          }),
        )
      ).kind,
    ).toBe("uncertain");
    expect((await writeOutcome(json(401, {}))).kind).toBe("login");
    // An unreadable 4xx is not proof that nothing was written.
    expect(
      (await writeOutcome(new Response("<html>", { status: 409 }))).kind,
    ).toBe("uncertain");
  });
});

describe("MutationLayer", () => {
  afterEach(() => vi.useRealTimers());
  const spec = (
    layer: MutationLayer,
    value: string,
    send: () => Promise<Response>,
  ) =>
    layer.run({
      command: "workspace.visibility",
      key: "workspace:ws_a:visibility",
      value,
      send,
      read: async (r) => (await r.json()) as unknown,
      refused: (reason) => `ei: ${reason}`,
    });
  it("shows the value until confirmed, then drops it", async () => {
    const layer = new MutationLayer();
    let answer!: (r: Response) => void;
    const done = spec(
      layer,
      "hidden",
      () =>
        new Promise((r) => {
          answer = r;
        }),
    );
    expect(layer.get("workspace:ws_a:visibility")?.value).toBe("hidden");
    answer(json(200, { ok: true }));
    await expect(done).resolves.toMatchObject({ outcome: "confirmed" });
    expect(layer.get("workspace:ws_a:visibility")).toBeUndefined();
  });
  it("says confirmation is slow after two seconds", async () => {
    vi.useFakeTimers();
    const layer = new MutationLayer();
    void spec(layer, "hidden", () => new Promise(() => {}));
    expect(layer.get("workspace:ws_a:visibility")?.phase).toBe("pending");
    vi.advanceTimersByTime(slowConfirmationMs);
    expect(layer.get("workspace:ws_a:visibility")?.phase).toBe("slow");
  });
  it("reads a large refusal body listing many processes", async () => {
    const details = {
      processes: Array.from({ length: 20 }, (_, i) => ({
        id: `proc_${String(i).padStart(4, "0")}`,
        name: `process ${i}`,
        command_preview: "x".repeat(600),
        process_token: `pt_${i}`,
        status: "running",
      })),
    };
    const response = json(409, {
      schema_version: 1,
      error: { code: "process_stop_required", message: "synthetic", details },
    });
    expect(
      JSON.stringify(await response.clone().json()).length,
    ).toBeGreaterThan(4096);
    await expect(writeOutcome(response)).resolves.toMatchObject({
      kind: "refused",
      code: "process_stop_required",
      details,
    });
  });
  it("keeps refusal details for callers that word a specific refusal", async () => {
    const layer = new MutationLayer();
    const details = {
      processes: [
        {
          id: "proc_a11a",
          name: "preview",
          command_preview: "npm run dev",
          process_token: "pt_1",
          status: "running",
        },
      ],
    };
    const seen: unknown[] = [];
    const done = await layer.run({
      command: "conversation.archive",
      key: "conversation:pi:example:archive",
      value: "archived",
      send: async () =>
        json(409, {
          schema_version: 1,
          error: {
            code: "process_stop_required",
            message: "synthetic",
            details,
          },
        }),
      read: async (r) => (await r.json()) as unknown,
      refused: (reason, code, got) => {
        seen.push(got);
        return `${code}: ${reason}`;
      },
    });
    expect(done).toMatchObject({
      outcome: "refused",
      code: "process_stop_required",
      details,
    });
    expect(seen).toEqual([details]);
  });
  it("reverts a refusal with its reason", async () => {
    const layer = new MutationLayer();
    const done = await spec(layer, "hidden", async () =>
      json(409, { schema_version: 1, error: { code: "writer_conflict" } }),
    );
    expect(done).toMatchObject({ outcome: "refused", code: "writer_conflict" });
    expect(layer.get("workspace:ws_a:visibility")).toBeUndefined();
    expect(layer.problem("workspace:ws_a:visibility")).toBeTruthy();
  });
  it("keeps a refused value separate from the pending overlay and the host", async () => {
    const layer = new MutationLayer();
    const key = "conversation:pi:example:name";
    const confirmed = vi.fn();
    const spec = {
      command: "conversation.name" as const,
      key,
      value: "Attempted name",
      send: async () => json(200, {}),
      read: async () => {
        throw new WriteRefused(200, "name_write_failed");
      },
      refused: (_reason: string, code: string) => code,
      confirmed,
    };
    await expect(layer.run(spec)).resolves.toMatchObject({
      outcome: "refused",
      code: "name_write_failed",
    });
    expect(layer.get(key)).toBeUndefined();
    expect(layer.rejected(key)).toEqual({
      value: "Attempted name",
      text: "name_write_failed",
    });
    expect(confirmed).not.toHaveBeenCalled();
    layer.dismiss(key);
    expect(layer.rejected(key)).toBeUndefined();
  });
  it("keeps an uncertain command presented until a later read decides", async () => {
    const layer = new MutationLayer();
    const before = layer.mark();
    const done = await spec(layer, "hidden", async () => {
      throw new TypeError("network");
    });
    expect(done.outcome).toBe("uncertain");
    expect(layer.get("workspace:ws_a:visibility")?.phase).toBe("uncertain");
    // A read that started before the loss is not its receipt.
    layer.reconcile(before, () => "reverted");
    expect(layer.get("workspace:ws_a:visibility")?.phase).toBe("uncertain");
    layer.reconcile(layer.mark(), () => "reverted");
    expect(layer.get("workspace:ws_a:visibility")).toBeUndefined();
    expect(layer.problem("workspace:ws_a:visibility")).toBeTruthy();
  });
  it("queues a second command on the same target and shows the latest", async () => {
    const layer = new MutationLayer();
    const sent: string[] = [];
    let answer!: (r: Response) => void;
    const first = spec(layer, "hidden", () => {
      sent.push("hidden");
      return new Promise((r) => {
        answer = r;
      });
    });
    const second = spec(layer, "visible", async () => {
      sent.push("visible");
      return json(200, {});
    });
    expect(layer.get("workspace:ws_a:visibility")?.value).toBe("visible");
    expect(sent).toEqual(["hidden"]);
    answer(json(200, {}));
    await expect(first).resolves.toEqual({ outcome: "superseded" });
    await expect(second).resolves.toMatchObject({ outcome: "confirmed" });
    expect(sent).toEqual(["hidden", "visible"]);
  });
  it("keeps every queued command in order when the caller asks and shows the newest", async () => {
    const layer = new MutationLayer();
    const sent: string[] = [];
    const answers: ((r: Response) => void)[] = [];
    const run = (value: string) =>
      layer.run({
        command: "conversation.archive",
        key: "conversation:pi:x:archive",
        queue: "all",
        value,
        send: () => {
          sent.push(value);
          return new Promise((r) => {
            answers.push(r);
          });
        },
        read: async () => ({}),
        refused: () => "",
      });
    const first = run("archived");
    const second = run("active");
    const third = run("archived");
    expect(layer.get("conversation:pi:x:archive")?.value).toBe("archived");
    expect(sent).toEqual(["archived"]);
    answers[0](json(200, {}));
    await expect(first).resolves.toEqual({ outcome: "superseded" });
    expect(sent).toEqual(["archived", "active"]);
    expect(layer.get("conversation:pi:x:archive")?.value).toBe("archived");
    answers[1](json(200, {}));
    await expect(second).resolves.toEqual({ outcome: "superseded" });
    expect(sent).toEqual(["archived", "active", "archived"]);
    answers[2](json(200, {}));
    await expect(third).resolves.toMatchObject({ outcome: "confirmed" });
    expect(layer.get("conversation:pi:x:archive")).toBeUndefined();
  });
  it("sends each command with its own id and drops everything on dispose", async () => {
    const layer = new MutationLayer();
    const ids: string[] = [];
    const pending = layer.run({
      command: "conversation.archive",
      key: "conversation:pi:x:archive",
      value: "archived",
      send: (id) => {
        ids.push(id);
        return new Promise(() => {});
      },
      read: async () => undefined,
      refused: () => "",
    });
    expect(ids[0]).toMatch(/^[0-9a-f-]{36}$/);
    layer.dispose();
    await expect(pending).resolves.toEqual({ outcome: "abandoned" });
    expect(layer.get("conversation:pi:x:archive")).toBeUndefined();
  });
});

describe("workspace writer conflicts", () => {
  it("keeps a named conflict a definite, actionable refusal", async () => {
    const outcome = await writeOutcome(
      json(409, {
        schema_version: 1,
        error: { code: "workspace_clone_running" },
      }),
    );
    expect(outcome).toEqual({
      kind: "refused",
      status: 409,
      code: "workspace_clone_running",
    });
  });
});
