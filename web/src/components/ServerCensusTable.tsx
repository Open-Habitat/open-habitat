import { Fragment, useState } from "react";
import type { CensusAccount } from "../app/ServerProcesses";
import { formatNumber, useText } from "../i18n";
import { serverProcessesText } from "../text/serverProcesses";
import { serverResourcesText } from "../text/serverResources";
import { Icon } from "./Icon";
import {
  ServerWorkTable,
  WorkTableHeading,
  workDecimal,
} from "./ServerWorkTable";
import "./ServerCensusTable.css";

type Metric = "memory" | "cpu" | "disk";
type Sort = "account" | "count" | Metric;
type Row = CensusAccount["rows"][number];
type Reading = {
  memory: number | null;
  cpu: number | null;
  disk: number | null;
  approximate: boolean;
};

function sum(rows: Row[], pick: (row: Row) => number | null) {
  let value = 0;
  for (const row of rows) {
    const n = pick(row);
    if (n === null) return null;
    value += n;
    if (!Number.isSafeInteger(value)) return null;
  }
  return value;
}

function readings(rows: Row[]): Reading {
  return {
    memory: sum(rows, (row) => row.pss_bytes ?? row.rss_bytes),
    approximate: rows.some(
      (row) => row.pss_bytes === null && row.rss_bytes !== null,
    ),
    cpu: sum(rows, (row) => row.cpu_bp),
    // These kernel counters can include waited-for children. The largest
    // observed process is a reading; their sum is not a disjoint total.
    disk: rows.reduce<number | null>(
      (max, row) =>
        row.disk_bytes_per_second === null
          ? max
          : Math.max(max ?? 0, row.disk_bytes_per_second),
      null,
    ),
  };
}

const classes = {
  account: "srv-census-name",
  count: "srv-census-count",
  memory: "srv-memory-cell",
  cpu: "srv-cpu-cell",
  disk: "srv-io-cell",
};

export function ServerCensusTable({
  accounts,
  partial,
}: {
  accounts: CensusAccount[];
  partial: boolean;
}) {
  const t = useText(serverProcessesText);
  const { ownWork } = useText(serverResourcesText);
  const [sort, setSort] = useState<{ key: Sort; asc: boolean }>({
    key: "memory",
    asc: false,
  });
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState("");
  const q = query.trim().toLocaleLowerCase();
  const aliases = new Map<string, number>();
  const nameOf = (program: string) =>
    program === "unknown"
      ? t.unknown
      : program === "shell-tools"
        ? t.shellTools
        : program;
  const byName = (a: string, b: string) =>
    a.localeCompare(b, undefined, { numeric: true });
  const all = accounts.map((a) => {
    const generated =
      a.label === null && (a.kind === "unbound" || a.kind === "account");
    const base =
      a.label ??
      (a.kind === "service"
        ? t.service
        : a.kind === "unbound"
          ? t.unbound
          : a.kind === "account"
            ? t.unnamed
            : t.other);
    const display = `${a.kind}:${base}`;
    const ordinal = (aliases.get(display) ?? 0) + 1;
    aliases.set(display, ordinal);
    const name = generated ? `${base} ${formatNumber(ordinal)}` : base;
    const grouped = new Map<string, Row[]>();
    for (const row of a.rows) {
      const members = grouped.get(row.program) ?? [];
      members.push(row);
      grouped.set(row.program, members);
    }
    const accountReading = readings(a.rows);
    const programs = Array.from(grouped, ([key, rows]) => ({
      key,
      name: nameOf(key),
      count: rows.length,
      ...readings(rows),
    }));
    return {
      // A render key, not an identity: wire row keys only live for one
      // snapshot. Keep named display rows open across fresh readings.
      id: `${display}:${ordinal}`,
      name,
      count: a.work_count,
      programs,
      ...accountReading,
      memory: a.pss_bytes ?? accountReading.memory,
      approximate:
        a.pss_bytes === null && (accountReading.approximate || partial),
      cpu: a.cpu_bp ?? (partial ? null : accountReading.cpu),
      disk: accountReading.disk,
    };
  });
  const showDisk = all.some((a) => a.disk !== null);
  const columns: Sort[] = showDisk
    ? ["account", "count", "memory", "cpu", "disk"]
    : ["account", "count", "memory", "cpu"];
  const unit: Record<Sort, string> = {
    account: t.account,
    count: t.work,
    memory: ownWork.memoryUnit,
    cpu: ownWork.threadsUnit,
    disk: ownWork.diskUnit,
  };
  const accessible: Record<Sort, string> = {
    account: t.account,
    count: t.work,
    memory: ownWork.columns.memory,
    cpu: ownWork.columns.threads,
    disk: ownWork.columns.disk,
  };
  const compare = (
    a: Reading & { name: string; count: number | null },
    b: Reading & { name: string; count: number | null },
  ) => {
    const dir = sort.asc ? 1 : -1;
    if (sort.key === "account") return dir * byName(a.name, b.name);
    const x = a[sort.key],
      y = b[sort.key];
    return (
      (x === null ? (y === null ? 0 : 1) : y === null ? -1 : dir * (x - y)) ||
      byName(a.name, b.name)
    );
  };
  const visible = all
    .map((a) => ({
      ...a,
      programs:
        !q || a.name.toLocaleLowerCase().includes(q)
          ? a.programs
          : a.programs.filter((program) =>
              program.name.toLocaleLowerCase().includes(q),
            ),
    }))
    .filter((a) => a.programs.length > 0)
    .sort(compare);
  const approximate = all.some(
    (a) =>
      (a.memory !== null && a.approximate) ||
      a.programs.some((p) => p.memory !== null && p.approximate),
  );
  const dash = (
    <>
      <span aria-hidden="true">–</span>
      <span className="ah-visually-hidden">{t.missing}</span>
    </>
  );
  const value = (reading: Reading, key: Metric) => {
    const n = reading[key];
    if (n === null) return dash;
    const number = workDecimal(
      n / (key === "memory" ? 1024 ** 3 : key === "cpu" ? 10000 : 1_000_000),
    );
    return key === "memory" && reading.approximate ? (
      <>
        <span aria-hidden="true">≈</span>
        <span className="ah-visually-hidden">{t.estimate}</span>
        {number}
      </>
    ) : (
      number
    );
  };
  const figures = (reading: Reading) => (
    <>
      <td className="srv-memory-cell srv-census-figure">
        {value(reading, "memory")}
      </td>
      <td className="srv-cpu-cell srv-census-figure">
        {value(reading, "cpu")}
      </td>
      {showDisk ? (
        <td className="srv-io-cell srv-census-figure">
          {value(reading, "disk")}
        </td>
      ) : null}
    </>
  );
  return (
    <section
      className="srv-work srv-census"
      data-testid="server-process-roster"
      data-disk={showDisk ? "" : undefined}
    >
      {partial ? (
        <div className="srv-work-notice" role="status">
          {t.partial}
        </div>
      ) : null}
      {all.length === 0 ? (
        <p className="srv-empty">{t.empty}</p>
      ) : (
        <>
          <div className="srv-work-controls" data-testid="server-process-tools">
            <input
              type="search"
              value={query}
              aria-label={t.search}
              placeholder={t.search}
              onChange={(event) => setQuery(event.currentTarget.value)}
            />
          </div>
          <ServerWorkTable label={t.title} testId="server-process-table">
            <thead>
              <tr className="srv-usage srv-heads">
                {columns.map((key) => (
                  <WorkTableHeading
                    key={key}
                    label={unit[key]}
                    accessibleLabel={ownWork.sort(accessible[key])}
                    className={classes[key]}
                    direction={
                      sort.key === key
                        ? sort.asc
                          ? "ascending"
                          : "descending"
                        : "none"
                    }
                    onSort={() =>
                      setSort({
                        key,
                        asc: sort.key === key ? !sort.asc : key === "account",
                      })
                    }
                  />
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((a) => {
                const open = expanded.has(a.id);
                return (
                  <Fragment key={a.id}>
                    <tr
                      className="srv-usage srv-census-account srv-clickable"
                      data-testid="server-process-account"
                    >
                      <th scope="row" className="srv-census-name">
                        <button
                          type="button"
                          className="srv-census-expand"
                          aria-expanded={open}
                          onClick={() =>
                            setExpanded((old) => {
                              const next = new Set(old);
                              if (next.has(a.id)) next.delete(a.id);
                              else next.add(a.id);
                              return next;
                            })
                          }
                        >
                          <Icon
                            name={open ? "down" : "forward"}
                            width={12}
                            height={12}
                          />
                          <span>{a.name}</span>
                        </button>
                      </th>
                      <td className="srv-census-count srv-census-figure">
                        {a.count === null ? dash : formatNumber(a.count)}
                      </td>
                      {figures(a)}
                    </tr>
                    {open
                      ? a.programs.sort(compare).map((program) => (
                          <tr
                            className="srv-usage srv-census-program"
                            data-testid="server-process-program"
                            key={program.key}
                          >
                            <th scope="row" className="srv-census-name">
                              {program.name} · {formatNumber(program.count)}
                            </th>
                            <td className="srv-census-count" />
                            {figures(program)}
                          </tr>
                        ))
                      : null}
                  </Fragment>
                );
              })}
              {visible.length === 0 ? (
                <tr>
                  <td className="srv-empty" colSpan={columns.length}>
                    {t.noMatch}
                  </td>
                </tr>
              ) : null}
            </tbody>
          </ServerWorkTable>
          {approximate || showDisk ? (
            <div className="srv-work-legend">
              {approximate ? t.memoryNote : null}
              {approximate && showDisk ? " " : null}
              {showDisk ? t.diskNote : null}
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}
