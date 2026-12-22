import { useState } from "react";
import { Dialog, DialogTrigger, Heading, Popover } from "react-aria-components";
import type { PendingPhase } from "../app/mutations";
import { useText } from "../i18n";
import { namingText } from "../text/naming";
import { ControlButton } from "./ControlElements";
import { Icon } from "./Icon";
import "./ConversationNameState.css";

export type ConversationNamePresentation = {
  /** The accepted name of a conversation not yet listed by the snapshot. */
  confirmedName?: string;
  pending?: { phase: PendingPhase; value: string };
  rejected?: {
    name: string;
    reason: string;
    savedName?: string;
    retry: () => void;
    dismiss: () => void;
  };
  undo?: { name: string; run: () => void };
};

export function namePhase(state?: ConversationNamePresentation) {
  return state?.rejected ? "rejected" : state?.pending?.phase;
}

export function hasNameMark(state?: ConversationNamePresentation) {
  return !!(
    state?.rejected ||
    state?.undo ||
    state?.pending?.phase === "slow" ||
    state?.pending?.phase === "uncertain"
  );
}

export function ConversationNameState({
  state,
  disabled,
  edit,
}: {
  state: ConversationNamePresentation;
  disabled?: boolean;
  edit: () => void;
}) {
  const t = useText(namingText);
  const [open, setOpen] = useState(false);
  const { rejected, pending, undo } = state;
  if (!hasNameMark(state)) return null;
  const slow = pending?.phase === "slow" || pending?.phase === "uncertain";
  const wait =
    pending?.phase === "uncertain" ? t.checkingName : t.waitingForName;
  const act = (run: () => void) => () => {
    setOpen(false);
    run();
  };
  return (
    <span className="ah-name-marks" data-name-marks={slow && undo ? 2 : 1}>
      {rejected ? (
        <DialogTrigger isOpen={open} onOpenChange={setOpen}>
          <ControlButton
            variant="quiet"
            size="inline"
            className="ah-name-refusal"
            data-testid="name-refusal"
            aria-label={t.nameWarning(rejected.name)}
          >
            <Icon name="warning" />
          </ControlButton>
          <Popover
            className="ah-popover ah-name-refusal-popover"
            placement="bottom end"
          >
            <Dialog
              className="ah-name-refusal-dialog"
              data-testid="name-refusal-dialog"
            >
              <Heading slot="title">{t.nameRejected}</Heading>
              <p>{rejected.reason}</p>
              {rejected.savedName && rejected.savedName !== rejected.name ? (
                <p>{t.savedName(rejected.savedName)}</p>
              ) : null}
              <div className="ah-name-refusal-actions">
                <ControlButton
                  variant="primary"
                  size="row"
                  data-testid="name-retry"
                  isDisabled={disabled}
                  onPress={act(rejected.retry)}
                >
                  {t.retryName}
                </ControlButton>
                <ControlButton
                  variant="secondary"
                  size="row"
                  data-testid="name-edit"
                  isDisabled={disabled}
                  onPress={act(edit)}
                >
                  {t.editName}
                </ControlButton>
                <ControlButton
                  variant="quiet"
                  size="row"
                  data-testid="name-dismiss"
                  onPress={act(rejected.dismiss)}
                >
                  {t.keepCurrentName}
                </ControlButton>
              </div>
            </Dialog>
          </Popover>
        </DialogTrigger>
      ) : (
        <>
          {slow ? (
            <span
              className="ah-name-wait"
              role="img"
              title={wait}
              aria-label={wait}
              data-testid="name-wait"
            >
              <Icon name="clock" />
            </span>
          ) : null}
          {undo ? (
            <ControlButton
              variant="quiet"
              size="inline"
              data-testid="name-undo"
              aria-label={t.undoName}
              tooltip={t.undoToName(undo.name)}
              isDisabled={disabled}
              onPress={undo.run}
            >
              <Icon name="restore" />
            </ControlButton>
          ) : null}
        </>
      )}
    </span>
  );
}
