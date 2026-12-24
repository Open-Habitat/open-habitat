import { describe, expect, it, vi } from "vitest";
import { workerRefusalText } from "../text/workerRefusal";
import { conversationPager } from "./conversationPager";
import type { HistoryEntry } from "./history";
import {
  olderWorkerChoices,
  workerChoiceReply,
  workerChoices,
} from "./workerRefusalChoices";

const run = "01m6r1q934veb852ke10x2r3aa";
const id = `worker-refusal-${run}-resume-2`;
const model = "anthropic/fictional-sonnet";
const user = (
  text: string,
  entry_key = "a0b0c0d0",
  timestamp = "2026-01-03T00:00:00Z",
) =>
  ({ entry_key, timestamp, kind: "user", content: { text } }) as HistoryEntry;

describe("refused worker choice", () => {
  it("tells the agent to use a new key even when replacing a blocked helper", () => {
    expect(workerRefusalText.en.retryReply(run, model)).toContain(
      "new idempotency key",
    );
    expect(workerRefusalText.en.newWorkerReply(run, 2, model)).toContain(
      "new idempotency key",
    );
    expect(workerRefusalText.fi.retryReply(run, model)).toContain(
      "uutta idempotenssiavainta",
    );
  });

  it("uses the first user choice for the exact occurrence, not an assistant echo", () => {
    const choice = workerChoiceReply("Task-scoped reply", id, model);
    expect(
      workerChoices([{ ...user(choice), kind: "assistant" }], []).size,
    ).toBe(0);
    expect(workerChoices([], [choice]).get(id)).toBe(model);
    expect(
      workerChoices(
        [user(choice)],
        [workerChoiceReply("A second choice", id, "openai/fictional")],
      ).get(id),
    ).toBe(model);
    expect(
      workerChoices([user(choice)], []).has(`worker-refusal-${run}-resume-3`),
    ).toBe(false);
  });

  it("recovers a choice older than the displayed page but never joins pages across a lost boundary", async () => {
    const owner = "pi:00000000-0000-4000-8000-000000000001";
    const before = "aabbccdd";
    const choice = workerChoiceReply("Task-scoped reply", id, model);
    const targets = new Map([[id, Date.parse("2026-01-02T00:00:00Z")]]);
    const signal = new AbortController().signal;
    const old = user(choice);
    const page = {
      schema_version: 1 as const,
      agent_id: owner,
      native_revision: "example",
      older_complete: true,
    };
    const read = vi
      .spyOn(conversationPager, "older")
      .mockResolvedValueOnce({
        ...page,
        entries: [old, user("First visible message", before)],
      })
      .mockResolvedValueOnce({ ...page, entries: [old] });
    try {
      expect(
        (await olderWorkerChoices(owner, before, targets, signal)).get(id),
      ).toBe(model);
      await expect(
        olderWorkerChoices(owner, before, targets, signal),
      ).rejects.toThrow("lost worker choice history boundary");
    } finally {
      read.mockRestore();
    }
  });
});
