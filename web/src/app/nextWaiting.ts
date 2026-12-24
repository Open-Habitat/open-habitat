import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Status } from "./conversations";

export type SendWindowEvent = "pending" | "direct-send" | "accepted" | "failed";

/** View state only: a send or arrival at a working conversation opens it. */
export function useNextWaitingWindow(
  id: string | undefined,
  status: Status | undefined,
  stale: boolean,
  archived: boolean,
) {
  // A callback from a send on an earlier visit must not open the current one,
  // even if the person has already returned to the same conversation.
  // biome-ignore lint/correctness/useExhaustiveDependencies: one token per visit.
  const visit = useMemo(() => ({}), [id]);
  const latestVisit = useRef(visit);
  latestVisit.current = visit;
  const latestStatus = useRef(status);
  latestStatus.current = status;
  const [window, setWindow] = useState<{
    visit: object;
    worked: boolean;
    accepted: boolean;
    direct?: string;
    settled?: string;
    baseline?: Status;
  }>();
  const outcome = useCallback(
    (event: SendWindowEvent, command?: string) => {
      if (latestVisit.current !== visit) return;
      const now = latestStatus.current;
      setWindow((previous) => {
        if (event === "failed") return undefined;
        if (event === "accepted")
          return previous?.visit === visit
            ? { ...previous, accepted: true }
            : undefined;
        return {
          visit,
          baseline: now,
          direct:
            event === "direct-send"
              ? command
              : previous?.visit === visit
                ? previous.direct
                : undefined,
          accepted: previous?.visit === visit && previous.accepted,
          worked: !!now?.run_active,
          settled: now?.turn_settled?.native_key,
        };
      });
    },
    [visit],
  );
  const observedVisit = useRef<object | undefined>(undefined);
  useEffect(() => {
    // Wait for this visit's first fresh observation, not a restored receipt.
    // Later external sends must not reopen a window that has already ended.
    if (!status || stale || observedVisit.current === visit) return;
    observedVisit.current = visit;
    if (
      status.run_active &&
      !archived &&
      !status.pending_question &&
      !status.start_problem &&
      !status.interrupted
    ) {
      setWindow((previous) =>
        previous?.visit === visit
          ? previous
          : {
              visit,
              baseline: status,
              accepted: true,
              worked: true,
              settled: status.turn_settled?.native_key,
            },
      );
    }
  }, [visit, status, stale, archived]);
  const working = !!status?.run_active;
  const observedDirect =
    !!window?.direct && status?.command_id === window.direct;
  // Idle snapshots and settlement of the previous turn can cross the start
  // of a direct send. They cannot retire a space reserved for this command.
  const observingWindow = !window?.direct || observedDirect || window.worked;
  const ended =
    !!window &&
    !stale &&
    (archived ||
      !!status?.pending_question ||
      !!status?.start_problem ||
      !!status?.interrupted ||
      (observedDirect &&
        !working &&
        status?.state === "idle" &&
        status.send_receipt === "accepted") ||
      (window.worked && !working) ||
      (observingWindow &&
        ((status !== window.baseline &&
          (status?.state === "rejected" ||
            status?.send_receipt === "rejected" ||
            status?.send_receipt === "undelivered")) ||
          (!!status?.turn_settled?.native_key &&
            status.turn_settled.native_key !== window.settled))));
  useEffect(() => {
    if (!window || window.visit !== visit) return;
    if (ended) setWindow(undefined);
    else if (working && !window.worked) setWindow({ ...window, worked: true });
  }, [window, visit, ended, working]);
  useEffect(() => {
    latestVisit.current = visit;
    return () => {
      latestVisit.current = {};
    };
  }, [visit]);
  const reserved = window?.visit === visit && !ended;
  return {
    reserved,
    finished:
      window?.visit === visit &&
      ended &&
      !working &&
      !archived &&
      !status?.pending_question &&
      !status?.start_problem &&
      !status?.interrupted &&
      status?.state === "idle"
        ? { previousSettlement: window.settled }
        : undefined,
    direct: reserved && !!window.direct,
    open: reserved && window.accepted && !stale,
    outcome,
  };
}
