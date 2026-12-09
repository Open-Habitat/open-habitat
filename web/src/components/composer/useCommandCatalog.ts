import { useCallback, useEffect, useRef, useState } from "react";
import type { CommandList } from "../../app/composerReads";

export const COMMAND_CATALOG_TTL = 30_000;
type Source = (signal: AbortSignal) => Promise<CommandList>;
export type RetainedCommandCatalog = {
  load: () => { list: CommandList; freshUntil: number } | undefined;
  save: (list: CommandList, freshUntil: number) => void;
};
type Catalog = {
  state: "idle" | "loading" | "ready" | "failed";
  list?: CommandList;
};
const empty: Catalog = { state: "idle" };

/** Prefetch a cold composer. A retained window can paint its last catalog
 * on return without a read; a stale list is revalidated when needed. */
export function useCommandCatalog(
  source: Source | undefined,
  open: boolean,
  retained?: RetainedCommandCatalog,
) {
  const [entry, setEntry] = useState<{ source: Source; catalog: Catalog }>();
  const reader = useRef<{ source: Source; read: () => Promise<CommandList> }>(
    undefined,
  );
  const refresh = useCallback(() => {
    if (document.visibilityState !== "hidden")
      void reader.current?.read().catch(() => {});
  }, []);

  useEffect(() => {
    if (!source) return;
    const controller = new AbortController();
    let pending: Promise<CommandList> | undefined;
    const cached = retained?.load();
    let freshUntil = cached?.freshUntil ?? 0;
    let triedColdRetry = false;
    let retry: number | undefined;
    let catalog = empty;
    const publish = (next: Catalog) => {
      catalog = next;
      setEntry({ source, catalog });
    };
    const read = () => {
      if (pending) return pending;
      if (catalog.list && Date.now() < freshUntil)
        return Promise.resolve(catalog.list);
      if (!catalog.list) publish({ state: "loading" });
      pending = source(controller.signal)
        .then((list) => {
          if (!controller.signal.aborted) {
            freshUntil = Date.now() + COMMAND_CATALOG_TTL;
            retained?.save(list, freshUntil);
            publish({ state: "ready", list });
          }
          return list;
        })
        .catch((error: unknown) => {
          if (!controller.signal.aborted && !catalog.list) {
            publish({ state: "failed" });
            // Pi may be handling startup. Retry once without polling when closed.
            if (!triedColdRetry) {
              triedColdRetry = true;
              retry = window.setTimeout(refresh, 1_000);
            }
          }
          throw error;
        })
        .finally(() => {
          pending = undefined;
        });
      return pending;
    };
    reader.current = { source, read };
    if (cached) publish({ state: "ready", list: cached.list });
    else refresh();
    document.addEventListener("visibilitychange", refresh);
    return () => {
      reader.current = undefined;
      document.removeEventListener("visibilitychange", refresh);
      window.clearTimeout(retry);
      controller.abort();
    };
  }, [source, refresh, retained]);

  useEffect(() => {
    if (!open || !source) return;
    refresh();
    const timer = window.setInterval(refresh, COMMAND_CATALOG_TTL);
    return () => window.clearInterval(timer);
  }, [open, source, refresh]);

  return {
    // Never show another target's data, even before effect cleanup has run.
    catalog: entry && entry.source === source ? entry.catalog : empty,
    read: () => {
      const current = reader.current;
      return current && current.source === source
        ? current.read()
        : Promise.reject(new Error("Command catalog unavailable"));
    },
  };
}
