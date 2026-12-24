import { useEffect, useState } from "react";
import { type AccessEntry, personName, readAccess } from "./serverAccess";

/** People's names by their id. Two people with one name are told apart by
 * the account name, or by the id where an account has none. */
export function namesById(
  entries: readonly Pick<
    AccessEntry,
    "id" | "login_hint" | "display_name" | "username"
  >[],
): Record<string, string> {
  const count = new Map<string, number>();
  for (const e of entries) {
    const name = personName(e);
    if (name) count.set(name, (count.get(name) ?? 0) + 1);
  }
  return Object.fromEntries(
    entries.flatMap((e) => {
      const name = personName(e);
      if (!name) return [];
      const tell = e.username && e.username !== name ? e.username : e.id;
      return [[e.id, (count.get(name) ?? 0) > 1 ? `${name} (${tell})` : name]];
    }),
  );
}

/** The names an administrator's page shows for the ids of its actors:
 * undefined until read, empty when they cannot be. */
export function usePeopleNames(): Record<string, string> | undefined {
  const [names, setNames] = useState<Record<string, string>>();
  useEffect(() => {
    const controller = new AbortController();
    void readAccess(controller.signal).then(
      (v) => setNames(namesById(v.entries)),
      () => {
        if (!controller.signal.aborted) setNames({});
      },
    );
    return () => controller.abort();
  }, []);
  return names;
}
