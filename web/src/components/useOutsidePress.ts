import { useEffect } from "react";

/** A press on plain text or a tap need not move focus. Listen on pointerdown
 * in capture, before a control can stop the event or move focus. */
export function useOutsidePress(
  open: boolean,
  isInside: (target: Node) => boolean,
  dismiss: (event: PointerEvent) => void,
) {
  useEffect(() => {
    if (!open) return;
    const down = (event: PointerEvent) => {
      if (event.target instanceof Node && !isInside(event.target))
        dismiss(event);
    };
    document.addEventListener("pointerdown", down, true);
    return () => document.removeEventListener("pointerdown", down, true);
  }, [open, isInside, dismiss]);
}
