import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { useText } from "../i18n";
import { serviceFailureRowText } from "../text/serviceFailureRow";
import "./ServiceFailureRow.css";

export type ServiceFailureStatus = keyof typeof serviceFailureRowText.fi;

type Props = Omit<ComponentPropsWithoutRef<"div">, "children" | "role"> & {
  status: ServiceFailureStatus;
  message: ReactNode;
  detail?: ReactNode;
  action?: ReactNode;
  /** Historical rows are not announcements. Live callers keep their existing urgency. */
  announce?: "status" | "alert";
};

/** Presentation only: a row does not decide when to retry or what to replay. */
export function ServiceFailureRow({
  status,
  message,
  detail,
  action,
  announce,
  className,
  ...attributes
}: Props) {
  const txt = useText(serviceFailureRowText);
  return (
    <div
      {...attributes}
      className={`ah-service-failure${className ? ` ${className}` : ""}`}
      data-service-status={status}
    >
      <div className="ah-service-failure-line">
        <div className="ah-service-failure-copy" role={announce}>
          <span className="ah-service-failure-word">{txt[status]}</span>
          <div className="ah-service-failure-text">
            {message}
            {detail ? (
              <div className="ah-service-failure-detail">{detail}</div>
            ) : null}
          </div>
        </div>
        {action ? (
          <div className="ah-service-failure-action">{action}</div>
        ) : null}
      </div>
    </div>
  );
}
