import { useCallback, useEffect, useRef, useState } from "react";
import type { CommandList } from "../../app/composerReads";

export const COMMAND_CATALOG_TTL = 30_000;
type Source = (signal: AbortSignal) => Promise<CommandList>;
type Catalog = {
  state: "idle" | "loading" | "ready" | "failed";
  list?: CommandList;
};
const empty: Catalog = { state: "idle" };

/** Warm just the mounted composer's catalog. Opening/closing the menu is
 * not a request lifetime boundary; changing the native source is. */
export function useCommandCatalog(source: Source | undefined, open: boolean) {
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
    let freshUntil = 0;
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
    refresh();
    document.addEventListener("visibilitychange", refresh);
    return () => {
      reader.current = undefined;
      document.removeEventListener("visibilitychange", refresh);
      window.clearTimeout(retry);
      controller.abort();
    };
  }, [source, refresh]);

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
