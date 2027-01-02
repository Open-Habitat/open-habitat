import { useCallback, useEffect, useState } from "react";

// Which parts of the Työtilat page and a workspace's page are open is this
// browser's memory, like the sidebar's Hiljaiset fold. Nothing opens by
// itself: a key is present only after the person opened that part.
const prefix = "nah:workspaces-parts:";
// Used only where storage refuses the choice.
const fallback = new Map<string, string[]>();

function read(binding: string): Set<string> {
  try {
    const raw = window.localStorage.getItem(prefix + binding);
    if (raw) {
      const value: unknown = JSON.parse(raw);
      if (Array.isArray(value))
        return new Set(value.filter((x): x is string => typeof x === "string"));
    }
  } catch {
    // Storage denied or malformed: use the in-memory copy.
  }
  return new Set(fallback.get(binding) ?? []);
}

function write(binding: string, keys: Set<string>) {
  const list = [...keys];
  fallback.set(binding, list);
  try {
    window.localStorage.setItem(prefix + binding, JSON.stringify(list));
  } catch {
    // Storage denied: the choice lasts until the page reloads.
  }
}

export function useWorkspaceFolds(binding: string) {
  const [open, setOpen] = useState(() => read(binding));
  useEffect(() => {
    setOpen(read(binding));
  }, [binding]);
  const toggle = useCallback(
    (key: string) => {
      setOpen(() => {
        // Read storage again so a pruning or rename between renders is kept.
        const next = read(binding);
        if (next.has(key)) next.delete(key);
        else next.add(key);
        write(binding, next);
        return next;
      });
    },
    [binding],
  );
  return { open, isOpen: (key: string) => open.has(key), toggle };
}

/** A deleted workspace's own-page memory goes with it; pages that still
 * exist keep theirs. */
export function pruneWorkspaceFolds(
  binding: string,
  present: ReadonlySet<string>,
) {
  const keys = read(binding);
  let changed = false;
  for (const key of [...keys]) {
    const match = /^own:([^:]+):/.exec(key);
    if (match && !present.has(match[1])) {
      keys.delete(key);
      changed = true;
    }
  }
  if (changed) write(binding, keys);
}

/** A workspace's first rename gives it its durable ID: the parts the person
 * opened on its page stay as they were. */
export function migrateWorkspaceFolds(
  binding: string,
  oldId: string,
  newId: string,
) {
  if (!oldId || !newId || oldId === newId) return;
  const keys = read(binding);
  let changed = false;
  for (const key of [...keys]) {
    if (!key.startsWith(`own:${oldId}:`)) continue;
    keys.delete(key);
    keys.add(`own:${newId}:${key.slice(`own:${oldId}:`.length)}`);
    changed = true;
  }
  if (changed) write(binding, keys);
}
