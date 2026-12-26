import { useSyncExternalStore } from "react";
import type { CardId } from "../../../../web/src/components/explainParts";

/** One control on the screen that an explanation is held to. `row` is the
 * line of the reply that named it. */
export type Mark = { id: CardId; el: HTMLElement; row?: string; n?: number };
/** pin: a box fastened to its control. point: only the control is shown.
 * lock: Explain mode, whose card stays. */
export type Kind = "pin" | "point" | "lock";
export type Reason = "close" | "esc" | "press" | "send" | "write" | "page" | "away" | "gone" | "found" | "tap" | "row" | "others" | "stop" | "moved";
type Held = { kind: Kind; marks: Mark[]; key: number; from?: { left: number; top: number } };
/** Where the trial is, for the line of advice above the product. */
export type Phase = "start" | "wait" | "open" | "rows" | "let-go";

let state: { held?: Held; phase: Phase; reason?: Reason } = { phase: "start" };
let after: (() => void) | undefined;
let count = 0;
const listeners = new Set<() => void>();
const set = (next: Partial<typeof state>) => { state = { ...state, ...next }; for (const f of listeners) f(); };
const subscribe = (f: () => void) => { listeners.add(f); return () => listeners.delete(f); };

export const getHeld = () => state.held;
export const useTrial = () => useSyncExternalStore(subscribe, () => state);
export const setPhase = (phase: Phase) => set({ phase, reason: undefined });

/** Holds an explanation to its control until release() names a reason. Only
 * one is held at a time: a new one takes the place of the last. */
export function fasten(kind: Kind, marks: Mark[], more: { from?: Held["from"]; after?: () => void } = {}) {
  after = more.after;
  set({ held: { kind, marks, key: ++count, from: more.from }, phase: "open", reason: undefined });
}
export function release(reason: Reason, only?: Mark) {
  const h = state.held;
  if (!h) return;
  const rest = only ? h.marks.filter((m) => m !== only) : [];
  if (rest.length) return set({ held: { ...h, marks: rest } });
  const then = after;
  after = undefined;
  set({ held: undefined, phase: "let-go", reason });
  // What was opened for the explanation (a phone's drawer) goes with it, but
  // not when the person went on to use what was found.
  if (["close", "esc", "stop", "row"].includes(reason)) then?.();
}
export function reset(phase: Phase) { after = undefined; set({ held: undefined, phase, reason: undefined }); }
