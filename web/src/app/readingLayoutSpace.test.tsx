import { act, fireEvent, render, renderHook } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { useConversationActions } from "./ConversationActions";
import * as conversations from "./conversations";
import type { SendWindowEvent } from "./nextWaiting";
import { tailReadingSpace, useReadingLayoutSpace } from "./readingLayoutSpace";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  sessionStorage.clear();
});

function layout(initialLive = true) {
  let resize = () => {};
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(callback: () => void) {
        resize = callback;
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  const following = { current: true };
  const opening = { current: false };
  const readingAnchor: { current: { scrollTop: number } | undefined } = {
    current: undefined,
  };
  let acknowledgeAction = () => {};
  let sendOutcome = (
    _event: SendWindowEvent,
    _command?: string,
    _keptMessage?: string,
  ) => {};
  let keptHeight = 0;
  let keptMargin = 0;
  function Reader({
    first,
    contentKey,
    live = initialLive,
    scope = "test",
    kept,
  }: {
    first?: boolean;
    contentKey: string;
    live?: boolean;
    scope?: string;
    kept?: string;
  }) {
    const feed = useRef<HTMLDivElement>(null);
    const { acknowledgeLayoutAction, sendLayoutOutcome } =
      useReadingLayoutSpace({
        feed,
        scope,
        contentKey,
        live,
        following,
        opening,
        readingAnchor,
      });
    acknowledgeAction = acknowledgeLayoutAction;
    sendOutcome = sendLayoutOutcome;
    return (
      <section data-grow-down={first || undefined}>
        <div ref={feed} data-testid="reader">
          <ol className="ah-feed" style={{ rowGap: 8 }}>
            <li>Prompt</li>
            <li>
              <div data-reply-role="streaming" data-testid="reply">
                <div className="ah-prose">Answer</div>
              </div>
            </li>
            {kept && (
              <li
                data-kept-message={kept}
                style={{ marginTop: keptMargin }}
                ref={(row) => {
                  if (row)
                    row.getBoundingClientRect = () =>
                      new DOMRect(0, 0, 300, keptHeight);
                }}
              >
                Waiting message
              </li>
            )}
          </ol>
        </div>
        <textarea aria-label="Draft" />
      </section>
    );
  }
  const view = render(<Reader contentKey="one" />);
  const reader = view.getByTestId("reader");
  const list = reader.firstElementChild as HTMLElement;
  const reply = view.getByTestId("reply");
  const inlineSpace = "--ah-reading-inline-space";
  const inline = () =>
    parseFloat(reply.style.getPropertyValue(inlineSpace)) || 0;
  const tail = () =>
    parseFloat(reader.style.getPropertyValue(tailReadingSpace)) || 0;
  let height = 400;
  let replyTop = 90;
  let content = 155;
  vi.spyOn(reader, "getBoundingClientRect").mockImplementation(
    () => new DOMRect(0, 0, 300, height),
  );
  vi.spyOn(list, "getBoundingClientRect").mockImplementation(
    () => new DOMRect(0, 0, 300, content + inline()),
  );
  vi.spyOn(reply, "getBoundingClientRect").mockImplementation(
    () => new DOMRect(0, replyTop + inline(), 300, content - replyTop),
  );
  act(resize);
  return {
    visualChange: (space: number, beforeReply: number) => {
      height += space;
      replyTop -= beforeReply;
      content -= beforeReply;
      act(resize);
    },
    view,
    Reader,
    reader,
    queueGeometry: (
      space: number,
      contentChange: number,
      waitingHeight: number,
      margin = 0,
    ) => {
      height += space;
      content += contentChange;
      keptHeight = waitingHeight;
      keptMargin = margin;
    },
    clampWhileReading: (atEnd = false) => {
      following.current = atEnd;
      readingAnchor.current = { scrollTop: 55 };
      Object.defineProperties(reader, {
        clientHeight: { get: () => height },
        scrollHeight: { get: () => Math.max(height, 500 + tail()) },
      });
      act(resize);
      height = 465;
      reader.scrollTop = 35; // Model the browser clamping to the new end.
      act(resize);
    },
    appendReply: () => {
      reply.querySelector(".ah-prose")?.append(" continues");
      act(resize);
    },
    editDraft: (space: number) => {
      height += space;
      fireEvent.input(view.getByRole("textbox"));
      act(resize);
    },
    applyUploadedAttachment: (space: number) => {
      fireEvent(
        view.getByRole("textbox"),
        new Event("ah:draft-edit", { bubbles: true }),
      );
      height += space;
      act(resize);
    },
    acknowledgeAction: () => act(acknowledgeAction),
    sendOutcome: (...args: Parameters<typeof sendOutcome>) =>
      sendOutcome(...args),
    space: () => [tail(), inline()],
  };
}

it("does not hold changes in saved history before the reader takes a place", () => {
  const { reader, visualChange, space, Reader, view } = layout(false);
  visualChange(0, 18);
  expect(space()).toEqual([0, 0]);
  fireEvent.pointerDown(reader);
  visualChange(0, 10);
  expect(space()).toEqual([0, 10]);
  visualChange(0, -10);
  expect(space()).toEqual([0, 0]);
  view.rerender(<Reader contentKey="one" scope="another" />);
  visualChange(0, 18);
  expect(space()).toEqual([0, 0]);
});

it("holds only the lost footer when saved work changes at the same time", () => {
  const { visualChange, space } = layout(false);
  visualChange(42, 18);
  expect(space()).toEqual([42, 0]);
});

it("uses a live layout for the reader, even when the next frame is settled", () => {
  const { visualChange, space, Reader, view } = layout(false);
  visualChange(0, 18);
  view.rerender(<Reader contentKey="one" live />);
  expect(space()).toEqual([0, 0]);
  view.rerender(<Reader contentKey="one" />);
  visualChange(42, 18);
  expect(space()).toEqual([42, 18]);
});

it("retains only the space that vanished, in the place it was lost", () => {
  const { visualChange, space } = layout();
  visualChange(42, 18);
  expect(space()).toEqual([42, 18]);
  visualChange(0, 0); // ResizeObserver sees its own correction too.
  expect(space()).toEqual([42, 18]);
  visualChange(-42, 0); // Reopen the space below the transcript.
  expect(space()).toEqual([0, 18]);
  visualChange(0, -18);
  expect(space()).toEqual([0, 0]);
});

it("keeps only enough space to prevent the browser from clamping a restored reading place", () => {
  const { clampWhileReading, reader, space } = layout(false);
  clampWhileReading();
  expect(reader.scrollTop).toBe(55);
  expect(space()).toEqual([20, 0]);
});

it("repairs a clamped following offset in the same layout pass as the spacer", () => {
  const { clampWhileReading, reader, space } = layout();
  clampWhileReading(true);
  expect(reader.scrollTop).toBe(100);
  expect(space()).toEqual([65, 0]);
});

it("does not hold a shrinking draft and releases on new reply text even on the same line", () => {
  const { visualChange, space, appendReply, editDraft, view } = layout();
  visualChange(42, 0);
  expect(space()).toEqual([42, 0]);
  appendReply();
  expect(space()).toEqual([0, 0]);
  editDraft(30);
  expect(space()).toEqual([0, 0]);
  view.unmount();
});

it("treats a delayed attachment write as drafting, not as an automatic closure", async () => {
  const { applyUploadedAttachment, visualChange, space } = layout();
  applyUploadedAttachment(48);
  expect(space()).toEqual([0, 0]);
  await act(
    () => new Promise<void>((done) => requestAnimationFrame(() => done())),
  );
  visualChange(42, 0);
  expect(space()).toEqual([42, 0]);
});

it("releases space when an explicit footer action is confirmed after a status update", () => {
  const { acknowledgeAction, visualChange, space } = layout();
  visualChange(42, 0);
  expect(space()).toEqual([42, 0]);
  acknowledgeAction();
  visualChange(30, 0);
  expect(space()).toEqual([0, 0]);
});

it("does not retain the bubble's space when a kept steer moves into the queue", async () => {
  const {
    acknowledgeAction,
    sendOutcome,
    queueGeometry,
    space,
    Reader,
    view,
    visualChange,
  } = layout();
  acknowledgeAction();
  queueGeometry(-45, 72.1875, 69.1875, -5);
  view.rerender(<Reader contentKey="one" kept="steer" />);
  await act(
    () => new Promise<void>((done) => requestAnimationFrame(() => done())),
  );
  queueGeometry(0, 5, 69.1875); // A receipt changes the row spacing, not the bubble.
  view.rerender(<Reader contentKey="one" kept="steer" />);
  sendOutcome("pending", undefined, "steer");
  queueGeometry(-71, -77.1875, 0);
  view.rerender(<Reader contentKey="one" />);
  expect(space()).toEqual([0, 0]);
  visualChange(42, 0); // A later automatic footer closure still protects reading.
  expect(space()).toEqual([42, 0]);
});

it("keeps independent footer protection through the local queue send's pending outcome", async () => {
  const { sendOutcome, queueGeometry, space, Reader, view } = layout();
  queueGeometry(0, 72.1875, 69.1875, -5);
  view.rerender(<Reader contentKey="one" kept="steer" />);
  const queue = vi
    .spyOn(conversations, "queueMessage")
    .mockResolvedValue(undefined);
  const { result } = renderHook(() =>
    useConversationActions({
      workspace: {
        workspace_id: "ws_test",
        name: "synthetic",
        kind: "directory",
        visibility: "visible",
        mutation_state: "allowed",
        presence: "present",
        facts: [],
      },
      id: "pi:test",
      csrf: "synthetic-csrf",
      ambiguous: null,
      busy: false,
      current: {
        agent_id: "pi:test",
        state: "accepted",
        run_active: true,
      } as conversations.Status,
      entries: [],
      draftNow: () => "",
      receipt: "",
      problem: "",
      serverUnavailable: false,
      alive: { current: true },
      generation: { current: 1 },
      submittedKey: "submitted",
      sendKey: "send",
      uncertainKey: "uncertain",
      answeredKey: "answered",
      sentAfterKey: "sent-after",
      resentKey: "resent",
      setBusy: vi.fn(),
      setReceipt: vi.fn(),
      setSendObservation: vi.fn(),
      setConfirmStop: vi.fn(),
      changeDraft: vi.fn(),
      onSent: vi.fn(),
      onQueued: () => {
        queueGeometry(29, -72.1875, 0); // A 100px closure offsets the 71px queue insertion.
      },
      onSendOutcome: sendOutcome,
      refresh: vi.fn(),
      onLogin: vi.fn(),
      onSessionCreated: vi.fn(),
      navigate: vi.fn(),
    }),
  );
  await act(() =>
    result.current.submitQueue(
      "steer",
      "Wait",
      true,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      "steer",
    ),
  );
  expect(queue).toHaveBeenCalledOnce();
  view.rerender(<Reader contentKey="one" />);
  expect(space()).toEqual([29, 0]);
});

it("does not hold a fitting first conversation or keep the space after a new message", () => {
  const { visualChange, space, Reader, view } = layout();
  view.rerender(<Reader first contentKey="one" />);
  visualChange(42, 18);
  expect(space()).toEqual([0, 0]);
  view.rerender(<Reader contentKey="two" />);
  visualChange(40, 0);
  expect(space()).toEqual([40, 0]);
  view.rerender(<Reader contentKey="three" />);
  expect(space()).toEqual([0, 0]);
});
