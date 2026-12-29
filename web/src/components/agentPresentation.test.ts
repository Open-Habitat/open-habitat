import { describe, expect, it } from "vitest";
import { agentPresentation, type WaitingOn } from "./agentPresentation";

it("names the awaited run once and dates the wait, not an older service", () => {
  const service: WaitingOn = {
    kind: "process",
    process_id: "old",
    name: "watch",
    run_ids: [],
    before_turn: true,
    started_at: 10,
  };
  const worker: WaitingOn = {
    kind: "taskfleet_wait",
    process_id: "wait",
    name: "taskfleet run wait",
    run_ids: ["run"],
    started_at: 20,
    spinoff: [
      {
        run_id: "run",
        title: "Sort the fixtures",
        status: "running",
        landed: false,
        commit: null,
      },
    ],
  };
  const facts = { process: "daemon_managed_live", runActive: false };
  const first = agentPresentation({
    ...facts,
    waitingOn: [worker],
  }).backgroundWait;
  const repeated = agentPresentation({
    ...facts,
    waitingOn: [
      service,
      worker,
      { ...worker, process_id: "second", started_at: 30 },
    ],
  }).backgroundWait;
  expect(first?.label).toContain("Sort the fixtures");
  expect(repeated?.label).toBe(first?.label);
  expect(repeated?.since).toBe(20);
  const other = { ...worker, process_id: "third", run_ids: ["other"] };
  expect(
    agentPresentation({ ...facts, waitingOn: [worker, other] }).backgroundWait
      ?.label,
  ).not.toContain("Sort the fixtures");
  expect(
    agentPresentation({ ...facts, waitingOn: [service] }).backgroundWait,
  ).toBeUndefined();
});

it("a process wait uses the agent's name and never falls back to the command", () => {
  const facts = { process: "daemon_managed_live", runActive: false };
  const process: WaitingOn = {
    kind: "process",
    process_id: "example",
    name: "Count the tiles",
    command_preview: "sleep 99",
    run_ids: [],
  };
  const named = agentPresentation({
    ...facts,
    waitingOn: [process],
  }).backgroundWait;
  expect(named?.label).toContain(process.name);
  expect(named?.label).not.toContain(process.command_preview);
  const unnamed = agentPresentation({
    ...facts,
    waitingOn: [{ ...process, name: " " }],
  }).backgroundWait;
  expect(unnamed?.label).not.toContain(process.command_preview);
  expect(unnamed?.label).not.toBe(named?.label);
});

describe("agent presentation", () => {
  it("distinguishes an open idle controller from an unexplained exit", () => {
    expect(
      agentPresentation({ process: "confirmed_exited", command: "idle" })
        .activity,
    ).toBe("unknown");
    expect(
      agentPresentation({ process: "daemon_managed_live", command: "idle" })
        .activity,
    ).toBe("waiting");
    expect(agentPresentation({ process: "daemon_managed_live" }).activity).toBe(
      "unknown",
    );
    expect(
      agentPresentation({ process: "stale", command: "accepted" }).activity,
    ).toBe("unknown");
  });
  it("keeps operation, attention, capability and activity separate", () => {
    const view = agentPresentation({
      process: "daemon_managed_live",
      command: "rejected",
      control: "read_only",
      attention: "new",
    });
    expect(view.activity).toBe("unknown");

    expect(
      agentPresentation({
        process: "daemon_managed_live",
        command: "idle",
        attention: "seen",
      }).activity,
    ).toBe("waiting");
    expect(
      agentPresentation({
        process: "terminal_observed_live",
        command: "accepted",
      }).activity,
    ).toBe("working");
  });
});

describe("question and closure distinctions", () => {
  it("treats a live pending question as a wait without turning a seen question into work", () => {
    const view = agentPresentation({
      process: "daemon_managed_live",
      command: "accepted",
      pendingQuestion: true,
      attention: "seen",
    });
    expect(view.activity).toBe("waiting");
    expect(view.attentionLabel).toBeUndefined();
  });
  it("never calls an unexplained exit deliberate closure", () => {
    expect(
      agentPresentation({ process: "confirmed_exited" }).activity,
    ).not.toBe("closed");
    expect(
      agentPresentation({
        process: "confirmed_exited",
        intentionallyClosed: true,
      }).activity,
    ).toBe("closed");
  });
});
