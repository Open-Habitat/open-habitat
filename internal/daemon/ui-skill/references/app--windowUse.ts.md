# app/windowUse.ts

Generated from web/src/app/windowUse.ts; do not edit.

```tsx
// Which windows the person is using right now (ADR 0054). A window counts as
// used when it receives input (key, pointer, touch or wheel), so a conversation
// that opened by itself on arrival or stayed visible overnight reads nothing.
// The last-minute rule lives with the read position; this module only records
// when the person last touched this page.
export const windowUseFreshMs = 60_000;

let lastUseAt = Number.NEGATIVE_INFINITY;
// Input before this moment did not open the conversation: it opened by
// arrival. Only input after it counts as the person using that conversation.
let arrivalAt = Number.NEGATIVE_INFINITY;
let installed = false;
const listeners = new Set<(at: number) => void>();

const inputs = ["keydown", "pointerdown", "touchstart", "wheel"] as const;

function mark(at: number) {
  lastUseAt = at;
  for (const listener of listeners) listener(at);
}

function onInput() {
  mark(Date.now());
}

function ensureInstalled() {
  if (installed || typeof window === "undefined") return;
  installed = true;
  for (const name of inputs)
    window.addEventListener(name, onInput, { capture: true, passive: true });
}

/** The moment of the latest input on this page, -Infinity before any. */
export function lastWindowUseAt(): number {
  ensureInstalled();
  return lastUseAt;
}

/** The shell opened a conversation on arrival, not by the person's press. */
export function markArrivalOpen(at = Date.now()): void {
  ensureInstalled();
  arrivalAt = at;
}

/** Whether the person touched this window within the last minute, after any
 * arrival that opened the conversation itself. */
export function windowUsedWithin(
  ms = windowUseFreshMs,
  now = Date.now(),
): boolean {
  const last = lastWindowUseAt();
  return last > arrivalAt && now - last <= ms;
}

/** Called when a person's own action (a put-back press) is a use. */
export function markWindowUsed(at = Date.now()): void {
  ensureInstalled();
  mark(at);
}

/** Notified at every new input, so a visible row can be counted at its next use. */
export function subscribeWindowUse(listener: (at: number) => void): () => void {
  ensureInstalled();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

ensureInstalled();

```
