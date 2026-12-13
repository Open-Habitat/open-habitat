import { type RefObject, useEffect, useLayoutEffect, useRef } from "react";
import { isImeKey } from "./ime";
import { useOutsidePress } from "./useOutsidePress";

export function useDetailsPopover(
  open: boolean,
  toggle: () => void,
  header: RefObject<HTMLElement | null>,
  fallbackTrigger: RefObject<HTMLButtonElement | null>,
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

  // A column resize can replace the opener without closing Details.
  const currentOpener = () =>
    opener.current?.isConnected ? opener.current : fallbackTrigger.current;
  const dismiss = () => {
    const trigger = currentOpener();
    toggle();
    trigger?.focus({ preventScroll: true });
    if (!trigger || document.activeElement !== trigger)
      fallbackTrigger.current?.focus({ preventScroll: true });
  };
  useOutsidePress(
    open,
    (target) => {
      const trigger = currentOpener();
      if (panel.current?.contains(target) || trigger?.contains(target))
        return true;
      // An action the view shows only while Details is open (the explicit
      // status recheck) lives outside the popover. Dismissing on its
      // pointerdown would unmount it before its click could run.
      const element = target instanceof Element ? target : target.parentElement;
      if (element?.closest("[data-details-part]")) return true;
      // Selecting Details again from the same menu toggles it closed.
      const menuId = trigger?.getAttribute("aria-controls");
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
