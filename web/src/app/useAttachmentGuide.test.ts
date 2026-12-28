import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { ShowOffer } from "./agentShow";
import type { HistoryEntry } from "./history";
import type { SendObservationValue } from "./sentMessages";
import { useAttachmentGuide } from "./useAttachmentGuide";

const offer: ShowOffer = {
  id: "guide",
  target: "send-attachment",
  prompt: "ask",
};
const message =
  "What does this say?\n[example.txt](/api/v1/attachments/11111111-1111-4111-8111-111111111111)";
const entries: HistoryEntry[] = [
  {
    entry_key: "ask",
    kind: "user",
    content: {
      media_type: "text/plain",
      text: "How do I attach a file?",
      complete: true,
    },
  },
  {
    entry_key: "answer",
    kind: "assistant",
    content: { media_type: "text/plain", text: "Here is how.", complete: true },
  },
];

function guide(send?: SendObservationValue) {
  const hook = renderHook(
    ({
      scope,
      send,
      reason,
      native,
    }: {
      scope: string;
      send?: SendObservationValue;
      reason?: string;
      native?: HistoryEntry[];
    }) => useAttachmentGuide(scope, undefined, send, reason, native ?? entries),
    {
      initialProps: { scope: "conversation", send } as {
        scope: string;
        send?: SendObservationValue;
        reason?: string;
        native?: HistoryEntry[];
      },
    },
  );
  act(() => {
    hook.result.current.start(offer, true);
  });
  return hook;
}

describe("attachment guidance", () => {
  it("ignores an earlier accepted send and announces only confirmed completion", () => {
    const { result, rerender } = guide({
      command: "earlier",
      text: message,
      state: "accepted",
    });
    expect(result.current.guide?.id).toBe(offer.id);
    expect(result.current.task.done.size).toBe(0);
    rerender({
      scope: "conversation",
      send: { command: "send", text: message, state: "pending" },
    });
    expect(result.current.guide?.outcome).toBe("pending");
    expect(result.current.task.done.size).toBe(0);
    rerender({
      scope: "conversation",
      send: { command: "send", text: message, state: "accepted" },
    });
    expect(result.current.guide).toBeUndefined();
    expect(result.current.task.done.has(offer.id)).toBe(true);
    expect(result.current.announcement).toBe("sent");
    act(() => {
      result.current.start(offer, false);
    });
    expect(result.current.guide).toBeUndefined();
  });

  it("accepts native confirmation ahead of the acknowledgement, not matching assistant prose", () => {
    const { result, rerender } = guide();
    const send = { command: "send", text: message, state: "pending" as const };
    const saved: HistoryEntry = {
      entry_key: "new",
      kind: "user",
      content: {
        media_type: "text/plain",
        text: `${message}\nAttachment path: /fixture/attachments/11111111-1111-4111-8111-111111111111`,
        complete: true,
      },
    };
    rerender({
      scope: "conversation",
      send,
      native: [...entries, { ...saved, kind: "assistant" }],
    });
    expect(result.current.guide?.outcome).toBe("pending");
    rerender({ scope: "conversation", send, native: [...entries, saved] });
    expect(result.current.task.done.has(offer.id)).toBe(true);
    expect(result.current.announcement).toBe("sent");
  });

  it("does not revive a stopped or departed guide on a late answer", () => {
    const { result, rerender } = guide();
    rerender({
      scope: "conversation",
      send: { command: "send", text: message, state: "pending" },
    });
    act(() => result.current.guide?.stop());
    rerender({
      scope: "conversation",
      send: { command: "send", text: message, state: "accepted" },
    });
    act(() => {
      result.current.start(offer, true);
    });
    expect(result.current.guide).toBeUndefined();
    expect(result.current.announcement).toBe("stopped");
    act(() => {
      result.current.start(offer, false);
    });
    expect(result.current.guide?.id).toBe(offer.id);
    rerender({ scope: "different-page", send: undefined });
    rerender({ scope: "conversation", send: undefined });
    expect(result.current.guide).toBeUndefined();
    expect(result.current.task.done.size).toBe(0);
  });

  it("keeps guiding for a reply in its own turn, but stops for an unrelated send", () => {
    const { result, rerender } = guide();
    rerender({
      scope: "conversation",
      send: {
        command: "why",
        text: "Why?",
        state: "accepted",
        replyTo: { entry_key: "answer" },
      },
    });
    expect(result.current.guide?.id).toBe(offer.id);
    rerender({
      scope: "conversation",
      send: { command: "new", text: "Unrelated task", state: "pending" },
    });
    expect(result.current.guide).toBeUndefined();
    expect(result.current.announcement).toBe("stopped");
  });
});
