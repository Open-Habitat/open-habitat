import { describe, expect, it } from "vitest";
import { settledWaiting } from "./MultiplayerOwner";

const request = (id: string) => ({
  request: id,
  subject: "github:4242",
  display_name: "Example Guest",
  entry_key: `entry-${id}`,
});

describe("the owner's waiting cards", () => {
  const facts = {
    turn: {
      mode: "text_only" as const,
      by: "participant" as const,
      request: "new",
    },
    waiting_requests: [request("old"), request("new")],
  };
  const shown = (status: Parameters<typeof settledWaiting>[1]) =>
    settledWaiting(facts, status).map((w) => w.request);

  it("wait for the answer to the request the agent is still answering", () => {
    expect(shown({ run_active: true })).toEqual(["old"]);
  });

  it("show every request once the run has settled with a reply", () => {
    const settled = { state: "settled", native_key: "reply" };
    expect(shown({ run_active: false, turn_settled: settled })).toEqual([
      "old",
      "new",
    ]);
  });

  it("never show the request a silent turn settled, even from facts read before it", () => {
    const silent = { state: "no_reply", native_key: "entry-new" };
    expect(shown({ run_active: false, turn_settled: silent })).toEqual(["old"]);
  });

  it("wait for facts read after the run before showing the request it answered", () => {
    // The daemon may report the run over before it reports how it settled.
    expect(
      settledWaiting(
        facts,
        { run_active: false, turn_settled: null },
        true,
      ).map((w) => w.request),
    ).toEqual(["old"]);
    expect(
      settledWaiting(facts, { run_active: false, turn_settled: null }, false),
    ).toHaveLength(2);
  });

  it("keep requests while someone else's run is active", () => {
    const owner = {
      ...facts,
      turn: { mode: "tools" as const, by: "owner" as const },
    };
    expect(settledWaiting(owner, { run_active: true })).toHaveLength(2);
  });
});
