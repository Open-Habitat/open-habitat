import type { ReactNode } from "react";
import { formatNumber } from "../i18n";

export function ServerWorkTable({
  label,
  testId,
  children,
}: {
  label: string;
  testId: string;
  children: ReactNode;
}) {
  return (
    <div className="srv-roster-wrap">
      <table className="srv-roster" aria-label={label} data-testid={testId}>
        {children}
      </table>
    </div>
  );
}

export function WorkTableHeading({
  label,
  accessibleLabel,
  className,
  direction,
  onSort,
  wide,
}: {
  label: string;
  accessibleLabel: string;
  className: string;
  direction: "none" | "ascending" | "descending";
  onSort: () => void;
  wide?: boolean;
}) {
  return (
    <th
      scope="col"
      aria-sort={direction}
      className={`srv-head ${className}${wide ? " wide" : ""}`}
    >
      <button
        type="button"
        className={className}
        aria-label={accessibleLabel}
        aria-pressed={direction !== "none"}
        onClick={onSort}
      >
        {label}
      </button>
    </th>
  );
}

export const workDecimal = (value: number) =>
  formatNumber(value, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
