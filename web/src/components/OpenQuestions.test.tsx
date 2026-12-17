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
