import { describe, expect, it } from "vitest";
import fixture from "../../../contracts/v1/examples/spinoffs-chain.json";
import { parseSpinoffs, type Spinoff } from "./spinoffs";
import {
  activeWorkers,
  chainForRun,
  workerChains,
  workerMessage,
} from "./workerChain";

const run = (over: Partial<Spinoff>): Spinoff => ({
  run_id: "01m6xq1testaaja00000000000",
  title: "Job",
  created_at: "2026-12-25T01:00:00Z",
  state: "working",
  preserved: false,
  branch: "",
  worktree: "",
  source_branch: "main",
  summary: "",
  ...over,
});

describe("worker chains", () => {
  it("groups a real Taskfleet chain into one row whose active worker is the last", () => {
    const runs = parseSpinoffs(fixture).runs;
    const chains = workerChains(runs);
    expect(chains).toHaveLength(1);
    const [chain] = chains;
    expect(chain.members.map((r) => r.run_id)).toEqual([
      "01k00000000000000000000101",
      "01k00000000000000000000102",
      "01k00000000000000000000103",
    ]);
    expect(chain.active.run_id).toBe("01k00000000000000000000103");
    expect(chain.index).toBe(3);
    expect(workerMessage(chain.members[0])).toBe(
      "Done: first half. Next: finish and test.",
    );
    expect(activeWorkers(runs).map((r) => r.run_id)).toEqual([
      "01k00000000000000000000103",
    ]);
    expect(chainForRun(runs, "01k00000000000000000000102")?.active.run_id).toBe(
      "01k00000000000000000000103",
    );
  });

  it("keeps an older inventory and unknown/missing links as separate rows", () => {
    const older = [run({ run_id: "a" }), run({ run_id: "b", state: "failed" })];
    expect(workerChains(older).map((c) => c.members.length)).toEqual([1, 1]);
    const missing = run({ run_id: "c", predecessor_run_id: "gone" });
    expect(workerChains([missing])[0].active).toBe(missing);
  });

  it("keeps a refused continuation attempt separate from the confirmed chain", () => {
    const predecessor = run({
      run_id: "p",
      state: "handed_over",
      status: "handed-over",
      successor_run_id: "s",
      created_at: "2026-12-25T01:00:00Z",
    });
    const refused = run({
      run_id: "r",
      state: "failed",
      predecessor_run_id: "p",
      created_at: "2026-12-25T02:00:00Z",
    });
    const successor = run({
      run_id: "s",
      state: "working",
      predecessor_run_id: "p",
      created_at: "2026-12-25T03:00:00Z",
    });
    const chains = workerChains([predecessor, refused, successor]);
    const chain = chains.find((c) =>
      c.members.some((member) => member.run_id === "s"),
    );
    expect(chain?.members.map((member) => member.run_id)).toEqual(["p", "s"]);
    expect(chain?.active.run_id).toBe("s");
    expect(
      chains
        .find((c) => c.members.some((member) => member.run_id === "r"))
        ?.members.map((member) => member.run_id),
    ).toEqual(["r"]);
    const unconfirmed = run({ run_id: "u", predecessor_run_id: "p" });
    expect(
      workerChains([predecessor, unconfirmed])
        .find((c) => c.members.some((member) => member.run_id === "u"))
        ?.members.map((member) => member.run_id),
    ).toEqual(["u"]);
  });

  it("handles a handed-over worker with no successor as the row's active worker", () => {
    const handed = run({
      run_id: "h",
      state: "handed_over",
      status: "handed-over",
      preserved: true,
      handoff_message: "left this for a successor",
    });
    const [chain] = workerChains([handed]);
    expect(chain.active).toBe(handed);
    expect(chain.index).toBe(1);
    expect(workerMessage(handed)).toBe("left this for a successor");
  });
});
