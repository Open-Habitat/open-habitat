import { liveText } from "../i18n";
import { archiveControlsText } from "../text/archiveControls";

const txt = liveText(archiveControlsText);

export type ArchiveControlsProps = {
  blockedReason?: string;
  empty?: boolean;
  state: "active" | "archived" | "unknown";
  eligible: boolean;
  busy: boolean;
  onArchive: () => void;
  onRestore: () => void;
  onClose?: () => void;
};

/** The one archive action this conversation offers and why it may be blocked:
 * a row in the conversation header's ⋯ menu. */
export function archiveAction({
  state,
  eligible,
  busy,
  onArchive,
  onRestore,
  onClose,
  blockedReason,
  empty = false,
}: ArchiveControlsProps): {
  id: "close" | "archive" | "restore";
  label: string;
  reason: string;
  run: () => void;
} {
  const reason =
    blockedReason ??
    (busy
      ? txt.busy
      : state === "unknown"
        ? txt.unknown
        : !eligible
          ? txt.waitTurn
          : "");
  if (empty && state !== "archived")
    return {
      id: "close",
      label: txt.close,
      reason: blockedReason ?? (!onClose ? txt.closeOnlyEmpty : reason),
      run: () => onClose?.(),
    };
  return state === "archived"
    ? { id: "restore", label: txt.restore, reason, run: onRestore }
    : { id: "archive", label: txt.archive, reason, run: onArchive };
}
