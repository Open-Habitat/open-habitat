import { expect, it } from "vitest";
import type { HistoryEntry } from "./history";
import { loadedPrompts } from "./promptRecall";

const entry = (key: string, extra?: Partial<HistoryEntry>): HistoryEntry => ({
  entry_key: key,
  kind: "user",
  content: { media_type: "text/plain", text: key, complete: true },
  ...extra,
});
const participant = (subject: string) =>
  entry(subject, {
    participant_message: {
      subject,
      display_name: subject,
      message_id: subject,
      role: "participant",
      text: `words by ${subject}`,
    },
  });

it("walks the loaded history by key, ignoring other speakers and incomplete previews", () => {
  const read = loadedPrompts([
    entry("older"),
    entry("answer", { kind: "assistant" }),
    participant("guest"),
    entry("newer"),
    entry("another answer", { kind: "assistant" }),
    entry("preview", {
      content: {
        media_type: "text/plain",
        text: "not the whole prompt",
        complete: false,
      },
    }),
  ]);
  expect(read(undefined, -1)).toEqual({ key: "newer", text: "newer" });
  expect(read("newer", -1)?.key).toBe("older");
  expect(read("older", -1)).toBeUndefined();
  expect(read("older", 1)?.key).toBe("newer");
  expect(read("newer", 1)).toBeUndefined();
  expect(read("no longer loaded", 1)).toBeUndefined();
});

it("gives a participant only their own prompts", () => {
  const read = loadedPrompts(
    [entry("owner"), participant("mine"), participant("other")],
    "mine",
  );
  expect(read(undefined, -1)).toEqual({ key: "mine", text: "words by mine" });
  expect(read("mine", -1)).toBeUndefined();
});

it("recalls a skill invocation without reattaching a historical file", () => {
  const id = "11111111-1111-4111-8111-111111111111";
  const read = loadedPrompts([
    entry("invocation", {
      skill: { name: "review" },
      content: {
        media_type: "text/plain",
        text: `Review this\n[file](/api/v1/attachments/${id})\nAttachment path: /data/attachments/${id}`,
        complete: true,
      },
    }),
  ]);
  expect(read(undefined, -1)?.text).toBe("/skill:review Review this");
});
