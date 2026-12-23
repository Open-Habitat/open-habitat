import { type ReactNode, useContext, useEffect, useRef, useState } from "react";
import { Link, useInRouterContext } from "react-router";
import { type BashFailure, failureLabel } from "../app/bashFailure";
import type { ToolTiming } from "../app/conversationEvents";
import { useOwnMachine } from "../app/ownMachineUse";
import { useText } from "../i18n";
import { factSeparator } from "../i18n/facts";
import { piBlocksText } from "../text/piBlocks";
import {
  type ToolOutcome,
  toolOutcomeActionText,
  toolOutcomeText,
} from "../text/toolOutcome";
import { ToolRow } from "./Conversation";
import { SharedViewer } from "./Multiplayer";
import { ServiceFailureRow } from "./ServiceFailureRow";

export function toolDuration(seconds: number): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const minutes = Math.floor(seconds / 60);
  return minutes < 60
    ? `${minutes}:${pad(seconds % 60)}`
    : `${Math.floor(minutes / 60)}:${pad(minutes % 60)}:${pad(seconds % 60)}`;
}

function elapsedSeconds(startedAt: number, asOf: number) {
  return Math.max(0, Math.floor((asOf - startedAt) / 1000));
}

function ToolElapsed({ startedAt, finishedAt }: ToolTiming) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (finishedAt !== undefined) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [finishedAt]);
  const seconds = elapsedSeconds(startedAt, finishedAt ?? now);
  return (
    <>
      {factSeparator()}
      <time
        className="ah-tool-elapsed"
        data-testid="tool-elapsed"
        dateTime={`PT${seconds}S`}
      >
        {toolDuration(seconds)}
      </time>
    </>
  );
}

function outcomeStatus(outcome: ToolOutcome) {
  if (outcome === "microsoft_not_allowed") return "blocked";
  if (outcome === "microsoft_sign_in_required") return "waiting";
  return outcome.endsWith("_unknown") ? "uncertain" : "info";
}

/** The settings are the owner's, so only the owner's own view leads there. */
function OutcomeAction({ outcome }: { outcome: ToolOutcome }) {
  const actions = useText(toolOutcomeActionText);
  const shared = useContext(SharedViewer);
  const routed = useInRouterContext();
  if (
    shared ||
    !routed ||
    (outcome !== "microsoft_not_allowed" &&
      outcome !== "microsoft_not_granted" &&
      outcome !== "microsoft_sign_in_required")
  )
    return null;
  return (
    <Link
      to="/settings/agent-data#protected-microsoft"
      data-testid="tool-outcome-settings"
    >
      {actions[outcome]}
    </Link>
  );
}

/** One visual use, from call formation through the native saved result. */
export function PiToolUse({
  name,
  failureCause,
  serviceOutcomes,
  state,
  statusLabel,
  targetText,
  remoteHost,
  stat,
  timing,
  children,
  expansion,
  keepMounted = false,
}: {
  statusLabel?: string;
  name: string;
  failureCause?: BashFailure;
  serviceOutcomes?: ToolOutcome[];
  keepMounted?: boolean;
  expansion?: { get: () => boolean | undefined; set: (value: boolean) => void };
  targetText?: string;
  /** The host the command ran ssh to (`sshTarget`); a chip names it when it
   * is one of the person's own machines. */
  remoteHost?: string;
  stat?: string;
  timing?: ToolTiming;
  state:
    | "forming"
    | "called"
    | "running"
    | "succeeded"
    | "failed"
    | "cancelled"
    | "unknown";
  children?: ReactNode;
}) {
  const machine = useOwnMachine(remoteHost, state);
  const streaming =
    state === "forming" || state === "called" || state === "running";
  // Live output has its own preview below the status. Opening the full card
  // is the reader's choice, including as the live call joins saved history.
  const [expanded, setExpanded] = useState(() => expansion?.get() ?? false);
  const txt = useText(piBlocksText);
  const outcomes = useText(toolOutcomeText);
  const label =
    statusLabel ??
    (state === "failed" ? failureLabel(failureCause) : txt.states[state]);
  // A saved result can overtake its live finish event. Don't keep ticking a
  // completed row or guess a finish time from the browser's receipt time.
  const elapsed =
    timing && (state === "running" || timing.finishedAt !== undefined)
      ? timing
      : undefined;
  const { startedAt, finishedAt } = timing ?? {};
  const announce = useRef(false);
  const [announcement, setAnnouncement] = useState("");
  useEffect(() => {
    if (state === "running" && startedAt !== undefined) {
      announce.current = true;
      setAnnouncement(
        txt.announcement(
          name,
          label,
          toolDuration(elapsedSeconds(startedAt, Date.now())),
        ),
      );
    } else if (
      announce.current &&
      startedAt !== undefined &&
      finishedAt !== undefined
    ) {
      announce.current = false;
      setAnnouncement(
        txt.announcement(
          name,
          label,
          toolDuration(elapsedSeconds(startedAt, finishedAt)),
        ),
      );
    }
  }, [state, startedAt, finishedAt, name, label, txt]);
  return (
    <div className={`ah-pi-tool-use${streaming ? " ah-live-tool-row" : ""}`}>
      <ToolRow
        name={name}
        targetText={targetText}
        machine={machine}
        stat={stat}
        state={state}
        statusLabel={
          elapsed ? (
            <span>
              {label}
              <ToolElapsed {...elapsed} />
            </span>
          ) : (
            label
          )
        }
        statusTitle={failureCause?.status_line}
        errorSummary={state === "failed" ? txt.failed : undefined}
        expanded={expanded}
        keepMounted={keepMounted}
        onToggle={() => {
          expansion?.set(!expanded);
          setExpanded(!expanded);
        }}
      >
        {children}
      </ToolRow>
      {serviceOutcomes?.map((outcome) =>
        Object.hasOwn(outcomes, outcome) ? (
          <ServiceFailureRow
            key={outcome}
            status={outcomeStatus(outcome)}
            message={outcomes[outcome]}
            action={<OutcomeAction outcome={outcome} />}
          />
        ) : null,
      )}
      {elapsed || announcement ? (
        <span
          className="ah-sr-only"
          data-testid="tool-announcement"
          aria-live="polite"
          aria-atomic="true"
        >
          {elapsed ? announcement : ""}
        </span>
      ) : null}
    </div>
  );
}

export function PiBoundary({ children }: { children: ReactNode }) {
  return (
    <p className="ah-pi-boundary" role="note">
      {children}
    </p>
  );
}
