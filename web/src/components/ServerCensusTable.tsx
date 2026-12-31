import { Fragment, useEffect, useRef, useState } from "react";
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
type Summary = Reading & { name: string; count: number | null };
type Slot = { id: string; service: boolean };
const MB = 1_000_000;
const GB = 1_000 * MB;
const reorderGap = { count: 1, memory: 100 * MB, cpu: 1000, disk: MB / 10 };
const missing: Reading = {
  memory: null,
  cpu: null,
  disk: null,
  approximate: false,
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
const columns = ["account", "count", "memory", "cpu", "disk"] as const;
const byName = (a: string, b: string) =>
  a.localeCompare(b, undefined, { numeric: true, ignorePunctuation: true });

// Missing readings are not evidence of a change in rank. Compare within each
// group, including across near-ties or missing readings between two accounts.
function needsReorder(
  slots: Slot[],
  visible: Map<string, Summary>,
  key: Sort,
  dir: number,
) {
  if (slots.length !== visible.size || slots.some(({ id }) => !visible.has(id)))
    return true;
  for (const service of [false, true]) {
    let previous: string | undefined;
    let extreme = -Infinity;
    for (const slot of slots) {
      if (slot.service !== service) continue;
      const row = visible.get(slot.id);
      if (!row) continue;
      if (key === "account") {
        if (previous !== undefined && dir * byName(previous, row.name) > 0)
          return true;
        previous = row.name;
      } else {
        const n = row[key];
        if (n === null) continue;
        const rank = dir * n;
        if (extreme - rank >= reorderGap[key]) return true;
        extreme = Math.max(extreme, rank);
      }
    }
  }
  return false;
}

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
  const [expanded, setExpanded] = useState(new Map<string, string[]>());
  const [query, setQuery] = useState("");
  const q = query.trim().toLocaleLowerCase();
  const [placement, setPlacement] = useState<{
    sort: typeof sort;
    query: string;
    slots: Slot[];
  }>();
  const region = useRef<HTMLElement>(null);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [touched, setTouched] = useState(false);
  useEffect(() => {
    if (!touched) return;
    function outside(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !region.current?.contains(event.target)
      )
        setTouched(false);
    }
    document.addEventListener("pointerdown", outside, true);
    return () => document.removeEventListener("pointerdown", outside, true);
  }, [touched]);
  const locked = hovered || focused || touched || expanded.size > 0;

  const [aliases, setAliases] = useState(new Map<string, number>());
  const anonymous = accounts.filter(
    (a) => a.label === null && (a.kind === "unbound" || a.kind === "account"),
  );
  let ordinals = aliases;
  if (
    anonymous.length !== aliases.size ||
    anonymous.some((a) => !aliases.has(a.key))
  ) {
    ordinals = new Map(
      anonymous.flatMap((a) => {
        const ordinal = aliases.get(a.key);
        return ordinal === undefined ? [] : [[a.key, ordinal] as const];
      }),
    );
    const used = new Set(ordinals.values());
    let next = 1;
    for (const a of anonymous) {
      if (!ordinals.has(a.key)) {
        while (used.has(next)) next++;
        ordinals.set(a.key, next++);
      }
    }
    setAliases(ordinals);
  }
  const nameOf = (program: string) =>
    program === "unknown"
      ? t.unknown
      : program === "shell-tools"
        ? t.shellTools
        : program;
  const all = accounts.map((a) => {
    const base =
      a.label ??
      (a.kind === "service"
        ? t.servicePrograms
        : a.kind === "unbound"
          ? t.unbound
          : a.kind === "account"
            ? t.unnamed
            : t.other);
    const ordinal = ordinals.get(a.key);
    const name =
      ordinal === undefined ? base : `${base} ${formatNumber(ordinal)}`;
    const grouped = new Map<string, Row[]>();
    for (const row of a.rows) {
      const members = grouped.get(row.program) ?? [];
      members.push(row);
      grouped.set(row.program, members);
    }
    const programs = Array.from(grouped, ([key, rows]) => ({
      key,
      name: nameOf(key),
      count: rows.length,
      ...readings(rows),
    }));
    const reading = readings(a.rows);
    return {
      id: a.key,
      service: a.kind === "service",
      unbound: a.kind === "unbound",
      name,
      count: a.work_count,
      programs,
      ...reading,
      memory: a.pss_bytes ?? reading.memory,
      approximate: a.pss_bytes === null && (reading.approximate || partial),
      cpu: a.cpu_bp ?? (partial ? null : reading.cpu),
    };
  });
  const labels: Record<Sort, string> = {
    account: t.account,
    count: t.work,
    memory: ownWork.columns.memory,
    cpu: ownWork.threadsUnit,
    disk: ownWork.diskUnit,
  };
  const dir = sort.asc ? 1 : -1;
  function compare(a: Summary, b: Summary) {
    const key = sort.key;
    if (key === "account") return dir * byName(a.name, b.name);
    const x = a[key],
      y = b[key];
    return (
      (x === null ? (y === null ? 0 : 1) : y === null ? -1 : dir * (x - y)) ||
      byName(a.name, b.name)
    );
  }
  const visible = new Map(
    all.flatMap((a) => {
      const programs =
        !q ||
        a.name.toLocaleLowerCase().includes(q) ||
        (a.service && t.service.toLocaleLowerCase().includes(q))
          ? a.programs
          : a.programs.filter((program) =>
              program.name.toLocaleLowerCase().includes(q),
            );
      return programs.length ? [[a.id, { ...a, programs }] as const] : [];
    }),
  );
  const deliberate = placement?.sort !== sort || placement.query !== q;
  let slots = placement?.slots ?? [];
  // Retain slots, not old readings or names, when an account disappears. Do
  // not insert new rows while reading, and keep an open account's program slots.
  if (deliberate || (!locked && needsReorder(slots, visible, sort.key, dir))) {
    slots = [...visible.values()]
      .sort(compare)
      .map(({ id, service }) => ({ id, service }));
    setPlacement({ sort, query: q, slots });
    if (deliberate && expanded.size) {
      setExpanded(
        new Map(
          [...expanded.keys()].flatMap((id) => {
            const account = visible.get(id);
            return account
              ? [
                  [
                    id,
                    [...account.programs]
                      .sort(compare)
                      .map((program) => program.key),
                  ],
                ]
              : [];
          }),
        ),
      );
    }
  }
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
    if (key === "memory" && n > 0 && n < MB) return t.memoryUnderMB;
    const number =
      key === "memory"
        ? n >= GB
          ? t.memoryGB(workDecimal(n / GB))
          : t.memoryMB(formatNumber(n / MB, { maximumFractionDigits: 0 }))
        : workDecimal(n / (key === "cpu" ? 10000 : MB));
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
      <td className="srv-io-cell srv-census-figure">
        {value(reading, "disk")}
      </td>
    </>
  );
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions lint/a11y/noNoninteractiveElementInteractions: Observe reading without turning the region into a control.
    <section
      className="srv-work srv-census"
      data-testid="server-process-roster"
      ref={region}
      onPointerEnter={(event) => {
        if (event.pointerType !== "touch") setHovered(true);
      }}
      onPointerLeave={() => setHovered(false)}
      onPointerDown={(event) => {
        if (event.pointerType === "touch") setTouched(true);
      }}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget))
          setFocused(false);
      }}
    >
      {all.length === 0 && slots.length === 0 && !q ? (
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
                    label={labels[key]}
                    accessibleLabel={ownWork.sort(
                      key === "cpu"
                        ? ownWork.columns.threads
                        : key === "disk"
                          ? ownWork.columns.disk
                          : labels[key],
                    )}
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
            {[false, true].map((service) => {
              const group = slots.filter((slot) => slot.service === service);
              if (service && !group.length) return null;
              return (
                <tbody key={String(service)}>
                  {service ? (
                    <tr className="srv-census-services">
                      <th scope="rowgroup" colSpan={columns.length}>
                        {t.service}
                      </th>
                    </tr>
                  ) : null}
                  {group.map(({ id }) => {
                    const account = visible.get(id);
                    const programs = expanded.get(id);
                    const open = programs !== undefined;
                    return (
                      <Fragment key={id}>
                        <tr
                          className="srv-usage srv-census-account srv-clickable"
                          data-testid="server-process-account"
                        >
                          <th scope="row" className="srv-census-name">
                            <button
                              type="button"
                              className="srv-census-expand"
                              aria-expanded={open}
                              aria-disabled={
                                !account && !open ? true : undefined
                              }
                              onClick={() =>
                                setExpanded((old) => {
                                  const next = new Map(old);
                                  if (next.has(id)) next.delete(id);
                                  else if (account)
                                    next.set(
                                      id,
                                      [...account.programs]
                                        .sort(compare)
                                        .map((program) => program.key),
                                    );
                                  return next;
                                })
                              }
                            >
                              <Icon
                                name={open ? "down" : "forward"}
                                width={12}
                                height={12}
                              />
                              <span>{account ? account.name : dash}</span>
                            </button>
                          </th>
                          <td className="srv-census-count srv-census-figure">
                            {account?.count == null
                              ? dash
                              : formatNumber(account.count)}
                          </td>
                          {figures(account ?? missing)}
                        </tr>
                        {programs?.map((key) => {
                          const program = account?.programs.find(
                            (p) => p.key === key,
                          );
                          return (
                            <tr
                              className="srv-usage srv-census-program"
                              data-testid="server-process-program"
                              key={key}
                            >
                              <th scope="row" className="srv-census-name">
                                {program ? (
                                  <>
                                    {program.name} ·{" "}
                                    {formatNumber(program.count)}
                                  </>
                                ) : (
                                  dash
                                )}
                              </th>
                              <td className="srv-census-count" />
                              {figures(program ?? missing)}
                            </tr>
                          );
                        })}
                      </Fragment>
                    );
                  })}
                  {!service && slots.length === 0 ? (
                    <tr>
                      <td className="srv-empty" colSpan={columns.length}>
                        {t.noMatch}
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              );
            })}
          </ServerWorkTable>
          <div className="srv-work-legend">
            <p>{t.dashNote}</p>
            {all.some((a) => a.unbound) ? <p>{t.unboundNote}</p> : null}
            {approximate ? <p>{t.memoryNote}</p> : null}
            {all.some((a) => a.disk !== null) ? <p>{t.diskNote}</p> : null}
          </div>
        </>
      )}
      {partial ? (
        <div className="srv-work-notice" role="status">
          {t.partial}
        </div>
      ) : null}
    </section>
  );
}
