import { type RefObject, useEffect, useLayoutEffect, useRef } from "react";
import { isImeKey } from "./ime";
import { useOutsidePress } from "./useOutsidePress";

export function useDetailsPopover(
  open: boolean,
  toggle: () => void,
  header: RefObject<HTMLElement | null>,
  menuTrigger: RefObject<HTMLButtonElement | null>,
) {
  const panel = useRef<HTMLElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (!open) opener.current = null;
    // Worker fact chips also open Details directly. The focused header
    // control is their trigger (the readout button when proxied on a phone).
    else if (!opener.current && document.activeElement instanceof HTMLElement) {
      const active = document.activeElement;
      if (header.current?.contains(active)) opener.current = active;
    }
  }, [open, header]);

  const dismiss = () => {
    const trigger = opener.current;
    toggle();
    trigger?.focus({ preventScroll: true });
    if (!trigger || document.activeElement !== trigger)
      menuTrigger.current?.focus({ preventScroll: true });
  };
  useOutsidePress(
    open,
    (target) => {
      if (panel.current?.contains(target) || opener.current?.contains(target))
        return true;
      // Selecting Details again from the same menu toggles it closed.
      const menuId = opener.current?.getAttribute("aria-controls");
      return !!(menuId && document.getElementById(menuId)?.contains(target));
    },
    (event) => {
      // Do not let the pointer's default focus transfer undo the return to
      // the opener. The ensuing click can still activate an outside action.
      event.preventDefault();
      dismiss();
    },
  );
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented || isImeKey(event))
        return;
      event.preventDefault();
      event.stopPropagation();
      dismiss();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  return {
    panel,
    toggleFrom: (trigger: HTMLElement | null) => {
      if (!open) opener.current = trigger;
      toggle();
    },
  };
}
