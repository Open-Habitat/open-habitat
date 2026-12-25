import { Dialog, Heading, Modal, ModalOverlay } from "react-aria-components";
import type {
  ArchiveProcessInstance,
  ArchiveWorkerInstance,
} from "../app/archiveProcesses";
import { useText } from "../i18n";
import { factSeparator } from "../i18n/facts";
import { processArchiveText } from "../text/processArchive";
import { ControlButton } from "./ControlElements";
import "./ArchiveProcessDialog.css";

/** One question before archiving a conversation that has processes running or
 * unfinished workers: names each exact instance, and agreeing stops those and
 * archives. Esc, a press outside or Peruuta leaves everything as it was. */
export function ArchiveProcessDialog({
  processes,
  workers = [],
  mode = "archive",
  unreadableWorkers = false,
  onCancel,
  onConfirm,
}: {
  processes: readonly ArchiveProcessInstance[];
  workers?: readonly ArchiveWorkerInstance[];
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
  const lead = unreadableWorkers
    ? t.workersUnknown
    : handoff
      ? t.handoffLead
      : hasProcesses && hasWorkers && hasHelpers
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
                  : t.dialogLead;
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
          <p>{lead}</p>
          {unreadableWorkers ? <p>{t.workersUnknownLead}</p> : null}
          {!unreadableWorkers && (hasProcesses || hasUnfinished) ? (
            <ul className="ah-archive-process-list">
              {processes.map((process) => (
                <li
                  key={`${process.id}:${process.process_token}`}
                  data-testid="archive-process-row"
                >
                  <strong>{process.name}</strong>
                  {process.command_preview &&
                  process.command_preview !== process.name ? (
                    <code>{process.command_preview}</code>
                  ) : null}
                </li>
              ))}
              {workers.map((worker) => (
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
              ))}
            </ul>
          ) : null}
          {!unreadableWorkers && (hasProcesses || hasUnfinished) ? (
            <p className="ah-archive-process-note">
              {hasProcesses ? t.commandNote : null}
              {hasProcesses && hasUnfinished ? " " : null}
              {hasWorkers ? t.workerNote : null}
              {hasWorkers && hasHelpers ? " " : null}
              {hasHelpers ? t.helperNote : null}
            </p>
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
                  : t.confirm}
            </ControlButton>
          </div>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}
