import { createElement, type ReactNode } from "react";
import { Icon, type IconName } from "./Icon";
import "./Callout.css";

/** neutral: worth knowing, nothing is wrong. info: what happens or what to
 * know, in the accent. ok: something went right or came back. warning:
 * something is going wrong or needs acting on soon, but still works.
 * danger: something the person relies on does not work until someone acts. */
export type CalloutTone = "neutral" | "info" | "ok" | "warning" | "danger";

const marks: Record<CalloutTone, IconName> = {
  neutral: "info",
  info: "info",
  ok: "check",
  warning: "warning",
  danger: "warning",
};

export type CalloutProps = {
  tone: CalloutTone;
  /** Left out for a one-line notice; the text then sits on the mark's line. */
  title?: ReactNode;
  children?: ReactNode;
  /** At most one action, on the right; at phone width under the text. A
   * quiet second button may sit beside it. */
  action?: ReactNode;
  /** In place of the tone's own icon, for a notice whose mark says more
   * (a spinner while the host retries). */
  mark?: ReactNode;
  icon?: IconName;
  /** The title as a heading of this level, for a notice that names a part
   * of the page (a form's error list); otherwise it is a strong line. */
  heading?: "h2" | "h3";
  /** The title's id, for a link or label that points at it. */
  titleId?: string;
  tabIndex?: number;
  /** Identifies the notice to tests and explain mode; not another box. */
  className?: string;
  role?: "status" | "alert" | "note";
  "data-testid"?: string;
  "data-state"?: string;
  "data-reason"?: string;
};

/** The one notice box among content (design.md, Pinnat ja huomautukset):
 * a soft tone surface, a 1 px boundary line and the round mark, never a
 * stripe down one side. A strip inside a card is a status row, not a
 * Callout. */
export function Callout({
  tone,
  title,
  children,
  action,
  mark,
  icon,
  heading,
  titleId,
  tabIndex,
  className,
  role,
  "data-testid": testId,
  "data-state": state,
  "data-reason": reason,
}: CalloutProps) {
  return (
    <div
      data-testid={testId}
      data-state={state}
      data-reason={reason}
      data-tone={tone}
      data-line={title ? undefined : ""}
      className={className ? `ah-callout ${className}` : "ah-callout"}
      role={role ?? (tone === "danger" ? "alert" : "status")}
      tabIndex={tabIndex}
    >
      <span className="ah-callout-mark" aria-hidden="true">
        {mark ?? <Icon name={icon ?? marks[tone]} width={14} height={14} />}
      </span>
      <div className="ah-callout-body">
        {title
          ? createElement(
              heading ?? "strong",
              { className: "ah-callout-title", id: titleId },
              title,
            )
          : null}
        {children ? <div className="ah-callout-text">{children}</div> : null}
      </div>
      {action ? <div className="ah-callout-action">{action}</div> : null}
    </div>
  );
}
