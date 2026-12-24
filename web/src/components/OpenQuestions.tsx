import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { useText } from "../i18n";
import { openQuestionsText } from "../text/openQuestions";
import { ControlButton } from "./ControlElements";
import { webAddress } from "./fileRefs";
import { Icon } from "./Icon";
import { Markdown } from "./Markdown";
import { TextArea } from "./Primitives";
import "./NextWaitingRow.css";
import "./OpenQuestions.css";

export type PanelQuestion = {
  id: string;
  text: string;
  source: "agent" | "live";
  options?: readonly string[];
  act?: () => void;
  linkText?: boolean;
  pendingAnswer?: string;
  page?: {
    offers?: ReactNode;
    offline?: boolean;
    draft: string;
    changeDraft: (text: string) => void;
    details?: string;
    effects?: readonly string[];
    recommended?: number;
    ready?: readonly { question: string; answer: string }[];
    send?: (answer: string) => void;
  };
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
  const [selected, select] = useState<string>();
  const selectedControl = useRef<HTMLButtonElement>(null);
  const restore = useRef<string>(undefined);
  const question = questions.find((q) => q.id === selected && q.page);
  useLayoutEffect(() => {
    if (!question && restore.current) {
      selectedControl.current?.focus();
      restore.current = undefined;
    }
  }, [question]);
  if (question)
    return (
      <QuestionPage
        key={question.id}
        question={question}
        onBack={() => select(undefined)}
      />
    );
  if (!questions.length) return <p className="ah-question-empty">{t.empty}</p>;
  return (
    <ul className="ah-question-list">
      {questions.map((question) => (
        <li
          key={question.id}
          className="ah-question-item"
          data-source={question.source}
        >
          {question.source === "live" ? (
            <span className="ah-question-source">{t.waiting}</span>
          ) : null}
          <p>
            <QuestionText question={question} />
          </p>
          {question.page ? (
            <>
              {question.page.offers}
              <QuestionChoices question={question} />
              <ControlButton
                variant="quiet"
                size="row"
                ref={
                  restore.current === question.id ? selectedControl : undefined
                }
                data-testid="open-question-details"
                onPress={() => {
                  restore.current = question.id;
                  select(question.id);
                }}
              >
                <Icon name="forward" />
                {t.details}
              </ControlButton>
            </>
          ) : question.options?.length ? (
            <ul className="ah-question-options">
              {[...new Set(question.options)].map((option) => (
                <li key={option}>{option}</li>
              ))}
            </ul>
          ) : null}
          <PendingAnswer answer={question.pendingAnswer} />
          {!question.page && question.act ? (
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

// Keep the short question plain text; only recognised web addresses become links.
function QuestionText({ question }: { question: PanelQuestion }) {
  if (!question.linkText) return question.text;
  const parts: ReactNode[] = [];
  let offset = 0;
  for (const match of question.text.matchAll(/\S+/g)) {
    const leading = match[0].match(/^[([“"']*/)?.[0].length ?? 0;
    const label = match[0].slice(leading).replace(/[)\],;.!?“”"']+$/, "");
    const address = webAddress(label);
    if (!address) continue;
    let url: URL;
    try {
      url = new URL(address);
    } catch {
      continue;
    }
    if (
      !["https:", "http:"].includes(url.protocol) ||
      url.username ||
      url.password
    )
      continue;
    const start = match.index + leading;
    parts.push(question.text.slice(offset, start));
    parts.push(
      <a
        data-testid="open-question-web-link"
        key={start}
        href={url.href}
        target="_blank"
        rel="noopener noreferrer"
      >
        {label}
      </a>,
    );
    offset = start + label.length;
  }
  parts.push(question.text.slice(offset));
  return parts;
}

function QuestionChoices({ question }: { question: PanelQuestion }) {
  const t = useText(openQuestionsText);
  if (!question.page || !question.options?.length) return null;
  return (
    <div className="ah-question-choices">
      {question.options.map((label, index) => (
        <ControlButton
          // biome-ignore lint/suspicious/noArrayIndexKey: The native option's immutable position is its identity, even if labels repeat.
          key={index}
          size="row"
          className="ah-question-choice"
          data-testid="open-question-choice"
          data-recommended={question.page?.recommended === index || undefined}
          isDisabled={!question.page?.send}
          onPress={() => question.page?.send?.(label)}
        >
          <span>
            <strong>{label}</strong>{" "}
            {question.page?.recommended === index && (
              <span className="ah-question-recommendation">
                {t.recommended}
              </span>
            )}
          </span>
          {question.page?.effects?.[index] && (
            <span className="ah-question-effect">
              {question.page.effects[index]}
            </span>
          )}
        </ControlButton>
      ))}
    </div>
  );
}

function PendingAnswer({ answer }: { answer?: string }) {
  const t = useText(openQuestionsText);
  if (answer === undefined) return null;
  return (
    <div
      className="ah-question-pending"
      role="status"
      data-testid="open-question-pending-answer"
    >
      <p>{t.answerPending}</p>
      {answer && <p>{answer}</p>}
    </div>
  );
}

function QuestionPage({
  question,
  onBack,
}: {
  question: PanelQuestion;
  onBack: () => void;
}) {
  const t = useText(openQuestionsText);
  const [answering, setAnswering] = useState(() => !!question.page?.draft);
  const [checkQuestion, setCheckQuestion] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    heading.current?.closest(".ah-question-panel-body")?.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, []);
  const page = question.page;
  if (!page) return null;
  return (
    <section
      className="ah-question-page"
      data-testid="open-question-page"
      aria-label={question.text}
    >
      <ControlButton
        size="row"
        data-testid="open-question-list-back"
        onPress={onBack}
      >
        <Icon name="back" /> {t.list}
      </ControlButton>
      <h2 ref={heading} tabIndex={-1}>
        <QuestionText question={question} />
      </h2>
      {page.offers}
      {page.details && <Markdown text={page.details} />}
      {!!page.ready?.length && (
        <section>
          <h3>{t.prepared}</h3>
          {page.ready.map((pair, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: Prepared answers are written once with the question and keep their positions.
            <details key={index}>
              <summary data-testid="open-question-prepared">
                {pair.question}
              </summary>
              <Markdown text={pair.answer} />
            </details>
          ))}
        </section>
      )}
      <section className="ah-question-answers">
        <h3>{t.yourAnswer}</h3>
        <PendingAnswer answer={question.pendingAnswer} />
        {question.pendingAnswer === undefined && page.offline && (
          <p role="status">{t.offline}</p>
        )}
        <QuestionChoices question={question} />
        {question.pendingAnswer === undefined &&
          !answering &&
          !!question.options?.length && (
            <ControlButton
              size="row"
              variant="quiet"
              className="ah-question-own"
              data-testid="open-question-own"
              onPress={() => setAnswering(true)}
            >
              <Icon name="pencil" /> {t.ownAnswer}
            </ControlButton>
          )}
        {question.pendingAnswer === undefined &&
          (answering || !question.options?.length) && (
            <div className="ah-question-field">
              <TextArea
                data-testid="open-question-answer-input"
                rows={3}
                label={t.answerMeaning}
                value={page.draft}
                onChange={(text) => {
                  page.changeDraft(text);
                  setCheckQuestion(false);
                }}
              />
              {checkQuestion && <p role="status">{t.checkQuestion}</p>}
              <ControlButton
                variant="primary"
                size="row"
                data-testid="open-question-send-answer"
                isDisabled={!page.draft.trim() || !page.send}
                onPress={() => {
                  const answer = page.draft.trim();
                  if (/[?？]$/.test(answer) && !checkQuestion)
                    setCheckQuestion(true);
                  else page.send?.(answer);
                }}
              >
                {checkQuestion ? t.sendAnyway : t.sendAnswer}
              </ControlButton>
            </div>
          )}
      </section>
    </section>
  );
}
