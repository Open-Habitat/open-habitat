import { useState } from "react";
import { Dialog, Heading, Modal, ModalOverlay } from "react-aria-components";
import type {
  ArchiveParticipantInstance,
  ArchiveProcessInstance,
  ArchiveWorkerInstance,
} from "../app/archiveProcesses";
import { useText } from "../i18n";
import { factSeparator } from "../i18n/facts";
import { processArchiveText } from "../text/processArchive";
import { ControlButton } from "./ControlElements";
import "./ArchiveProcessDialog.css";

function ProcessRow({ process }: { process: ArchiveProcessInstance }) {
  const t = useText(processArchiveText);
  const [showCommand, setShowCommand] = useState(false);
  const hasCommand =
    process.command_preview && process.command_preview !== process.name;
  return (
    <li data-testid="archive-process-row" data-wait={process.wait}>
      <strong>{process.name}</strong>
      <span>
        {process.wait === "other"
          ? t.processWaitOther
          : process.wait === "unknown"
            ? t.processWaitUnknown
            : t.processLost}
      </span>
      {hasCommand ? (
        <div className="ah-archive-process-command">
          <button
            type="button"
            data-testid="archive-process-command"
            aria-expanded={showCommand}
            onClick={() => setShowCommand((open) => !open)}
          >
            {t.showCommand}
          </button>
          {showCommand ? <code>{process.command_preview}</code> : null}
        </div>
      ) : null}
    </li>
  );
}

/** One question before archiving a conversation that has processes running,
 * unfinished workers or shared people: names everything that ends, and
 * agreeing stops, ends sharing and archives. Esc, a press outside or Peruuta
 * leaves everything as it was. */
export function ArchiveProcessDialog({
  processes,
  workers = [],
  participants = [],
  mode = "archive",
  unreadableWorkers = false,
  onCancel,
  onConfirm,
}: {
  processes: readonly ArchiveProcessInstance[];
  workers?: readonly ArchiveWorkerInstance[];
  participants?: readonly ArchiveParticipantInstance[];
  mode?: "archive" | "handoff";
  unreadableWorkers?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const t = useText(processArchiveText);
  const handoff = mode === "handoff";
  const hasProcesses = processes.length > 0;
  const hasWorkers = workers.some((worker) => worker.round === 0);
  const hasHelpers = workers.some((worker) => worker.round > 0);
  const hasUnfinished = hasWorkers || hasHelpers;
  const hasParticipants = participants.length > 0 && !handoff;
  const lead = unreadableWorkers
    ? t.workersUnknown
    : handoff
      ? t.handoffLead
      : hasProcesses || hasUnfinished
        ? hasProcesses && hasWorkers && hasHelpers
          ? t.dialogLeadAll
          : hasProcesses && hasWorkers
            ? t.dialogLeadBoth
            : hasProcesses && hasHelpers
              ? t.dialogLeadProcessesAndHelpers
              : hasWorkers && hasHelpers
                ? t.dialogLeadWorkersAndHelpers
                : hasHelpers
                  ? t.dialogLeadHelpers
                  : hasWorkers
                    ? t.dialogLeadWorkers
                    : t.dialogLead
        : undefined;
  const notes: string[] = [];
  if (hasProcesses) {
    notes.push(t.commandNote);
    if (!handoff) notes.push(t.processRestoreNote);
  }
  if (!unreadableWorkers && hasWorkers && hasHelpers)
    notes.push(t.workerHelperNote);
  else if (!unreadableWorkers && hasWorkers) notes.push(t.workerNote);
  else if (!unreadableWorkers && hasHelpers) notes.push(t.helperNote);
  if (hasParticipants) notes.push(t.sharingNote);
  return (
    <ModalOverlay
      isOpen
      isDismissable
      className="ah-overlay ah-archive-process-overlay"
      onOpenChange={(open) => {
        if (!open) onCancel();
      }}
    >
      <Modal className="ah-modal ah-archive-process-modal">
        <Dialog
          data-testid="archive-confirmation"
          className="ah-dialog ah-archive-process-dialog"
          role="alertdialog"
          aria-label={handoff ? t.handoffTitle : t.dialogTitle}
        >
          <Heading slot="title">
            {handoff ? t.handoffTitle : t.dialogTitle}
          </Heading>
          {lead ? <p>{lead}</p> : null}
          {unreadableWorkers ? <p>{t.workersUnknownLead}</p> : null}
          {unreadableWorkers && hasProcesses ? <p>{t.dialogLead}</p> : null}
          {hasProcesses || (!unreadableWorkers && hasUnfinished) ? (
            <ul className="ah-archive-process-list">
              {processes.map((process) => (
                <ProcessRow
                  key={`${process.id}:${process.process_token}`}
                  process={process}
                />
              ))}
              {!unreadableWorkers
                ? workers.map((worker) => (
                    <li
                      key={`${worker.run_id}:${worker.round}`}
                      data-testid="archive-worker-row"
                    >
                      <strong>{worker.title}</strong>
                      {worker.started_workers > 0 ? (
                        <span>
                          {factSeparator()}
                          {t.workerStarted(worker.started_workers)}
                        </span>
                      ) : null}
                    </li>
                  ))
                : null}
            </ul>
          ) : null}
          {hasParticipants ? <p>{t.sharingLead}</p> : null}
          {hasParticipants ? (
            <ul className="ah-archive-process-list">
              {participants.map((participant) => (
                <li
                  key={participant.subject}
                  data-testid="archive-participant-row"
                >
                  <strong>{participant.display_name}</strong>
                  <span>
                    {factSeparator()}
                    {participant.state === "invited"
                      ? t.participantInvited
                      : t.participantJoined}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
          {notes.length ? (
            <p className="ah-archive-process-note">{notes.join(" ")}</p>
          ) : null}
          <div className="ah-dialog-actions">
            <ControlButton
              data-testid="archive-process-cancel"
              size="page"
              variant="secondary"
              autoFocus
              onPress={onCancel}
            >
              {t.cancel}
            </ControlButton>
            <ControlButton
              data-testid="archive-process-confirm"
              size="page"
              variant="danger-subtle"
              onPress={onConfirm}
            >
              {unreadableWorkers
                ? t.archiveAnyway
                : handoff
                  ? t.handoffConfirm
                  : hasParticipants && !hasProcesses && !hasUnfinished
                    ? t.confirmSharing
                    : t.confirm}
            </ControlButton>
          </div>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}
