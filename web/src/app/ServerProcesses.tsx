import { useEffect, useState } from "react";
import schema from "../../../contracts/v1/server-processes.schema.json";
import { ServerCensusTable } from "../components/ServerCensusTable";
import { SectionLead, ServerSection } from "../components/ServerSection";
import { useText } from "../i18n";
import { serverProcessesText } from "../text/serverProcesses";
import { LazyAjv } from "./lazyAjv";
import { readJSON } from "./readJSON";

const path = "/api/v1/server/processes";
const validate = new LazyAjv({ strict: false, addFormats: true }).compile(
  schema,
);

type Row = {
  key: string;
  program: string;
  rss_bytes: number | null;
  pss_bytes: number | null;
  cpu_bp: number | null;
  disk_bytes_per_second: number | null;
};
export type CensusAccount = {
  key: string;
  kind: "account" | "unbound" | "unknown" | "service";
  label: string | null;
  pss_bytes: number | null;
  cpu_bp: number | null;
  disk_bytes_per_second: number | null;
  work_count: number | null;
  rows: Row[];
};
type Page = {
  state: "off" | "complete" | "partial";
  sampled_at: string | null;
  next: string | null;
  accounts: CensusAccount[];
};

class CensusReadError extends Error {
  constructor(readonly status: number) {
    super("census unavailable");
  }
}

async function readCensus(signal: AbortSignal): Promise<Page> {
  let first: Page | undefined;
  let cursor = "";
  const accounts = new Map<string, CensusAccount>();
  const rows = new Set<string>();
  const cursors = new Set<string>();
  for (let i = 0; i < 64; i++) {
    const response = await fetch(cursor ? `${path}?cursor=${cursor}` : path, {
      cache: "no-store",
      credentials: "same-origin",
      signal,
    });
    if (!response.ok) throw new CensusReadError(response.status);
    const data = await readJSON(response, 128 * 1024);
    if (!validate(data)) throw new CensusReadError(503);
    const page = data as Page;
    first ??= page;
    if (page.sampled_at !== first.sampled_at || page.state !== first.state)
      throw new CensusReadError(503);
    for (const account of page.accounts) {
      let stored = accounts.get(account.key);
      if (!stored) {
        stored = { ...account, rows: [] };
        accounts.set(account.key, stored);
      }
      for (const row of account.rows) {
        if (rows.has(row.key) || rows.size === 8192)
          throw new CensusReadError(503);
        rows.add(row.key);
        stored.rows.push(row);
      }
    }
    if (!page.next)
      return { ...first, next: null, accounts: [...accounts.values()] };
    if (cursors.has(page.next)) throw new CensusReadError(503);
    cursors.add(page.next);
    cursor = page.next;
  }
  throw new CensusReadError(503);
}

export function ServerProcesses({
  active,
  onLogin,
  onRoleLost,
}: {
  active: boolean;
  onLogin?: () => void;
  onRoleLost: () => void;
}) {
  const t = useText(serverProcessesText);
  const [data, setData] = useState<Page>();
  const [state, setState] = useState<"loading" | "ok" | "unavailable">(
    "loading",
  );
  useEffect(() => {
    if (!active) return;
    let controller: AbortController | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    function pause() {
      clearTimeout(timer);
      controller?.abort();
      controller = undefined;
      setData(undefined);
      setState("loading");
    }
    function read() {
      if (document.visibilityState === "hidden") return;
      const c = new AbortController();
      controller = c;
      const timeout = setTimeout(() => c.abort("timeout"), 5000);
      void readCensus(c.signal)
        .then((value) => {
          if (controller !== c || c.signal.aborted) return;
          setData(value);
          setState("ok");
        })
        .catch((error: unknown) => {
          if (controller !== c) return;
          setData(undefined);
          setState("unavailable");
          if (error instanceof CensusReadError && error.status === 401) {
            pause();
            onLogin?.();
          } else if (error instanceof CensusReadError && error.status === 403) {
            pause();
            onRoleLost();
          }
        })
        .finally(() => {
          clearTimeout(timeout);
          if (controller === c) timer = setTimeout(read, 5000);
        });
    }
    function visibility() {
      pause();
      read();
    }
    document.addEventListener("visibilitychange", visibility);
    read();
    return () => {
      clearTimeout(timer);
      controller?.abort();
      controller = undefined;
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [active, onLogin, onRoleLost]);
  if (!active) return null;
  return (
    <ServerSection testId="server-process-census">
      <h2 className="s-h3">{t.title}</h2>
      {state === "loading" ? <SectionLead>{t.loading}</SectionLead> : null}
      {state === "unavailable" ? (
        <SectionLead>{t.unavailable}</SectionLead>
      ) : null}
      {data?.state === "off" ? <SectionLead>{t.off}</SectionLead> : null}
      {data && data.state !== "off" ? (
        <>
          <ServerCensusTable
            accounts={data.accounts}
            partial={data.state === "partial"}
          />
          <p className="srv-work-legend">
            <button
              type="button"
              className="srv-census-jump"
              onClick={() =>
                document.getElementById("server-own-work-heading")?.focus()
              }
            >
              {t.ownLink}
            </button>
          </p>
        </>
      ) : null}
    </ServerSection>
  );
}
