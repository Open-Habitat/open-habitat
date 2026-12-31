import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import type { ComponentProps } from "react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SpinoffContext } from "../components/Spinoffs";
import { controlledTransport } from "../test/controlledTransport";
import { BrowserConversation } from "./BrowserConversation";
import type { ConversationPager } from "./conversationPager";
import { ConversationStore } from "./conversationStore";
import type { Status } from "./conversations";
import * as conversations from "./conversations";
import { creationKeys } from "./heldMessages";
import type { HistoryPage } from "./history";
import { readOutbox } from "./outbox";
import type { Agent, Workspace } from "./snapshot";
import { TransportReadFailure } from "./transportFailure";
import { feedRows } from "./useReadingPosition";

// The person's input while the conversation view becomes ready: what they
// type and send in the view of a conversation being created or still
// loading is the same field's, and a message the view cannot act on yet
// waits and goes once it can. The status read that opens the conversation
// answers only when the test delivers it.

const agent = "pi:44444444-1111-4111-8111-111111111111";
const life = "11111111-1111-4111-8111-111111111111";
const workspace = {
  workspace_id: "ws_test",
  name: "synthetic",
  kind: "directory",
  visibility: "visible",
  mutation_state: "allowed",
  presence: "present",
  facts: [],
} as unknown as Workspace;
const status = (fields: Partial<Status> = {}): Status =>
  ({
    agent_id: agent,
    workspace_id: workspace.workspace_id,
    state: "idle",
    run_active: false,
    command_id: "",
    ack: "",
    send_receipt: "",
    event_cursor: 0,
    journal_cursor: `ev1:${life}:1`,
    events: [],
    event_loss: false,
    native_history: "missing",
    continuation: "unproven",
    native_revision: "",
    history_query: `/api/v1/agents/${agent}/history`,
    queue: { revision: 0, steering: [], follow_up: [] },
    ...fields,
  }) as Status;

let transport: ReturnType<typeof controlledTransport>;
let store: ConversationStore;
let rereadStatus: ReturnType<typeof vi.fn<() => Promise<Status>>>;
let sent: string[];
let wakes: number;
beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  transport = controlledTransport();
  sent = [];
  wakes = 0;
  // Everything else the view reads stays on its way.
  vi.spyOn(globalThis, "fetch").mockImplementation(() => new Promise(() => {}));
  let reads = 0;
  vi.spyOn(conversations, "status").mockImplementation(() =>
    transport.reply(`status ${++reads}`, status()),
  );
  vi.spyOn(conversations, "send").mockImplementation(async (_id, text) => {
    sent.push(text);
    return new Promise(() => {});
  });
  vi.spyOn(conversations, "continueConversation").mockImplementation(
    async () => {
      wakes++;
      return new Promise(() => {});
    },
  );
  const pager = {
    tail: vi.fn(() => new Promise(() => {})),
    older: vi.fn(),
    reconnect: vi.fn(async () => ({ pages: [], met: true })),
    cancelAll: vi.fn(),
  } as unknown as ConversationPager;
  rereadStatus = vi.fn(() => new Promise<Status>(() => {}));
  store = new ConversationStore("person", pager, 50, rereadStatus);
});
afterEach(() => {
  cleanup();
  store.dispose();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
const conversation = (fields: Partial<Agent>): Agent =>
  ({
    agent_id: agent,
    workspace_id: workspace.workspace_id,
    archive: "active",
    history: "readable",
    process: "",
    control: "",
    title: { display: "" },
    live_tail: [],
    ...fields,
  }) as Agent;

type Props = ComponentProps<typeof BrowserConversation>;
const ignore = () => {};
function view(props: Partial<Props>) {
  return (
    <MemoryRouter initialEntries={[`/workspaces/${workspace.workspace_id}`]}>
      <BrowserConversation
        workspace={workspace}
        identity="person"
        store={store}
        journalOffline={false}
        serverUnavailable={false}
        onStatusEvent={() => ignore}
        csrf="synthetic-csrf"
        onLogin={ignore}
        onSessionCreated={ignore}
        {...props}
      />
    </MemoryRouter>
  );
}
const field = () => screen.getByRole("textbox") as HTMLTextAreaElement;
const frame = () =>
  document.querySelector(".ah-conversation-frame") as HTMLElement;
const waiting = () =>
  [...document.querySelectorAll("[data-testid=waiting-message]")].map(
    (bubble) => bubble.querySelector("[data-testid=user-content]")?.textContent,
  );

describe("the conversation recap", () => {
  it("follows the native turn without becoming a reading anchor and stays dismissed until a newer recap", async () => {
    const recapRead: conversations.RecapRead = {
      latest_message: "last-reply",
      latest_message_at: null,
      recap: {
        through: "last-reply",
        recap: "A synthetic recap.",
        next: "",
        trigger: "manual",
        generated_at: 1750000000000,
      },
    };
    const read = vi
      .spyOn(conversations, "readRecap")
      .mockResolvedValue(recapRead);
    const first = render(view({ id: agent }));
    await act(() => transport.deliver("status 1"));
    const history: HistoryPage = {
      schema_version: 1,
      agent_id: agent,
      native_revision: "first-recap",
      boundary_found: true,
      older_complete: true,
      entries: [
        {
          entry_key: "turn-start",
          kind: "assistant",
          blocks: [
            { type: "text", text: "One step" },
            { type: "toolCall", tool_call_id: "call-1", tool_name: "read" },
          ],
          content: { media_type: "text/plain", text: "", complete: true },
        },
        {
          entry_key: "last-reply",
          kind: "assistant",
          blocks: [
            { type: "toolCall", tool_call_id: "call-2", tool_name: "read" },
          ],
          content: { media_type: "text/plain", text: "", complete: true },
        },
        {
          entry_key: "tool-result",
          kind: "tool",
          tool_call_id: "call-2",
          content: {
            media_type: "text/plain",
            text: "Synthetic result",
            complete: true,
          },
        },
        // A later stream row is not a newer message covered by the recap.
        {
          entry_key: "later-tool",
          kind: "bash",
          content: {
            media_type: "text/plain",
            text: "Synthetic output",
            complete: true,
          },
        },
      ],
    };
    await act(() => {
      store.applyPage(agent, history);
    });
    const stream = screen.getByTestId("conversation-stream");
    const row = (await screen.findByTestId("recap-card")).closest("li");
    expect(row?.previousElementSibling?.getAttribute("data-kind")).toBe(
      "assistant",
    );
    expect(row?.nextElementSibling?.getAttribute("data-kind")).toBe("bash");
    expect(Array.from(feedRows(stream))).not.toContain(row);

    fireEvent.click(screen.getByTestId("recap-dismiss"));
    expect(screen.queryByTestId("recap-card")).toBeNull();
    first.unmount();
    read.mockClear();
    render(view({ id: agent }));
    await waitFor(() => expect(read).toHaveBeenCalledWith(agent));
    expect(screen.queryByTestId("recap-card")).toBeNull();

    const written = recapRead.recap;
    if (!written) throw new Error("missing synthetic recap");
    read.mockResolvedValue({
      ...recapRead,
      recap: { ...written, generated_at: written.generated_at + 1 },
    });
    await act(() => {
      store.applyPage(agent, { ...history, native_revision: "newer-recap" });
    });
    expect(await screen.findAllByTestId("recap-card")).toHaveLength(1);
  });
});

describe("the conversation view while it becomes ready", () => {
  it("shows one retry card when a cold status read fails and keeps unsendable input", async () => {
    vi.mocked(conversations.status).mockRejectedValue(
      new Error("synthetic read failure"),
    );
    render(view({ id: agent }));
    expect(await screen.findAllByTestId("creation-problem")).toHaveLength(1);
    fireEvent.change(field(), { target: { value: "Keep this message" } });
    fireEvent.keyDown(field(), { key: "Enter" });
    expect(screen.getAllByTestId("creation-problem")).toHaveLength(1);
    expect(field().value).toBe("Keep this message");
    expect(sent).toEqual([]);
  });

  it("recovers a cold status read interrupted in transport without a retry card", async () => {
    let deliver!: (value: Status) => void;
    vi.mocked(conversations.status)
      .mockRejectedValueOnce(new TransportReadFailure("interrupted"))
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            deliver = resolve;
          }),
      );
    render(view({ id: agent }));
    await act(async () => {});
    expect(screen.queryByTestId("creation-problem")).toBeNull();
    expect(screen.getByTestId("conversation-loading")).toBeTruthy();
    await waitFor(
      () => expect(vi.mocked(conversations.status)).toHaveBeenCalledTimes(2),
      { timeout: 2500 },
    );
    await act(async () => deliver(status()));
    expect(frame().dataset.view).toBe("opened");
    expect(screen.queryByTestId("creation-problem")).toBeNull();
  });

  it("keeps the field the person types in from creation to the opened conversation", async () => {
    const shown = render(view({ viewKey: "created-here", creation: {} }));
    const typedIn = field();
    expect(frame().dataset.view).toBe("creation");
    expect(document.activeElement).toBe(typedIn);
    fireEvent.change(typedIn, { target: { value: "Kerro, mitä" } });
    // The creation answers: the view takes the conversation's ID and loads.
    shown.rerender(view({ viewKey: "created-here", id: agent }));
    expect(frame().dataset.view).toBe("loading");
    expect(field()).toBe(typedIn);
    expect(document.activeElement).toBe(typedIn);
    expect(typedIn.value).toBe("Kerro, mitä");
    fireEvent.change(typedIn, { target: { value: "Kerro, mitä täällä on" } });
    await act(() => transport.deliver("status 1"));
    expect(frame().dataset.view).toBe("opened");
    expect(field()).toBe(typedIn);
    expect(document.activeElement).toBe(typedIn);
    expect(typedIn.value).toBe("Kerro, mitä täällä on");
    // What was typed into the creation view is this conversation's draft.
    expect(
      sessionStorage.getItem(creationKeys("person", "ws_test").draft),
    ).toBe(null);
  });

  it("does not leave a blank worker row above an opened empty conversation's first send", async () => {
    render(
      <SpinoffContext.Provider value={{ open: ignore }}>
        {view({ id: agent, archive: conversation({}) })}
      </SpinoffContext.Provider>,
    );
    await act(() => transport.deliver("status 1"));
    expect(frame().dataset.view).toBe("opened");
    expect(screen.getByTestId("conversation-empty")).toBeTruthy();
    expect(
      frame().querySelector('.ah-bg-strip[aria-hidden="true"]'),
    ).toBeNull();
    fireEvent.change(field(), { target: { value: "First message" } });
    fireEvent.keyDown(field(), { key: "Enter" });
    expect(sent).toEqual(["First message"]);
    expect(
      frame().querySelector('.ah-bg-strip[aria-hidden="true"]'),
    ).toBeNull();
  });

  it.each(["opened empty", "created here"])(
    "does not flash a stale-status card during the first send recheck (%s)",
    async (phase) => {
      const props = { id: agent, archive: conversation({}) };
      if (phase === "created here") {
        const loading = { viewKey: "created-here", creation: {} };
        const shown = render(view(loading));
        shown.rerender(view({ ...loading, ...props }));
      } else {
        render(view(props));
      }
      await act(() => transport.deliver("status 1"));
      fireEvent.change(field(), { target: { value: "First message" } });
      fireEvent.keyDown(field(), { key: "Enter" });
      expect(sent).toEqual(["First message"]);

      rereadStatus.mockImplementationOnce(async () => {
        await transport.reply("first status read fails", undefined);
        throw new Error("offline");
      });
      vi.useFakeTimers();
      try {
        act(() => {
          store.routeEvent(
            {
              resource: { agent_id: agent },
              kind: "command.changed",
              payload: { acceptance: "pending" },
              cursor: `ev1:${life}:2`,
              server_instance_id: life,
              sequence: 2,
              event_id: "first-command-pending",
              emitted_at: "2026-01-01T00:00:00Z",
            },
            agent,
          );
          store.applyPage(agent, {
            schema_version: 1,
            agent_id: agent,
            native_revision: "first-turn",
            entries: [
              {
                entry_key: "first-message",
                kind: "user",
                content: {
                  media_type: "text/plain",
                  text: "First message",
                  complete: true,
                },
              },
              {
                entry_key: "first-reply",
                kind: "assistant",
                content: {
                  media_type: "text/plain",
                  text: "First reply",
                  complete: true,
                },
              },
            ],
          });
        });
        expect(screen.getByText("First reply")).toBeTruthy();
        expect(store.statusStale(agent)).toBe(true);
        await act(() => vi.advanceTimersByTimeAsync(1500));
        expect(screen.queryByTestId("conversation-stale")).toBeNull();

        await act(() => transport.deliver("first status read fails"));
        await act(() => vi.advanceTimersByTimeAsync(800));
        expect(screen.getByTestId("conversation-stale")).toBeTruthy();
      } finally {
        vi.useRealTimers();
      }
    },
  );

  it("keeps messages sent while it loads and sends them in order once it has opened", async () => {
    render(view({ id: agent }));
    expect(frame().dataset.view).toBe("loading");
    for (const text of ["Ensimmäinen", "Toinen"]) {
      fireEvent.change(field(), { target: { value: text } });
      fireEvent.keyDown(field(), { key: "Enter" });
    }
    // The text leaves the field as a sent one does and waits, in order.
    expect(field().value).toBe("");
    expect(waiting()).toEqual(["Ensimmäinen", "Toinen"]);
    expect(sent).toEqual([]);
    await act(() => transport.deliver("status 1"));
    // Pi is idle: the first goes now, the second once the first is answered.
    expect(sent).toEqual(["Ensimmäinen"]);
    expect(waiting()).toEqual(["Toinen"]);
  });

  it("queues offline while working even if a status refresh fails after the outage begins", async () => {
    const running = status({ state: "accepted", run_active: true });
    vi.mocked(conversations.status).mockImplementationOnce(() =>
      transport.reply("running status", running),
    );
    const queueMessage = vi.spyOn(conversations, "queueMessage");
    const props = { id: agent, archive: conversation({}) };
    const shown = render(view(props));
    await act(() => transport.deliver("running status"));
    expect(screen.getByTestId("send").getAttribute("data-mode")).toBe("steer");

    rereadStatus.mockImplementationOnce(async () => {
      await transport.reply("status read fails", undefined);
      throw new Error("offline");
    });
    act(() => {
      store.routeEvent(
        {
          resource: { agent_id: agent },
          kind: "command.changed",
          payload: { acceptance: "pending" },
          cursor: `ev1:${life}:2`,
          server_instance_id: life,
          sequence: 2,
          event_id: "command-pending",
          emitted_at: "2026-01-01T00:00:00Z",
        },
        agent,
      );
    });
    expect(store.statusStale(agent)).toBe(true);
    shown.rerender(view({ ...props, serverUnavailable: true }));
    await act(() => transport.deliver("status read fails"));
    expect(store.readMetadata().lostStatuses.has(agent)).toBe(true);

    const messages = ["Ensimmäinen offline-viesti", "Toinen offline-viesti"];
    for (const text of messages) {
      fireEvent.change(field(), { target: { value: text } });
      fireEvent.keyDown(field(), { key: "Enter" });
    }
    expect(readOutbox("person", agent).map((item) => item.text)).toEqual(
      messages,
    );
    expect(screen.getAllByTestId("outbox-cancel")).toHaveLength(2);
    expect(field().value).toBe("");

    // The global connection recovering does not authorize a write based on
    // stale conversation status. The actual send still waits for a new read.
    shown.rerender(view(props));
    expect(screen.getAllByTestId("outbox-cancel")).toHaveLength(2);
    expect(sent).toEqual([]);
    expect(queueMessage).not.toHaveBeenCalled();
  });

  it("gives kept messages back into the field, saying why, when the opened conversation cannot take them", async () => {
    // The daemon does not know what became of an earlier command.
    let reads = 0;
    vi.mocked(conversations.status).mockImplementation(() =>
      transport.reply(`status ${++reads}`, status({ state: "uncertain" })),
    );
    render(view({ id: agent }));
    fireEvent.change(field(), { target: { value: "Jäänyt" } });
    fireEvent.keyDown(field(), { key: "Enter" });
    expect(waiting()).toEqual(["Jäänyt"]);
    // An uncertain state is read twice before the conversation opens.
    await act(() => transport.deliver("status 1"));
    await act(() => transport.deliver("status 2"));
    expect(sent).toEqual([]);
    expect(waiting()).toEqual([]);
    expect(field().value).toBe("Jäänyt");
    screen.getByTestId("held-message-notice");
  });

  it("gives messages kept by a view that is gone back into the field, not sent later", () => {
    const first = render(view({ id: agent }));
    fireEvent.change(field(), { target: { value: "Kesken jäänyt" } });
    fireEvent.keyDown(field(), { key: "Enter" });
    expect(waiting()).toEqual(["Kesken jäänyt"]);
    // A reload: this document's view is gone without a word.
    first.unmount();
    render(view({ id: agent }));
    expect(waiting()).toEqual([]);
    expect(field().value).toBe("Kesken jäänyt");
    expect(sent).toEqual([]);
  });

  it("waits with the gap notice for the native read that closes the gap", async () => {
    // A new conversation's first snapshot often trails the event stream on
    // a loaded host: the gap is marked and its read starts at once.
    const reads: ((value: { pages: never[]; met: boolean }) => void)[] = [];
    store.dispose();
    store = new ConversationStore(
      "person",
      {
        tail: vi.fn(() => new Promise(() => {})),
        older: vi.fn(),
        reconnect: vi.fn(
          () =>
            new Promise((resolve) => {
              reads.push(resolve);
            }),
        ),
        cancelAll: vi.fn(),
      } as unknown as ConversationPager,
      50,
      () => new Promise(() => {}),
    );
    vi.mocked(conversations.status).mockImplementation(() =>
      transport.reply(
        "status",
        status({
          state: "working",
          run_active: true,
          native_history: "present",
        }),
      ),
    );
    render(view({ id: agent }));
    await act(() => transport.deliver("status"));
    const gap = () =>
      act(() => {
        store.setLive(agent, {
          cursor: `ev1:${life}:0`,
          instance: life,
          sequence: 0,
          fragments: [],
          truncated: false,
        });
        store.routeEvent({
          resource: { agent_id: agent },
          kind: "assistant.delta",
          payload: { text: "missed" },
          cursor: `ev1:${life}:2`,
          server_instance_id: life,
          sequence: 2,
          event_id: "gap",
        } as never);
      });
    await gap();
    expect(store.read(agent)?.live?.missed).toBe(true);
    expect(screen.queryByTestId("event-gap")).toBeNull();
    // A gap the read does not close soon is said.
    expect(
      await screen.findByTestId("event-gap", undefined, { timeout: 2000 }),
    ).toBeTruthy();
  });

  it.each([undefined, true])(
    "reports presence in a stopped conversation only with a daemon handle (%s)",
    async (presenceAvailable) => {
      const presence = vi.spyOn(conversations, "notePresence");
      vi.mocked(conversations.status).mockResolvedValue(
        status({ state: "stopped", presence_available: presenceAvailable }),
      );
      await act(async () => {
        render(view({ id: agent, archive: conversation({}) }));
      });
      fireEvent.change(field(), { target: { value: "An unfinished draft" } });
      expect(store.status(agent)?.state).toBe("stopped");
      expect(presence).toHaveBeenCalledTimes(presenceAvailable ? 1 : 0);
    },
  );

  it("wakes a resting agent for what was typed before the view knew it rests", async () => {
    vi.mocked(conversations.status).mockImplementation(() =>
      transport.reply("status", status({ state: "stopped" })),
    );
    const archive = conversation({
      rest: { cause: "idle", at: "2026-11-02T10:00:00Z" },
    });
    render(view({ id: agent, archive }));
    fireEvent.change(field(), { target: { value: "h" } });
    expect(wakes).toBe(0);
    await act(() => transport.deliver("status"));
    expect(wakes).toBe(1);
  });
});
