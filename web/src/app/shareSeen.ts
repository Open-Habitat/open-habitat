import { useSyncExternalStore } from "react";

// Which version of a following share this browser has opened, for the
// recipient's own mark. It stays on the device: the host records no opening,
// so its owner cannot be shown one (ADR 0032).
type Seen = Record<string, number>;
const key = (identity: string) => `nah:${identity}:shares-seen`;
const limit = 200;
const events = new EventTarget();
let cache: { raw: string | null; value: Seen } = { raw: null, value: {} };

function read(identity: string): Seen {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(key(identity));
  } catch {
    // Without storage every share simply looks new after a reload.
  }
  if (raw === cache.raw) return cache.value;
  let value: Seen = {};
  try {
    const parsed: unknown = JSON.parse(raw ?? "{}");
    if (parsed && typeof parsed === "object")
      value = Object.fromEntries(
        Object.entries(parsed).filter(([, v]) => Number.isSafeInteger(v)),
      ) as Seen;
  } catch {
    // An unreadable note counts as nothing opened.
  }
  cache = { raw, value };
  return value;
}

export function noteShareSeen(identity: string, id: string, version: number) {
  const before = read(identity);
  if (before[id] === version) return;
  const { [id]: _, ...rest } = before;
  const next = Object.fromEntries(
    [...Object.entries(rest), [id, version] as const].slice(-limit),
  );
  try {
    window.localStorage.setItem(key(identity), JSON.stringify(next));
  } catch {
    return;
  }
  events.dispatchEvent(new Event("change"));
}

export function useSharesSeen(identity: string): Seen {
  return useSyncExternalStore(
    (changed) => {
      events.addEventListener("change", changed);
      window.addEventListener("storage", changed);
      return () => {
        events.removeEventListener("change", changed);
        window.removeEventListener("storage", changed);
      };
    },
    () => read(identity),
  );
}
