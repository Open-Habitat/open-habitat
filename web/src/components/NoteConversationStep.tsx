import { type ReactNode, useEffect, useRef } from "react";
import { useText } from "../i18n";
import { agentNoteText } from "../text/agentNote";
import { ControlButton } from "./ControlElements";
import { Icon } from "./Icon";
import "./NoteConversationStep.css";

/** Start explicitly sends an ordinary preferences request; approval of the
 * resulting note remains a separate conversation with the person's agent.
 * The administrator's preview retains the complete authored instruction. */
export function NoteConversationStep({
  instruction,
  fromSite,
  settings = false,
  autoFocus = true,
  preview = false,
  busy = false,
  startReason,
  notice,
  onStart,
  onLater,
}: {
  /** The ordinary user message sent on Start. */
  instruction: string;
  /** The site administrator added a part of their own. */
  fromSite: boolean;
  /** Opened from Settings rather than as onboarding's last step. */
  settings?: boolean;
  /** Moves focus to the heading when shown; the administrator's preview,
   * restarted as they type, leaves focus where it is. */
  autoFocus?: boolean;
  preview?: boolean;
  busy?: boolean;
  /** Why the conversation cannot start now; undefined when it can. */
  startReason?: string;
  notice?: ReactNode;
  onStart: () => void;
  /** Tee myöhemmin / Takaisin: nothing is written or opened. */
  onLater: () => void;
}) {
  const t = useText(agentNoteText);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (autoFocus) heading.current?.focus({ preventScroll: true });
  }, [autoFocus]);
  return (
    <section
      className="ah-onboarding-step nc-step"
      data-testid="instructions-step"
      data-from-site={fromSite}
      aria-labelledby="nc-step-title"
    >
      <header>
        {settings ? null : <p className="ah-eyebrow">{t.eyebrow}</p>}
        <h1
          id="nc-step-title"
          ref={heading}
          data-testid="instructions-title"
          tabIndex={-1}
        >
          {settings ? t.titleSettings : t.title}
        </h1>
        <p>{t.lead}</p>
      </header>
      {notice}
      {preview ? (
        <div className="nc-sees">
          <p className="nc-sees-label" id="nc-sees-label">
            <Icon name="paperclip" aria-hidden="true" />
            {t.sees}
            <span className="nc-sees-who">
              {fromSite ? t.seesSite : t.seesHabitat}
            </span>
          </p>
          <section
            className="nc-instruction"
            aria-labelledby="nc-sees-label"
            // biome-ignore lint/a11y/noNoninteractiveTabindex: the region scrolls.
            tabIndex={0}
          >
            <pre data-testid="note-instruction">{instruction}</pre>
          </section>
        </div>
      ) : null}
      <p className="nc-how">{t.how}</p>
      {fromSite ? <p>{t.siteConsent}</p> : null}
      {startReason ? (
        <p className="nc-reason" data-testid="note-start-reason">
          <Icon name="info" width={14} height={14} aria-hidden="true" />
          <span>{startReason}</span>
        </p>
      ) : null}
      <div className="ah-onboarding-actions">
        <ControlButton
          data-testid="step-later"
          size="row"
          variant="quiet"
          onPress={onLater}
          isDisabled={busy}
        >
          {settings ? t.back : t.later}
        </ControlButton>
        <ControlButton
          data-testid="note-start"
          size="page"
          variant="primary"
          isDisabled={!!startReason}
          onPress={onStart}
        >
          {t.start}
        </ControlButton>
      </div>
    </section>
  );
}
