import { renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import {
  refreshSchedules,
  resetSchedules,
  type ScheduleAction,
  scheduleAction,
  useSchedules,
} from "./schedules";

afterEach(() => {
  resetSchedules();
  vi.unstubAllGlobals();
});
const json = (body: unknown) =>
  new Response(JSON.stringify(body), {
    status: 200,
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
