import { useCallback, useState } from "react";
import type { Choice } from "./PiModelSelector";

export function draftModelKey(
  identity: string,
  workspaceId: string,
  draft: string,
) {
  return `nah:${identity}:draft-model:${workspaceId}:${draft}`;
}

function readChoice(key?: string): Choice | undefined {
  if (!key) return;
  try {
    const choice = JSON.parse(sessionStorage.getItem(key) ?? "null");
    if (choice && typeof choice.model === "string") return choice;
  } catch {
    // An unreadable draft choice is no choice.
  }
}

export function writeDraftModelChoice(key: string, choice?: Choice) {
  if (choice) sessionStorage.setItem(key, JSON.stringify(choice));
  else sessionStorage.removeItem(key);
}

/** A draft can have a model before it has any text. Keep that intent under
 * its own route key; never copy it to the next mounted conversation. */
export function useDraftModelChoice(key?: string) {
  const [stored, setStored] = useState(() => ({
    key,
    choice: readChoice(key),
  }));
  if (stored.key !== key) setStored({ key, choice: readChoice(key) });
  const setChoice = useCallback(
    (choice: Choice | undefined) => {
      if (key) writeDraftModelChoice(key, choice);
      setStored({ key, choice });
    },
    [key],
  );
  return [stored.key === key ? stored.choice : undefined, setChoice] as const;
}
