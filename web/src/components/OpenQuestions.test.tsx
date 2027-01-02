import { fireEvent, render } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import {
  OpenQuestionsList,
  OpenQuestionsNotice,
  type PanelQuestion,
} from "./OpenQuestions";

it("counts open questions without naming one unless Pi is blocked", () => {
  const toggle = vi.fn();
  const question: PanelQuestion = {
    id: "q1",
    text: "Which day?",
    source: "agent",
  };
  const view = render(
    <OpenQuestionsNotice questions={[]} pressed={false} onToggle={toggle} />,
  );
  expect(view.queryByTestId("open-questions-notice")).toBeNull();
  view.rerender(
    <OpenQuestionsNotice
      questions={[question]}
      pressed={false}
      onToggle={toggle}
    />,
  );
  const notice = view.getByTestId("open-questions-notice");
  expect(notice.textContent).not.toContain(question.text);
  expect(notice.getAttribute("aria-pressed")).toBe("false");
  fireEvent.click(notice);
  expect(toggle).toHaveBeenCalledWith(notice);
  view.rerender(
    <OpenQuestionsNotice
      questions={[{ ...question, source: "live" }]}
      pressed
      onToggle={toggle}
    />,
  );
  expect(notice.textContent).toContain(question.text);
  expect(notice.dataset.blocking).toBe("true");
  expect(notice.getAttribute("aria-pressed")).toBe("true");
});

it("renders question text and options as plain text and routes only the selected question", () => {
  const reply = vi.fn();
  const jump = vi.fn();
  const text = "<img src=x onerror=alert(1)>";
  const view = render(
    <OpenQuestionsList
      questions={[
        {
          id: "a",
          source: "agent",
          text,
          options: ["Monday", "Tuesday"],
          act: reply,
        },
        { id: "b", source: "live", text: "Which port?", act: jump },
      ]}
    />,
  );
  expect(view.getByText(text)).toBeTruthy();
  expect(view.container.querySelector("img")).toBeNull();
  expect(view.getByText("Tuesday")).toBeTruthy();
  fireEvent.click(view.getByTestId("open-question-reply"));
  expect(reply).toHaveBeenCalledOnce();
  expect(jump).not.toHaveBeenCalled();
  fireEvent.click(view.getByTestId("open-question-jump"));
  expect(jump).toHaveBeenCalledOnce();
});

it("tells participants that only the owner answers a shared question", () => {
  const question: PanelQuestion = {
    id: "shared",
    source: "agent",
    text: "Which day?",
    options: ["Monday", "Tuesday"],
    page: { draft: "", changeDraft: vi.fn(), readOnly: true },
  };
  const view = render(<OpenQuestionsList questions={[question]} />);
  fireEvent.click(view.getByTestId("open-question-details"));
  expect(
    view.getByRole("heading", {
      name: "Vain keskustelun omistaja voi vastata",
    }),
  ).toBeTruthy();
  expect(view.queryByRole("heading", { name: "Vastauksesi" })).toBeNull();
  expect(view.getByText("Monday")).toBeTruthy();
  expect(view.queryByTestId("open-question-choice")).toBeNull();
  expect(view.queryByTestId("open-question-answer-input")).toBeNull();
});

it("shows Markdown question headings as readable text with line breaks", () => {
  const question: PanelQuestion = {
    id: "markdown",
    source: "agent",
    text: "**Where** should we store `index.json`?\n\n- In `cache`\n- In `data`",
    page: { draft: "", changeDraft: vi.fn() },
  };
  const view = render(<OpenQuestionsList questions={[question]} />);
  fireEvent.click(view.getByTestId("open-question-details"));
  const heading = view.getByRole("heading", { level: 2 });
  expect(heading.textContent).toBe(
    "Where should we store index.json?\n\n- In cache\n- In data",
  );
  expect(
    view.getByTestId("open-question-page").getAttribute("aria-labelledby"),
  ).toBe(heading.id);
});

it("treats a controlled undefined selection as the list", () => {
  const question: PanelQuestion = {
    id: "q1",
    source: "agent",
    text: "Which day?",
    page: { draft: "", changeDraft: vi.fn() },
  };
  const view = render(<OpenQuestionsList questions={[question]} />);
  fireEvent.click(view.getByTestId("open-question-details"));
  expect(view.getByTestId("open-question-page")).toBeTruthy();
  const select = vi.fn();
  view.rerender(
    <OpenQuestionsList
      questions={[question]}
      selected={undefined}
      onSelect={select}
    />,
  );
  expect(view.queryByTestId("open-question-page")).toBeNull();
  fireEvent.click(view.getByTestId("open-question-details"));
  expect(select).toHaveBeenCalledExactlyOnceWith("q1");
  expect(view.queryByTestId("open-question-page")).toBeNull();
});

it("retains an unselected draft that lost its question without keeping its send actions", () => {
  const send = vi.fn();
  const ask = vi.fn();
  const question: PanelQuestion = {
    id: "q1",
    source: "agent",
    text: "Which day?",
    options: ["Monday"],
    page: {
      draft: "Next week.",
      askDraft: "Which time zone?",
      changeDraft: vi.fn(),
      changeAskDraft: vi.fn(),
      send,
      ask,
    },
  };
  const second = {
    ...question,
    id: "q2",
    text: "Which room?",
    page: undefined,
  };
  const view = render(<OpenQuestionsList questions={[question, second]} />);
  view.rerender(<OpenQuestionsList questions={[second]} />);
  fireEvent.click(view.getByTestId("open-question-details"));
  const answer = view.getByTestId(
    "open-question-answer-input",
  ) as HTMLTextAreaElement;
  const clarification = view.getByTestId(
    "open-question-clarification-input",
  ) as HTMLTextAreaElement;
  expect(answer.value).toBe("Next week.");
  expect(clarification.value).toBe("Which time zone?");
  expect(answer.readOnly).toBe(true);
  expect(clarification.readOnly).toBe(true);
  fireEvent.keyDown(clarification, { key: "Enter" });
  expect(view.queryByTestId("open-question-choice")).toBeNull();
  expect(view.queryByTestId("open-question-send-answer")).toBeNull();
  expect(view.queryByTestId("open-question-send-clarification")).toBeNull();
  expect(send).not.toHaveBeenCalled();
  expect(ask).not.toHaveBeenCalled();
});

it("uses Enter only for clarification and lets an input method keep it", () => {
  const ask = vi.fn();
  const send = vi.fn();
  const question: PanelQuestion = {
    id: "q1",
    source: "agent",
    text: "Delete the sample backups?",
    options: ["Keep", "Delete"],
    page: {
      ask,
      send,
      draft: "Keep the newest.",
      askDraft: "What is inside?",
      changeDraft: vi.fn(),
      changeAskDraft: vi.fn(),
    },
  };
  const view = render(<OpenQuestionsList questions={[question]} />);
  fireEvent.click(view.getByTestId("open-question-details"));
  const input = view.getByTestId("open-question-clarification-input");
  fireEvent.keyDown(input, { key: "Enter", keyCode: 229 });
  fireEvent.keyDown(input, { key: "Enter", shiftKey: true });
  expect(ask).not.toHaveBeenCalled();
  fireEvent.keyDown(input, { key: "Enter" });
  expect(ask).toHaveBeenCalledExactlyOnceWith("What is inside?");
  fireEvent.click(view.getByTestId("open-question-own"));
  expect(view.queryByTestId("open-question-clarification-input")).toBeNull();
  const answer = view.getByTestId("open-question-answer-input");
  expect((answer as HTMLTextAreaElement).value).toBe("Keep the newest.");
  fireEvent.keyDown(answer, { key: "Enter" });
  expect(send).not.toHaveBeenCalled();
});

it("keeps a withdrawal reason on the already open page, not in the list", () => {
  const page = {
    draft: "",
    changeDraft: vi.fn(),
    send: vi.fn(),
    changeAskDraft: vi.fn(),
  };
  const question: PanelQuestion = {
    id: "withdrawal",
    source: "agent",
    text: "Clear the sample backups?",
    options: ["Keep"],
    page,
  };
  const view = render(<OpenQuestionsList questions={[question]} />);
  fireEvent.click(view.getByTestId("open-question-details"));
  const reason = "A scheduled cleanup has already finished.";
  view.rerender(
    <OpenQuestionsList
      questions={[{ ...question, page: { ...page, withdrawn: reason } }]}
    />,
  );
  expect(view.getByTestId("open-question-withdrawn").textContent).toContain(
    reason,
  );
  expect(view.queryByTestId("open-question-choice")).toBeNull();
  expect(view.queryByTestId("open-question-ask")).toBeNull();
  fireEvent.click(view.getByTestId("open-question-list-back"));
  expect(view.queryByText(question.text)).toBeNull();
});

it("restores a controlled question page without stealing focus and keeps its open field", () => {
  const changeField = vi.fn();
  const question: PanelQuestion = {
    id: "q1",
    source: "agent",
    text: "Which archive?",
    options: ["Keep", "Delete"],
    page: {
      draft: "",
      askDraft: "",
      field: "answer",
      changeField,
      changeDraft: vi.fn(),
      changeAskDraft: vi.fn(),
    },
  };
  const view = render(
    <OpenQuestionsList
      questions={[question]}
      selected="q1"
      onSelect={vi.fn()}
    />,
  );
  expect(view.getByTestId("open-question-answer-input")).toBeTruthy();
  expect(view.getByRole("heading", { level: 2 })).not.toBe(
    document.activeElement,
  );
  fireEvent.click(view.getByTestId("open-question-ask"));
  expect(changeField).toHaveBeenCalledExactlyOnceWith("ask");
});

it("writes on the card even when preset answers are available", () => {
  const ownOnly: PanelQuestion = {
    id: "own",
    source: "agent",
    text: "How many guests?",
    options: [],
    page: { draft: "", changeDraft: vi.fn(), details: "We can decide later." },
  };
  const draft: PanelQuestion = {
    id: "draft",
    source: "agent",
    text: "Which invitation?",
    options: ["Portrait", "Landscape"],
    page: {
      draft: "Landscape, but only 80 copies",
      changeDraft: vi.fn(),
      details: "Both use the same text.",
      send: vi.fn(),
    },
  };
  const settled: PanelQuestion = {
    id: "settled",
    source: "agent",
    text: "Which envelope?",
    options: ["Small", "Large"],
    page: {
      draft: "",
      changeDraft: vi.fn(),
      details: "Both fit.",
      send: vi.fn(),
    },
  };
  const view = render(
    <OpenQuestionsList questions={[ownOnly, draft, settled]} />,
  );
  const fields = view.getAllByTestId(
    "open-question-inline-answer",
  ) as HTMLTextAreaElement[];
  expect(fields).toHaveLength(3);
  expect(fields[1].value).toBe("Landscape, but only 80 copies");
  fireEvent.keyDown(fields[1], { key: "Enter", ctrlKey: true });
  expect(draft.page?.send).toHaveBeenCalledExactlyOnceWith(
    "Landscape, but only 80 copies",
    "own",
  );
  expect(view.queryByTestId("open-question-page")).toBeNull();
});

it("draws read-only answers as rows without a press or arrow", () => {
  const question: PanelQuestion = {
    id: "shared",
    source: "agent",
    text: "Which day?",
    options: ["Monday", "Tuesday"],
    page: {
      draft: "",
      changeDraft: vi.fn(),
      effects: ["First day", "Second day"],
      recommended: 1,
      readOnly: true,
    },
  };
  const view = render(<OpenQuestionsList questions={[question]} />);
  const rows = view.getAllByTestId("open-question-read-choice");
  expect(rows).toHaveLength(2);
  for (const row of rows) {
    expect(row.tagName).toBe("DIV");
    expect(row.querySelector("svg")).toBeNull();
    expect(row.querySelector("button")).toBeNull();
  }
  expect(view.queryAllByTestId("open-question-choice")).toHaveLength(0);
  expect(view.queryByTestId("open-question-inline-answer")).toBeNull();
  fireEvent.click(view.getByTestId("open-question-details"));
  expect(view.getAllByTestId("open-question-read-choice")).toHaveLength(2);
  view.rerender(
    <OpenQuestionsList
      questions={[{ ...question, pendingAnswer: "Monday" }]}
    />,
  );
  expect(view.queryByTestId("open-question-read-choice")).toBeNull();
});

it("disables answer rows when the connection is lost", () => {
  const question: PanelQuestion = {
    id: "offline",
    source: "agent",
    text: "Which day?",
    options: ["Monday", "Tuesday"],
    page: {
      draft: "",
      changeDraft: vi.fn(),
      offline: true,
      effects: ["First day", "Second day"],
      recommended: 0,
    },
  };
  const view = render(<OpenQuestionsList questions={[question]} />);
  const choices = view.getAllByTestId(
    "open-question-choice",
  ) as HTMLButtonElement[];
  expect(choices).toHaveLength(2);
  expect(choices.every((choice) => choice.disabled)).toBe(true);
});

it("removes an answered card in the same render even with motion enabled", () => {
  const question: PanelQuestion = {
    id: "answered",
    source: "agent",
    text: "Which day?",
    options: ["Monday", "Tuesday"],
    pendingAnswer: "Tuesday",
    page: {
      draft: "",
      changeDraft: vi.fn(),
      effects: ["First day", "Second day"],
      recommended: 1,
    },
  };
  const view = render(<OpenQuestionsList questions={[question]} />);
  expect(view.queryByText("Which day?")).toBeNull();
  expect(view.queryByTestId("open-question-inline-answer")).toBeNull();
  expect(view.queryAllByTestId("open-question-choice")).toHaveLength(0);
});

it("keeps short rows side by side and stacks long labels, long effects or missing effects", () => {
  const make = (
    id: string,
    options: string[],
    effects?: string[],
  ): PanelQuestion => ({
    id,
    source: "agent",
    text: `Question ${id}`,
    options,
    page: {
      draft: "",
      changeDraft: vi.fn(),
      effects,
      recommended: 0,
      send: vi.fn(),
    },
  });
  const view = render(
    <OpenQuestionsList
      questions={[
        make("short", ["Kyllä", "Ei vielä"], ["Lyhyt seuraus", ""]),
        make(
          "german",
          ["Im Ausstellungsordner neben den anderen Bildern", "In der Cloud"],
          ["Kurz", ""],
        ),
        make("effect", ["A", "B"], ["x".repeat(45), ""]),
        make("noeffects", ["A", "B"]),
        make(
          "chinese",
          ["芬蘭語", "瑞典語"],
          ["只有芬蘭語來賓能直接閱讀。", ""],
        ),
        make(
          "japanese",
          ["招待状に人数を書く", "返信を待ってから決める"],
          ["来場者全員が人数を把握できます。", ""],
        ),
      ]}
    />,
  );
  const stacked = [
    ...view.container.querySelectorAll(".ah-question-choices"),
  ].map((choices) => choices.hasAttribute("data-stacked"));
  expect(stacked).toEqual([false, true, true, false, false, false]);
});

it("guards the next question from a double press after answering one", () => {
  let now = 1000;
  const clock = vi.spyOn(performance, "now").mockImplementation(() => now);
  try {
    const first = vi.fn();
    const second = vi.fn();
    const question = (
      id: string,
      options: string[],
      send: () => void,
    ): PanelQuestion => ({
      id,
      source: "agent",
      text: `Question ${id}`,
      options,
      page: { draft: "", changeDraft: vi.fn(), send },
    });
    const view = render(
      <OpenQuestionsList
        questions={[
          question("one", ["A1", "A2"], first),
          question("two", ["B1", "B2"], second),
        ]}
      />,
    );
    const choices = view.getAllByTestId("open-question-choice");
    fireEvent.click(choices[0]);
    expect(first).toHaveBeenCalledOnce();
    fireEvent.click(choices[2]);
    expect(second).not.toHaveBeenCalled();
    now += 501;
    fireEvent.click(choices[2]);
    expect(second).toHaveBeenCalledOnce();
  } finally {
    clock.mockRestore();
  }
});

it("leaves an answered detail page at once but keeps its unrelated draft reachable", () => {
  const page = {
    draft: "An unsent answer",
    changeDraft: vi.fn(),
    send: vi.fn(),
  };
  const question: PanelQuestion = {
    id: "q",
    source: "agent",
    text: "Which day?",
    options: ["Monday"],
    page,
  };
  const view = render(<OpenQuestionsList questions={[question]} />);
  fireEvent.click(view.getByTestId("open-question-details"));
  view.rerender(
    <OpenQuestionsList
      questions={[{ ...question, pendingAnswer: "Monday" }]}
    />,
  );
  expect(view.queryByTestId("open-question-page")).toBeNull();
  expect(view.queryByTestId("open-question-choice")).toBeNull();
  expect(view.getByText("An unsent answer")).toBeTruthy();
});
