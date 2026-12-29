import { describe, expect, it } from "vitest";
import { agentMark } from "../components/markState";
import { ballOf } from "../components/Navigation";
import { ConversationPager } from "./conversationPager";
import {
  type ConversationMetadata,
  ConversationStore,
} from "./conversationStore";
import type { Session, Status } from "./conversations";
import { railKeyboardOrder } from "./railKeyboard";
import { railNow } from "./railNow";
import type { Agent, Snapshot, Workspace } from "./snapshot";

function agent(id: string, extra: Partial<Agent> = {}): Agent {
  return {
    agent_id: id,
    workspace_id: "ws_example00",
    history: "readable",
    process: "terminal_observed_live",
    control: "read_only",
    title: { display: id },
    live_tail: [],
    ...extra,
  };
}
function workspace(id: string, name: string): Workspace {
  return {
    workspace_id: id,
    name,
    kind: "directory",
    visibility: "visible",
    mutation_state: "allowed",
    presence: "present",
    facts: [],
  };
}
const visible = [
  workspace("ws_example00", "kotisivu"),
  workspace("ws_example01", "budjetti"),
];
function run(
  agents: Agent[],
  {
    attention = [],
    sessions = [],
    statuses = [],
    phase = "authenticated",
    catalog = agents,
    selectedAgentId,
    questionAnswers,
  }: {
    attention?: [string, "new" | "seen"][];
    sessions?: Session[];
    statuses?: [string, Partial<Status>][];
    phase?: "authenticated" | "stale";
    catalog?: Agent[];
    selectedAgentId?: string;
    questionAnswers?: ReadonlyMap<string, ReadonlySet<string>>;
  } = {},
) {
  const metadata: ConversationMetadata = {
    agents: new Map(),
    statuses: new Map(statuses.map(([id, s]) => [id, s as Status])),
    staleStatuses: new Set(),
    sendStatusReads: new Set(),
    lostStatuses: new Set(),
    historyReadFailures: new Set(),
    attention: new Map(attention),
    readPositions: new Map(),
    readPositionsReady: false,
    questionAnswers,
  };
  return railNow({
    agents,
    snapshot: { agents: catalog, workspaces: visible } as Snapshot,
    workspaces: visible,
    metadata,
    daemonSessions: sessions,
    selectedAgentId,
    phase,
  });
}
const ids = (rows: { agentId: string }[]) => rows.map((r) => r.agentId);

describe("recorded open questions", () => {
  const id = "conductor";
  const opened_at = "2026-12-17T10:00:00Z";
  const markedAt = "2026-12-17T10:01:00Z";
  const later = "2026-12-17T10:02:00Z";
  const question = { entry_key: "q1", text: "Which date?", opened_at };
  const row = agent(id, {
    process: "daemon_managed_live",
    run_active: true,
    spinoffs_working: 2,
    open_questions: [question],
  });
  it("keeps your turn during work and routine reports without a fresh sound key", () => {
    const first = run([row]).yours[0];
    const progress = run(
      [{ ...row, run_active: false, last_reply: { id: "r1", at: later } }],
      {
        attention: [[id, "new"]],
      },
    ).yours[0];
    expect(first.question).toBe(true);
    expect(progress.readyKey).toBe(first.readyKey);
    expect(progress.spinoffWorking).toBe(true);
    expect(progress.attentionLabel).toBeUndefined();
  });
  it("lowers a question opened before the person's own running turn, and raises it again when the turn ends", () => {
    const lowered = agent(id, {
      process: "daemon_managed_live",
      run_active: true,
      open_questions: [{ ...question, before_turn: true }],
    });
    const during = run([lowered]);
    expect(ids(during.running)).toEqual([id]);
    expect(ids(during.yours)).toEqual([]);
    expect(during.yours).toHaveLength(0);
    expect(during.statuses.get(id)?.yourTurn).toBe(false);
    expect(during.statuses.get(id)?.activity).toBe("working");
    expect(during.counts.get("ws_example00")).toMatchObject({
      yours: 0,
      working: 1,
    });
    expect(during.running[0].question).toBe(false);
    expect(during.running[0].readyKey).toBe("open-question");
    // The turn ended; the daemon no longer marks the question as before it.
    const after = run([
      {
        ...lowered,
        run_active: false,
        open_questions: [question],
      },
    ]);
    expect(ids(after.yours)).toEqual([id]);
    expect(after.yours[0].readyKey).toBe(during.running[0].readyKey);
    expect(after.statuses.get(id)?.yourTurn).toBe(true);
    expect(after.counts.get("ws_example00")).toMatchObject({
      yours: 1,
      working: 0,
    });
  });
  it("lowers a question whose answer is pending, and returns it when the answer is withdrawn", () => {
    const pending = agent(id, {
      process: "daemon_managed_live",
      run_active: true,
      open_questions: [{ ...question, answer_pending: true }],
    });
    const during = run([pending]);
    expect(ids(during.yours)).toEqual([]);
    expect(ids(during.running)).toEqual([id]);
    expect(during.statuses.get(id)?.yourTurn).toBe(false);
    expect(during.statuses.get(id)?.activity).toBe("working");
    expect(during.counts.get("ws_example00")).toMatchObject({
      yours: 0,
      working: 1,
    });
    expect(during.running[0].question).toBe(false);
    expect(during.running[0].readyKey).toBe("open-question");
    expect(during.running[0].readyKeys).toEqual(["open-question:q1"]);
    // Withdrawn from the queue: the same question holds the row again.
    const after = run([{ ...pending, open_questions: [question] }]);
    expect(ids(after.yours)).toEqual([id]);
    expect(ids(after.running)).toEqual([]);
    expect(after.yours[0].readyKey).toBe(during.running[0].readyKey);
    expect(after.yours[0].readyKeys).toEqual(during.running[0].readyKeys);
    expect(after.statuses.get(id)?.yourTurn).toBe(true);
    expect(after.counts.get("ws_example00")).toMatchObject({
      yours: 1,
      working: 0,
    });
  });
  it("keeps the row until every open question has an answer, and raises it for a new question", () => {
    const second = {
      ...question,
      entry_key: "q2",
      text: "Which time?",
      opened_at: later,
    };
    const oneAnswered = agent(id, {
      process: "daemon_managed_live",
      run_active: true,
      open_questions: [{ ...question, answer_pending: true }, second],
    });
    expect(ids(run([oneAnswered]).yours)).toEqual([id]);
    expect(ids(run([oneAnswered]).running)).toEqual([]);
    const allAnswered = agent(id, {
      process: "daemon_managed_live",
      run_active: true,
      open_questions: [
        { ...question, answer_pending: true },
        { ...second, answer_pending: true },
      ],
    });
    expect(ids(run([allAnswered]).yours)).toEqual([]);
    expect(ids(run([allAnswered]).running)).toEqual([id]);
    const newQuestion = agent(id, {
      process: "daemon_managed_live",
      run_active: true,
      open_questions: [
        { ...question, answer_pending: true },
        { ...second, answer_pending: true },
        {
          ...question,
          entry_key: "q3",
          text: "Which room?",
          opened_at: "2026-12-17T10:03:00Z",
        },
      ],
    });
    const asking = run([newQuestion]);
    expect(ids(asking.yours)).toEqual([id]);
    expect(ids(asking.running)).toEqual([]);
    expect(asking.yours[0].readyKeys).toEqual([
      "open-question:q1",
      "open-question:q2",
      "open-question:q3",
    ]);
  });
  it("lowers the question and row from this page's own answer before the snapshot knows", () => {
    const local = run([row], {
      questionAnswers: new Map([[id, new Set(["q1"])]]),
    });
    expect(ids(local.yours)).toEqual([]);
    expect(local.statuses.get(id)?.yourTurn).toBe(false);
    expect(local.counts.get("ws_example00")).toMatchObject({
      yours: 0,
      working: 1,
    });
    const idle = run([{ ...row, run_active: false }], {
      questionAnswers: new Map([[id, new Set(["q1"])]]),
    });
    expect(ids(idle.yours)).toEqual([]);
    expect(idle.statuses.get(id)?.yourTurn).toBe(false);
    // The older turn's reply cannot take the question's place in Your turn
    // in the frame between pressing Answer and the host seeing it.
    const withReply = run(
      [{ ...row, run_active: false, last_reply: { id: "r1", at: later } }],
      {
        attention: [[id, "new"]],
        questionAnswers: new Map([[id, new Set(["q1"])]]),
      },
    );
    expect(ids(withReply.yours)).toEqual([]);
    // The answer is taken back: the question and the row return.
    const back = run([{ ...row, run_active: false }]);
    expect(ids(back.yours)).toEqual([id]);
  });
  it("returns a lowered question to Your turn when a newer status ended the turn", () => {
    const lowered = agent(id, {
      process: "daemon_managed_live",
      run_active: true,
      open_questions: [{ ...question, before_turn: true }],
    });
    const ended = run([lowered], {
      statuses: [[id, { run_active: false }]],
    });
    expect(ids(ended.yours)).toEqual([id]);
    expect(ids(ended.running)).toEqual([]);
    expect(ended.statuses.get(id)?.yourTurn).toBe(true);
    expect(ended.statuses.get(id)?.activity).toBe("waiting");
    expect(ended.yours[0].question).toBe(true);
  });
  it("raises the row at once for a question asked during the running turn", () => {
    const running = agent(id, {
      process: "daemon_managed_live",
      run_active: true,
      open_questions: [
        { ...question, before_turn: true },
        { ...question, entry_key: "q2", text: "Which time?", opened_at: later },
      ],
    });
    const during = run([running]);
    expect(ids(during.yours)).toEqual([id]);
    expect(ids(during.running)).toEqual([]);
    expect(during.yours[0].question).toBe(true);
    expect(during.statuses.get(id)?.yourTurn).toBe(true);
  });
  it("keeps the row for a wake, worker or other agent turn, Ei nyt and a blocking question", () => {
    const otherTurn = agent(id, {
      process: "daemon_managed_live",
      run_active: true,
      open_questions: [question],
    });
    expect(ids(run([otherTurn]).yours)).toEqual([id]);
    expect(ids(run([{ ...otherTurn, spinoffs_working: 2 }]).yours)).toEqual([
      id,
    ]);
    const dismissed = {
      ...otherTurn,
      turn_mark: { state: "not_now" as const, at: markedAt },
    };
    expect(ids(run([dismissed]).running)).toEqual([id]);
    const blocking = {
      ...dismissed,
      turn_mark: undefined,
      pending_question: { request_id: "q1", question_kind: "question" },
    };
    expect(ids(run([blocking]).yours)).toEqual([id]);
  });
  it("keeps the question in Your turn while the message is only queued or refused", () => {
    const queued = agent(id, {
      process: "daemon_managed_live",
      run_active: false,
      open_questions: [question],
    });
    expect(ids(run([queued]).yours)).toEqual([id]);
    expect(ids(run([{ ...queued, failure: "undelivered" }]).yours)).toEqual([
      id,
    ]);
  });
  it("keeps the same question aside across new reply IDs, but lets a new question rise", () => {
    const dismissed: Agent = {
      ...row,
      run_active: false,
      last_reply: { id: "r2", at: later },
      turn_mark: { state: "not_now", at: markedAt, reply_id: "r1" },
    };
    expect(ids(run([dismissed], { attention: [[id, "new"]] }).running)).toEqual(
      [id],
    );
    expect(
      ids(
        run([
          {
            ...dismissed,
            open_questions: [
              question,
              { ...question, entry_key: "q2", opened_at: later },
            ],
          },
        ]).yours,
      ),
    ).toEqual([id]);
  });
});

describe("rail Nyt groups", () => {
  it.each([
    ["nothing live", { process: "confirmed_exited" }],
    [
      "waiting_background process",
      {
        waiting_on: [
          {
            process_id: "proc_build",
            name: "build",
            kind: "process",
            run_ids: [],
          },
        ],
      },
    ],
    ["busy worker", { spinoffs_working: 1 }],
    ["idle worker", { spinoffs_idle: 1 }],
    ["working turn then settled", {}],
  ] satisfies [string, Partial<Agent>][])(
    "opening a reply keeps its section with %s",
    (_name, extra) => {
      const id = "reply";
      const at = "2026-11-14T10:00:00Z";
      const row = agent(id, {
        run_active: false,
        last_reply: { id: "r1", at },
        ...extra,
      });
      const section = (now: ReturnType<typeof run>) =>
        (["yours", "running", "quiet"] as const).find((key) =>
          ids(now[key]).includes(id),
        );
      const before = run([row], { attention: [[id, "new"]] });
      const after = run([row], { attention: [[id, "seen"]] });
      expect(section(before)).toBe("yours");
      expect(section(after)).toBe(section(before));
      expect(after.hints).toEqual(before.hints);
      expect(after.yours[0].turnMark).toBe("read");
      expect(before.yours[0].attentionLabel).toBeTruthy();
      expect(after.yours[0].attentionLabel).toBeUndefined();
      // Only the agent's new reply is news the attention sound plays for;
      // the same reply read waits without it.
      expect(before.yours[0].readyKey).toBe("reply:r1");
      expect(after.yours[0].readyKey).toBeUndefined();
      expect(before.yours[0].turnAction).toBe("not_now");
      expect(after.yours[0].turnAction).toBe("not_now");

      // Ei nyt still releases the reply, whether read here or elsewhere.
      const dismissed = {
        ...row,
        turn_mark: { state: "not_now" as const, reply_id: "r1", at },
      };
      for (const attention of ["new", "seen"] as const) {
        expect(
          section(run([dismissed], { attention: [[id, attention]] })),
        ).not.toBe("yours");
      }
      // The person's reply removes last_reply from the host's snapshot;
      // a retained seen marker must not keep the old reply waiting.
      const withoutReply = section(
        run([{ ...row, last_reply: undefined }], {
          attention: [[id, "seen"]],
        }),
      );
      // An idle worker independently needs the person's review.
      if ("spinoffs_idle" in extra) expect(withoutReply).toBe("yours");
      else expect(withoutReply).not.toBe("yours");

      // A new turn wins over the old reply before the snapshot catches up;
      // opening it during work is neutral too. Settling hands it back.
      const working = {
        ...row,
        process: "daemon_managed_live" as const,
        run_active: true,
      };
      for (const attention of ["new", "seen"] as const) {
        const active = run([working], { attention: [[id, attention]] });
        expect(section(active)).toBe("running");
        expect(active.running[0].attentionLabel).toBeUndefined();
        expect(active.running[0].turnAction).toBeUndefined();
        expect(ballOf(active.running[0])).toBe("work");
        expect(agentMark(active.running[0])).toBe("working");
        expect(
          section(
            run([{ ...working, run_active: false }], {
              attention: [[id, attention]],
            }),
          ),
        ).toBe("yours");
      }
    },
  );
  for (const replyFirst of [false, true]) {
    it(`waits for the settlement snapshot, then keeps Ei nyt on a settled background reply (status first: ${replyFirst})`, async () => {
      const id = "pi:11111111-1111-4111-8111-111111111111";
      const life = "22222222-2222-4222-8222-222222222222";
      let finish!: (value: Status) => void;
      const store = new ConversationStore(
        "person",
        new ConversationPager(),
        50,
        () =>
          new Promise<Status>((resolve) => {
            finish = resolve;
          }),
      );
      const status = (active: boolean, sequence: number) =>
        ({
          agent_id: id,
          run_active: active,
          state: active ? "accepted" : "idle",
          journal_cursor: `ev1:${life}:${sequence}`,
        }) as Status;
      const row = agent(id, {
        run_active: true,
        process: "daemon_managed_live",
        reply_wait: "none",
      });
      const snapshot = {
        agents: [row],
        workspaces: visible,
        identity: { web_identity_id: "person" },
        event_cursor: `ev1:${life}:4`,
      } as Snapshot;
      const render = () =>
        railNow({
          agents: snapshot.agents,
          snapshot,
          workspaces: visible,
          metadata: store.readMetadata(),
          daemonSessions: [],
          phase: "authenticated",
        });
      store.applySnapshot(snapshot);
      store.applyStatus(id, status(true, 4));
      expect(render().running[0].turnAction).toBeUndefined();
      if (replyFirst) store.applyStatus(id, status(false, 8));
      store.routeEvent({
        resource: { agent_id: id },
        kind: "turn.settled",
        payload: { state: "settled", native_key: "reply" },
        cursor: `ev1:${life}:8`,
        server_instance_id: life,
        sequence: 8,
        event_id: "settled",
      } as never);
      expect(render().yours).toHaveLength(0);
      expect(render().running).toHaveLength(1);
      snapshot.agents = [
        {
          ...row,
          run_active: false,
          last_reply: { id: "reply", at: "2026-11-10T00:00:00Z" },
          reply_wait: "pending",
        },
      ];
      snapshot.event_cursor = `ev1:${life}:8`;
      store.applySnapshot(snapshot);
      expect(render().yours).toHaveLength(0);
      expect(render().running).toHaveLength(1);
      snapshot.agents = [{ ...snapshot.agents[0], reply_wait: "none" }];
      store.applySnapshot(snapshot);
      // Hold the replacement read: a known-stale active status must not
      // suppress the action already justified by the settled snapshot.
      expect(store.statusStale(id)).toBe(true);
      expect(render().yours[0].turnAction).toBe("not_now");
      finish(status(false, 8));
      await Promise.resolve();
      await Promise.resolve();
      expect(render().yours[0].turnAction).toBe("not_now");
      store.applyStatus(id, status(true, 9));
      expect(render().running[0].turnAction).toBeUndefined();
      store.dispose();
    });
  }
  it("keeps a turn's section while invalidations outrun the snapshot", () => {
    // A conversation the person is not looking at, its reply read, with a
    // process it left running in an earlier turn. Its next turn's session
    // writes invalidate the status several times a second; the snapshot
    // read takes seconds on the live route. Each invalidation used to fall
    // back to the older snapshot and move the row between Käynnissä and
    // Sinun vuorosi (rail-section-flicker-background).
    const id = "pi:33333333-3333-4333-8333-333333333333";
    const life = "44444444-4444-4444-8444-444444444444";
    const store = new ConversationStore(
      "person",
      new ConversationPager(),
      50,
      () => new Promise<Status>(() => {}),
    );
    const status = (active: boolean, sequence: number) =>
      ({
        agent_id: id,
        run_active: active,
        state: active ? "accepted" : "idle",
        journal_cursor: `ev1:${life}:${sequence}`,
      }) as Status;
    const idle = agent(id, {
      run_active: false,
      process: "daemon_managed_live",
      last_reply: { id: "reply", at: "2026-11-13T00:00:00Z" },
      waiting_on: [
        {
          process_id: "proc_0001",
          name: "file-server",
          kind: "process",
          run_ids: [],
          before_turn: true,
        },
      ],
    });
    const snapshot = {
      agents: [idle],
      workspaces: visible,
      identity: { web_identity_id: "person" },
      event_cursor: `ev1:${life}:10`,
    } as Snapshot;
    store.applySnapshot(snapshot);
    store.applyStatus(id, status(false, 10));
    const section = () => {
      const rail = railNow({
        agents: snapshot.agents,
        snapshot,
        workspaces: visible,
        metadata: {
          ...store.readMetadata(),
          attention: new Map([[id, "seen"]]),
        },
        daemonSessions: [],
        phase: "authenticated",
      });
      return ids(rail.yours).includes(id)
        ? "yours"
        : ids(rail.running).includes(id)
          ? "running"
          : "quiet";
    };
    let sequence = 10;
    const invalidate = () => {
      sequence++;
      store.routeEvent({
        resource: { agent_id: id },
        kind: "snapshot.invalidated",
        payload: { reason: "native_changed" },
        cursor: `ev1:${life}:${sequence}`,
        server_instance_id: life,
        sequence,
        event_id: `invalidated-${sequence}`,
      } as never);
    };
    expect(section()).toBe("yours");
    // The turn starts; the snapshot still shows the idle conversation.
    store.applyStatus(id, status(true, 12));
    sequence = 12;
    const during: string[] = [];
    for (let n = 0; n < 4; n++) {
      invalidate();
      expect(store.statusStale(id)).toBe(true);
      during.push(section());
      store.applyStatus(id, status(true, sequence));
      during.push(section());
    }
    expect(during).toEqual(Array(8).fill("running"));
    // A snapshot read during the turn, then the turn ends.
    snapshot.agents = [{ ...idle, run_active: true, waiting_on: undefined }];
    snapshot.event_cursor = `ev1:${life}:${sequence}`;
    store.applySnapshot(snapshot);
    expect(section()).toBe("running");
    store.applyStatus(id, status(false, sequence + 1));
    sequence++;
    const after: string[] = [];
    for (let n = 0; n < 4; n++) {
      invalidate();
      after.push(section());
      store.applyStatus(id, status(false, sequence));
      after.push(section());
    }
    expect(after).toEqual(Array(8).fill("yours"));
    // The snapshot read after the turn's end agrees.
    snapshot.agents = [idle];
    snapshot.event_cursor = `ev1:${life}:${sequence}`;
    store.applySnapshot(snapshot);
    invalidate();
    expect(section()).toBe("yours");
    store.dispose();
  });
  it("lists every other conversation in Hiljaiset, newest first, across process stops", () => {
    const finished = Array.from({ length: 7 }, (_, n) =>
      agent(`quiet-${n}`, {
        run_active: false,
        changed_at: new Date((n + 1) * 86400000).toISOString(),
      }),
    );
    // A finished worktree conversation is quiet too (Jari 1.11.2026).
    const worktree = agent("worker", {
      worktree_id: "wt_worker",
      process: "confirmed_exited",
      changed_at: new Date(3.5 * 86400000).toISOString(),
    });
    const excluded = [
      agent("archived", { archive: "archived", process: "confirmed_exited" }),
      agent("working", { run_active: true }),
      agent("unread", { process: "confirmed_exited" }),
    ];
    const options = {
      selectedAgentId: "quiet-0",
      attention: [["unread", "new"]] as [string, "new"][],
    };
    const before = run([...excluded, worktree, ...finished], options);
    expect(
      ids(
        railKeyboardOrder(
          before,
          { sort: "newest", workspace: null },
          [],
          false,
          false,
        ).rows,
      ),
    ).not.toContain("archived");
    expect(ids(before.quiet)).toEqual([
      "quiet-6",
      "quiet-5",
      "quiet-4",
      "quiet-3",
      "worker",
      "quiet-2",
      "quiet-1",
      "quiet-0",
    ]);
    expect(before.quiet.find((a) => a.selected)?.agentId).toBe("quiet-0");
    expect(before.quiet.some((a) => a.kept)).toBe(false);
    for (const cause of ["idle", "restart"] as const) {
      const stopped = finished.map((a) => ({
        ...a,
        process: "confirmed_exited",
        rest: { cause, awake: false, at: "2026-10-31T00:00:00Z" },
      }));
      expect(
        ids(run([...excluded, worktree, ...stopped], options).quiet),
      ).toEqual(ids(before.quiet));
    }
    expect(
      run(excluded, {
        selectedAgentId: "archived",
        ...{ attention: options.attention },
      }).quiet,
    ).toEqual([]);
  });
  it("puts the person's turn first and keeps only live work below it", () => {
    const now = run(
      [
        agent("working", { run_active: true }),
        agent("asks", { run_active: false, pending_question: { id: "q" } }),
        agent("idle", { run_active: false }),
        agent("background", {
          run_active: false,
          waiting_on: [
            { process_id: "p", name: "npm test", kind: "process", run_ids: [] },
          ],
        }),
        agent("replied", { process: "confirmed_exited" }),
        agent("finished", { process: "confirmed_exited" }),
        agent("worker-busy", { process: "not_observed", spinoffs_working: 1 }),
        agent("archived", { run_active: true, archive: "archived" }),
        agent("hidden-workspace", {
          run_active: true,
          workspace_id: "ws_hidden000",
        }),
      ],
      { attention: [["replied", "new"]] },
    );
    expect(ids(now.yours)).toEqual(["asks", "replied"]);
    // Catalog order, not activity order: rows do not jump between turns.
    expect(ids(now.running)).toEqual(["working", "background", "worker-busy"]);
    expect(now.yours[0].question).toBe(true);
    expect(now.yours[1].question).toBe(false);
    // Background work says what it waits for.
    expect(now.running[1].detail).toContain("npm test");
  });

  it("drops a conversation whose turn ended and brings it back when its agent works", () => {
    // rail-running-after-done: Pi stays open after its turn, waiting for a
    // message. That is not work, read or not.
    const ended = agent("ended", {
      process: "daemon_managed_live",
      run_active: false,
    });
    const sessions: Session[] = [
      { agent_id: "ended", workspace_id: "ws_example00", state: "live" },
    ];
    const done = run([ended], { sessions });
    expect(ids(done.running)).toEqual([]);
    expect(ids(done.yours)).toEqual([]);
    expect(done.hints.size).toBe(0);
    // Unread, the reply is the person's turn.
    expect(
      ids(run([ended], { sessions, attention: [["ended", "new"]] }).yours),
    ).toEqual(["ended"]);
    // Written to again, it works.
    const again = run([{ ...ended, run_active: true }], { sessions });
    expect(ids(again.running)).toEqual(["ended"]);
    expect(again.running[0].activityLabel).toBe("Työskentelee");
    // Its worker works on after the turn: in sight, and saying so.
    const worker = run([{ ...ended, spinoffs_working: 1 }], { sessions });
    expect(ids(worker.running)).toEqual(["ended"]);
    expect(worker.running[0].activityLabel).toBe("Worker työskentelee");
  });

  it("gives the person the turn over a service the agent left running", () => {
    // rail-background-service-not-running (Jari 12.11.2026): a file server
    // the agent started in an earlier turn, still running and waking it,
    // does not hold a conversation that has handed the turn back.
    const at = new Date(Date.UTC(2026, 10, 12, 10, 48)).toISOString();
    const sessions: Session[] = [
      { agent_id: "served", workspace_id: "ws_example00", state: "live" },
    ];
    const service = {
      process_id: "proc_6b7c",
      name: "hilla-dell-script-review",
      kind: "process" as const,
      run_ids: [],
      before_turn: true as const,
    };
    const served = agent("served", {
      process: "daemon_managed_live",
      run_active: false,
      last_reply: { id: "r1", at },
      waiting_on: [service],
    });
    const read = run([served], { sessions, attention: [["served", "seen"]] });
    expect(ids(read.yours)).toEqual(["served"]);
    expect(ids(read.running)).toEqual([]);
    expect(read.yours[0]).toMatchObject({
      turnMark: "read",
      turnAction: "not_now",
      processCount: 1,
    });
    expect(read.yours[0].detail).toContain(
      "Taustalla käynnissä: hilla-dell-script-review",
    );
    expect(read.yours[0].detail).not.toContain("Odottaa taustatyötä");
    expect(read.hints.get("ws_example00")).toMatchObject({ kind: "attention" });
    // Unread, the same; Ei nyt moves it to Hiljaiset like any reply.
    expect(
      ids(run([served], { sessions, attention: [["served", "new"]] }).yours),
    ).toEqual(["served"]);
    const dismissed = run(
      [{ ...served, turn_mark: { state: "not_now", reply_id: "r1", at } }],
      { sessions, attention: [["served", "seen"]] },
    );
    expect(ids(dismissed.quiet)).toEqual(["served"]);

    // While the agent's turn is open, the conversation works.
    const open = run([{ ...served, run_active: true }], { sessions });
    expect(ids(open.running)).toEqual(["served"]);
    expect(open.running[0].activityLabel).toBe("Työskentelee");

    // A current-turn wait does not take back a reply handed to the person.
    // It still reports background activity, without the old-service mark.
    const waiting = { ...service, before_turn: undefined };
    const build = run([{ ...served, waiting_on: [waiting] }], {
      sessions,
      attention: [["served", "seen"]],
    });
    expect(ids(build.yours)).toEqual(["served"]);
    expect(build.yours[0].activity).toBe("waiting_background");
    expect(build.yours[0].turnMark).toBe("read");
    expect(build.yours[0].processCount).toBe(1);
    // So is a Taskfleet wait for a worker, whenever it was started.
    const worker = run(
      [
        {
          ...served,
          waiting_on: [{ ...service, kind: "taskfleet_wait", run_ids: ["r"] }],
        },
      ],
      { sessions, attention: [["served", "seen"]] },
    );
    expect(ids(worker.yours)).toEqual(["served"]);
    // A worker the agent waits for is a worker, not a process of the mark.
    expect(worker.yours[0].processCount).toBeUndefined();
    // A turn waiting for a build while an old service also runs still waits.
    const both = run([{ ...served, waiting_on: [service, waiting] }], {
      sessions,
      attention: [["served", "seen"]],
    });
    expect(ids(both.yours)).toEqual(["served"]);
    expect(both.yours[0]).toMatchObject({ processCount: 2 });
  });

  it("marks a running process in the row", () => {
    // mark-hides-background-work: a read reply with a service behind it,
    // and a quiet conversation whose process does not wake the agent.
    const at = new Date(Date.UTC(2026, 10, 12, 10, 48)).toISOString();
    const sessions: Session[] = [
      { agent_id: "served", workspace_id: "ws_example00", state: "live" },
      { agent_id: "sleeper", workspace_id: "ws_example00", state: "live" },
      { agent_id: "plain", workspace_id: "ws_example00", state: "live" },
    ];
    const served = agent("served", {
      process: "daemon_managed_live",
      run_active: false,
      last_reply: { id: "r1", at },
      waiting_on: [
        {
          process_id: "proc_6b7c",
          name: "vite --port 5174",
          kind: "process",
          run_ids: [],
          before_turn: true,
        },
      ],
    });
    const sleeper = agent("sleeper", {
      process: "daemon_managed_live",
      run_active: false,
      waiting_on: [],
      non_waking_processes: [{ process_id: "proc_9a8b", name: "sleep 900" }],
    });
    const plain = agent("plain", {
      process: "daemon_managed_live",
      run_active: false,
      waiting_on: [],
    });
    const options = {
      sessions,
      attention: [["served", "seen"]] as [string, "seen"][],
    };
    const on = run([served, sleeper, plain], options);
    // The read row keeps its place and its read mark; its mark counts the process.
    expect(ids(on.yours)).toEqual(["served"]);
    expect(on.yours[0]).toMatchObject({
      turnMark: "read",
      processCount: 1,
    });
    expect(agentMark(on.yours[0])).toBe("read");
    // The non-waking process does not pull its row out of Hiljaiset, but the
    // row says it runs.
    expect(ids(on.running)).toEqual([]);
    const onSleeper = on.quiet.find((r) => r.agentId === "sleeper");
    expect(onSleeper).toMatchObject({ processCount: 1 });
    expect(onSleeper?.detail).toContain("Taustalla käynnissä: sleep 900");
    expect(on.quiet.find((r) => r.agentId === "plain")?.processCount).toBe(
      undefined,
    );
    // A lost connection does not claim a process still runs.
    const stale = run([served, sleeper], {
      ...options,
      phase: "stale",
    });
    expect(
      [...stale.yours, ...stale.running, ...stale.quiet].some(
        (r) => r.processCount,
      ),
    ).toBe(false);
  });

  it("keeps a worker waiting at its own prompt in sight without pulsing", () => {
    const now = run([
      agent("worker-idle", { process: "not_observed", spinoffs_idle: 1 }),
      agent("worker-mixed", {
        process: "not_observed",
        spinoffs_working: 1,
        spinoffs_idle: 1,
      }),
    ]);
    expect(ids(now.yours)).toEqual(["worker-idle"]);
    expect(ids(now.running)).toEqual(["worker-mixed"]);
    expect(now.yours[0].spinoffWorking).toBe(false);
    expect(now.running[0].spinoffWorking).toBe(true);
  });

  it("carries the host's last change and keeps a crashed Pi in sight as failed", () => {
    const now = run([
      agent("working", {
        run_active: true,
        changed_at: "2026-10-29T10:00:00.000Z",
      }),
      agent("crashed", {
        process: "not_observed",
        rest: { cause: "crash", at: "2026-10-29T10:05:00Z" },
      }),
      agent("rested", {
        process: "not_observed",
        rest: { cause: "idle", at: "2026-10-29T10:05:00Z" },
      }),
    ]);
    expect(ids(now.running)).toEqual(["working", "crashed"]);
    expect(now.running[0].changedAt).toBe(Date.parse("2026-10-29T10:00:00Z"));
    expect(now.running[0].workspaceName).toBe("kotisivu");
    expect(now.running[0].failed).toBeUndefined();
    expect(now.running[1].changedAt).toBeUndefined();
    expect(now.running[1].failed).toBe(true);
    expect(now.running[1].detail).toContain("Pi kaatui");
    // A failed row is not live work in its workspace's hint.
    expect(now.hints.get("ws_example00")?.count).toBe(1);
  });

  it("shows a crashed browser conversation as failed though its handle is listed", () => {
    const crashed = agent("browser", {
      run_active: false,
      capabilities: {
        agent_resume: { state: "supported", reason_code: "browser_origin" },
      },
      rest: { cause: "crash", at: "2026-10-29T10:05:00Z" },
    });
    const listed = (rest: Agent["rest"], runActive = false) =>
      run([{ ...crashed, rest, run_active: runActive }], {
        sessions: [
          {
            agent_id: "browser",
            workspace_id: "ws_example00",
            state: "stopped",
          },
        ],
      }).running;
    expect(listed(crashed.rest)[0].failed).toBe(true);
    // Woken by the person's typing, Pi is up again: not failed any more,
    // and in Käynnissä only once it works.
    const awake: Agent["rest"] = {
      cause: "crash",
      at: "2026-10-29T10:05:00Z",
      awake: true,
    };
    expect(listed(awake)).toEqual([]);
    expect(listed(awake, true)[0].failed).toBeUndefined();
  });

  it("keeps a turn cut by a daemon restart in sight until it is continued", () => {
    const rest: Agent["rest"] = {
      cause: "restart",
      at: "2026-10-31T10:21:00Z",
    };
    const now = run([
      agent("cut", { process: "not_observed", rest, interrupted_turn: true }),
      agent("rested", { process: "not_observed", rest }),
    ]);
    expect(ids(now.running)).toEqual(["cut"]);
    expect(now.running[0].failed).toBe(true);
    expect(now.running[0].detail).toContain("Työ katkesi kesken");
    expect(now.hints.get("ws_example00")).toBeUndefined();
    // Woken by typing, or told with the person's message, it is not cut any more.
    expect(
      run([
        agent("cut", {
          process: "not_observed",
          rest: { ...rest, awake: true },
          interrupted_turn: true,
        }),
      ]).running,
    ).toEqual([]);
    // A stop the person asked for cut it by choice.
    expect(
      run([
        agent("stopped", {
          process: "not_observed",
          rest: { ...rest, cause: "person" },
          interrupted_turn: true,
        }),
      ]).running,
    ).toEqual([]);
    // A crash that cut the turn says it crashed.
    expect(
      run([
        agent("crashed", {
          process: "not_observed",
          rest: { ...rest, cause: "crash" },
          interrupted_turn: true,
        }),
      ]).running[0].detail,
    ).toContain("Pi kaatui");
  });

  it("shows an error turn and a failed worker as failed, and work that runs again as working", () => {
    const now = run(
      [
        agent("error-turn", { run_active: false, failure: "turn_error" }),
        // Its worker made it live; the failed run keeps it in sight.
        agent("worker-failed", {
          process: "not_observed",
          failure: "worker_failed",
        }),
        agent("retrying", { run_active: true, failure: "turn_error" }),
        agent("replied", { run_active: false, failure: "turn_error" }),
      ],
      { attention: [["replied", "new"]] },
    );
    expect(ids(now.yours)).toEqual(["worker-failed", "replied"]);
    expect(now.yours.every((row) => row.failed)).toBe(true);
    expect(ids(now.running)).toEqual(["retrying"]);
    expect(ids(now.quiet)).toEqual(["error-turn"]);
    expect(now.quiet[0].failed).toBe(true);
    expect(now.running[0].failed).toBeUndefined();
    // Both failures needing the person contribute attention, not live work.
    expect(now.hints.get("ws_example00")).toMatchObject({
      kind: "attention",
      count: 2,
    });
  });

  it("a message that did not arrive waits for the person, also over a cut turn", () => {
    const row = agent("cut", {
      process: "not_observed",
      run_active: false,
      interrupted_turn: true,
      rest: { cause: "restart", at: "2026-11-22T10:00:00Z", awake: false },
      failure: "undelivered",
    });
    expect(ids(run([row]).yours)).toEqual(["cut"]);
    const dismissed = run([
      {
        ...row,
        turn_mark: { state: "not_now", at: "2026-11-22T10:01:00Z" },
      },
    ]);
    expect(ids(dismissed.yours)).toEqual([]);
  });

  it.each(["running", "quiet"] as const)(
    "a stopped worker needs the person despite the agent's %s choice",
    (section) => {
      for (const stopped of [
        { failure: "worker_failed" as const },
        { spinoffs_idle: 1 },
      ]) {
        const row = agent("stopped", {
          process: "not_observed",
          run_active: false,
          agent_section: { section, at: "2026-11-22T10:00:00Z" },
          ...stopped,
        });
        expect(ids(run([row]).yours)).toEqual(["stopped"]);
        expect(run([row]).running).toEqual([]);
        // Preserved work needs action, but the person's dismissal still wins.
        const dismissed = run([
          {
            ...row,
            turn_mark: { state: "not_now", at: "2026-11-22T10:01:00Z" },
          },
        ]);
        expect(ids(dismissed.quiet)).toEqual(["stopped"]);
        expect(dismissed.running).toEqual([]);
        // Another worker genuinely working must not be hidden by a failure.
        expect(ids(run([{ ...row, spinoffs_working: 1 }]).running)).toEqual([
          "stopped",
        ]);
      }
    },
  );

  it.each(["crash", "restart"] as const)(
    "an idle worker does not hide its parent's %s interruption",
    (cause) => {
      const now = run([
        agent("parent-down", {
          process: "not_observed",
          spinoffs_idle: 1,
          rest: { cause, at: "2026-11-22T10:00:00Z" },
          interrupted_turn: true,
        }),
      ]);
      expect(now.yours).toEqual([]);
      expect(now.running).toMatchObject([
        { agentId: "parent-down", failed: true },
      ]);
    },
  );

  it("keeps the rows through a lost connection without claiming they work", () => {
    const now = run([agent("working", { run_active: true })], {
      phase: "stale",
    });
    expect(ids(now.running)).toEqual(["working"]);
    expect(now.running[0].activity).not.toBe("working");
    expect(now.running[0].spinoffWorking).toBe(false);
  });

  it("opens browser, resumable and worktree conversations in their workspace", () => {
    const agents = [
      agent("native", { run_active: true }),
      agent("browser", { run_active: true, worktree_id: "wt_example00" }),
      agent("resumable", {
        run_active: true,
        capabilities: {
          agent_resume: { state: "supported", reason_code: "supported" },
        },
      }),
    ];
    expect(
      run(agents, {
        sessions: [
          { agent_id: "browser", workspace_id: "wt_example00", state: "live" },
        ],
      }).running.map((r) => r.href),
    ).toEqual([
      "/agents/native",
      "/workspaces/ws_example00?conversation=browser",
      "/workspaces/ws_example00?conversation=resumable",
    ]);
  });

  it("drops a conversation the catalog removed unless this tab runs it", () => {
    const now = run(
      [
        agent("removed", { process: "confirmed_exited" }),
        agent("started", { process: "confirmed_exited" }),
      ],
      {
        attention: [
          ["removed", "new"],
          ["started", "new"],
        ],
        sessions: [
          { agent_id: "started", workspace_id: "ws_example00", state: "live" },
        ],
        catalog: [],
      },
    );
    expect(ids(now.yours)).toEqual(["started"]);
  });

  it("puts a new conversation in Sinun vuorosi until its first message is written", () => {
    // Opened with +: its Pi waits for the first message, no history yet.
    const fresh = agent("fresh", {
      history: "missing",
      process: "daemon_managed_live",
      run_active: false,
      title: { display: "Uusi keskustelu", source: "new_conversation" },
    });
    const sessions: Session[] = [
      { agent_id: "fresh", workspace_id: "ws_example00", state: "live" },
    ];
    let now = run([fresh], { sessions });
    expect(ids(now.yours)).toEqual(["fresh"]);
    expect(ids(now.quiet)).toEqual([]);
    // Written and at work, it runs; a crash before the history stays failed.
    now = run([{ ...fresh, run_active: true }], { sessions });
    expect(ids(now.running)).toEqual(["fresh"]);
    now = run(
      [
        {
          ...fresh,
          process: "confirmed_exited",
          rest: { cause: "crash", awake: false, at: "2026-11-07T00:00:00Z" },
        },
      ],
      { sessions },
    );
    expect(now.running[0]).toMatchObject({ agentId: "fresh", failed: true });
    // Ei nyt names no reply and moves it to Hiljaiset.
    now = run(
      [
        {
          ...fresh,
          turn_mark: { state: "not_now", at: "2026-11-07T00:00:00Z" },
        },
      ],
      { sessions },
    );
    expect(ids(now.quiet)).toEqual(["fresh"]);
  });

  it("hints each workspace with its strongest state", () => {
    const now = run(
      [
        agent("a", { run_active: true }),
        agent("b", { run_active: false, pending_question: { id: "q" } }),
        agent("c", { workspace_id: "ws_example01", run_active: false }),
        agent("d", {
          workspace_id: "ws_example01",
          run_active: false,
          waiting_on: [
            { process_id: "p", name: "w", kind: "taskfleet_wait", run_ids: [] },
          ],
        }),
      ],
      {},
    );
    expect(now.hints.get("ws_example00")).toMatchObject({
      kind: "attention",
      count: 1,
    });
    // A conversation that only waits for a message is not counted.
    expect(now.hints.get("ws_example01")).toMatchObject({
      kind: "background",
      count: 1,
    });
  });
});

describe("raise and Ei nyt", () => {
  const at = (minute: number) =>
    new Date(Date.UTC(2026, 10, 6, 9, minute)).toISOString();
  const idle = (id: string, extra: Partial<Agent> = {}) =>
    agent(id, { process: "confirmed_exited", run_active: false, ...extra });

  it("keeps a read reply in Sinun vuorosi until Ei nyt, and back with the next reply", () => {
    const read = idle("read", { last_reply: { id: "r1", at: at(1) } });
    let now = run([read], { attention: [["read", "seen"]] });
    expect(ids(now.yours)).toEqual(["read"]);
    expect(now.yours[0]).toMatchObject({
      turnMark: "read",
      turnAction: "not_now",
    });
    const dismissed = {
      ...read,
      turn_mark: { state: "not_now" as const, at: at(2), reply_id: "r1" },
    };
    now = run([dismissed], { attention: [["read", "seen"]] });
    expect(ids(now.yours)).toEqual([]);
    expect(now.quiet[0]).toMatchObject({
      agentId: "read",
      turnAction: "raise",
    });
    // Ei nyt said on another device answers a reply never shown here.
    now = run([dismissed], { attention: [["read", "new"]] });
    expect(ids(now.yours)).toEqual([]);
    expect(now.quiet[0].attentionLabel).toBeUndefined();
    // A seen entry whose reply the snapshot no longer names does not wait.
    now = run([idle("read")], {
      attention: [["read", "seen"]],
    });
    expect(ids(now.yours)).toEqual([]);
    const replied = { ...dismissed, last_reply: { id: "r2", at: at(5) } };
    now = run([replied], { attention: [["read", "new"]] });
    expect(ids(now.yours)).toEqual(["read"]);
  });

  it("leads Sinun vuorosi with the newest raise until a reply takes its place", () => {
    const reply = idle("reply", { last_reply: { id: "r1", at: at(1) } });
    const older = idle("older", { turn_mark: { state: "raised", at: at(2) } });
    const newer = idle("newer", { turn_mark: { state: "raised", at: at(3) } });
    let now = run([reply, older, newer], {
      attention: [["reply", "new"]],
    });
    expect(ids(now.yours)).toEqual(["newer", "older", "reply"]);
    expect(now.yours[0]).toMatchObject({
      turnMark: "raised",
      turnAction: "lower",
      activityLabel: "Nostit Sinun vuoroosi",
    });
    expect(now.yours[2]).toMatchObject({ turnAction: "not_now" });
    // The agent answered after the raise: the reply stands in its place.
    const answered = { ...older, last_reply: { id: "r9", at: at(4) } };
    now = run([answered], { attention: [["older", "seen"]] });
    expect(now.yours[0]).toMatchObject({
      agentId: "older",
      turnMark: "read",
      turnAction: "not_now",
    });
  });

  it("shows a raised conversation at work in Käynnissä and offers nothing there", () => {
    const working = agent("working", {
      run_active: true,
      turn_mark: { state: "raised", at: at(2) },
    });
    const asks = agent("asks", { pending_question: { id: "q1" } as never });
    const now = run([working, asks]);
    expect(ids(now.running)).toEqual(["working"]);
    expect(now.running[0].turnAction).toBeUndefined();
    expect(now.running[0].turnMark).toBeUndefined();
    expect(
      now.yours.find((r) => r.agentId === "asks")?.turnAction,
    ).toBeUndefined();
  });
});

describe("the agent's own section choice", () => {
  const at = (minute: number) =>
    new Date(Date.UTC(2026, 10, 17, 9, minute)).toISOString();
  const reply = { id: "r1", at: at(5) };
  const choose = (section: "yours" | "running" | "quiet") => ({
    agent_section: { section, at: at(4) },
  });
  const section = (now: ReturnType<typeof run>, id: string) =>
    (["yours", "running", "quiet"] as const).find((key) =>
      ids(now[key]).includes(id),
    );
  const worker = { spinoffs_working: 1 };
  const waits = {
    process: "daemon_managed_live" as const,
    control: "writable" as const,
    run_active: false,
    waiting_on: [
      {
        process_id: "proc_wait",
        name: "taskfleet run wait",
        kind: "process" as const,
        run_ids: [],
      },
    ],
  };

  it.each([
    ["no choice", {}, "yours", "yours"],
    ["yours", choose("yours"), "yours", "yours"],
    ["running", choose("running"), "running", "yours"],
    ["quiet", choose("quiet"), "running", "quiet"],
  ] satisfies [string, Partial<Agent>, string, string][])(
    "places a new reply with %s: %s while a worker works, %s once nothing runs",
    (_name, extra, withWork, idle) => {
      for (const attention of ["new", "seen"] as const) {
        const working = agent("c", { last_reply: reply, ...worker, ...extra });
        const done = agent("c", {
          process: "confirmed_exited",
          run_active: false,
          last_reply: reply,
          ...extra,
        });
        expect(
          section(run([working], { attention: [["c", attention]] }), "c"),
        ).toBe(withWork);
        expect(
          section(run([done], { attention: [["c", attention]] }), "c"),
        ).toBe(idle);
      }
    },
  );

  it("defaults a reply with a verified wake wait to running until it ends", () => {
    const waiting = agent("c", {
      last_reply: reply,
      ...waits,
      reply_wait: "live",
    });
    const view = (row: Agent) => run([row], { attention: [["c", "new"]] });
    expect(section(view(waiting), "c")).toBe("running");
    expect(view(waiting).running[0].attentionLabel).toBeUndefined();
    expect(section(view({ ...waiting, ...choose("yours") }), "c")).toBe(
      "yours",
    );
    expect(section(view({ ...waiting, reply_wait: "none" }), "c")).toBe(
      "yours",
    );
    expect(
      section(view({ ...waiting, reply_wait: "none", waiting_on: [] }), "c"),
    ).toBe("yours");
    expect(
      section(
        view({
          ...waiting,
          last_reply: { id: "r2", at: at(7) },
          turn_mark: { state: "raised", at: at(6) },
        }),
        "c",
      ),
    ).toBe("yours");
    expect(
      section(
        view({
          ...waiting,
          ...choose("yours"),
          turn_mark: { state: "not_now", at: at(6), reply_id: "r1" },
        }),
        "c",
      ),
    ).toBe("running");
  });

  it("puts a wake-only reply in Quiet, without overriding live work or choices", () => {
    // A wake alone works even after an idle stop or daemon restart.
    const woken = agent("c", {
      last_reply: reply,
      process: "confirmed_exited",
      run_active: false,
      wakes: [
        {
          id: "wk_0123456789abcdef",
          at: at(9),
          note: "n",
          set_by: "agent",
          set_at: at(1),
        },
      ],
    });
    const view = (row: Agent) => run([row], { attention: [["c", "new"]] });
    expect(section(view(woken), "c")).toBe("quiet");
    expect(view(woken).quiet[0].readyKey).toBeUndefined();
    expect(section(view({ ...woken, ...worker }), "c")).toBe("running");
    expect(section(view({ ...woken, ...waits, reply_wait: "live" }), "c")).toBe(
      "running",
    );
    expect(section(view({ ...woken, ...choose("running") }), "c")).toBe(
      "running",
    );
    expect(section(view({ ...woken, ...choose("yours") }), "c")).toBe("yours");
    expect(
      section(
        view({ ...woken, turn_mark: { state: "raised", at: at(6) } }),
        "c",
      ),
    ).toBe("yours");
    expect(
      section(
        view({
          ...woken,
          ...choose("running"),
          turn_mark: { state: "not_now", at: at(6), reply_id: "r1" },
        }),
        "c",
      ),
    ).toBe("quiet");
    // A reply after the final wake fires is new even after Ei nyt.
    expect(
      section(
        view({
          ...woken,
          wakes: undefined,
          last_reply: { id: "r2", at: at(10) },
          turn_mark: { state: "not_now", at: at(6), reply_id: "r1" },
        }),
        "c",
      ),
    ).toBe("yours");
    // A cancelled wake no longer holds an explicit Running choice.
    expect(
      section(view({ ...woken, ...choose("running"), wakes: undefined }), "c"),
    ).toBe("yours");
  });

  it("keeps a running choice in Käynnissä while the agent waits on background work", () => {
    const sessions = [
      { agent_id: "c", workspace_id: "ws_example00" } as Session,
    ];
    const plain = agent("c", { last_reply: reply, ...waits });
    const chosen = { ...plain, ...choose("running") };
    expect(
      section(run([plain], { attention: [["c", "new"]], sessions }), "c"),
    ).toBe("yours");
    const now = run([chosen], { attention: [["c", "new"]], sessions });
    expect(section(now, "c")).toBe("running");
    expect(now.running[0].attentionLabel).toBeUndefined();
  });

  it("lets the person's marks, a question and a running turn win over the choice", () => {
    const quiet = agent("c", {
      process: "confirmed_exited",
      run_active: false,
      last_reply: reply,
      ...choose("quiet"),
    });
    // Nosta brings the agent's quiet choice back to Sinun vuorosi.
    const raised = {
      ...quiet,
      turn_mark: { state: "raised" as const, at: at(6) },
    };
    expect(section(run([raised], { attention: [["c", "new"]] }), "c")).toBe(
      "yours",
    );
    // Ei nyt holds against the agent's yours.
    const dismissed = {
      ...quiet,
      ...choose("yours"),
      turn_mark: { state: "not_now" as const, at: at(6), reply_id: "r1" },
    };
    expect(section(run([dismissed], { attention: [["c", "new"]] }), "c")).toBe(
      "quiet",
    );
    // A native question is the person's turn whatever the agent chose.
    const asks = agent("c", {
      last_reply: reply,
      pending_question: { id: "q1" } as never,
      ...choose("quiet"),
    });
    expect(section(run([asks]), "c")).toBe("yours");
    // A turn that ended in an error claims the person's turn as without the
    // choice.
    const failed = { ...quiet, failure: "turn_error" as const };
    expect(section(run([failed], { attention: [["c", "new"]] }), "c")).toBe(
      "yours",
    );
    // A new turn is working until it ends, whatever the last choice said.
    const working = agent("c", {
      run_active: true,
      last_reply: reply,
      ...choose("quiet"),
    });
    expect(section(run([working], { attention: [["c", "new"]] }), "c")).toBe(
      "running",
    );
  });
});

describe("what the mark shows the agent waits for (Merkissä)", () => {
  const processWait = {
    process_id: "proc_build",
    name: "npm test",
    kind: "process" as const,
    run_ids: [],
  };
  const future = () => new Date(Date.now() + 60 * 60 * 1000).toISOString();
  const wake = () => ({
    id: "wk_0123456789abcdef",
    at: future(),
    note: "muistuta",
    set_by: "agent" as const,
    set_at: new Date().toISOString(),
  });
  it("marks workers, a process and a wake as waiting for something else", () => {
    const workers = run([
      agent("w", {
        process: "daemon_managed_live",
        run_active: false,
        spinoffs_working: 2,
      }),
    ]).running[0];
    expect(workers.waitTarget).toBe("worker");
    expect(agentMark(workers)).toBe("background");

    const process = run([
      agent("p", {
        process: "daemon_managed_live",
        run_active: false,
        waiting_on: [processWait],
      }),
    ]).running[0];
    expect(process.waitTarget).toBe("process");
    expect(agentMark(process)).toBe("background");
    expect(process.detail).toContain("npm test");

    const woken = run([
      agent("k", {
        process: "daemon_managed_live",
        run_active: false,
        last_reply: { id: "r1", at: new Date().toISOString() },
        wakes: [wake()],
      }),
    ]).quiet[0];
    expect(woken.waitTarget).toBe("wake");
    expect(woken.activityLabel).toBe("Odottaa herätystä");
    expect(agentMark(woken)).toBe("background");
  });
  it("picks the first wait and leaves the rest in the details", () => {
    const both = run([
      agent("b", {
        process: "daemon_managed_live",
        run_active: false,
        spinoffs_working: 2,
        waiting_on: [processWait],
        wakes: [wake()],
      }),
    ]).running[0];
    expect(both.waitTarget).toBe("worker");
    expect(both.detail).toContain("npm test");
    expect(both.detail).toContain("2 workeria");

    const processWake = run([
      agent("pw", {
        process: "daemon_managed_live",
        run_active: false,
        waiting_on: [processWait],
        wakes: [wake()],
      }),
    ]).running[0];
    expect(processWake.waitTarget).toBe("process");
    expect(processWake.wakeAt).toBeDefined();
  });
  it("keeps the person's own turn mark over every other wait", () => {
    const asked = run([
      agent("q", {
        process: "daemon_managed_live",
        run_active: false,
        waiting_on: [processWait],
        wakes: [wake()],
        pending_question: { request_id: "q1", question_kind: "question" },
      }),
    ]).yours[0];
    expect(agentMark(asked)).toBe("waiting");

    const reply = new Date().toISOString();
    const read = run(
      [
        agent("r", {
          process: "daemon_managed_live",
          run_active: false,
          waiting_on: [processWait],
          last_reply: { id: "r1", at: reply },
        }),
      ],
      { attention: [["r", "seen"]] },
    ).yours[0];
    expect(agentMark(read)).toBe("read");
  });
});

describe("scheduled wake on the row", () => {
  const at = (hour: number) =>
    new Date(Date.UTC(2026, 10, 19, hour)).toISOString();
  const pending = {
    id: "wk_0123456789abcdef",
    at: at(7),
    note: "muistuta",
    set_by: "agent" as const,
    set_at: at(0),
  };
  const later = { ...pending, id: "wk_fedcba9876543210", at: at(20) };
  const done = { process: "confirmed_exited" as const, run_active: false };
  const row = (now: ReturnType<typeof run>, id: string) =>
    [...now.yours, ...now.running, ...now.quiet].find((r) => r.agentId === id);

  it("a waiting conversation shows its next wake, not its age", () => {
    const waiting = agent("w", {
      ...done,
      changed_at: at(1),
      last_reply: { id: "r1", at: at(1) },
      agent_section: { section: "quiet", at: at(1) },
      wakes: [pending, later],
    });
    const on = run([waiting], { attention: [["w", "new"]] });
    expect(ids(on.quiet)).toEqual(["w"]);
    expect(row(on, "w")?.wakeAt).toBe(Date.parse(pending.at));
  });

  it("a fired wake leaves the row: an unread reply it started shows its age", () => {
    // A wake fires and leaves the pending list; the snapshot no longer says
    // anything of it, and the row carries no wake time.
    const woken = agent("v", {
      ...done,
      changed_at: at(8),
      last_reply: { id: "r2", at: at(8) },
    });
    const now = run([woken], { attention: [["v", "new"]] });
    expect(ids(now.yours)).toEqual(["v"]);
    expect(row(now, "v")?.wakeAt).toBeUndefined();
    expect(row(now, "v")?.changedAt).toBe(Date.parse(at(8)));
  });
});
