import { expect, test } from "vitest";
import { defaultModelImpact } from "./scheduleDefaultImpact";
import type { Schedule } from "./schedules";

const schedule = (id: string, patch: Partial<Schedule> = {}): Schedule => ({
  id,
  name: id,
  workspace_id: "notes",
  prompt: "Check the notes",
  every: "daily",
  time: "16:00",
  zone: "Europe/Helsinki",
  cadence_text: "daily at 16:00",
  notify: "attention",
  state: "active",
  new: false,
  run_count: 0,
  created_by: { agent_id: null, at: "2026-12-10T00:00:00Z", what: "created" },
  ...patch,
});

test("only active schedules without a schedule or workspace choice may inherit the changed default", () => {
  const rows = defaultModelImpact(
    [
      schedule("explicit", { model: "deepseek/own" }),
      schedule("workspace"),
      schedule("native", {
        workspace_id: "inbox",
        next_run_at: "2026-12-14T14:00:00Z",
      }),
      schedule("paused", {
        workspace_id: "inbox",
        state: "paused",
        paused_by: "person",
      }),
    ],
    {
      notes: {
        provider: "openai-codex",
        model: "workspace-model",
        thinking: "off",
      },
    },
    [],
  );
  expect(rows.map(({ kind }) => kind)).toEqual([
    "own",
    "workspace",
    "inherits",
    "paused",
  ]);
  expect(rows[2]).toMatchObject({ next: expect.any(String) });
});
