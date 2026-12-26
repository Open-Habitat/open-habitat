import { createContext, useContext } from "react";
import { liveText } from "../i18n";
import { conversationText } from "../text/conversation";
import { ControlButton } from "./ControlElements";

const txt = liveText(conversationText);

/** What the conversation view knows of the shared read position: whether a
 * saved message is read, and how a press puts it and newer ones unread. */
export type ReadCornerControl = {
  isRead: (entryKey: string) => boolean;
  putBack: (entryKey: string) => void;
};

export const ReadCornerContext = createContext<ReadCornerControl | undefined>(
  undefined,
);

/** The dot in a read message's corner: Palauta lukemattomaksi from here. */
export function UnreadCornerButton({ entryKey }: { entryKey: string }) {
  const control = useContext(ReadCornerContext);
  if (!control?.isRead(entryKey)) return null;
  return (
    <ControlButton
      data-testid="message-mark-unread"
      data-entry-key={entryKey}
      className="ah-reply-corner"
      aria-label={txt.markUnread}
      title={txt.markUnread}
      variant="quiet"
      size="row"
      presentation="messageIcon"
      onPress={() => control.putBack(entryKey)}
    >
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
        <circle cx="8" cy="8" r="4" fill="currentColor" />
      </svg>
    </ControlButton>
  );
}
