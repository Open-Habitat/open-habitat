import type { ReactNode } from "react";
import { Callout, type CalloutTone } from "./Callout";
import type { IconName } from "./Icon";
import { type NoticeLifetime, NoticePlacement } from "./NoticeStack";
import {
  ServiceFailureRow,
  type ServiceFailureStatus,
} from "./ServiceFailureRow";
import "./WarningBanner.css";

/** The common warning (Jari 28.10.2026, proto-github-connection-warning
 * round 2): what the host is doing about a fault or what the person can do,
 * in one shape. Its tone is the soft surface, the border and the icon's
 * round mark, never a stripe down one side.
 *
 * - progress: the host is trying by itself; nothing is asked.
 * - neutral: something does not work, and it is not urgent or not yours.
 * - warning: something is going wrong or needs acting on soon, but still
 *   works (an expiring key, a quota nearly used).
 * - danger: something you rely on is broken until you act.
 * - success: a fault just went away.
 *
 * The box is the shared Callout; the tone maps onto its tones. */
export type WarningTone =
  | "progress"
  | "neutral"
  | "warning"
  | "danger"
  | "success";

const tones: Record<WarningTone, CalloutTone> = {
  progress: "neutral",
  neutral: "neutral",
  warning: "warning",
  danger: "danger",
  success: "ok",
};

export function WarningBanner({
  "data-testid": testId,
  "data-state": state,
  "data-reason": reason,
  tone,
  title,
  children,
  short,
  actions,
  icon,
  placement = "inline",
  subject,
  lifetime,
  serviceStatus,
}: WarningBannerProps) {
  const banner = {
    "data-testid": testId,
    "data-state": state,
    "data-reason": reason,
    tone,
    title,
    children,
    short,
    actions,
    icon,
    placement,
    serviceStatus,
  };
  return (
    <NoticePlacement
      subject={subject ?? testId}
      kind={tone}
      lifetime={lifetime}
      banner={banner}
    />
  );
}

export type WarningBannerProps = {
  "data-testid"?: string;
  "data-state"?: string;
  "data-reason"?: string;
  tone: WarningTone;
  /** Left out for a one-line state such as "yritetään uudelleen…". */
  title?: ReactNode;
  children?: ReactNode;
  /** The text at phone width, when the whole one does not fit there. */
  short?: ReactNode;
  /** At most one repair action, plus a quiet second one if needed. */
  actions?: ReactNode;
  icon?: IconName;
  /** inline: a card in a column, such as above the composer; page: the
   * full-width strip under the app's top bar. */
  placement?: "inline" | "page";
  subject?: string;
  lifetime?: NoticeLifetime;
  serviceStatus?: ServiceFailureStatus;
};

export function WarningBannerView({
  "data-testid": testId,
  "data-state": state,
  "data-reason": reason,
  tone,
  title,
  children,
  short,
  actions,
  icon,
  placement = "inline",
  serviceStatus,
}: WarningBannerProps) {
  if (serviceStatus) {
    return (
      <ServiceFailureRow
        data-testid={testId}
        data-state={state}
        data-reason={reason}
        status={serviceStatus}
        announce={tone === "danger" ? "alert" : "status"}
        message={title}
        detail={children}
        action={actions}
      />
    );
  }
  return (
    <Callout
      data-testid={testId}
      data-state={state}
      data-reason={reason}
      tone={tones[tone]}
      className={`ah-warning ah-warning-${tone} ah-warning-${placement}`}
      title={title}
      icon={icon}
      mark={
        tone === "progress" ? <span className="ah-warning-spin" /> : undefined
      }
      action={actions}
    >
      {children && short ? (
        <p>
          <span className="ah-warning-wide">{children}</span>
          <span className="ah-warning-narrow">{short}</span>
        </p>
      ) : (
        children
      )}
    </Callout>
  );
}
