import type { ReactNode } from "react";
import { formatDate, useLanguage, useText } from "../i18n";
import { conversationArchiveText } from "../text/conversationArchive";
import { ControlButton } from "./ControlElements";
import { Icon } from "./Icon";
import { DisabledTooltipTrigger, QuickTooltip } from "./QuickTooltip";
import "./ConversationArchive.css";

/** An archived conversation's foot, in the composer's place. */
export function ArchivedFoot({
  archivedAt,
  restoreReason,
  onRestore,
  notice,
  children,
}: {
  archivedAt?: string;
  restoreReason?: string;
  onRestore: () => void;
  notice?: ReactNode;
  /** The conversation's helpers, as their own rows. */
  children?: ReactNode;
}) {
  const t = useText(conversationArchiveText);
  useLanguage();
  const at = archivedAt ? Date.parse(archivedAt) : Number.NaN;
  const restore = (
    <ControlButton
      data-testid="archived-foot-restore"
      size="row"
      variant="primary"
      isDisabled={!!restoreReason}
      aria-description={restoreReason}
      onPress={onRestore}
    >
      {t.foot.restore}
    </ControlButton>
  );
  return (
    <footer className="ah-archived-foot" data-testid="archived-foot">
      {notice}
      <p>
        <Icon name="archive" />{" "}
        <span>
          {Number.isNaN(at)
            ? t.foot.archivedUndated
            : t.foot.archived(
                formatDate(at, {
                  weekday: "short",
                  day: "numeric",
                  month: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                }),
              )}
        </span>
      </p>
      {children ? (
        <div className="ah-archived-foot-traces">{children}</div>
      ) : null}
      <div className="ah-archived-foot-action">
        {restoreReason ? (
          <QuickTooltip label={restoreReason}>
            <DisabledTooltipTrigger label={t.foot.restore}>
              {restore}
            </DisabledTooltipTrigger>
          </QuickTooltip>
        ) : (
          restore
        )}
      </div>
    </footer>
  );
}
