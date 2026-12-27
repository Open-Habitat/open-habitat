import { act, render, renderHook } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import type { AgentNavModel } from "../components/Navigation";
import type { ConversationPager } from "./conversationPager";
import {
  ConversationStore,
  useConversationMetadata,
} from "./conversationStore";
import type { Status } from "./conversations";
import { NextWaitingDock } from "./NextWaitingDock";
import { useNextWaitingWindow } from "./nextWaiting";

const idle = { state: "idle", run_active: false } as Status;
const running = { ...idle, state: "accepted", run_active: true } as Status;
const settled = {
  ...idle,
  turn_settled: { state: "settled", native_key: "reply", observed_at: "now" },
} as Status;
type Props = {
  id: string;
  status: Status;
  stale: boolean;
  archived?: boolean;
};
function setup() {
  const initialProps: Props = { id: "a", status: idle, stale: false };
  return renderHook(
    ({ id, status, stale, archived = false }: Props) =>
      useNextWaitingWindow(id, status, stale, archived),
    { initialProps },
  );
}
describe("accepted-send and arrival window", () => {
  it("opens on return to a working conversation after its first fresh status", () => {
    const { result, rerender } = setup();
    rerender({ id: "b", status: running, stale: true });
    expect(result.current.open).toBe(false);
    rerender({ id: "b", status: running, stale: false });
    expect(result.current.open).toBe(true);
    rerender({ id: "b", status: settled, stale: false });
    expect(result.current.open).toBe(false);
    rerender({ id: "b", status: running, stale: false });
    expect(result.current.open).toBe(false);
    rerender({ id: "a", status: running, stale: false });
    expect(result.current.open).toBe(true);
  });
  it("opens on acceptance before running, ends at a fast settled turn and never reopens from status alone", () => {
    const { result, rerender } = setup();
    act(() => result.current.outcome("pending"));
    expect(result.current.open).toBe(false);
    act(() => result.current.outcome("accepted"));
    expect(result.current.open).toBe(true);
    rerender({ id: "a", status: settled, stale: false });
    expect(result.current.open).toBe(false);
    rerender({ id: "a", status: running, stale: false });
    expect(result.current.open).toBe(false);
  });
  it("a late acknowledgement cannot reopen a finished turn", () => {
    const { result, rerender } = setup();
    act(() => result.current.outcome("pending"));
    rerender({ id: "a", status: settled, stale: false });
    act(() => result.current.outcome("accepted"));
    expect(result.current.open).toBe(false);
  });
  it("keeps a direct-send slot through earlier settlement but releases it for a handled command", () => {
    const { result, rerender } = setup();
    act(() => result.current.outcome("direct-send", "new"));
    rerender({
      id: "a",
      status: { ...settled, command_id: "old" },
      stale: false,
    });
    expect(result.current.direct).toBe(true);
    expect(result.current.open).toBe(false);
    rerender({
      id: "a",
      status: { ...idle, command_id: "new", send_receipt: "accepted" },
      stale: false,
    });
    act(() => result.current.outcome("accepted"));
    expect(result.current.reserved).toBe(false);
    expect(result.current.open).toBe(false);
  });
  it("does not drop the initial work slot when a message queues behind it", () => {
    const { result, rerender } = setup();
    act(() => result.current.outcome("direct-send", "new"));
    rerender({
      id: "a",
      status: { ...running, command_id: "new" },
      stale: false,
    });
    act(() => result.current.outcome("pending"));
    expect(result.current.direct).toBe(true);
    rerender({ id: "a", status: settled, stale: false });
    expect(result.current.reserved).toBe(false);
  });
  it("drops old-visit replies, even after returning to the same conversation", () => {
    const { result, rerender } = setup();
    const old = result.current.outcome;
    act(() => {
      old("pending");
      old("accepted");
    });
    rerender({ id: "b", status: idle, stale: false });
    expect(result.current.open).toBe(false);
    rerender({ id: "a", status: idle, stale: false });
    act(() => old("accepted"));
    expect(result.current.open).toBe(false);
  });
  it("does not mistake stale status for turn end, but closes on failure or confirmed idle", () => {
    const { result, rerender } = setup();
    rerender({ id: "a", status: running, stale: false });
    act(() => {
      result.current.outcome("pending");
      result.current.outcome("accepted");
    });
    rerender({ id: "a", status: idle, stale: true });
    expect(result.current.open).toBe(false);
    rerender({ id: "a", status: running, stale: false });
    expect(result.current.open).toBe(true);
    act(() => result.current.outcome("failed"));
    expect(result.current.open).toBe(false);
    act(() => {
      result.current.outcome("pending");
      result.current.outcome("accepted");
    });
    rerender({ id: "a", status: idle, stale: false });
    expect(result.current.open).toBe(false);
  });
  it("closes when the conversation is archived, even while its turn runs", () => {
    const { result, rerender } = setup();
    rerender({ id: "a", status: running, stale: false, archived: false });
    act(() => {
      result.current.outcome("pending");
      result.current.outcome("accepted");
    });
    expect(result.current.open).toBe(true);
    rerender({ id: "a", status: running, stale: false, archived: true });
    expect(result.current.open).toBe(false);
  });
});

describe("next-waiting row through crossed status reads", () => {
  const agent = "pi:00000001-1111-4111-8111-111111111111";
  const other = "pi:00000002-2222-4222-8222-222222222222";
  const life = "11111111-1111-4111-8111-111111111111";
  const waitingRow = (id: string, title: string): AgentNavModel => ({
    agentId: id,
    href: `/c/${id}`,
    title,
    activityLabel: "",
    controlLabel: "",
  });
  const yours = [waitingRow(agent, "Current"), waitingRow(other, "Other")];
  const statusAt = (
    sequence: number,
    state = "accepted",
    extra: Partial<Status> = {},
  ) =>
    ({
      agent_id: agent,
      state,
      run_active: state === "accepted",
      journal_cursor: `ev1:${life}:${sequence}`,
      ...extra,
    }) as Status;
  function controlledStore() {
    const reads: { resolve: (status: Status) => void }[] = [];
    const statusReader = vi.fn(
      (_id: string) =>
        new Promise<Status>((resolve) => {
          reads.push({ resolve });
        }),
    );
    const store = new ConversationStore(
      "person",
      { cancelAll: vi.fn() } as unknown as ConversationPager,
      50,
      statusReader,
    );
    return { store, reads };
  }
  function Harness({
    store,
    id,
    outcome,
  }: {
    store: ConversationStore;
    id: string;
    outcome: { current?: ReturnType<typeof useNextWaitingWindow>["outcome"] };
  }) {
    const metadata = useConversationMetadata(store);
    const status = metadata.statuses.get(id);
    const stale = metadata.staleStatuses.has(id);
    const window = useNextWaitingWindow(id, status, stale, false);
    outcome.current = window.outcome;
    return (
      <MemoryRouter>
        <NextWaitingDock
          next={{ yours }}
          agentId={id}
          open={window.open}
          reserve={window.reserved}
        />
      </MemoryRouter>
    );
  }
  const offered = (container: HTMLElement) => {
    const row = container.querySelector(".ah-next-waiting");
    return (
      !!row &&
      row.getAttribute("data-reserved") === null &&
      !row.hasAttribute("inert") &&
      row.getAttribute("data-testid") === "next-waiting"
    );
  };
  const pendingEvent = (sequence: number) =>
    ({
      resource: { agent_id: agent },
      kind: "command.changed",
      payload: { acceptance: "pending" },
      cursor: `ev1:${life}:${sequence}`,
      server_instance_id: life,
      sequence,
      event_id: `evt_${sequence}`,
    }) as never;
  async function crossedReads({
    store,
    reads,
    fresh,
    delivered,
    check,
    container,
  }: {
    store: ConversationStore;
    reads: { resolve: (status: Status) => void }[];
    fresh: (round: number) => Status;
    delivered: (round: number) => Status;
    check: () => void;
    container: HTMLElement;
  }) {
    for (let round = 0; round < 3; round++) {
      act(() => store.routeEvent(pendingEvent(round + 1), agent));
      expect(store.statusStale(agent)).toBe(true);
      // The real invalidation keeps the slot but does not offer the action.
      expect(container.querySelector(".ah-next-waiting")).not.toBeNull();
      expect(offered(container)).toBe(false);
      act(() => {
        store.applyStatus(agent, fresh(round));
      });
      check();
      expect(store.statusStale(agent)).toBe(false);
      const read = reads.shift();
      expect(read).toBeDefined();
      await act(async () => {
        read?.resolve(delivered(round));
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      check();
      expect(store.statusStale(agent)).toBe(false);
    }
  }
  it("keeps the accepted-send offer visible through crossed reads", async () => {
    const { store, reads } = controlledStore();
    store.applyStatus(agent, statusAt(0, "idle"));
    const outcome: {
      current?: ReturnType<typeof useNextWaitingWindow>["outcome"];
    } = {};
    const { container } = render(
      <Harness store={store} id={agent} outcome={outcome} />,
    );
    const command = "command-accepted";
    act(() => {
      outcome.current?.("pending");
      outcome.current?.("direct-send", command);
      outcome.current?.("accepted");
    });
    expect(offered(container)).toBe(true);
    await crossedReads({
      store,
      reads,
      fresh: (round) =>
        statusAt(3 + round, "accepted", { command_id: command }),
      delivered: (round) =>
        statusAt(2 + round, "accepted", { command_id: command }),
      check: () => expect(offered(container)).toBe(true),
      container,
    });
    store.dispose();
  });
  it("keeps the arrival offer visible through crossed reads", async () => {
    const { store, reads } = controlledStore();
    store.applyStatus(agent, statusAt(0, "accepted"));
    store.applyStatus(other, {
      ...statusAt(0, "idle"),
      agent_id: other,
    } as Status);
    const outcome: {
      current?: ReturnType<typeof useNextWaitingWindow>["outcome"];
    } = {};
    const view = render(<Harness store={store} id={other} outcome={outcome} />);
    // Return to the working conversation: its first fresh status opens it.
    act(() => {
      view.rerender(<Harness store={store} id={agent} outcome={outcome} />);
    });
    expect(offered(view.container)).toBe(true);
    await crossedReads({
      store,
      reads,
      fresh: (round) => statusAt(3 + round, "accepted"),
      delivered: (round) => statusAt(2 + round, "accepted"),
      check: () => expect(offered(view.container)).toBe(true),
      container: view.container,
    });
    store.dispose();
  });
});
