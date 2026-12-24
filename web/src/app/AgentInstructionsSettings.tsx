import { type ReactNode, useEffect, useState } from "react";
import { ControlButton } from "../components/ControlElements";
import { InstructionsEditor } from "../components/InstructionsEditor";
import { NoteConversationStep } from "../components/NoteConversationStep";
import { InlineNotice } from "../components/Status";
import { currentLanguage, useText } from "../i18n";
import { agentInstructionsText } from "../text/agentInstructions";
import { agentNoteText } from "../text/agentNote";
import { useNoteInstruction } from "./AgentInstructionsOnboarding";
import { useLanguageChosen } from "./accountPreferences";
import type { ClaudeReads } from "./agentInstructions";
import type { NoteSiteInstructions } from "./noteInstruction";
import { readSiteOnboarding } from "./onboardingConfig";
import { AccountSiteText } from "./SiteText";
import { useAgentInstructions } from "./useAgentInstructions";
import "./AgentInstructions.css";
import { factSeparator, sentences } from "../i18n/facts";

const PI_FILE = "~/.pi/agent/AGENTS.md";

/** Settings › Tili › Ohjeet agentille (issue
 * new-user-agent-instructions-template, B1): the person's instructions file
 * in the shared editor, opening in Esikatselu, with "Muokkaa agentin
 * kanssa" as the secondary action. That action shows the same note
 * conversation as onboarding's last step, with the site's instruction as
 * it is now, and opens it in a workspace; the agent corrects what the
 * person's answers change in an existing note, adds what is new and leaves
 * the rest as it is. */
export function AgentInstructionsSettings({
  csrf,
  onStartNote,
  noteBusy,
  noteProblem,
}: {
  csrf?: string;
  onStartNote?: (instruction: string) => Promise<boolean>;
  noteBusy?: boolean;
  noteProblem?: string;
}) {
  const t = useText(agentInstructionsText);
  const note = useText(agentNoteText);
  const languageChosen = useLanguageChosen();
  const { state, save, retry } = useAgentInstructions(csrf);
  const [withAgent, setWithAgent] = useState(false);
  // The site's part, read when the conversation is offered: undefined while
  // reading, null when it could not be read.
  const [site, setSite] = useState<NoteSiteInstructions | null>();
  useEffect(() => {
    if (!withAgent) return;
    const controller = new AbortController();
    setSite(undefined);
    void readSiteOnboarding(controller.signal)
      .then((s) => setSite(s.instructions))
      .catch(() => {
        if (!controller.signal.aborted) setSite(null);
      });
    return () => controller.abort();
  }, [withAgent]);
  const instruction = useNoteInstruction(site ?? undefined, languageChosen);
  let body: ReactNode;
  if (state.phase === "loading")
    body = (
      <p className="s-desc" role="status">
        {t.loading}
      </p>
    );
  else if (state.phase === "error")
    body = (
      <InlineNotice
        data-testid="instructions-error"
        title={
          state.code === "file_unsupported"
            ? t.unsupported
            : state.code === "file_too_large"
              ? t.tooLarge
              : t.readError
        }
        tone="warning"
        actions={
          state.code === "file_unsupported" || state.code === "file_too_large"
            ? []
            : [{ label: t.retry, onPress: retry }]
        }
      />
    );
  else if (withAgent) {
    body = (
      <NoteConversationStep
        busy={noteBusy}
        settings
        instruction={instruction}
        fromSite={!!site?.text.trim()}
        startReason={
          site === undefined
            ? t.loading
            : noteBusy
              ? note.starting
              : !onStartNote
                ? note.conversationError
                : undefined
        }
        notice={
          noteProblem ? (
            <InlineNotice
              data-testid="note-start-error"
              title={noteProblem}
              tone="warning"
            />
          ) : site === null ? (
            <InlineNotice
              data-testid="note-site-unread"
              title={note.siteUnread}
              tone="warning"
            />
          ) : undefined
        }
        onLater={() => {
          // The editor starts again from the file as it is now.
          setWithAgent(false);
          retry();
        }}
        onStart={() => {
          void onStartNote?.(instruction);
        }}
      />
    );
  } else {
    const { file } = state;
    body = (
      <InstructionsEditor
        data-testid="instructions-editor"
        value={file.content}
        label={t.editorLabel}
        onSave={save}
        empty={
          <>
            <strong>{t.emptyTitle}</strong>
            <p>{t.emptyLead}</p>
          </>
        }
        source={<Source modified={file.modified} claude={file.claude} />}
        secondary={
          <ControlButton
            data-testid="instructions-with-agent"
            size="row"
            variant={
              file.exists && file.content.trim() ? "secondary" : "primary"
            }
            onPress={() => {
              setWithAgent(true);
              retry();
            }}
          >
            {file.exists && file.content.trim()
              ? t.editWithAgent
              : t.writeWithAgent}
          </ControlButton>
        }
      />
    );
  }
  return (
    <div
      className="ai-settings"
      data-settings-row="instructions"
      data-testid="agent-instructions-settings"
      tabIndex={-1}
    >
      {withAgent ? null : <p className="s-intro">{t.intro}</p>}
      <AccountSiteText />
      {body}
    </div>
  );
}

function Source({
  modified,
  claude,
}: {
  modified: string | null;
  claude: ClaudeReads;
}) {
  const t = useText(agentInstructionsText);
  const date = modified
    ? new Intl.DateTimeFormat(currentLanguage(), {
        dateStyle: "medium",
      }).format(new Date(modified))
    : undefined;
  return (
    <div
      className="ai-source"
      data-testid="instructions-source"
      data-claude={claude}
    >
      <p>
        {t.file} <code>{PI_FILE}</code>
        {factSeparator()}
        {date ? t.modified(date) : t.notYet}
      </p>
      <p>
        {sentences(
          t.pi,
          claude === "imports"
            ? t.claudeImports
            : claude === "own"
              ? t.claudeOwn
              : claude === "none"
                ? t.claudeNone
                : t.claudeUnknown,
        )}
      </p>
    </div>
  );
}
