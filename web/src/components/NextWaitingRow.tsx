import type { Ref } from "react";
import { useText } from "../i18n";
import { nextWaitingRowText } from "../text/nextWaitingRow";
import { altKey } from "./altKey";
import type { AgentNavModel } from "./Navigation";
import "./NextWaitingRow.css";

export function NextWaitingRow({
  waiting,
  reserved = false,
  onStart,
  rowRef,
}: {
  /** The others waiting for the person, in the rail's order. */
  waiting: readonly AgentNavModel[];
  reserved?: boolean;
  onStart: () => void;
  rowRef?: Ref<HTMLDivElement>;
}) {
  const txt = useText(nextWaitingRowText);
  if (!waiting.length) return null;
  return (
    <div
      ref={rowRef}
      className="ah-next-waiting"
      data-testid={reserved ? undefined : "next-waiting"}
      data-reserved={reserved || undefined}
      inert={reserved}
      data-waiting={waiting.length}
    >
      <button
        type="button"
        className="ah-next-open"
        data-testid={reserved ? undefined : "next-open"}
        aria-keyshortcuts="Alt+Shift+ArrowDown"
        title={`${txt.go} (${altKey("↓", true)})`}
        onClick={onStart}
      >
        <span className="ah-next-label">{txt.meanwhile}</span>
        <span className="ah-next-ball" aria-hidden="true" />
        <span className="ah-next-title">{txt.waiting(waiting.length)}</span>
        <span className="ah-next-det">
          {waiting.map((a) => a.title).join(", ")}
        </span>
        <span className="ah-next-go">
          {txt.go} <kbd>{altKey("↓", true)}</kbd>
        </span>
      </button>
    </div>
  );
}
