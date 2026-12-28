import { useSyncExternalStore } from "react";
import { type CardId, parts } from "./explainParts";

/** How a held explanation leads the eye to its control. Without it (the
 * person opened it at the control) nothing moves across the view. */
export type HeldMotion = {
  from?: { x: number; y: number };
  near?: boolean;
};
/** One explanation held to its control in this tab. */
export type Held = {
  key: number;
  id: CardId;
  el: HTMLElement;
  motion?: HeldMotion;
};
/** Why the last one was let go. */
export type HeldReason =
  | "close"
  | "esc"
  | "press"
  | "send"
  | "page"
  | "away"
  | "gone"
  | "others"
  | "stop"
  | "tap";

let current: { held: Held | null; reason?: HeldReason } = { held: null };
let enabled = false;
let count = 0;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
function set(next: Partial<typeof current>) {
  current = { ...current, ...next };
  for (const listener of listeners) listener();
}

/** True once the experimental switch has mounted the feature. */
export function setPinnedEnabled(on: boolean) {
  if (enabled === on) return;
  enabled = on;
  if (!on && current.held) set({ held: null, reason: "stop" });
}

export const usePinned = () => useSyncExternalStore(subscribe, () => current);
export const getPinnedHeld = () => current.held;

/** A visible control for a card, last on screen first, as Explain mode finds
 * it. */
export function findPartElement(id: CardId): HTMLElement | undefined {
  const all = [...document.querySelectorAll(parts[id].sel)].reverse();
  for (const candidate of all) {
    if (
      !(candidate instanceof HTMLElement) ||
      candidate.closest(".ah-pin, .ah-explain-ui, .ah-explain-bar")
    )
      continue;
    const r = candidate.getBoundingClientRect();
    if (r.width < 3 || r.height < 3) continue;
    if (
      r.right < 0 ||
      r.bottom < 0 ||
      r.left > window.innerWidth ||
      r.top > window.innerHeight
    )
      continue;
    return candidate;
  }
  return;
}

/** Opens one held explanation for a part. One is held at a time: a new one
 * takes the place of the last. This is the browser's own entry point; the
 * agent's command calls it through @agent-shows-a-place. */
export function holdExplanation(
  id: CardId,
  el?: Element,
  motion?: HeldMotion,
): boolean {
  if (!enabled) return false;
  const target =
    el instanceof HTMLElement &&
    el.isConnected &&
    el.getBoundingClientRect().width >= 3
      ? el
      : findPartElement(id);
  if (!target) return false;
  set({ held: { key: ++count, id, el: target, motion }, reason: undefined });
  return true;
}

export function releaseExplanation(reason: HeldReason) {
  if (!current.held) return;
  set({ held: null, reason });
}
