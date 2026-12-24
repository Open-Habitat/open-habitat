import { Dialog, Heading, Modal, ModalOverlay } from "react-aria-components";
import type { ArchiveProcessInstance } from "../app/archiveProcesses";
import { useText } from "../i18n";
import { processArchiveText } from "../text/processArchive";
import { ControlButton } from "./ControlElements";
import "./ArchiveProcessDialog.css";

/** One question before archiving a conversation that has processes running:
 * names each exact instance, and agreeing stops those and archives. Esc, a
 * press outside or Peruuta leaves everything as it was. */
export function ArchiveProcessDialog({
  processes,
  onCancel,
  onConfirm,
}: {
  processes: readonly ArchiveProcessInstance[];
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const t = useText(processArchiveText);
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
          aria-label={t.dialogTitle}
        >
          <Heading slot="title">{t.dialogTitle}</Heading>
          <p>{t.dialogLead}</p>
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
          </ul>
          <p className="ah-archive-process-note">{t.commandNote}</p>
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
              {t.confirm}
            </ControlButton>
          </div>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}
