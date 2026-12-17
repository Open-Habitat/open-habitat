import { useText } from "../i18n";
import { openQuestionsText } from "../text/openQuestions";
import { ControlButton } from "./ControlElements";
import { Icon } from "./Icon";
import "./NextWaitingRow.css";
import "./OpenQuestions.css";

export type PanelQuestion = {
  id: string;
  text: string;
  source: "agent" | "worker" | "live";
  options?: readonly string[];
  act?: () => void;
};

export function OpenQuestionsNotice({
  questions,
  pressed,
  onToggle,
}: {
  questions: readonly PanelQuestion[];
  pressed: boolean;
  onToggle: (opener: HTMLButtonElement) => void;
}) {
  const t = useText(openQuestionsText);
  if (!questions.length) return null;
  const live = questions.find((q) => q.source === "live");
  const count = t.count(questions.length);
  return (
    <div className="ah-next-waiting ah-questions-notice">
      <button
        type="button"
        className="ah-next-open"
        data-testid="open-questions-notice"
        data-blocking={!!live || undefined}
        aria-pressed={pressed}
        onClick={(event) => onToggle(event.currentTarget)}
      >
        <Icon name={live ? "warning" : "question"} />
        <span className="ah-next-title">
          {live ? t.blocked(live.text) : count}
        </span>
        <span className="ah-next-det">{live ? count : ""}</span>
        <span className="ah-next-go">
          {pressed ? t.close : t.show}{" "}
          <Icon name={pressed ? "cross" : "forward"} />
        </span>
      </button>
    </div>
  );
}

export function OpenQuestionsList({
  questions,
}: {
  questions: readonly PanelQuestion[];
}) {
  const t = useText(openQuestionsText);
  if (!questions.length) return <p className="ah-question-empty">{t.empty}</p>;
  return (
    <ul className="ah-question-list">
      {questions.map((question) => (
        <li
          key={question.id}
          className="ah-question-item"
          data-source={question.source}
        >
          {question.source !== "agent" ? (
            <span className="ah-question-source">
              {question.source === "live" ? t.waiting : t.worker}
            </span>
          ) : null}
          <p>{question.text}</p>
          {question.options?.length ? (
            <ul className="ah-question-options">
              {[...new Set(question.options)].map((option) => (
                <li key={option}>{option}</li>
              ))}
            </ul>
          ) : null}
          {question.act ? (
            <ControlButton
              variant="quiet"
              size="row"
              data-testid={
                question.source === "agent"
                  ? "open-question-reply"
                  : "open-question-jump"
              }
              onPress={question.act}
            >
              <Icon name={question.source === "agent" ? "reply" : "forward"} />
              {question.source === "agent" ? t.answer : t.jump}
            </ControlButton>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
