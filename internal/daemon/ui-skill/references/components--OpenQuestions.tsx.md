# components/OpenQuestions.tsx

Generated from web/src/components/OpenQuestions.tsx; do not edit.

```tsx
import {
  type ReactNode,
  useCallback,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { QuestionExchange } from "../app/snapshot";
import { useText } from "../i18n";
import { quoted } from "../i18n/facts";
import { openQuestionsText } from "../text/openQuestions";
import { ControlButton } from "./ControlElements";
import { useExplainState } from "./explainModeState";
import { webAddress } from "./fileRefs";
import { Icon } from "./Icon";
import { isImeKey } from "./ime";
import { Markdown } from "./Markdown";
import { TextArea } from "./Primitives";
import "./NextWaitingRow.css";
import "./OpenQuestions.css";

export type PanelQuestion = {
  id: string;
  text: string;
  source: "agent" | "worker" | "live";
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
    readOnly?: boolean;
    unavailable?: boolean;
    thread?: readonly QuestionExchange[];
    withdrawn?: string;
    recommendationChanged?: boolean;
    priorRecommendation?: number;
    askDraft?: string;
    askObserved?: boolean;
    changeAskDraft?: (text: string) => void;
    ask?: (text: string) => void;
    field?: "ask" | "answer";
    changeField?: (field: "ask" | "answer" | undefined) => void;
    scrollTop?: number;
    onScroll?: (top: number) => void;
  };
};

export function OpenQuestionsNotice({
  questions,
  pressed,
  onToggle,
  keepClose = false,
}: {
  questions: readonly PanelQuestion[];
  pressed: boolean;
  keepClose?: boolean;
  onToggle: (opener: HTMLButtonElement) => void;
}) {
  const t = useText(openQuestionsText);
  const open = questions.filter(
    (q) => !q.page?.withdrawn && q.pendingAnswer === undefined,
  );
  if (!open.length && !(keepClose && pressed)) return null;
  const hasReply = open.some((q) =>
    q.page?.thread?.some((exchange) => exchange.reply_id),
  );
  const live = open.find((q) => q.source === "live");
  const count = t.count(open.length);
  const showReply = hasReply && !pressed && !live;
  return (
    <div
      className="ah-next-waiting ah-questions-notice"
      data-replied={showReply || undefined}
    >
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
        <span className="ah-next-det" aria-live="polite">
          {live ? count : showReply ? t.clarificationReplied : ""}
        </span>
        <span className="ah-next-go">
          {pressed ? t.close : t.show}{" "}
          <Icon name={pressed ? "cross" : "forward"} />
        </span>
      </button>
    </div>
  );
}

function hasDraft(page?: PanelQuestion["page"]) {
  return !!(page?.draft.trim() || page?.askDraft?.trim());
}

export function OpenQuestionsList({
  questions,
  selected: controlledSelected,
  onSelect,
  hasDraftFor,
}: {
  questions: readonly PanelQuestion[];
  /** The open question page, when the parent owns which page is shown. */
  selected?: string;
  onSelect?: (id?: string) => void;
  /** Whether the parent still has a draft for a page the host removed. */
  hasDraftFor?: (id: string) => boolean;
}) {
  const t = useText(openQuestionsText);
  const [ownSelected, selectOwn] = useState<string>();
  const selected = onSelect ? controlledSelected : ownSelected;
  const select = useCallback(
    (id?: string) => (onSelect ? onSelect(id) : selectOwn(id)),
    [onSelect],
  );
  const selectedControl = useRef<HTMLButtonElement>(null);
  const restore = useRef<string>(undefined);
  // Preserve drafted pages, not their actions. A question may vanish while
  // the person is reading another page; both drafts must remain reachable.
  const retained = useRef(new Map<string, PanelQuestion>());
  useLayoutEffect(() => {
    for (const q of questions) {
      if (q.page && hasDraft(q.page)) {
        retained.current.set(q.id, {
          id: q.id,
          text: q.text,
          source: q.source,
          page: {
            unavailable: true,
            draft: q.page.draft,
            askDraft: q.page.askDraft,
            changeDraft: () => {},
          },
        });
      } else retained.current.delete(q.id);
    }
    if (hasDraftFor)
      for (const id of retained.current.keys())
        if (!hasDraftFor(id)) retained.current.delete(id);
  }, [questions, hasDraftFor]);
  const missing = [...retained.current.values()].filter(
    (q) =>
      (hasDraftFor?.(q.id) ?? true) &&
      !questions.some((current) => current.id === q.id && current.page),
  );
  const selectedQuestion = questions.find((q) => q.id === selected && q.page);
  const pendingSelected = selectedQuestion?.pendingAnswer !== undefined;
  const answerGuard = useRef(0);
  const [startFieldFor, setStartFieldFor] = useState<string>();
  const openPage = useCallback(
    (id?: string, field = false) => {
      if (id) restore.current = id;
      setStartFieldFor(field ? id : undefined);
      select(id);
    },
    [select],
  );
  useLayoutEffect(() => {
    if (selected && pendingSelected) {
      restore.current = selected;
      select(undefined);
    }
  }, [selected, pendingSelected, select]);
  const question = pendingSelected
    ? undefined
    : (selectedQuestion ?? missing.find((q) => q.id === selected));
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
        focusOnMount={restore.current === question.id}
        answerGuard={answerGuard}
        startField={startFieldFor === question.id}
        onBack={() => {
          setStartFieldFor(undefined);
          select(undefined);
        }}
      />
    );
  const listed = [
    ...questions.filter(
      (q) =>
        (!q.page?.withdrawn || hasDraft(q.page)) &&
        !missing.some((draft) => draft.id === q.id),
    ),
    ...missing,
  ];
  if (!listed.length) return <p className="ah-question-empty">{t.empty}</p>;
  return (
    <ul className="ah-question-list">
      {listed.map((question) => {
        const page = question.page;
        const pending = question.pendingAnswer;
        const draft = page?.draft.trim();
        const offerOwn =
          !!page &&
          !page.readOnly &&
          !page.unavailable &&
          !page.withdrawn &&
          pending === undefined &&
          (!question.options?.length || !!draft);
        const showAnswers =
          pending !== undefined || !!question.options?.length || offerOwn;
        return (
          <li
            key={question.id}
            className="ah-question-item"
            data-source={question.source}
          >
            <div className="ah-question-top">
              {question.source !== "agent" ? (
                <span className="ah-question-source">
                  {question.source === "live" ? t.waiting : t.worker}
                </span>
              ) : null}
              <p className="ah-question-text">
                <QuestionText question={question} />
              </p>
              {page ? (
                <div className="ah-question-read">
                  {page.offers}
                  <button
                    type="button"
                    className="ah-question-link ah-question-more"
                    ref={
                      restore.current === question.id
                        ? selectedControl
                        : undefined
                    }
                    data-testid="open-question-details"
                    onClick={() => {
                      restore.current = question.id;
                      openPage(question.id);
                    }}
                  >
                    <span>{t.details}</span>
                    <Icon name="forward" />
                  </button>
                </div>
              ) : null}
            </div>
            {page?.thread?.some((exchange) => exchange.reply_id) && (
              <p className="ah-question-thread-status">
                {t.clarificationReplied}
              </p>
            )}
            {page ? (
              showAnswers && (
                <AnswerSwap
                  answered={pending !== undefined}
                  done={<PendingAnswer answer={pending} />}
                >
                  {!!question.options?.length && (
                    <QuestionChoices question={question} guard={answerGuard} />
                  )}
                  {offerOwn && (
                    <OwnAnswer
                      label={draft ? t.continueOwn : t.ownAnswer}
                      preview={draft}
                      onPress={() => {
                        page.changeField?.("answer");
                        openPage(question.id, true);
                      }}
                    />
                  )}
                </AnswerSwap>
              )
            ) : question.options?.length ? (
              <ul className="ah-question-options">
                {[...new Set(question.options)].map((option) => (
                  <li key={option}>{option}</li>
                ))}
              </ul>
            ) : null}
            {!page && <PendingAnswer answer={question.pendingAnswer} />}
            {!page && question.act ? (
              <ControlButton
                variant="quiet"
                size="row"
                data-testid={
                  question.source === "live"
                    ? "open-question-jump"
                    : "open-question-reply"
                }
                onPress={question.act}
              >
                {question.source !== "live" && <Icon name="reply" />}
                {question.source === "live" ? t.jump : t.answer}
                {question.source === "live" && <Icon name="forward" />}
              </ControlButton>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

// Titles stay plain (the details field supports full Markdown). Keep list
// markers and line breaks; remove common inline markup without touching code content.
function plainQuestionTitle(text: string): string {
  return text
    .replace(/^ {0,3}#{1,6}[\t ]+/gm, "")
    .replace(
      /(`+)([^`\n]+)\1|\[([^\]\n]+)\]\([^\s)]+\)|(?<![\w*])(?:\*\*\*([^*\n]+)\*\*\*|\*\*([^*\n]+)\*\*|\*([^*\n]+)\*)|(?<!\w)(?:__([^_\n]+)__|_([^_\n]+)_)(?!\w)/g,
      (
        _match,
        _ticks,
        code,
        label,
        strongEm,
        strong,
        em,
        underscoreStrong,
        underscoreEm,
      ) =>
        code ??
        label ??
        strongEm ??
        strong ??
        em ??
        underscoreStrong ??
        underscoreEm,
    );
}

function QuestionText({ question }: { question: PanelQuestion }) {
  const text = question.page
    ? plainQuestionTitle(question.text)
    : question.text;
  if (!question.linkText) return text;
  const parts: ReactNode[] = [];
  let offset = 0;
  for (const match of text.matchAll(/\S+/g)) {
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
    parts.push(text.slice(offset, start));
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
  parts.push(text.slice(offset));
  return parts;
}

function motionOn() {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/** The answer card's settle length, read from the design system's motion
 * token so callers can wait for the last card to be seen answered. */
export function questionMotionMs(): number {
  if (!motionOn()) return 0;
  if (typeof getComputedStyle !== "function") return 180;
  const value = getComputedStyle(document.documentElement).getPropertyValue(
    "--ah-expand",
  );
  const match = /([\d.]+)(ms|s)\b/.exec(value);
  if (!match) return 180;
  return Number(match[1]) * (match[2] === "s" ? 1000 : 1);
}

function AnswerSwap({
  answered,
  done,
  children,
}: {
  answered: boolean;
  done: ReactNode;
  children: ReactNode;
}) {
  const [settled, setSettled] = useState(answered);
  const root = useRef<HTMLDivElement>(null);
  const previous = useRef(answered);
  const lastDone = useRef<ReactNode>(done);
  if (answered) lastDone.current = done;
  const switching = answered !== settled;
  useLayoutEffect(() => {
    if (!switching) return;
    if (!motionOn() || !root.current) {
      setSettled(answered);
      return;
    }
    let finished = false;
    let fallback: number | undefined;
    const finish = () => {
      if (finished) return;
      finished = true;
      if (fallback !== undefined) window.clearTimeout(fallback);
      setSettled(answered);
    };
    const onEnd = (event: TransitionEvent) => {
      if (
        event.target instanceof HTMLElement &&
        event.target.classList.contains("ah-question-swap-pane") &&
        event.propertyName === "grid-template-rows"
      )
        finish();
    };
    const node = root.current;
    node.addEventListener("transitionend", onEnd);
    // The token is short; this only covers a skipped transition event.
    fallback = window.setTimeout(finish, 500);
    return () => {
      node.removeEventListener("transitionend", onEnd);
      if (fallback !== undefined) window.clearTimeout(fallback);
    };
  }, [answered, switching]);
  useLayoutEffect(() => {
    if (previous.current === answered) return;
    previous.current = answered;
    const active = document.activeElement;
    if (!active || !root.current?.contains(active)) return;
    if (answered)
      root.current
        .querySelector<HTMLElement>(".ah-question-done")
        ?.focus({ preventScroll: true });
    else
      root.current
        .querySelector<HTMLButtonElement>(".ah-question-choice:not(:disabled)")
        ?.focus({ preventScroll: true });
  }, [answered]);
  const showChoices = !(answered && settled);
  const showDone = answered || settled;
  const finishNow = () => {
    if (answered !== settled) setSettled(answered);
  };
  return (
    <div
      ref={root}
      className="ah-question-swap"
      onPointerDownCapture={finishNow}
      onKeyDownCapture={finishNow}
    >
      <div
        className="ah-question-swap-pane"
        data-open={!answered || undefined}
        aria-hidden={answered || undefined}
        inert={answered || undefined}
      >
        <div className="ah-question-swap-inner">
          {showChoices ? children : null}
        </div>
      </div>
      <div
        className="ah-question-swap-pane"
        data-open={answered || undefined}
        aria-hidden={!answered || undefined}
        inert={!answered || undefined}
      >
        <div className="ah-question-swap-inner">
          {showDone ? (answered ? done : lastDone.current) : null}
        </div>
      </div>
    </div>
  );
}

function OwnAnswer({
  label,
  preview,
  onPress,
}: {
  label: string;
  preview?: string;
  onPress: () => void;
}) {
  return (
    <ControlButton
      size="row"
      variant="quiet"
      className="ah-question-own"
      data-testid="open-question-own"
      onPress={onPress}
    >
      <Icon name="pencil" />
      <strong>{label}</strong>
      {preview && (
        <span className="ah-question-effect ah-question-draft">
          {quoted(preview)}
        </span>
      )}
    </ControlButton>
  );
}

function QuestionChoices({
  question,
  guard: answerGuard,
  guardMode = "both",
}: {
  question: PanelQuestion;
  guard?: { current: number };
  guardMode?: "both" | "set";
}) {
  const t = useText(openQuestionsText);
  const latest = question.page?.thread?.findLast(
    (exchange) => exchange.reply_id,
  )?.reply_id;
  const old = useRef(latest);
  const guard = useRef(0);
  useLayoutEffect(() => {
    if (old.current !== latest) guard.current = performance.now() + 500;
    old.current = latest;
  }, [latest]);
  const page = question.page;
  if (!page || !question.options?.length) return null;
  const effects = page.effects ?? [];
  const longest = Math.max(0, ...question.options.map((label) => label.length));
  const hasEffect = question.options.some((_, index) => !!effects[index]);
  const longEffect = question.options.some(
    (_, index) => (effects[index]?.length ?? 0) > 44,
  );
  const stacked = longest > 13 || (hasEffect && longEffect);
  const mark = (recommended: boolean, stackedMark: boolean) =>
    recommended && (stackedMark || !stacked) ? (
      <span className="ah-question-recommendation">{t.recommended}</span>
    ) : null;
  if (page.readOnly)
    return (
      <div
        className="ah-question-choices"
        data-stacked={stacked || undefined}
        data-readonly
      >
        {question.options.map((label, index) => {
          const effect = effects[index];
          const recommended = page.recommended === index;
          return (
            <div
              className="ah-question-choice"
              // biome-ignore lint/suspicious/noArrayIndexKey: The native option position is stable.
              key={index}
              data-testid="open-question-read-choice"
              data-recommended={recommended || undefined}
            >
              <strong>{label}</strong>
              {(effect || (stacked && recommended)) && (
                <span className="ah-question-effect">
                  {stacked && recommended && mark(recommended, true)} {effect}
                </span>
              )}
              {!stacked && mark(recommended, false)}
            </div>
          );
        })}
      </div>
    );
  const disabled = question.pendingAnswer === undefined && !page.send;
  return (
    <div className="ah-question-choices" data-stacked={stacked || undefined}>
      {question.options.map((label, index) => {
        const effect = effects[index];
        const recommended = page.recommended === index;
        const chosen = question.pendingAnswer === label;
        return (
          <ControlButton
            // biome-ignore lint/suspicious/noArrayIndexKey: The native option's immutable position is its identity, even if labels repeat.
            key={index}
            size="row"
            variant="quiet"
            className="ah-question-choice"
            data-testid="open-question-choice"
            data-recommended={recommended || undefined}
            data-chosen={chosen || undefined}
            isDisabled={disabled}
            onPress={() => {
              if (performance.now() < guard.current) return;
              if (
                guardMode === "both" &&
                answerGuard &&
                performance.now() < answerGuard.current
              )
                return;
              if (answerGuard) answerGuard.current = performance.now() + 500;
              page.send?.(label);
            }}
          >
            <strong>{label}</strong>
            {(effect || (stacked && recommended)) && (
              <span className="ah-question-effect">
                {stacked && recommended && mark(recommended, true)} {effect}
              </span>
            )}
            {!stacked && mark(recommended, false)}
            <Icon name="reply" />
          </ControlButton>
        );
      })}
    </div>
  );
}

function PendingAnswer({ answer }: { answer?: string }) {
  const t = useText(openQuestionsText);
  if (answer === undefined) return null;
  return (
    <div
      className="ah-question-done"
      role="status"
      tabIndex={-1}
      data-testid="open-question-pending-answer"
    >
      <Icon name="check" />
      <span>
        {answer && <strong>{answer}</strong>}
        <span>{t.answerPending}</span>
      </span>
    </div>
  );
}

function QuestionPage({
  question,
  focusOnMount = true,
  answerGuard,
  startField = false,
  onBack,
}: {
  question: PanelQuestion;
  focusOnMount?: boolean;
  answerGuard: { current: number };
  startField?: boolean;
  onBack: () => void;
}) {
  const t = useText(openQuestionsText);
  const page = question.page;
  const [ownField, setOwnField] = useState<"ask" | "answer" | undefined>(() =>
    startField || (page?.draft && !page.askDraft)
      ? "answer"
      : page?.askDraft
        ? "ask"
        : undefined,
  );
  const fieldRef = useRef<"ask" | "answer" | undefined>(
    page?.changeField ? page.field : ownField,
  );
  const field = page?.changeField ? page.field : ownField;
  fieldRef.current = field;
  const changeFieldRef = useRef(page?.changeField);
  changeFieldRef.current = page?.changeField;
  const setField = (next: "ask" | "answer" | undefined) => {
    if (changeFieldRef.current) changeFieldRef.current(next);
    else setOwnField(next);
  };
  const [checkQuestion, setCheckQuestion] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const headingId = useId();
  const choices = useRef<HTMLElement>(null);
  const answerField = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLElement | null>(null);
  const position = useRef<number | undefined>(undefined);
  const onScrollRef = useRef(page?.onScroll);
  onScrollRef.current = page?.onScroll;
  const latest = page?.thread?.findLast(
    (exchange) => exchange.reply_id,
  )?.reply_id;
  const previous = useRef(latest);
  const replyGuard = useRef(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: restore this page's scroll and focus only when it mounts.
  useLayoutEffect(() => {
    scroller.current =
      heading.current?.closest<HTMLElement>(
        ".ah-question-panel-body, .ah-conversation-stream",
      ) ?? null;
    scroller.current?.scrollTo(0, page?.scrollTop ?? 0);
    if (startField) answerField.current?.querySelector("textarea")?.focus();
    else if (focusOnMount) heading.current?.focus({ preventScroll: true });
  }, []);
  useLayoutEffect(() => {
    const arrived = previous.current !== latest;
    previous.current = latest;
    if (arrived) replyGuard.current = performance.now() + 500;
    const box = scroller.current;
    if (!box) return;
    const decision = () =>
      choices.current?.querySelector(
        '.ah-question-choices, [data-testid="open-question-send-answer"]',
      );
    const measure = () => {
      const target = decision()?.getBoundingClientRect();
      const bounds = box.getBoundingClientRect();
      position.current =
        target && target.bottom > bounds.top && target.top < bounds.bottom
          ? target.top - bounds.top
          : undefined;
      onScrollRef.current?.(box.scrollTop);
    };
    // If the person is looking at their choices, the arriving reply above
    // them must not move those choices under the pointer.
    if (arrived && position.current !== undefined) {
      const target = decision();
      if (target)
        box.scrollTop +=
          target.getBoundingClientRect().top -
          box.getBoundingClientRect().top -
          position.current;
    }
    measure();
    box.addEventListener("scroll", measure, { passive: true });
    return () => {
      box.removeEventListener("scroll", measure);
      onScrollRef.current?.(box.scrollTop);
    };
  }, [latest]);
  useLayoutEffect(() => {
    if (!page?.askObserved) return;
    if (fieldRef.current === "ask")
      changeFieldRef.current
        ? changeFieldRef.current(undefined)
        : setOwnField(undefined);
  }, [page?.askObserved]);
  const wasField = useRef(field);
  useLayoutEffect(() => {
    if (field === "answer" && wasField.current !== "answer")
      answerField.current
        ?.querySelector("textarea")
        ?.focus({ preventScroll: true });
    wasField.current = field;
  }, [field]);
  if (!page) return null;
  const offerOwn =
    !page.readOnly &&
    question.pendingAnswer === undefined &&
    field !== "answer" &&
    (!!question.options?.length || field === "ask");
  const showAnswerBox =
    question.pendingAnswer !== undefined ||
    !!question.options?.length ||
    offerOwn;
  return (
    <section
      className="ah-question-page"
      data-testid="open-question-page"
      aria-labelledby={headingId}
    >
      <ControlButton
        size="row"
        data-testid="open-question-list-back"
        onPress={onBack}
      >
        <Icon name="back" /> {t.list}
      </ControlButton>
      <h2 id={headingId} ref={heading} tabIndex={-1}>
        <QuestionText question={question} />
      </h2>
      {page.offers && <div className="ah-question-read">{page.offers}</div>}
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
      <QuestionThread thread={page.thread} />
      {!page.withdrawn &&
        !page.unavailable &&
        question.pendingAnswer === undefined &&
        page.changeAskDraft &&
        (field === "ask" ? (
          <ClarificationField page={page} />
        ) : (
          <ControlButton
            variant="quiet"
            size="row"
            data-testid="open-question-ask"
            onPress={() => setField("ask")}
          >
            <Icon name="question" /> {t.askClarification}
          </ControlButton>
        ))}
      {page.withdrawn ? (
        <div
          className="ah-question-pending"
          role="status"
          data-testid="open-question-withdrawn"
        >
          <p>{t.withdrawn}</p>
          <Markdown text={page.withdrawn} />
        </div>
      ) : !page.unavailable ? (
        <section className="ah-question-answers" ref={choices}>
          <h3>{page.readOnly ? t.ownerAnswers : t.yourAnswer}</h3>
          {question.pendingAnswer === undefined && page.offline && (
            <p role="status">{t.offline}</p>
          )}
          {page.recommendationChanged && (
            <p
              className="ah-question-thread-status"
              role="status"
              data-testid="open-question-recommendation-changed"
            >
              {page.priorRecommendation !== undefined &&
              question.options?.[page.priorRecommendation]
                ? t.recommendationWas(
                    question.options[page.priorRecommendation],
                  )
                : t.recommendationChanged}
            </p>
          )}
          {showAnswerBox && (
            <div className="ah-question-answer-box">
              <AnswerSwap
                answered={question.pendingAnswer !== undefined}
                done={<PendingAnswer answer={question.pendingAnswer} />}
              >
                {!!question.options?.length && (
                  <QuestionChoices
                    question={question}
                    guard={answerGuard}
                    guardMode="set"
                  />
                )}
                {offerOwn && (
                  <OwnAnswer
                    label={page.draft.trim() ? t.continueOwn : t.ownAnswer}
                    onPress={() => setField("answer")}
                  />
                )}
              </AnswerSwap>
            </div>
          )}
          {!page.readOnly &&
            question.pendingAnswer === undefined &&
            (field === "answer" ||
              (field !== "ask" && !question.options?.length)) && (
              <div className="ah-question-field" ref={answerField}>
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
                    if (performance.now() < replyGuard.current) return;
                    const answer = page.draft.trim();
                    if (/[?？]$/.test(answer) && !checkQuestion)
                      setCheckQuestion(true);
                    else {
                      answerGuard.current = performance.now() + 500;
                      page.send?.(answer);
                    }
                  }}
                >
                  {checkQuestion ? t.sendAnyway : t.sendAnswer}
                </ControlButton>
              </div>
            )}
        </section>
      ) : null}
      {(page.unavailable || page.withdrawn) && page.draft.trim() && (
        <TextArea
          data-testid="open-question-answer-input"
          rows={3}
          label={t.answerMeaning}
          value={page.draft}
          onChange={page.changeDraft}
          availability={{ state: "read_only", reason: "" }}
        />
      )}
      {(page.unavailable || page.withdrawn) && page.askDraft?.trim() && (
        <TextArea
          data-testid="open-question-clarification-input"
          rows={3}
          label={t.clarificationMeaning}
          value={page.askDraft}
          onChange={page.changeAskDraft ?? page.changeDraft}
          availability={{ state: "read_only", reason: "" }}
        />
      )}
    </section>
  );
}

function ClarificationField({
  page,
}: {
  page: NonNullable<PanelQuestion["page"]>;
}) {
  const t = useText(openQuestionsText);
  const { on: explaining } = useExplainState();
  const input = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    input.current?.querySelector("textarea")?.focus();
  }, []);
  const text = page.askDraft?.trim() ?? "";
  const tooLong = new TextEncoder().encode(text).length > 2000;
  const slash = text.startsWith("/");
  const enabled = !!(page.ask && text && !tooLong && !slash);
  return (
    <div className="ah-question-field ah-question-ask-field" ref={input}>
      <TextArea
        data-testid="open-question-clarification-input"
        rows={3}
        label={t.clarificationMeaning}
        value={page.askDraft ?? ""}
        error={
          tooLong
            ? t.clarificationTooLong
            : slash
              ? t.clarificationSlash
              : undefined
        }
        onChange={(value) => page.changeAskDraft?.(value)}
        onKeyDown={(event) => {
          if (event.key !== "Enter" || event.shiftKey || isImeKey(event))
            return;
          event.preventDefault();
          if (enabled && !explaining) page.ask?.(text);
        }}
      />
      <ControlButton
        variant="primary"
        size="row"
        data-testid="open-question-send-clarification"
        isDisabled={!enabled}
        onPress={() => page.ask?.(text)}
      >
        {t.ask}
      </ControlButton>
    </div>
  );
}

function QuestionThread({ thread }: { thread?: readonly QuestionExchange[] }) {
  const t = useText(openQuestionsText);
  if (!thread?.length) return null;
  return (
    <section
      className="ah-question-thread"
      data-testid="open-question-thread"
      aria-label={t.clarifications}
    >
      <h3>{t.clarifications}</h3>
      {thread.map((exchange, index) => (
        <details key={exchange.id} open={index === thread.length - 1}>
          <summary>{exchange.text}</summary>
          {exchange.reply ? (
            <Markdown text={exchange.reply} />
          ) : (
            <p className="ah-question-thread-status" role="status">
              {exchange.state === "queued"
                ? t.clarificationQueued
                : exchange.state === "unanswered"
                  ? t.clarificationUnanswered
                  : t.clarificationWorking}
            </p>
          )}
        </details>
      ))}
    </section>
  );
}

```
