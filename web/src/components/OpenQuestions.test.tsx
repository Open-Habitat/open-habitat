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
