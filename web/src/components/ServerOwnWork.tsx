import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import type {
  AccountResourceGroup,
  AccountResources,
  AccountResourcesState,
} from "../app/accountResources";
import { formatDate, formatNumber, useText } from "../i18n";
import { serverResourcesText } from "../text/serverResources";
import { NativeSelect } from "./Primitives";
import "./ServerResources.css";

export type ConversationTitle = { title: string; href?: string };

type SortKey =
  | "conversation"
  | "program"
  | "pid"
  | "age"
  | "memory"
  | "cpu"
  | "disk";
type Grouping = "conversations" | "processes";

export type WorkRow = {
  key: string;
  pid: number;
  program: string;
  age: number;
  memory: number | null;
  cpu: number | null;
  disk: number | null;
  kind: AccountResourceGroup["kind"];
  agentId: string | null;
  runId: string | null;
  worker: boolean;
  title: string;
  href?: string;
  groupKey: string;
  stopTarget?: string;
};

type WorkGroup = {
  key: string;
  title: string;
  href?: string;
  rows: WorkRow[];
  memory: number | null;
  cpu: number | null;
  disk: number | null;
  sortMemory: number | null;
  sortCpu: number | null;
  sortDisk: number | null;
};

type RankEntry = {
  program: string;
  age: number;
  memory: number | null;
  cpu: number | null;
  disk: number | null;
};

const clock = (value: number | string) =>
  formatDate(new Date(value), {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

const oneDecimal = (value: number) =>
  formatNumber(value, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });

const sumNullable = (
  rows: readonly WorkRow[],
  pick: (row: WorkRow) => number | null,
): number | null => {
  let total = 0;
  for (const row of rows) {
    const value = pick(row);
    if (value === null) return null;
    total += value;
  }
  return total;
};

function Spark({
  values,
  peak,
  aria,
}: {
  values: readonly (number | null)[];
  peak: number;
  aria: string;
}) {
  const known = values.filter((v): v is number => v !== null);
  if (known.length < 2)
    return <span className="srv-spark-empty" aria-hidden="true" />;
  const count = values.length;
  const step = count > 1 ? 63 / (count - 1) : 0;
  const points: { x: string; y: string }[] = [];
  values.forEach((value, i) => {
    if (value === null) return;
    points.push({
      x: (i * step).toFixed(1),
      y: (21 - (value / Math.max(1, peak)) * 19).toFixed(1),
    });
  });
  if (points.length < 2)
    return <span className="srv-spark-empty" aria-hidden="true" />;
  const polyline = points.map((p) => `${p.x},${p.y}`).join(" ");
  return (
    <svg
      className="srv-spark"
      viewBox="0 0 63 22"
      preserveAspectRatio="none"
      role="img"
      aria-label={aria}
    >
      <polygon
        points={`0,22 ${polyline} 63,22`}
        fill="currentColor"
        opacity=".12"
      />
      <polyline
        points={polyline}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

const processKey = (process: { pid: number; program: string }) =>
  `${process.pid}:${process.program}`;

const rankOf = (data: AccountResources | undefined) => {
  const map: Record<string, RankEntry> = {};
  for (const group of data?.groups ?? [])
    for (const process of group.processes)
      map[processKey(process)] = {
        program: process.program,
        age: process.age_seconds,
        memory: process.memory_bytes,
        cpu: process.cpu_bp,
        disk: process.disk_bytes_per_second,
      };
  return map;
};

const rowsOf = (
  data: AccountResources,
  titles: Record<string, ConversationTitle>,
  txt: (typeof serverResourcesText)["fi"]["ownWork"],
): WorkRow[] => {
  const rows: WorkRow[] = [];
  data.groups.forEach((group, index) => {
    const known = group.agent_id ? titles[group.agent_id] : undefined;
    const title =
      group.agent_id !== null
        ? (known?.title ?? txt.conversationUnknown)
        : txt.noConversation;
    const groupKey =
      group.kind === "conversation"
        ? `c:${group.agent_id ?? `unknown-${index}`}`
        : group.kind === "worker" && group.agent_id
          ? `c:${group.agent_id}`
          : "none";
    const href = group.agent_id ? known?.href : undefined;
    for (const process of group.processes) {
      rows.push({
        key: `${process.pid}`,
        pid: process.pid,
        program: process.program,
        age: process.age_seconds,
        memory: process.memory_bytes,
        cpu: process.cpu_bp,
        disk: process.disk_bytes_per_second,
        stopTarget: process.stop_target,
        kind: group.kind,
        agentId: group.agent_id,
        runId: group.run_id,
        worker: group.kind === "worker",
        title,
        href,
        groupKey,
      });
    }
  });
  return rows;
};

const numeric = (a: number | null, b: number | null, asc: boolean): number => {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return asc ? a - b : b - a;
};

const compareRows = (
  a: WorkRow,
  b: WorkRow,
  key: SortKey,
  asc: boolean,
  metric: (row: WorkRow) => WorkRow,
): number => {
  const left = metric(a);
  const right = metric(b);
  if (key === "conversation" || key === "program") {
    const nameA = key === "conversation" ? left.title : left.program;
    const nameB = key === "conversation" ? right.title : right.program;
    const d = nameA.localeCompare(nameB);
    return asc ? d : -d;
  }
  if (key === "pid") return asc ? left.pid - right.pid : right.pid - left.pid;
  if (key === "age") return asc ? left.age - right.age : right.age - left.age;
  if (key === "memory") return numeric(left.memory, right.memory, asc);
  if (key === "cpu") return numeric(left.cpu, right.cpu, asc);
  return numeric(left.disk, right.disk, asc);
};

export function workAgeText(
  seconds: number,
  txt: (typeof serverResourcesText)["fi"]["ownWork"],
) {
  if (seconds < 60) return txt.seconds(formatNumber(seconds));
  if (seconds < 3600)
    return txt.minutes(formatNumber(Math.floor(seconds / 60)));
  return txt.hours(formatNumber(Math.floor(seconds / 3600)));
}

export function ServerOwnWork({
  state,
  titles,
  onRetry,
  onOpen,
}: {
  state: AccountResourcesState;
  titles: Record<string, ConversationTitle>;
  onRetry: () => void;
  onOpen?: (row: WorkRow, opener: HTMLButtonElement) => void;
}) {
  const fullTxt = useText(serverResourcesText);
  const txt = fullTxt.ownWork;
  const data = state.data;
  const [grouping, setGrouping] = useState<Grouping>("processes");
  const [sort, setSort] = useState<SortKey>("memory");
  const [asc, setAsc] = useState(false);
  const [filter, setFilter] = useState("");
  const [rank, setRank] = useState<Record<string, RankEntry> | undefined>(
    undefined,
  );
  const [history, setHistory] = useState<Record<string, (number | null)[]>>({});
  const lastSample = useRef<string | undefined>(undefined);
  const lastAges = useRef<Record<string, number>>({});

  // A process that appears later keeps the measurements it was first seen
  // with for ordering; disappearance or an age reset starts a new lifetime.
  useEffect(() => {
    if (!data) return;
    const processes = data.groups.flatMap((group) => group.processes);
    setRank((previous) => {
      const next: Record<string, RankEntry> = {};
      let changed = previous === undefined;
      for (const process of processes) {
        const key = processKey(process);
        const prior = previous?.[key];
        const reused = prior !== undefined && process.age_seconds < prior.age;
        if (prior && !reused) next[key] = prior;
        else {
          next[key] = {
            program: process.program,
            age: process.age_seconds,
            memory: process.memory_bytes,
            cpu: process.cpu_bp,
            disk: process.disk_bytes_per_second,
          };
          changed = true;
        }
      }
      if (previous) {
        for (const key of Object.keys(previous))
          if (!(key in next)) {
            changed = true;
            break;
          }
      }
      return changed ? next : previous;
    });
  }, [data]);

  useEffect(() => {
    if (!data || data.sampled_at === lastSample.current) return;
    lastSample.current = data.sampled_at;
    const processes = data.groups.flatMap((group) => group.processes);
    const ages: Record<string, number> = {};
    for (const process of processes)
      ages[processKey(process)] = process.age_seconds;
    const priorAges = lastAges.current;
    lastAges.current = ages;
    setHistory((old) => {
      const next: Record<string, (number | null)[]> = {};
      for (const process of processes) {
        const key = processKey(process);
        const priorAge = priorAges[key];
        const reused = priorAge !== undefined && process.age_seconds < priorAge;
        const prior = reused ? [] : (old[key] ?? []);
        next[key] = [...prior.slice(-21), process.cpu_bp];
      }
      return next;
    });
  }, [data]);

  const allRows = useMemo(
    () => (data ? rowsOf(data, titles, txt) : []),
    [data, titles, txt],
  );
  const metric = (row: WorkRow): WorkRow => {
    const prior = rank?.[processKey(row)];
    if (!prior) return row;
    return {
      ...row,
      program: prior.program,
      age: prior.age,
      memory: prior.memory,
      cpu: prior.cpu,
      disk: prior.disk,
    };
  };
  const captureRank = () => {
    if (data) setRank(rankOf(data));
  };
  const sortNow = (key: SortKey) => {
    if (key === sort) setAsc((value) => !value);
    else {
      setSort(key);
      setAsc(key === "program" || key === "conversation");
    }
    captureRank();
  };
  const changeGrouping = (next: Grouping) => {
    setGrouping(next);
    captureRank();
  };

  const query = filter.trim().toLowerCase();
  const programText = (program: string) =>
    program === "unknown" ? txt.programUnknown : program;
  const matches = (row: WorkRow) =>
    !query ||
    [
      programText(row.program),
      String(row.pid),
      row.title,
      row.worker ? txt.worker : "",
    ]
      .join(" ")
      .toLowerCase()
      .includes(query);
  const visible = allRows.filter(matches);

  const groups: WorkGroup[] = (() => {
    if (!visible.length) return [];
    const map = new Map<string, WorkRow[]>();
    for (const row of visible) {
      const key = grouping === "conversations" ? row.groupKey : "all";
      const bucket = map.get(key);
      if (bucket) bucket.push(row);
      else map.set(key, [row]);
    }
    const built = [...map.entries()].map(([key, rows]) => {
      const first = rows[0];
      const sortedRows = [...rows].sort((a, b) => {
        const d = compareRows(a, b, sort, asc, metric);
        return d || a.pid - b.pid;
      });
      return {
        key,
        title: grouping === "conversations" ? first.title : "",
        href: grouping === "conversations" ? first.href : undefined,
        rows: sortedRows,
        memory: sumNullable(rows, (r) => r.memory),
        cpu: sumNullable(rows, (r) => r.cpu),
        disk: sumNullable(rows, (r) => r.disk),
        sortMemory: sumNullable(rows, (r) => metric(r).memory),
        sortCpu: sumNullable(rows, (r) => metric(r).cpu),
        sortDisk: sumNullable(rows, (r) => metric(r).disk),
      };
    });
    if (grouping === "conversations") {
      built.sort((a, b) => {
        const left = { ...a.rows[0], title: a.title };
        const right = { ...b.rows[0], title: b.title };
        let d = 0;
        if (sort === "memory") d = numeric(a.sortMemory, b.sortMemory, asc);
        else if (sort === "cpu") d = numeric(a.sortCpu, b.sortCpu, asc);
        else if (sort === "disk") d = numeric(a.sortDisk, b.sortDisk, asc);
        else d = compareRows(left, right, sort, asc, (row) => row);
        return d || a.key.localeCompare(b.key);
      });
    }
    return built;
  })();

  const flatRows = [...visible].sort((a, b) => {
    const d = compareRows(a, b, sort, asc, metric);
    return d || a.pid - b.pid;
  });

  const sparkFor = (row: WorkRow) => {
    const values =
      history[`${row.pid}:${row.program}`] ??
      (row.cpu === null ? [] : [row.cpu]);
    const known = values.filter((v): v is number => v !== null);
    const aria = known.length
      ? txt.sparkAria(
          formatNumber(Math.round(Math.min(...known) / 100)),
          formatNumber(Math.round(Math.max(...known) / 100)),
        )
      : txt.sparkNoReading;
    return { values, aria };
  };
  const groupSparkValues = (rows: WorkRow[]) => {
    const series = rows.map(
      (row) => history[`${row.pid}:${row.program}`] ?? [row.cpu],
    );
    const length = Math.max(0, ...series.map((s) => s.length));
    const values: (number | null)[] = [];
    for (let i = 0; i < length; i++) {
      let sum = 0;
      let any = false;
      for (const s of series) {
        const at = i - (length - s.length);
        const value = at >= 0 ? s[at] : null;
        if (value !== null && value !== undefined) {
          sum += value;
          any = true;
        }
      }
      values.push(any ? sum : null);
    }
    return values;
  };
  const sparkForGroup = (rows: WorkRow[]) => {
    const values = groupSparkValues(rows);
    const known = values.filter((v): v is number => v !== null);
    const aria = known.length
      ? txt.sparkAria(
          formatNumber(Math.round(Math.min(...known) / 100)),
          formatNumber(Math.round(Math.max(...known) / 100)),
        )
      : txt.sparkNoReading;
    return { values, aria };
  };
  const peakValues: number[] = [];
  for (const row of allRows) {
    const values =
      history[`${row.pid}:${row.program}`] ??
      (row.cpu === null ? [] : [row.cpu]);
    for (const value of values) if (value !== null) peakValues.push(value);
  }
  for (const group of groups)
    for (const value of groupSparkValues(group.rows))
      if (value !== null) peakValues.push(value);
  const sparkPeak = Math.max(1, ...peakValues);

  const ageText = (seconds: number) => workAgeText(seconds, txt);
  const unknownFigure = (
    <>
      <span aria-hidden="true">–</span>
      <span className="ah-visually-hidden">{txt.unknown}</span>
    </>
  );
  const figure = (value: number | null, format: (n: number) => string) =>
    value === null ? unknownFigure : format(value);
  const memText = (value: number | null) =>
    figure(value, (n) => oneDecimal(n / 1024 ** 3));
  const cpuText = (value: number | null) =>
    figure(value, (n) => oneDecimal(n / 10000));
  const diskText = (value: number | null) =>
    figure(value, (n) => oneDecimal(n / 1_000_000));

  const header = (
    key: SortKey,
    label: string,
    className: string,
    ariaLabel = label,
  ) => (
    <th
      scope="col"
      aria-sort={sort === key ? (asc ? "ascending" : "descending") : "none"}
      className={`srv-head ${className}${["srv-topic", "srv-program", "srv-pid", "srv-elapsed"].includes(className) ? " wide" : ""}`}
    >
      <button
        type="button"
        className={className}
        aria-label={txt.sort(ariaLabel)}
        aria-pressed={sort === key}
        onClick={() => sortNow(key)}
      >
        {label}
      </button>
    </th>
  );

  const cells = (row: WorkRow, depth: number) => {
    const spark = sparkFor(row);
    const name = txt.process.identity(
      programText(row.program),
      String(row.pid),
    );
    return (
      <>
        <td className="srv-cell srv-topic wide">
          {onOpen ? (
            <button
              type="button"
              className="srv-row-open"
              aria-label={txt.process.open(name)}
              data-testid="own-work-open-process"
              onClick={(event) => onOpen(row, event.currentTarget)}
            />
          ) : null}
          {depth === 0 ? (
            <span className="srv-conversation">
              {row.title}
              {row.worker ? (
                <span className="srv-worker-mark"> · {txt.worker}</span>
              ) : null}
            </span>
          ) : (
            <span
              className="srv-conversation srv-child-indent"
              aria-hidden="true"
            >
              ↳
            </span>
          )}
          <span className="srv-identity" aria-hidden="true">
            <span className="srv-identity-chev">›</span>
            <span className="srv-identity-text">
              <strong>{name}</strong>
              <span>
                {ageText(row.age)}
                {row.worker ? ` · ${txt.worker}` : ""}
              </span>
            </span>
          </span>
        </td>
        <td className="srv-cell srv-program wide">
          {programText(row.program)}
        </td>
        <td className="srv-cell srv-pid wide">{row.pid}</td>
        <td className="srv-cell srv-elapsed wide">{ageText(row.age)}</td>
        <td className="srv-cell srv-spark-cell">
          <Spark values={spark.values} peak={sparkPeak} aria={spark.aria} />
        </td>
        <td
          className="srv-cell srv-memory-cell"
          data-unknown={row.memory === null ? "" : undefined}
        >
          {memText(row.memory)}
        </td>
        <td
          className="srv-cell srv-cpu-cell"
          data-unknown={row.cpu === null ? "" : undefined}
        >
          {cpuText(row.cpu)}
        </td>
        <td
          className="srv-cell srv-io-cell"
          data-unknown={row.disk === null ? "" : undefined}
        >
          {diskText(row.disk)}
        </td>
      </>
    );
  };

  const workRow = (row: WorkRow, depth: number) => (
    <tr
      key={row.key}
      className={`srv-usage srv-process${onOpen ? " srv-clickable" : ""}`}
      data-testid={`own-work-row-${row.pid}`}
      data-depth={depth}
      data-kind={row.kind}
    >
      {cells(row, depth)}
    </tr>
  );

  const groupRow = (group: WorkGroup) => {
    const lead = group.rows[0];
    const spark = sparkForGroup(group.rows);
    return (
      <Fragment key={group.key}>
        <tr
          className="srv-usage srv-job"
          data-testid={`own-work-group-${group.key}`}
          data-href={group.href}
        >
          <td className="srv-cell srv-topic wide">
            <span className="srv-conversation">
              {group.href ? (
                <Link
                  to={group.href}
                  className="srv-row-link"
                  aria-label={txt.openConversation(group.title)}
                >
                  {group.title}
                </Link>
              ) : (
                <strong>{group.title}</strong>
              )}
            </span>
          </td>
          <td className="srv-cell srv-program wide">
            {programText(lead?.program ?? "")}
          </td>
          <td className="srv-cell srv-pid wide" />
          <td className="srv-cell srv-elapsed wide" />
          <td className="srv-cell srv-spark-cell">
            <Spark values={spark.values} peak={sparkPeak} aria={spark.aria} />
          </td>
          <td className="srv-cell srv-memory-cell">{memText(group.memory)}</td>
          <td className="srv-cell srv-cpu-cell">{cpuText(group.cpu)}</td>
          <td className="srv-cell srv-io-cell">{diskText(group.disk)}</td>
        </tr>
        {group.rows.map((row) => workRow(row, 1))}
      </Fragment>
    );
  };

  const remainder = data?.remainder_bytes;

  const notices: string[] = [];
  if (state.outcome === "unavailable") notices.push(txt.unavailable);
  else if (state.outcome === "unreadable") notices.push(txt.unreadable);
  if (data?.coverage === "partial") notices.push(txt.partial);
  else if (data?.truncated) notices.push(txt.truncated);

  return (
    <section
      className="srv-work"
      data-testid="own-work"
      data-state={state.outcome}
      data-grouping={grouping}
      data-coverage={data?.coverage}
      data-truncated={data?.truncated ? "" : undefined}
      aria-label={txt.pageLabel}
    >
      <div className="srv-work-controls">
        <NativeSelect
          aria-label={txt.grouping}
          data-testid="own-work-grouping"
          value={grouping}
          onChange={(event) => changeGrouping(event.target.value as Grouping)}
        >
          <option value="conversations">{txt.groupConversations}</option>
          <option value="processes">{txt.groupProcesses}</option>
        </NativeSelect>
        <input
          type="search"
          data-testid="own-work-search"
          placeholder={txt.searchPlaceholder}
          aria-label={txt.searchLabel}
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
        />
      </div>
      {notices.length > 0 ? (
        <div
          className="srv-work-notice"
          role="status"
          data-testid="own-work-notice"
        >
          {notices.map((notice) => (
            <span key={notice}>{notice}</span>
          ))}
          {data &&
          (state.outcome !== "ok" ||
            data.coverage !== "complete" ||
            data.truncated) ? (
            <span>{txt.lastKnown(clock(data.sampled_at))}</span>
          ) : null}
          {state.outcome !== "ok" ? (
            <button
              type="button"
              className="srv-retry"
              data-testid="own-work-retry"
              onClick={onRetry}
            >
              {fullTxt.retry}
            </button>
          ) : null}
        </div>
      ) : null}
      {data ? (
        <div className="srv-roster-wrap">
          <table
            className="srv-roster"
            aria-label={txt.pageLabel}
            data-testid="own-work-table"
          >
            <thead>
              <tr className="srv-usage srv-heads">
                {header(
                  "conversation",
                  txt.columns.conversation,
                  "srv-topic",
                  txt.columns.conversation,
                )}
                {header(
                  "program",
                  txt.columns.program,
                  "srv-program",
                  txt.columns.program,
                )}
                {header("pid", txt.columns.pid, "srv-pid", txt.columns.pid)}
                {header("age", txt.columns.age, "srv-elapsed", txt.columns.age)}
                <th scope="col" className="srv-head srv-spark-cell">
                  {txt.columns.processor}
                </th>
                {header(
                  "memory",
                  txt.memoryUnit,
                  "srv-memory-cell",
                  txt.columns.memory,
                )}
                {header(
                  "cpu",
                  txt.threadsUnit,
                  "srv-cpu-cell",
                  txt.columns.threads,
                )}
                {header("disk", txt.diskUnit, "srv-io-cell", txt.columns.disk)}
              </tr>
            </thead>
            <tbody>
              {grouping === "conversations"
                ? groups.map((group) => groupRow(group))
                : flatRows.map((row) => workRow(row, 0))}
              {!visible.length && query ? (
                <tr>
                  <td className="srv-empty" colSpan={8}>
                    {txt.noMatches}
                  </td>
                </tr>
              ) : null}
              <tr
                className="srv-usage srv-rest"
                data-testid="own-work-other-use"
              >
                <td className="srv-cell srv-topic wide">
                  <span className="srv-conversation">
                    <strong>{txt.otherUse}</strong>
                  </span>
                </td>
                <td className="srv-cell srv-program wide" />
                <td className="srv-cell srv-pid wide" />
                <td className="srv-cell srv-elapsed wide" />
                <td className="srv-cell srv-spark-cell" />
                <td
                  className="srv-cell srv-memory-cell"
                  data-testid="own-work-remainder"
                  data-unknown={
                    remainder === null || remainder === undefined
                      ? ""
                      : undefined
                  }
                >
                  {remainder === null || remainder === undefined
                    ? unknownFigure
                    : oneDecimal(remainder / 1024 ** 3)}
                </td>
                <td className="srv-cell srv-cpu-cell" />
                <td className="srv-cell srv-io-cell" />
              </tr>
            </tbody>
          </table>
        </div>
      ) : null}
      {data ? (
        <div className="srv-work-legend">
          <span>{txt.otherUseNote}</span>
        </div>
      ) : null}
    </section>
  );
}
