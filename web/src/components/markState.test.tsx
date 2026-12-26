import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HabitatMark } from "./HabitatMark";
import {
  activityMark,
  agentMark,
  markAsk,
  markWorkers,
  waitTargetOf,
  workerMark,
} from "./markState";

// The product-state to mark-state table of brand-themes-and-state-mark.
describe("mark state mapping", () => {
  it("maps a conversation's state as the rail knows it", () => {
    expect(agentMark({ activity: "working" })).toBe("working");
    expect(agentMark({ activity: "waiting_background" })).toBe("background");
    expect(agentMark({ activity: "waiting" })).toBe("done");
    expect(agentMark({ activity: "closed" })).toBe("done");
    expect(agentMark({ activity: "unknown" })).toBe("unknown");
    expect(agentMark({ question: true })).toBe("waiting");
    expect(agentMark({ attentionLabel: "Uusi vastaus" })).toBe("waiting");
    expect(agentMark({ turnMark: "read" })).toBe("read");
    // A question outranks a read reply: it asks something new.
    expect(agentMark({ question: true, turnMark: "read" })).toBe("waiting");
    // A raise is the person's act; the mark says what the agent does.
    expect(agentMark({ turnMark: "raised", activity: "waiting" })).toBe("done");
    expect(agentMark({ failed: true, activity: "working" })).toBe("error");
    expect(agentMark({ spinoffIdle: true, activity: "waiting" })).toBe(
      "waiting",
    );
  });
  it("shows waiting for workers or a wake as the background mark, after the person", () => {
    expect(agentMark({ activity: "waiting", spinoffWorking: true })).toBe(
      "background",
    );
    expect(agentMark({ activity: "waiting", waitTarget: "worker" })).toBe(
      "background",
    );
    expect(agentMark({ activity: "waiting", waitTarget: "process" })).toBe(
      "background",
    );
    expect(agentMark({ activity: "waiting", waitTarget: "wake" })).toBe(
      "background",
    );
    // The person wins over every other wait.
    expect(
      agentMark({
        activity: "waiting",
        waitTarget: "worker",
        question: true,
      }),
    ).toBe("waiting");
    expect(
      agentMark({ activity: "waiting", waitTarget: "wake", turnMark: "read" }),
    ).toBe("read");
    expect(
      agentMark({
        activity: "waiting",
        waitTarget: "process",
        spinoffIdle: true,
      }),
    ).toBe("waiting");
    // The agent's own work is still its own state.
    expect(
      agentMark({
        activity: "working",
        waitTarget: "process",
        spinoffWorking: true,
      }),
    ).toBe("working");
  });
  it("picks the wait target in the decided order: another person, worker, process, wake", () => {
    const waitingOn = [
      { process_id: "p", name: "build", kind: "process" as const, run_ids: [] },
      {
        process_id: "w",
        name: "wait",
        kind: "taskfleet_wait" as const,
        run_ids: ["r"],
      },
    ];
    const ahead = Date.now() + 60000;
    expect(
      waitTargetOf({ anotherPerson: true, waitingOn, wakeAt: ahead }),
    ).toBe("another_person");
    expect(waitTargetOf({ waitingOn, wakeAt: ahead })).toBe("worker");
    expect(waitTargetOf({ waitingOn: [waitingOn[0]], wakeAt: ahead })).toBe(
      "process",
    );
    expect(waitTargetOf({ wakeAt: ahead })).toBe("wake");
    expect(waitTargetOf({ wakeAt: Date.now() - 60000 })).toBeUndefined();
    expect(waitTargetOf({ spinoffWorking: 2 })).toBe("worker");
  });
  it("maps a worker's state", () => {
    expect(workerMark("working")).toBe("working");
    expect(workerMark("checking")).toBe("working");
    expect(workerMark("working", true)).toBe("awaited");
    expect(workerMark("idle")).toBe("waiting");
    expect(workerMark("answer")).toBe("waiting");
    expect(workerMark("merged")).toBe("done");
    expect(workerMark("reported")).toBe("done");
    expect(workerMark("failed")).toBe("error");
    expect(workerMark("unfinished")).toBe("error");
    expect(workerMark("unknown")).toBe("unknown");
    expect(workerMark("unmerged")).toBe("unknown");
    expect(workerMark("waiting_parent")).toBe("idle");
  });
  it("maps a bare activity", () => {
    expect(activityMark(undefined)).toBe("unknown");
    expect(activityMark("waiting_background")).toBe("background");
  });
  it("draws the workers as counts, and nobody as nothing", () => {
    expect(markWorkers({ working: 2, idle: 1 })).toEqual({
      working: 2,
      idle: 1,
    });
    expect(markWorkers({ working: 0, idle: 0 })).toBeUndefined();
    expect(markWorkers()).toBeUndefined();
  });
  it("puts a worker waiting for the person before the workers at work", () => {
    expect(
      agentMark({
        activity: "waiting",
        spinoffIdle: true,
        spinoffWorking: true,
      }),
    ).toBe("waiting");
    // The agent's own work is still its own state.
    expect(
      agentMark({
        activity: "working",
        spinoffIdle: true,
        spinoffWorking: true,
      }),
    ).toBe("working");
  });
  it("says a permission with a key and any other question with a mark", () => {
    expect(markAsk(true, "permission")).toBe("permission");
    expect(markAsk(true, "choice")).toBe("question");
    expect(markAsk(true, undefined)).toBe("question");
    expect(markAsk(false, "permission")).toBeUndefined();
  });
});

describe("HabitatMark workers, processes and the corner disc", () => {
  const draw = (props: Parameters<typeof HabitatMark>[0]) =>
    render(<HabitatMark {...props} />).container;
  const wave = (n: number, processes = 0) =>
    draw({
      size: 20,
      state: "working",
      workers: { working: n, idle: 0 },
      processes,
    });
  it("orbits up to seven dots from 20 px", () => {
    const view = draw({
      size: 20,
      state: "working",
      workers: { working: 5, idle: 2 },
    });
    expect(view.querySelectorAll(".oh-sub")).toHaveLength(7);
    expect(view.querySelectorAll(".oh-sub[data-state=waiting]")).toHaveLength(
      2,
    );
    expect(view.querySelector(".oh-wave")).toBeNull();
  });
  it("draws no workers below 20 px, and no figure either", () => {
    const view = draw({
      size: 16,
      state: "working",
      workers: { working: 2, idle: 0 },
    });
    expect(view.querySelectorAll(".oh-sub")).toHaveLength(0);
    expect(view.querySelector(".oh-mark-count")).toBeNull();
  });
  it("turns the dots into a wave from eight and adds waves higher up", () => {
    expect(wave(8).querySelectorAll(".oh-wave")).toHaveLength(1);
    expect(wave(16).querySelectorAll(".oh-wave")).toHaveLength(2);
    expect(wave(32).querySelectorAll(".oh-wave")).toHaveLength(3);
    // Past 32 the mark stays as it is at 32.
    expect(wave(80).querySelectorAll(".oh-wave")).toHaveLength(3);
  });
  it("gives the third orbit to the processes, one arc each", () => {
    const view = wave(32, 2);
    expect(view.querySelectorAll(".oh-wave")).toHaveLength(2);
    expect(view.querySelector(".oh-spindle")).not.toBeNull();
    expect(view.querySelector("svg")?.getAttribute("data-processes")).toBe("2");
    expect(wave(32).querySelector(".oh-spindle")).toBeNull();
  });
  it("rides at most three waiting workers on the wave", () => {
    const view = draw({
      size: 20,
      state: "waiting",
      workers: { working: 10, idle: 5 },
    });
    expect(view.querySelectorAll(".oh-sub[data-state=waiting]")).toHaveLength(
      3,
    );
  });
  it("draws what it waits for in the centre, and as a corner badge in the ring", () => {
    for (const wait of ["another_person", "process", "wake"] as const) {
      const wide = draw({ size: 20, state: "background", wait });
      expect(wide.querySelector("svg")?.getAttribute("data-wait")).toBe(wait);
      expect(
        wide.querySelector(`.oh-wait[data-kind="${wait}"]`),
      ).not.toBeNull();
      // The worker target leaves the centre empty; the orbit carries it.
      expect(
        draw({ size: 20, state: "background", wait: "worker" }).querySelector(
          ".oh-wait",
        ),
      ).toBeNull();
      const narrow = draw({
        size: 40,
        variant: "ring",
        state: "background",
        wait,
      });
      const badge = narrow.querySelector(`.oh-wait[data-kind="${wait}"]`);
      expect(badge?.getAttribute("transform")).toBe("translate(7.8 7.8)");
    }
    expect(
      draw({ size: 20, state: "background", wait: "worker" })
        .querySelector("svg")
        ?.getAttribute("data-wait"),
    ).toBe("worker");
    expect(
      draw({ size: 16, state: "background", wait: "process" })
        .querySelector("svg")
        ?.getAttribute("data-wait"),
    ).toBeNull();
    // Only the waiting-for-something-else mark carries a wait glyph.
    expect(
      draw({ size: 20, state: "read", wait: "process" }).querySelector(
        ".oh-wait",
      ),
    ).toBeNull();
  });
  it("draws the corner disc as a key or a question mark", () => {
    const key = draw({ size: 20, state: "waiting", ask: "permission" });
    const question = draw({ size: 20, state: "waiting", ask: "question" });
    expect(key.querySelector(".oh-disc")?.getAttribute("data-ask")).toBe(
      "permission",
    );
    expect(question.querySelector(".oh-disc")?.getAttribute("data-ask")).toBe(
      "question",
    );
    // The two differ by form, not only by a data attribute.
    expect(key.querySelector(".oh-disc-icon")?.innerHTML).not.toBe(
      question.querySelector(".oh-disc-icon")?.innerHTML,
    );
    expect(
      draw({ size: 14, state: "waiting", ask: "question" }).querySelector(
        ".oh-disc",
      ),
    ).toBeNull();
  });
  it("never turns anything on a waiting or read mark without workers", () => {
    for (const state of ["waiting", "read"] as const) {
      const view = draw({ size: 20, state });
      expect(view.querySelector(".oh-spin")).toBeNull();
    }
  });
});
