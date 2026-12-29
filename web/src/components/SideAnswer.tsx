import { liveText, useText } from "../i18n";
import { sideAnswerText } from "../text/sideAnswer";
import { Callout } from "./Callout";
import { ControlButton } from "./ControlElements";
import { HabitatMark } from "./HabitatMark";
import { Icon } from "./Icon";
import { Markdown } from "./Markdown";
import { Surface } from "./Surface";
import "./SideAnswer.css";

export type SideAnswerState = { question: string } & (
  | { status: "waiting" }
  | { status: "done"; answer: string; limited: boolean }
  | { status: "failed" }
);

const txt = liveText(sideAnswerText);

export function SideAnswerCard({
  state,
  onClose,
  onRetry,
  onToDraft,
}: {
  state: SideAnswerState;
  onClose: () => void;
  onRetry: () => void;
  onToDraft: (answer: string) => void;
}) {
  useText(sideAnswerText);
  return (
    <Surface
      as="section"
      level="floating"
      pad="none"
      className="ah-side-card"
      aria-label={txt.label}
      data-testid="side-card"
    >
      <header>
        <strong>{txt.label}</strong>
        <span className="ah-side-quiet">{txt.private}</span>
        <ControlButton
          size="row"
          variant="quiet"
          data-testid="side-close"
          aria-label={txt.close}
          onPress={onClose}
        >
          <Icon name="cross" />
        </ControlButton>
      </header>
      <section
        className="ah-side-card-body"
        aria-label={txt.region}
        // biome-ignore lint/a11y/noNoninteractiveTabindex: the answer body scrolls and is keyboard reachable
        tabIndex={0}
      >
        <p className="ah-side-q">{state.question}</p>
        {state.status === "failed" ? (
          <Callout
            tone="danger"
            title={txt.failedTitle}
            action={
              <ControlButton
                size="row"
                variant="secondary"
                data-testid="side-retry"
                onPress={onRetry}
              >
                {txt.retry}
              </ControlButton>
            }
          >
            {txt.failedBody}
          </Callout>
        ) : state.status === "done" ? (
          <>
            <Markdown text={state.answer} />
            {state.limited ? (
              <p
                className="ah-side-quiet ah-side-limited"
                data-testid="side-limited"
              >
                {txt.limited}
              </p>
            ) : null}
          </>
        ) : (
          <p className="ah-side-working" role="status">
            <HabitatMark state="working" size={16} />
            {txt.working}
          </p>
        )}
        <p className="ah-side-quiet ah-side-sees">{txt.sees}</p>
      </section>
      {state.status === "done" ? (
        <footer>
          <span className="ah-side-quiet">{txt.gone}</span>
          <ControlButton
            size="row"
            variant="secondary"
            data-testid="side-to-draft"
            onPress={() => onToDraft(state.answer)}
          >
            {txt.toDraft}
          </ControlButton>
        </footer>
      ) : null}
    </Surface>
  );
}

export function SideAnswerAsk({
  onAsk,
  label,
}: {
  onAsk: () => void;
  label: string;
}) {
  useText(sideAnswerText);
  return (
    <div className="ah-side-ask">
      <ControlButton
        size="row"
        variant="quiet"
        data-testid="side-ask"
        onPress={onAsk}
      >
        <Icon name="message" />
        {label}
      </ControlButton>
    </div>
  );
}

export function SideAnswerClosed({ onReopen }: { onReopen: () => void }) {
  useText(sideAnswerText);
  return (
    <p className="ah-side-closed" role="status">
      {txt.closed}
      <button
        type="button"
        className="ah-side-link"
        data-testid="side-reopen"
        onClick={onReopen}
      >
        {txt.reopen}
      </button>
    </p>
  );
}

export function SideAnswerHint({
  onCancel,
  unavailable = false,
}: {
  onCancel: () => void;
  unavailable?: boolean;
}) {
  useText(sideAnswerText);
  return (
    <div className="ah-side-hint" data-testid="aside-hint">
      <Icon name="message" />
      <span>{unavailable ? txt.unavailable : txt.hint}</span>
      <ControlButton
        size="inline"
        variant="quiet"
        data-testid="side-cancel"
        onPress={onCancel}
      >
        {txt.cancel}
      </ControlButton>
    </div>
  );
}
