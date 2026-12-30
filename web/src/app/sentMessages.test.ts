import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Status } from "./conversations";
import type { HistoryEntry } from "./history";
import {
  DELIVERY_GRACE_MS,
  lastUserKey,
  lostSendArrived,
  lostSendVerdict,
  type QueuedSend,
  reconcileQueued,
  type SendObservationValue,
  sendArrived,
  shownQueue,
  userKeys,
  useSentMessages,
} from "./sentMessages";

const entry = (
  entry_key: string,
  kind: HistoryEntry["kind"],
  text: string,
): HistoryEntry => ({
  entry_key,
  kind,
  content: { media_type: "text/plain", text, complete: true },
});

describe("sendArrived", () => {
  const before = [entry("u1", "user", "hei"), entry("a1", "assistant", "moi")];
  it("takes the next native user message as the send, whatever its text", () => {
    // Pi records a skill invocation's arguments, not the typed command.
    const after = [...before, entry("u2", "user", "vain argumentit")];
    expect(sendArrived(after, userKeys(before))).toBe(true);
    expect(sendArrived(before, userKeys(before))).toBe(false);
  });
  it("is not shown by an older page", () => {
    const older = [entry("u0", "user", "hei"), ...before];
    expect(sendArrived(older, userKeys(before))).toBe(false);
  });
});

describe("lostSendArrived", () => {
  const before = [
    entry("u1", "user", "Päällä ovat."),
    entry("a1", "assistant", "ok"),
  ];
  const after = lastUserKey(before);
  it("is shown by a newer native message carrying its text", () => {
    const later = [...before, entry("u2", "user", "Päällä ovat.")];
    expect(lostSendArrived(later, "Päällä ovat. ", after)).toBe(true);
  });
  it("is not shown by an equal earlier message or another newer one", () => {
    expect(lostSendArrived(before, "Päällä ovat.", after)).toBe(false);
    const other = [...before, entry("u2", "user", "jotain muuta")];
    expect(lostSendArrived(other, "Päällä ovat.", after)).toBe(false);
  });
  it("proves nothing from history that no longer reaches the mark", () => {
    const rewound = [entry("u2", "user", "Päällä ovat.")];
    expect(lostSendArrived(rewound, "Päällä ovat.", after)).toBe(false);
  });
  it("is never shown for a send kept without a mark", () => {
    const later = [...before, entry("u2", "user", "Päällä ovat.")];
    expect(lostSendArrived(later, "Päällä ovat.", null)).toBe(false);
  });
  it("counts every message of a conversation empty at sending", () => {
    expect(lastUserKey([])).toBe("");
    expect(lostSendArrived([entry("u1", "user", "eka")], "eka", "")).toBe(true);
  });
});

describe("lostSendVerdict", () => {
  const command = "c1";
  const before = [
    entry("u1", "user", "aiempi"),
    entry("a1", "assistant", "ok"),
  ];
  const idle = {
    state: "idle",
    run_active: false,
    command_id: "",
    native_history: "present",
    queue: { revision: 1, steering: [], follow_up: [] },
    held: [],
  } as unknown as Status;
  const verdict = (
    fields: Partial<Parameters<typeof lostSendVerdict>[0]> = {},
  ) =>
    lostSendVerdict({
      text: "Tee se.",
      command,
      after: lastUserKey(before),
      entries: before,
      status: idle,
      historyCurrent: true,
      ...fields,
    });
  it("sends again what an idle agent with fresh history never got", () => {
    expect(verdict()).toBe("resend");
    expect(verdict({ status: { ...idle, state: "rejected" } })).toBe("resend");
  });
  // Jari 9.11.2026: after a server restart the agent rests, and nothing
  // runs that could still take the message.
  it("sends again what a stopped agent never got", () => {
    expect(verdict({ status: { ...idle, state: "stopped" } })).toBe("resend");
    expect(
      verdict({ status: { ...idle, state: "stopped" }, historyCurrent: false }),
    ).toBe("read-history");
    expect(verdict({ status: { ...idle, state: "starting" } })).toBeUndefined();
  });
  it("reads history first when the shown history may predate the finding", () => {
    expect(verdict({ historyCurrent: false })).toBe("read-history");
  });
  it("keeps the text out of a conversation that moved on", () => {
    const moved = [...before, entry("u2", "user", "toinen asia")];
    expect(verdict({ entries: moved })).toBe("moved-on");
    // Even while that newer turn still runs.
    expect(
      verdict({ entries: moved, status: { ...idle, state: "accepted" } }),
    ).toBe("moved-on");
  });
  it("proves nothing while anything else could still be the message", () => {
    expect(verdict({ status: { ...idle, state: "accepted" } })).toBeUndefined();
    expect(verdict({ status: { ...idle, run_active: true } })).toBeUndefined();
    expect(
      verdict({
        status: {
          ...idle,
          queue: { revision: 2, steering: ["x"], follow_up: [] },
        },
      }),
    ).toBeUndefined();
    expect(
      verdict({
        status: { ...idle, held: [{ command_id: "h", text: "x" }] },
      }),
    ).toBeUndefined();
    // The host names the command: its own record decides.
    expect(
      verdict({ status: { ...idle, command_id: command } }),
    ).toBeUndefined();
  });
  it("returns an unreceived first send without waiting for a history file", () => {
    const empty = { ...idle, native_history: "missing", held_others: [] };
    const first = {
      status: empty,
      after: "",
      entries: [],
      historyCurrent: false,
    };
    expect(verdict(first)).toBe("not-started");
    const notProven: Status[] = [
      { ...empty, native_history: "unavailable" },
      { ...empty, state: "stopped" },
      { ...empty, state: "pending" },
      { ...empty, run_active: true },
      { ...empty, command_id: "another-tab" },
      {
        ...empty,
        held_others: [{ command_id: "h", source: "agent", text: "other" }],
      },
      { ...empty, queue: { revision: 1, steering: ["other"], follow_up: [] } },
    ];
    for (const status of notProven) {
      expect(verdict({ ...first, status })).toBeUndefined();
    }
    expect(verdict({ ...first, after: null })).toBeUndefined();
    expect(verdict({ ...first, entries: before })).toBeUndefined();
  });
  it("proves nothing without readable history reaching the mark", () => {
    expect(
      verdict({ status: { ...idle, native_history: "missing" } }),
    ).toBeUndefined();
    expect(verdict({ after: null })).toBeUndefined();
    expect(verdict({ entries: [entry("u9", "user", "x")] })).toBeUndefined();
  });
  it("counts a rewind since the send as the conversation moving on", () => {
    // The delivered message may be off the branch now: never a proof.
    const rewound = [...before, entry("r1", "rewind", "")];
    expect(verdict({ entries: rewound })).toBe("moved-on");
  });
  it("reads history again only for an agent that looks settled", () => {
    expect(
      verdict({
        historyCurrent: false,
        status: { ...idle, state: "accepted" },
      }),
    ).toBeUndefined();
  });
  it("leaves a message history shows to be settled as arrived", () => {
    const arrived = [...before, entry("u2", "user", "Tee se.")];
    expect(verdict({ entries: arrived })).toBeUndefined();
  });
});

describe("queued messages", () => {
  const message = (command: string, text: string, extra = {}): QueuedSend => ({
    command,
    kind: "steer",
    text,
    preexisting: [],
    ...extra,
  });
  const empty: { steering: string[]; follow_up: string[] } = {
    steering: [],
    follow_up: [],
  };

  it("draws a message before Pi's queue shows it, and an equal one twice", () => {
    const local = [message("c1", "sama"), message("c2", "sama")];
    expect(
      shownQueue({ steering: ["sama"], follow_up: ["muu"] }, local),
    ).toEqual({
      steering: ["sama", "sama"],
      follow_up: ["muu"],
    });
  });

  it("keeps a delivered message until native history shows it", () => {
    const accepted = [message("c1", "ohjaa", { accepted: true })];
    const queued = reconcileQueued(
      accepted,
      { steering: ["ohjaa"], follow_up: [] },
      [],
      0,
    );
    expect(queued[0].left).toBeUndefined();
    // Pi delivered it: gone from its queue, not yet in native history.
    const delivered = reconcileQueued(queued, empty, [], 1000);
    expect(shownQueue(empty, delivered)?.steering).toEqual(["ohjaa"]);
    const native = [entry("u9", "user", "ohjaa")];
    expect(reconcileQueued(delivered, empty, native, 1100)).toEqual([]);
  });

  it("an earlier equal native message does not show it, the grace ends it", () => {
    const native = [entry("u1", "user", "ohjaa")];
    const local = [
      message("c1", "ohjaa", { accepted: true, preexisting: ["u1"] }),
    ];
    const left = reconcileQueued(local, empty, native, 0);
    expect(left).toHaveLength(1);
    expect(
      reconcileQueued(left, empty, native, DELIVERY_GRACE_MS - 1),
    ).toHaveLength(1);
    expect(reconcileQueued(left, empty, native, DELIVERY_GRACE_MS)).toEqual([]);
  });

  it("one native message shows one of two equal ones, never an unacknowledged one", () => {
    const local = [
      message("c1", "uudelleen", { accepted: true }),
      message("c2", "uudelleen", { accepted: true }),
      message("c3", "uudelleen"),
    ];
    const native = [entry("u2", "user", "uudelleen")];
    expect(
      reconcileQueued(local, empty, native, 0).map((m) => m.command),
    ).toEqual(["c2", "c3"]);
  });

  it.each(["history", "acknowledgment"] as const)(
    "reconciles immediately with %s first, without counting one delivery twice",
    (first) => {
      const before: HistoryEntry[] = [];
      const native = [entry("u1", "user", "Please continue")];
      const accepted = (command: string): SendObservationValue => ({
        command,
        state: "accepted",
        text: "Please continue",
      });
      const props = {
        scope: "person:pi:1",
        entries: before,
        queue: empty,
        sendObservation: undefined as SendObservationValue | undefined,
      };
      const { result, rerender } = renderHook(
        (view: typeof props) =>
          useSentMessages({
            ...view,
            draftNow: () => "",
            changeDraft: () => {},
          }),
        { initialProps: props },
      );
      act(() => {
        result.current.onQueued(message("c1", "Please continue"));
        result.current.onQueued(message("c2", "Please continue"));
      });
      rerender(
        first === "history"
          ? { ...props, entries: native }
          : { ...props, sendObservation: accepted("c1") },
      );
      expect(result.current.queued.map((m) => m.command)).toEqual(["c1", "c2"]);

      const arrived = {
        ...props,
        entries: native,
        sendObservation: accepted("c1"),
      };
      rerender(arrived);
      expect(result.current.queued.map((m) => m.command)).toEqual(["c2"]);
      rerender({ ...arrived, sendObservation: accepted("c2") });
      expect(result.current.queued.map((m) => m.command)).toEqual(["c2"]);

      const waiting = { steering: ["Please continue"], follow_up: [] };
      rerender({ ...arrived, queue: waiting, sendObservation: accepted("c2") });
      expect(result.current.queued[0]?.left).toBeUndefined();
      expect(shownQueue(waiting, result.current.queued)).toEqual(waiting);
      rerender({
        ...arrived,
        entries: [...native, entry("u2", "user", "Please continue")],
        sendObservation: accepted("c2"),
      });
      expect(result.current.queued).toEqual([]);
    },
  );

  it("leaves a message to the daemon that holds or shows it after a restart", () => {
    const local: QueuedSend[] = [
      { command: "c1", kind: "steer", text: "a", preexisting: [] },
      { command: "c2", kind: "steer", text: "b", preexisting: [] },
    ];
    const empty = { steering: [], follow_up: [] };
    expect(
      reconcileQueued(local, empty, [], 0, new Set(["c1"])).map(
        (m) => m.command,
      ),
    ).toEqual(["c2"]);
  });
  it("an unacknowledged message is never dropped for being absent from Pi's queue", () => {
    const local = [message("c1", "matkalla")];
    expect(reconcileQueued(local, empty, [], 10 * DELIVERY_GRACE_MS)).toEqual(
      local,
    );
  });
});

describe("this tab's sent message", () => {
  it("is not drawn again once Pi's message replaced it, even when history goes back before it", () => {
    const before = [
      entry("u1", "user", "hei"),
      entry("a1", "assistant", "moi"),
    ];
    const props = {
      scope: "person:pi:1",
      queue: undefined,
      sendObservation: undefined,
      draftNow: () => "",
      changeDraft: () => {},
    };
    const { result, rerender } = renderHook(
      (entries: HistoryEntry[]) => useSentMessages({ ...props, entries }),
      { initialProps: before },
    );
    act(() =>
      result.current.onSent({
        command: "c1",
        text: "toinen",
        before: userKeys(before),
      }),
    );
    expect(result.current.own?.text).toBe("toinen");
    rerender([...before, entry("u2", "user", "toinen")]);
    expect(result.current.own).toBeUndefined();
    // Palaa tähän: the active branch no longer has the message.
    rerender([...before, entry("m1", "rewind", "")]);
    expect(result.current.own).toBeUndefined();
  });
});

describe("a text given back as unknown", () => {
  // Reopened, the field gets the lost send's text back; the person replaces
  // it, and the send then proves accepted before that typing has rendered.
  // The outcome clears only the given-back text, never what replaced it.
  const run = (fieldNow: string) => {
    const changes: string[] = [];
    let field = "";
    const { rerender } = renderHook(
      (props: { sendObservation: SendObservationValue }) =>
        useSentMessages({
          scope: "person:pi:1",
          entries: [],
          queue: undefined,
          ...props,
          draftNow: () => field,
          changeDraft: (value) => {
            field = value;
            changes.push(value);
          },
        }),
      {
        initialProps: {
          sendObservation: {
            command: "c1",
            state: "uncertain",
            text: "toinen",
          },
        },
      },
    );
    expect(changes).toEqual(["toinen"]);
    field = fieldNow;
    rerender({
      sendObservation: { command: "c1", state: "accepted", text: "toinen" },
    });
    return changes.slice(1);
  };
  it("leaves the field once the person typed over it", () => {
    expect(run("kolmas")).toEqual([]);
  });
  it("is cleared when it is still the field", () => {
    expect(run("toinen")).toEqual([""]);
  });
  it.each(["accepted", "pending", "held"] as const)(
    "takes the restored part out and preserves an independent draft on %s after reopening",
    (state) => {
      const restorationKey = `restore-${state}`;
      let field = "Independent draft";
      const render = (outcome?: SendObservationValue["state"]) =>
        renderHook(() =>
          useSentMessages({
            scope: "person:pi:1",
            entries: [],
            queue: undefined,
            sendObservation: outcome
              ? {
                  command: "c1",
                  state: outcome,
                  text: "Review text",
                }
              : undefined,
            restorationKey,
            draftNow: () => field,
            changeDraft: (value) => {
              field = value;
            },
          }),
        );
      const before = render("uncertain");
      expect(field).toContain("Independent draft");
      expect(field).toContain("Review text");
      before.unmount();
      const after = render(state === "held" ? undefined : state);
      if (state === "held")
        act(() => after.result.current.retractRestored("c1", "Review text"));
      expect(field).toBe("Independent draft");
      expect(sessionStorage.getItem(restorationKey)).toBeNull();
      after.unmount();
    },
  );
});
