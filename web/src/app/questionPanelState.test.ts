import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import {
  answerDraftKey,
  clarificationDraftKey,
  MAX_QUESTION_DRAFTS,
  readQuestionPanel,
  useQuestionPanelMemory,
  withClearedDraft,
  withDraft,
  withField,
  withOwnedQuestionAnswer,
  withoutPending,
  withPending,
  withScroll,
  withSelected,
  writeQuestionPanel,
} from "./questionPanelState";

afterEach(() => sessionStorage.clear());

describe("question panel memory", () => {
  it("releases only the safety copy claimed by that command", () => {
    const draft = withDraft(
      withDraft(
        readQuestionPanel("pending"),
        "first",
        "Keep two copies.",
        "first",
      ),
      "second",
      "An unrelated draft.",
      "second",
    );
    const pending = withPending(draft, {
      entryKey: "first",
      draftKey: "first",
      command: "own-answer",
      text: "Keep two copies.",
      kind: "answer",
    });
    expect(withOwnedQuestionAnswer(pending, "other-command")).toBe(pending);
    expect(withOwnedQuestionAnswer(pending, "own-answer")).toMatchObject({
      drafts: [["second", "An unrelated draft."]],
      pending: [],
    });
    const echoed = withDraft(pending, "first", "Keep two copies.\n", "first");
    expect(echoed.pending).toEqual(pending.pending);
    expect(withOwnedQuestionAnswer(echoed, "own-answer").drafts).toEqual(
      draft.drafts.filter(([key]) => key !== "first"),
    );
    const edited = withDraft(pending, "first", "Keep three copies.", "first");
    expect(edited.pending).toEqual([]);
    expect(withOwnedQuestionAnswer(edited, "own-answer").drafts).toEqual(
      edited.drafts,
    );
  });

  it("keeps both drafts, selected page, fields and scroll per identity and conversation", () => {
    const a = "nah:person:questions:pi:a";
    const b = "nah:person:questions:pi:b";
    const other = "nah:other:questions:pi:a";
    let memory = readQuestionPanel(a);
    memory = withDraft(
      memory,
      answerDraftKey("q1"),
      "Keep one archive",
      "q1",
      "Which archive?",
    );
    memory = withDraft(
      memory,
      clarificationDraftKey("q1"),
      "Which one is newer?",
      "q1",
      "Which archive?",
    );
    memory = withDraft(
      memory,
      answerDraftKey("q2"),
      "Check it",
      "q2",
      "Check?",
    );
    memory = withSelected(memory, "agent:q1");
    memory = withField(memory, "agent:q1", "ask");
    memory = withScroll(memory, "agent:q1", 184.4);
    writeQuestionPanel(a, memory);

    const restored = readQuestionPanel(a);
    expect(restored.drafts).toEqual([
      ["q1", "Keep one archive"],
      ["clarify:q1", "Which one is newer?"],
      ["q2", "Check it"],
    ]);
    expect(restored.selected).toBe("agent:q1");
    expect(restored.fields).toEqual({ "agent:q1": "ask" });
    expect(restored.scrolls).toEqual({ "agent:q1": 184 });
    expect(restored.notes).toEqual({
      q1: "Which archive?",
      q2: "Check?",
    });
    expect(readQuestionPanel(b).drafts).toEqual([]);
    expect(readQuestionPanel(other).drafts).toEqual([]);
  });

  it("bounds drafts by age and drops notes with their last draft", () => {
    let memory = readQuestionPanel("k");
    for (let i = 0; i < MAX_QUESTION_DRAFTS + 2; i++)
      memory = withDraft(
        memory,
        answerDraftKey(`q${i}`),
        `draft ${i}`,
        `q${i}`,
        `question ${i}`,
      );
    expect(memory.drafts).toHaveLength(MAX_QUESTION_DRAFTS);
    expect(memory.drafts[0]).toEqual(["q2", "draft 2"]);
    expect(memory.notes.q0).toBeUndefined();
    expect(memory.notes.q1).toBeUndefined();
    expect(memory.notes.q2).toBe("question 2");

    memory = withClearedDraft(memory, answerDraftKey("q2"));
    expect(memory.notes.q2).toBeUndefined();
    memory = withDraft(
      memory,
      answerDraftKey("q3"),
      "still here",
      "q3",
      "question 3",
    );
    memory = withClearedDraft(memory, answerDraftKey("q3"));
    expect(memory.notes.q3).toBeUndefined();
  });

  it("records pending sends by command and clears only the matching one", () => {
    let memory = withDraft(
      withDraft(readQuestionPanel("pending"), "q1", "Keep", "q1"),
      "clarify:q1",
      "Why?",
      "q1",
    );
    memory = withPending(memory, {
      command: "c1",
      entryKey: "q1",
      draftKey: "q1",
      text: "Keep",
      kind: "answer",
    });
    memory = withPending(memory, {
      command: "c2",
      entryKey: "q1",
      draftKey: "clarify:q1",
      text: "Why?",
      kind: "clarify",
    });
    memory = withPending(memory, {
      command: "c3",
      entryKey: "q1",
      draftKey: "q1",
      text: "Keep it",
      kind: "answer",
    });
    expect(memory.pending.map((entry) => entry.command)).toEqual(["c2", "c3"]);
    memory = withoutPending(memory, "c3");
    expect(memory.pending.map((entry) => entry.command)).toEqual(["c2"]);
    memory = withoutPending(memory, "missing");
    expect(memory.pending.map((entry) => entry.command)).toEqual(["c2"]);
  });

  it("keeps every in-flight answer's ownership across a reload", () => {
    let memory = readQuestionPanel("pending");
    for (let index = 0; index < MAX_QUESTION_DRAFTS; index++) {
      const entryKey = `q${index}`;
      const text = `Answer ${index}`;
      memory = withPending(withDraft(memory, entryKey, text, entryKey), {
        command: `attempt-${index}`,
        entryKey,
        draftKey: entryKey,
        text,
        kind: "answer",
      });
    }
    writeQuestionPanel("pending", memory);
    memory = readQuestionPanel("pending");
    expect(memory.pending).toHaveLength(MAX_QUESTION_DRAFTS);
    const confirmed = withOwnedQuestionAnswer(memory, "attempt-0");
    expect(confirmed.drafts).not.toContainEqual(["q0", "Answer 0"]);
    expect(confirmed.pending).toHaveLength(MAX_QUESTION_DRAFTS - 1);
  });

  it("ignores malformed storage and removes empty state", () => {
    sessionStorage.setItem(
      "bad",
      JSON.stringify({
        selected: 4,
        drafts: [
          ["q1", "ok"],
          ["q1", "duplicate"],
          ["q2", 3],
          ["q3", ""],
        ],
        fields: { a: "ask", b: "nope" },
        scrolls: { a: 20, b: -1, c: Number.NaN },
        pending: [{ command: "c", kind: "nope" }],
        notes: { q1: "Question" },
      }),
    );
    expect(readQuestionPanel("bad")).toEqual({
      drafts: [["q1", "ok"]],
      fields: { a: "ask" },
      scrolls: { a: 20 },
      pending: [],
      notes: { q1: "Question" },
    });
    sessionStorage.setItem("broken", "{");
    expect(readQuestionPanel("broken").drafts).toEqual([]);
    let memory = readQuestionPanel("empty");
    memory = withSelected(memory, "agent:q1");
    writeQuestionPanel("empty", memory);
    expect(sessionStorage.getItem("empty")).not.toBeNull();
    writeQuestionPanel("empty", withSelected(memory));
    expect(sessionStorage.getItem("empty")).toBeNull();
  });

  it("carries state across an unmount and remount of the same conversation only", () => {
    const first = renderHook(
      ({ identity, id }) => useQuestionPanelMemory(identity, id),
      { initialProps: { identity: "person", id: "pi:a" } },
    );
    act(() => {
      first.result.current.update((memory) =>
        withDraft(
          withSelected(memory, "agent:q1"),
          answerDraftKey("q1"),
          "Keep both",
          "q1",
          "Which archive?",
        ),
      );
    });
    first.unmount();
    const again = renderHook(
      ({ identity, id }) => useQuestionPanelMemory(identity, id),
      { initialProps: { identity: "person", id: "pi:a" } },
    );
    expect(again.result.current.memory.selected).toBe("agent:q1");
    expect(again.result.current.memory.drafts).toEqual([["q1", "Keep both"]]);
    again.rerender({ identity: "person", id: "pi:b" });
    expect(again.result.current.memory.drafts).toEqual([]);
    again.rerender({ identity: "other", id: "pi:a" });
    expect(again.result.current.memory.drafts).toEqual([]);
  });
});
