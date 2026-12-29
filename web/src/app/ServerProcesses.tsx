import { useEffect, useId, useState } from "react";
import schema from "../../../contracts/v1/server-processes.schema.json";
import { NativeSelect } from "../components/Primitives";
import { SectionLead, ServerSection } from "../components/ServerSection";
import { formatNumber, useText } from "../i18n";
import { serverProcessesText } from "../text/serverProcesses";
import { serverResourcesText } from "../text/serverResources";
import { LazyAjv } from "./lazyAjv";
import { readJSON } from "./readJSON";
import "./ServerProcesses.css";

const path = "/api/v1/server/processes";
const validate = new LazyAjv({ strict: false, addFormats: true }).compile(
  schema,
);
type Metric = "memory" | "cpu" | "disk";
type Sort = "account" | Metric;
type Work =
  | "unknown"
  | "unassociated"
  | "conversation"
  | "worker"
  | "managed_process";
type Row = {
  key: string;
  program: string;
  age_seconds: number;
  rss_bytes: number | null;
  pss_bytes: number | null;
  cpu_bp: number | null;
  disk_bytes_per_second: number | null;
  work_kind: Work;
  work_key: string | null;
};
type Group = {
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
  accounts: Group[];
};

class CensusReadError extends Error {
  constructor(readonly status: number) {
    super("census unavailable");
  }
}

async function readCensus(signal: AbortSignal): Promise<Page> {
  let first: Page | undefined;
  let cursor = "";
  const accounts = new Map<string, Group>();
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
      const current = accounts.get(account.key);
      if (!current) accounts.set(account.key, { ...account, rows: [] });
      const stored = current ?? accounts.get(account.key);
      for (const row of account.rows) {
        if (rows.has(row.key) || rows.size === 8192)
          throw new CensusReadError(503);
        rows.add(row.key);
        stored?.rows.push(row);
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

const metrics: Metric[] = ["memory", "cpu", "disk"];
const sorts: Sort[] = ["account", ...metrics];
function metric(row: Row, key: Metric) {
  if (key === "memory") return row.rss_bytes;
  if (key === "cpu") return row.cpu_bp;
  return row.disk_bytes_per_second;
}
function rank(account: Group, key: Metric) {
  if (key === "cpu") return account.cpu_bp ?? -1;
  const total =
    key === "memory" ? account.pss_bytes : account.disk_bytes_per_second;
  return (
    total ?? Math.max(-1, ...account.rows.map((row) => metric(row, key) ?? -1))
  );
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
  const sortId = useId();
  const rowSortId = useId();
  const modeId = useId();
  const units = useText(serverResourcesText);
  const [data, setData] = useState<Page>();
  const [state, setState] = useState<"loading" | "ok" | "unavailable">(
    "loading",
  );
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("account");
  const [rowSort, setRowSort] = useState<Metric | "program">("program");
  const [mode, setMode] = useState("programs");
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

  const generated = new Map<string, number>();
  for (const kind of ["unbound", "account"]) {
    let next = 1;
    for (const account of data?.accounts ?? []) {
      if (account.kind === kind && account.label === null)
        generated.set(account.key, next++);
    }
  }
  const accountName = (a: Group) => {
    if (a.label !== null) return a.label;
    const n = generated.get(a.key);
    if (n !== undefined)
      return `${a.kind === "unbound" ? t.unbound : t.unnamed} ${formatNumber(n)}`;
    return a.kind === "service" ? t.service : t.other;
  };
  const programName = (row: Row) =>
    row.program === "unknown" ? t.unknown : row.program;
  const groups = [...(data?.accounts ?? [])].sort(
    (a, b) =>
      (sort === "account" ? 0 : rank(b, sort) - rank(a, sort)) ||
      accountName(a).localeCompare(accountName(b)),
  );
  const search = query.trim().toLocaleLowerCase();
  const number = (value: number | null, kind: Metric) => {
    if (value === null)
      return (
        <span role="img" aria-label={t.missing}>
          –
        </span>
      );
    if (kind === "cpu")
      return formatNumber(value / 10_000, { maximumFractionDigits: 2 });
    return formatNumber(value / (kind === "memory" ? 1024 ** 3 : 1_000_000), {
      maximumFractionDigits: 2,
    });
  };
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
          {data.state === "partial" ? (
            <SectionLead>{t.partial}</SectionLead>
          ) : null}
          {groups.length > 0 ? (
            <div
              className="srv-census-tools"
              data-testid="server-process-tools"
            >
              <label>
                <span>{t.search}</span>
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.currentTarget.value)}
                />
              </label>
              <label htmlFor={sortId}>
                <span>{t.sort}</span>
                <NativeSelect
                  id={sortId}
                  value={sort}
                  onChange={(e) => setSort(e.currentTarget.value as Sort)}
                >
                  {sorts.map((key) => (
                    <option key={key} value={key}>
                      {t[key]}
                    </option>
                  ))}
                </NativeSelect>
              </label>
              <label htmlFor={rowSortId}>
                <span>{t.sortPrograms}</span>
                <NativeSelect
                  id={rowSortId}
                  value={rowSort}
                  onChange={(e) =>
                    setRowSort(e.currentTarget.value as Metric | "program")
                  }
                >
                  {(["program", ...metrics] as const).map((key) => (
                    <option key={key} value={key}>
                      {t[key]}
                    </option>
                  ))}
                </NativeSelect>
              </label>
              <label htmlFor={modeId}>
                <span>{t.mode}</span>
                <NativeSelect
                  id={modeId}
                  value={mode}
                  onChange={(e) => setMode(e.currentTarget.value)}
                >
                  <option value="programs">{t.programs}</option>
                  <option value="groups">{t.groups}</option>
                </NativeSelect>
              </label>
            </div>
          ) : (
            <SectionLead>{t.empty}</SectionLead>
          )}
          {groups.map((account) => {
            const name = accountName(account);
            let rows =
              search && !name.toLocaleLowerCase().includes(search)
                ? account.rows.filter((row) =>
                    programName(row).toLocaleLowerCase().includes(search),
                  )
                : [...account.rows];
            if (!rows.length) return null;
            rows.sort(
              (a, b) =>
                (rowSort === "program"
                  ? 0
                  : (metric(b, rowSort) ?? -1) - (metric(a, rowSort) ?? -1)) ||
                programName(a).localeCompare(programName(b)),
            );
            const work = new Map<string, Row[]>();
            for (const row of rows) {
              const key = row.work_key ?? row.work_kind;
              const members = work.get(key) ?? [];
              members.push(row);
              work.set(key, members);
            }
            rows = mode === "groups" ? [...work.values()].flat() : rows;
            const labels = new Map<string, number>();
            return (
              <section
                key={account.key}
                className="srv-census-group"
                data-testid="server-process-account"
              >
                <h3>
                  {name}
                  {account.work_count !== null ? (
                    <small>
                      {t.work}: {formatNumber(account.work_count)}
                    </small>
                  ) : null}
                </h3>
                <table aria-label={name}>
                  <thead>
                    <tr>
                      <th scope="col">{t.program}</th>
                      {metrics.map((key) => (
                        <th key={key} scope="col">
                          {t[key]}
                          {key !== "cpu" ? (
                            <small>
                              {key === "memory"
                                ? units.ownWork.memoryUnit
                                : units.ownWork.diskUnit}
                            </small>
                          ) : null}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => {
                      const kind =
                        row.work_kind === "unknown"
                          ? t.missing
                          : t[row.work_kind];
                      if (row.work_key && !labels.has(row.work_key))
                        labels.set(row.work_key, labels.size + 1);
                      return (
                        <tr key={row.key}>
                          <th scope="row">
                            {programName(row)}
                            {mode === "groups" ? (
                              <small>
                                {kind}
                                {row.work_key
                                  ? ` ${formatNumber(labels.get(row.work_key) ?? 0)}`
                                  : ""}
                              </small>
                            ) : null}
                          </th>
                          {metrics.map((key) => (
                            <td key={key}>{number(metric(row, key), key)}</td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                  {search === "" &&
                  (account.pss_bytes !== null ||
                    account.cpu_bp !== null ||
                    account.disk_bytes_per_second !== null) ? (
                    <tfoot>
                      <tr>
                        <th scope="row">{t.total}</th>
                        <td>{number(account.pss_bytes, "memory")}</td>
                        <td>{number(account.cpu_bp, "cpu")}</td>
                        <td>{number(account.disk_bytes_per_second, "disk")}</td>
                      </tr>
                    </tfoot>
                  ) : null}
                </table>
              </section>
            );
          })}
          {groups.length > 0 &&
          search &&
          !groups.some(
            (a) =>
              accountName(a).toLocaleLowerCase().includes(search) ||
              a.rows.some((r) =>
                programName(r).toLocaleLowerCase().includes(search),
              ),
          ) ? (
            <SectionLead>{t.noMatch}</SectionLead>
          ) : null}
          {groups.length > 0 ? <SectionLead>{t.note}</SectionLead> : null}
        </>
      ) : null}
    </ServerSection>
  );
}
