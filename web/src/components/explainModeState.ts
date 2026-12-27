import { useSyncExternalStore } from "react";

// This tab's view state only; the mode never outlives the page.
export type StartAt = {
  el: Element;
  point?: { x: number; y: number };
};
let current: {
  on: boolean;
  stateShown: boolean;
  at: StartAt | null;
} = { on: false, stateShown: false, at: null };
const listeners = new Set<() => void>();
function set(next: Partial<typeof current>) {
  current = { ...current, ...next };
  for (const listener of listeners) listener();
}
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const start = () => set({ on: true, stateShown: true, at: null });
/** Opens the mode at one control, with the part's own card first. The
 * point is where the pointer was when the step began; the first movements
 * within 32 px must not lose the part. */
export const startAt = (el?: Element, point?: { x: number; y: number }) =>
  set({
    on: true,
    stateShown: !el,
    at: el ? { el, point } : null,
  });
export const consumeAt = () => set({ at: null });
export const stop = () => set({ on: false, at: null });
export const toggle = () => (current.on ? stop() : start());
export const showState = () => set({ stateShown: true, at: null });
export const hideState = () => set({ stateShown: false });
export const explainIsOn = () => current.on;
export const useExplainState = () =>
  useSyncExternalStore(subscribe, () => current);
