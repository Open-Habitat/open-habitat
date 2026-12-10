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

  it("wait for the answer to the request the agent is still answering", () => {
    expect(settledWaiting(facts, true).map((w) => w.request)).toEqual(["old"]);
  });

  it("show every request once the run has settled", () => {
    expect(settledWaiting(facts, false).map((w) => w.request)).toEqual([
      "old",
      "new",
    ]);
  });

  it("keep requests while someone else's run is active", () => {
    const owner = {
      ...facts,
      turn: { mode: "tools" as const, by: "owner" as const },
    };
    expect(settledWaiting(owner, true)).toHaveLength(2);
  });
});
