import { renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import {
  needsYou,
  refreshSchedules,
  resetSchedules,
  type Schedule,
  type ScheduleAction,
  scheduleAction,
  useSchedules,
} from "./schedules";

afterEach(() => {
  resetSchedules();
  vi.unstubAllGlobals();
});
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
const id = "sch_0123456789abcdef";
const schedule = (fresh: boolean, state = "active") => ({
  id,
  name: "Viikkokatsaus",
  workspace_id: "ws_workspace01",
  prompt: "Vertaa edelliseen ajoon",
  every: "daily",
  time: "06:00",
  zone: "Europe/Helsinki",
  cadence_text: "Joka päivä klo 6.00",
  notify: "always",
  state,
  ...(state === "active" ? {} : { paused_by: "person" }),
  new: fresh,
  run_count: 0,
  created_by: {
    agent_id: null,
    at: "2026-12-01T10:00:00Z",
    what: "created",
  },
});
const list = (schedules: unknown[]) =>
  json({
    schema_version: 1,
    schedules,
    enabled: true,
    limits: { active: schedules.length, max_active: 10 },
  });

// The store's state as a component sees it; `on` false so the hook adds no
// read of its own.
const view = () => renderHook(() => useSchedules(false));

// Opening a new schedule sends "seen" while the page's mount read is still on
// its way. That read was answered before the write, so the refresh after the
// write must read again rather than join it, or the mark stays until the next
// poll.
it.each<[ScheduleAction, unknown, unknown]>([
  ["seen", schedule(true), schedule(false)],
  ["pause", schedule(false), schedule(false, "paused")],
  ["resume", schedule(false, "paused"), schedule(false)],
  ["delete", schedule(false), undefined],
])(
  "reads again after %s instead of joining a read begun before it",
  async (action, before, after) => {
    let releaseFirst!: () => void;
    const firstHeld = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });
    let reads = 0;
    let wrote = false;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
        if (init?.method === "POST") {
          wrote = true;
          return json({ schema_version: 1 });
        }
        reads++;
        if (reads === 1) {
          // Answered by the daemon before the write reached it.
          await firstHeld;
          return list([before]);
        }
        return list(wrote && after ? [after] : wrote ? [] : [before]);
      }),
    );
    const { result } = view();
    const first = refreshSchedules();
    const outcome = await scheduleAction("csrf", id, action);
    expect(outcome.kind).toBe("ok");
    // The earlier read answers last, with the list from before the write.
    releaseFirst();
    await first;
    await vi.waitFor(() => expect(reads).toBe(2));
    await vi.waitFor(() => {
      const state = result.current;
      expect(state.kind).toBe("ready");
      if (state.kind !== "ready") return;
      expect(state.list.schedules).toEqual(after ? [after] : []);
    });
  },
);

it("does not report a model saved if the write reply still has the old pair", async () => {
  const old = { ...schedule(false), model: "openai-codex/before" };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) =>
      init?.method === "POST"
        ? json({
            schema_version: 1,
            kind: "schedule_changed",
            action: "updated",
            schedule: old,
          })
        : list([old]),
    ),
  );
  await refreshSchedules();
  const { result } = view();
  expect(
    await scheduleAction("csrf", id, { setModel: "openai-codex/after" }),
  ).toEqual({ kind: "uncertain" });
  expect(result.current).toMatchObject({
    kind: "ready",
    list: { schedules: [old] },
  });
});

it("shares one read between callers when nothing was written meanwhile", async () => {
  let reads = 0;
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      reads++;
      return list([schedule(false)]);
    }),
  );
  await Promise.all([refreshSchedules(), refreshSchedules()]);
  expect(reads).toBe(1);
});

it("takes the refused model from structured details and refreshes the paused row", async () => {
  const refusal = {
    code: "model_interactive_only" as const,
    message:
      "kimi-coding/example is for interactive chat only; choose a model that supports scheduled runs.",
    choice: {
      provider: "kimi-coding",
      model: "example",
      source: "workspace_default" as const,
    },
  };
  const refused = {
    n: 1,
    due_at: "2026-12-01T10:00:00Z",
    state: "failed" as const,
    reason: refusal.code,
    model: "kimi-coding/example",
    refusal,
  };
  const paused = {
    ...schedule(false, "paused"),
    paused_by: "model" as const,
    model_refusal: refusal,
    last_run: refused,
    runs: [refused],
  } as Schedule;
  const fetch = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
    if (init?.method !== "POST") return list([paused]);
    expect(JSON.parse(String(init.body))).toEqual({
      action: "set_model",
      model: "",
    });
    return json(
      {
        schema_version: 1,
        error: {
          code: refusal.code,
          message: refusal.message,
          details: refusal.choice,
        },
      },
      409,
    );
  });
  vi.stubGlobal("fetch", fetch);
  const { result } = view();
  expect(await scheduleAction("csrf", id, { setModel: "" })).toMatchObject({
    kind: "refused",
    code: refusal.code,
    model: "kimi-coding/example",
  });
  await vi.waitFor(() =>
    expect(result.current).toMatchObject({
      kind: "ready",
      list: { schedules: [paused] },
    }),
  );
  expect(needsYou(paused)).toBe(true);
  expect(
    needsYou({
      ...paused,
      state: "active",
      paused_by: undefined,
      model_refusal: undefined,
    }),
  ).toBe(false);
});

it("sends the schedule thinking level and the opt-in header, and keeps the header on reads", async () => {
  const changed = {
    ...schedule(false),
    model: "openai-codex/gpt-6-sol",
    thinking: "high",
  };
  const fetch = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
    expect(init?.headers).toMatchObject({
      "X-Open-Habitat-Schedule-Thinking": "1",
    });
    if (init?.method !== "POST") return list([changed]);
    expect(JSON.parse(String(init.body))).toEqual({
      action: "set_model",
      model: "openai-codex/gpt-6-sol",
      thinking: "high",
    });
    return json({
      schema_version: 1,
      kind: "schedule_changed",
      action: "updated",
      schedule: changed,
    });
  });
  vi.stubGlobal("fetch", fetch);
  expect(
    await scheduleAction("csrf", id, {
      setModel: "openai-codex/gpt-6-sol",
      thinking: "high",
    }),
  ).toEqual({ kind: "ok" });
  await vi.waitFor(() => expect(fetch.mock.calls.length).toBeGreaterThan(1));
});

it("copies the write reply's own thinking level before the next list read arrives", async () => {
  const before = {
    ...schedule(false),
    model: "openai-codex/gpt-6-sol",
    thinking: "high",
  };
  let releaseRead: ((value: Response) => void) | undefined;
  let reads = 0;
  const fetch = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
    if (init?.method === "POST")
      return json({
        schema_version: 1,
        kind: "schedule_changed",
        action: "updated",
        schedule: { ...before, thinking: "low" },
      });
    reads++;
    if (reads === 1) return list([before]);
    return new Promise<Response>((resolve) => {
      releaseRead = resolve;
    });
  });
  vi.stubGlobal("fetch", fetch);
  await refreshSchedules();
  const { result } = view();
  expect(
    await scheduleAction("csrf", id, {
      setModel: "openai-codex/gpt-6-sol",
      thinking: "low",
    }),
  ).toEqual({ kind: "ok" });
  expect(result.current).toMatchObject({
    kind: "ready",
    list: { schedules: [{ model: "openai-codex/gpt-6-sol", thinking: "low" }] },
  });
  releaseRead?.(list([{ ...before, thinking: "low" }]));
});

it("copies the write reply's fallback level before the next list read arrives", async () => {
  const before = {
    ...schedule(false),
    model: "openai-codex/gpt-6-sol",
    fallback_model: "openai-codex/gpt-6-luna",
    fallback_thinking: "high",
  };
  let releaseRead: ((value: Response) => void) | undefined;
  let reads = 0;
  const fetch = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
    if (init?.method === "POST")
      return json({
        schema_version: 1,
        kind: "schedule_changed",
        action: "updated",
        schedule: { ...before, fallback_thinking: "low" },
      });
    reads++;
    if (reads === 1) return list([before]);
    return new Promise<Response>((resolve) => {
      releaseRead = resolve;
    });
  });
  vi.stubGlobal("fetch", fetch);
  await refreshSchedules();
  const { result } = view();
  expect(
    await scheduleAction("csrf", id, {
      setFallbackModel: "openai-codex/gpt-6-luna",
      fallbackThinking: "low",
    }),
  ).toEqual({ kind: "ok" });
  expect(result.current).toMatchObject({
    kind: "ready",
    list: {
      schedules: [
        {
          fallback_model: "openai-codex/gpt-6-luna",
          fallback_thinking: "low",
        },
      ],
    },
  });
  releaseRead?.(list([{ ...before, fallback_thinking: "low" }]));
});
