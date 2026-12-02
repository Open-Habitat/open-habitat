import { useState } from "react";
import { NoteConversationStep } from "../components/NoteConversationStep";
import { OnboardingFrame } from "../components/OnboardingFrame";
import { Button } from "../components/Primitives";
import { InlineNotice } from "../components/Status";
import { useLanguage, useText } from "../i18n";
import { agentInstructionsText } from "../text/agentInstructions";
import { agentNoteText } from "../text/agentNote";
import { browserAnswerLanguage } from "./answerLanguage";
import { type NoteSiteInstructions, noteInstruction } from "./noteInstruction";
import "./AgentInstructions.css";

export type InstructionsOutcome = "started" | "later";

/** The instruction the note conversation starts from, in the person's
 * interface language with their guessed answer language suggested. */
export function useNoteInstruction(
  site: NoteSiteInstructions | undefined,
  languageChosen: boolean,
): string {
  const t = useText(agentNoteText);
  const language = useLanguage();
  const answer = browserAnswerLanguage(
    language.startsWith("en") ? "en" : "fi",
    languageChosen,
  );
  return noteInstruction(t.instruction, site, t.langName[answer]);
}

/** Onboarding's last step (issue admin-onboarding-note-questions): the note
 * conversation's instruction, shown whole. "Aloita keskustelu" finishes the
 * route and hands the instruction to the app, which opens a new conversation
 * with it unsent in the field; "Tee myöhemmin" ends with one plain sentence.
 * Neither writes anything. */
export function AgentInstructionsOnboarding({
  site,
  languageChosen,
  onOutcome,
  onStart,
  onDone,
}: {
  /** The site's part; null when the site's onboarding could not be read. */
  site: NoteSiteInstructions | null;
  /** The person chose Habitat's language rather than "system". */
  languageChosen: boolean;
  /** The step's result, for the route's note beside it. */
  onOutcome: (outcome: InstructionsOutcome) => void;
  /** The person asked for the conversation with this instruction. */
  onStart: (instruction: string) => void;
  onDone: () => void;
}) {
  const t = useText(agentInstructionsText);
  const note = useText(agentNoteText);
  const instruction = useNoteInstruction(site ?? undefined, languageChosen);
  const [later, setLater] = useState(false);
  if (later)
    return (
      <OnboardingFrame step="done">
        <section
          className="ah-onboarding-step"
          data-testid="route-done"
          data-outcome="later"
          aria-labelledby="ai-done-title"
        >
          <header>
            <h1 id="ai-done-title" tabIndex={-1}>
              {t.doneLater}
            </h1>
            <p>{t.doneLaterLead}</p>
          </header>
          <div className="ah-onboarding-actions">
            <span />
            <Button
              data-testid="enter-habitat"
              size="row"
              variant="primary"
              label={t.enter}
              onPress={onDone}
            />
          </div>
        </section>
      </OnboardingFrame>
    );
  return (
    <OnboardingFrame step="instructions">
      <NoteConversationStep
        instruction={instruction}
        fromSite={!!site?.text.trim()}
        notice={
          site === null ? (
            <InlineNotice
              data-testid="note-site-unread"
              title={note.siteUnread}
              tone="warning"
            />
          ) : undefined
        }
        onLater={() => {
          setLater(true);
          onOutcome("later");
        }}
        onStart={() => {
          onOutcome("started");
          onStart(instruction);
          onDone();
        }}
      />
    </OnboardingFrame>
  );
}
