import { useCallback, useLayoutEffect, useRef } from "react";
import { useNavigate } from "react-router";
import type { AgentNavModel } from "../components/Navigation";
import { NextWaitingRow } from "../components/NextWaitingRow";

export type NextWaiting = { yours: AgentNavModel[] };

/** The live rail list, offered during this visit's send or arrival window. */
export function NextWaitingDock({
  next,
  agentId,
  open,
  reserve,
  finished,
  prepareTail,
}: {
  next?: NextWaiting;
  agentId: string;
  open: boolean;
  reserve: boolean;
  finished?: { previousSettlement?: string };
  prepareTail: (
    height: number,
  ) => ((previousSettlement?: string) => void) | undefined;
}) {
  const navigate = useNavigate();
  const yours = next?.yours ?? [];
  const at = yours.findIndex((a) => a.agentId === agentId);
  const others = [...yours.slice(at + 1), ...yours.slice(0, at < 0 ? 0 : at)];
  const first = others[0];
  const shown = useRef(false);
  const removed = useRef<ReturnType<typeof prepareTail>>(undefined);
  const rowRef = useCallback(
    (row: HTMLDivElement | null) => {
      if (!row) return;
      return () => {
        // Ref cleanup runs while the row is still in the composer. Include
        // the one flex gap the composer loses with it, at the current width.
        const height = row.getBoundingClientRect().height;
        if (shown.current && height && row.parentElement)
          removed.current = prepareTail(
            height +
              (Number.parseFloat(getComputedStyle(row.parentElement).rowGap) ||
                0),
          );
        shown.current = false;
      };
    },
    [prepareTail],
  );
  useLayoutEffect(() => {
    if (first && open) shown.current = true;
    if (finished) removed.current?.(finished.previousSettlement);
    // Draft edits and changes in the rail also remove the row, but they
    // must not spend that measurement when this turn later ends.
    removed.current = undefined;
  });
  if (!first || (!open && !reserve)) return null;
  return (
    <NextWaitingRow
      rowRef={rowRef}
      waiting={others}
      reserved={!open}
      onStart={() => navigate(first.href)}
    />
  );
}
