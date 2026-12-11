import { useSyncExternalStore } from "react";

// The people of a shared conversation as its rail row shows them (the
// Kasvot treatment). There is no rail-wide read of other people's
// membership: the owner's browser reads one conversation's record and facts
// while it is open (useSharedOwner), and hands them to the rail through
// this store, so the row shows exactly what the browser already knows and
// reads nothing more.

/** A person in a shared conversation, besides the person themself. */
export type RowPerson = {
  subject: string;
  name: string;
  /** Invited and not yet joined. */
  invited: boolean;
  /** Present in the conversation now. */
  here: boolean;
  typing: boolean;
};

let people: ReadonlyMap<string, readonly RowPerson[]> = new Map();
const listeners = new Set<() => void>();

function same(a: readonly RowPerson[], b: readonly RowPerson[]) {
  return (
    a.length === b.length &&
    a.every((x, i) => {
      const y = b[i];
      return (
        x.subject === y.subject &&
        x.name === y.name &&
        x.invited === y.invited &&
        x.here === y.here &&
        x.typing === y.typing
      );
    })
  );
}

/** Set (or, with nothing or an empty list, clear) one conversation's people. */
export function publishRowPeople(
  agentId: string,
  list: readonly RowPerson[] | undefined,
) {
  const before = people.get(agentId);
  const next = list?.length ? list : undefined;
  if (before === next || (before && next && same(before, next))) return;
  const map = new Map(people);
  if (next) map.set(agentId, next);
  else map.delete(agentId);
  people = map;
  for (const listener of listeners) listener();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

/** The people of a conversation's row, or nothing for an ordinary one. */
export function useRowPeople(
  agentId: string,
): readonly RowPerson[] | undefined {
  return useSyncExternalStore(
    subscribe,
    () => people.get(agentId),
    () => undefined,
  );
}
