import { useMemo, useState } from "react";
import type {
  ServerHistoryDayBucket,
  ServerHistoryGap,
  ServerHistoryHourBucket,
  ServerHistoryRange,
  ServerHistoryReply,
  ServerHistoryState,
} from "../app/serverHistory";
import {
  isWarningReason,
  readingReasons,
  type ServerContactEvent,
  type ServerReason,
  type ServerResourcesState,
} from "../app/serverResources";
import { formatDate, formatNumber, useText } from "../i18n";
import { factSeparator, fullStop, sentences } from "../i18n/facts";
import { serverHistoryText } from "../text/serverHistory";
import { Callout } from "./Callout";
import { ControlButton, Segmented } from "./ControlElements";
import { SectionCard, ServerSection } from "./ServerSection";
import "./ServerHistory.css";

type Slot = {
  at: number;
  measured: boolean;
  memoryAvailable: number | null;
  memoryTotal: number | null;
  cpu: number | null;
  diskFree: number | null;
  diskCapacity: number | null;
  memoryPressure: number | null;
  cpuPressure: number | null;
};

type WarningSpan = {
  reasons: ServerReason[];
  startMs: number;
  endMs: number | null;
};

type BucketInterval = { atMs: number; endMs: number; slot: number };

type Metric = {
  key: "memory" | "cpu" | "disk" | "memoryPressure";
  label: string;
  value: string;
  values: (number | null)[];
  scaleMax: number;
  threshold?: number;
};

type HistoryEvent = {
  key: string;
  testId: string;
  timeMs: number;
  cursorMs: number;
  text: string;
  target:
    | { kind: "warning"; index: number }
    | { kind: "gap"; index: number }
    | { kind: "reading"; atMs: number; endMs: number };
};

const parseMs = (value: string) => {
  const at = Date.parse(value);
  return Number.isFinite(at) ? at : 0;
};

const clamp = (value: number, low: number, high: number) =>
  Math.min(high, Math.max(low, value));

const oneDecimal = (value: number, digits = 1) =>
  formatNumber(Number(value.toFixed(digits)));

function normalize(data: ServerHistoryReply) {
  const fromMs = parseMs(data.from);
  const toMs = parseMs(data.to);
  const resolutionMs = data.resolution_seconds * 1000;
  // Every bucket covers [at, at + resolution). The slider points sit on
  // from + i * resolution, inclusive of to, so a minute-aligned day bucket
  // lands on the point inside its own minute even when from is not aligned.
  const slotCount = Math.max(1, Math.round((toMs - fromMs) / resolutionMs) + 1);
  const isDay = data.range === "day";
  const slots: Slot[] = Array.from({ length: slotCount }, (_, i) => ({
    at: fromMs + i * resolutionMs,
    measured: false,
    memoryAvailable: null,
    memoryTotal: null,
    cpu: null,
    diskFree: null,
    diskCapacity: null,
    memoryPressure: null,
    cpuPressure: null,
  }));
  const intervals: BucketInterval[] = [];
  const buckets = [...data.buckets].sort(
    (a, b) => parseMs(a.at) - parseMs(b.at),
  );
  for (const bucket of buckets) {
    const at = parseMs(bucket.at);
    const end = at + resolutionMs;
    if (end <= fromMs || at > toMs) continue;
    const index = clamp(
      Math.ceil((at - fromMs) / resolutionMs),
      0,
      slotCount - 1,
    );
    const slotTime = fromMs + index * resolutionMs;
    if (slotTime < at || slotTime >= end) continue;
    intervals.push({ atMs: at, endMs: end, slot: index });
    const slot = slots[index];
    slot.at = at;
    slot.measured = true;
    if (isDay) {
      const day = bucket as ServerHistoryDayBucket;
      slot.memoryAvailable = day.memory?.last ?? null;
      slot.memoryTotal = day.memory_total_bytes;
      slot.cpu = day.cpu?.last ?? null;
      slot.diskFree = day.disk?.last ?? null;
      slot.diskCapacity = day.disk_capacity_bytes;
      slot.memoryPressure = day.memory_pressure?.last ?? null;
      slot.cpuPressure = day.cpu_pressure?.last ?? null;
    } else {
      const hour = bucket as ServerHistoryHourBucket;
      slot.memoryAvailable = hour.memory?.available_bytes ?? null;
      slot.memoryTotal = hour.memory?.total_bytes ?? null;
      slot.cpu = hour.cpu?.busy_bp ?? null;
      slot.diskFree = hour.disk?.free_bytes ?? null;
      slot.diskCapacity = hour.disk?.capacity_bytes ?? null;
      slot.memoryPressure = hour.memory_pressure?.some_avg10_bp ?? null;
      slot.cpuPressure = hour.cpu_pressure?.some_avg10_bp ?? null;
    }
  }
  let lastMeasuredIndex = slotCount - 1;
  for (let i = slotCount - 1; i >= 0; i--) {
    if (slots[i].measured) {
      lastMeasuredIndex = i;
      break;
    }
  }
  return {
    fromMs,
    toMs,
    resolutionMs,
    slotCount,
    slots,
    lastMeasuredIndex,
    intervals,
  };
}

function bucketSlotAt(
  intervals: readonly BucketInterval[],
  timeMs: number,
): number {
  let low = 0;
  let high = intervals.length - 1;
  let found = -1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    if (intervals[middle].atMs <= timeMs) {
      found = middle;
      low = middle + 1;
    } else high = middle - 1;
  }
  const interval = found >= 0 ? intervals[found] : undefined;
  return interval && timeMs < interval.endMs ? interval.slot : -1;
}

function warningSpans(data: ServerHistoryReply): WarningSpan[] {
  const fromMs = parseMs(data.from);
  const toMs = parseMs(data.to);
  const edges = [...data.warnings].sort(
    (a, b) => parseMs(a.at) - parseMs(b.at),
  );
  const spans: WarningSpan[] = [];
  let active: WarningSpan | undefined;
  const same = (a: readonly ServerReason[], b: readonly ServerReason[]) =>
    a.length === b.length && a.every((r, i) => r === b[i]);
  const close = (at: number | null) => {
    if (!active) return;
    spans.push({ ...active, endMs: at });
    active = undefined;
  };
  for (const edge of edges) {
    const at = clamp(parseMs(edge.at), fromMs, toMs);
    if (!edge.reasons.length) {
      if (active) close(at);
      continue;
    }
    // Keep an old CPU-only event as a fact, but don't split a memory/disk
    // span when the legacy CPU reason appeared or disappeared beside it.
    const warnings = edge.reasons.filter(isWarningReason);
    const reasons = warnings.length ? warnings : edge.reasons;
    if (active && same(active.reasons, reasons)) continue;
    if (active) close(at);
    active = {
      reasons: [...reasons],
      startMs: at,
      endMs: null,
    };
  }
  if (active) close(null);
  return spans;
}

function reasonText(
  reasons: readonly ServerReason[],
  txt: (typeof serverHistoryText)["fi"],
) {
  if (reasons.length === 1) return txt.warningReason[reasons[0]];
  return txt.warningReason.multiple;
}

function pastReasonText(
  reasons: readonly ServerReason[],
  txt: (typeof serverHistoryText)["fi"],
) {
  if (reasons.length === 1) return txt.warningPastReason[reasons[0]];
  return txt.warningPastReason.multiple;
}

function warningFiguresFor(
  reasons: readonly ServerReason[],
  slot: Slot | undefined,
  txt: (typeof serverHistoryText)["fi"],
) {
  if (!slot) return "";
  const gib = (bytes: number) => txt.gib(oneDecimal(bytes / 1024 ** 3));
  const parts: string[] = [];
  if (reasons.includes("memory_low") && slot.memoryAvailable !== null) {
    if (slot.memoryTotal && slot.memoryTotal > 0) {
      const percent = oneDecimal(
        (slot.memoryAvailable / slot.memoryTotal) * 100,
        0,
      );
      parts.push(
        txt.contact.warningFigures(gib(slot.memoryAvailable), percent),
      );
    } else {
      parts.push(txt.events.memoryFact(gib(slot.memoryAvailable)));
    }
  }
  if (
    reasons.includes("disk_low") &&
    slot.diskFree !== null &&
    slot.diskCapacity &&
    slot.diskCapacity > 0
  ) {
    parts.push(
      txt.events.warningDisk(gib(slot.diskFree), gib(slot.diskCapacity)),
    );
  }
  if (reasons.includes("cpu_wait") && slot.cpuPressure !== null) {
    parts.push(
      txt.events.warningCpu(txt.percent(oneDecimal(slot.cpuPressure / 100))),
    );
  }
  return sentences(...parts);
}

function readingFigures(
  slot: Slot | undefined,
  txt: (typeof serverHistoryText)["fi"],
) {
  if (!slot) return "";
  const memory =
    slot.memoryAvailable !== null
      ? txt.gib(oneDecimal(slot.memoryAvailable / 1024 ** 3))
      : undefined;
  const pressure =
    slot.memoryPressure !== null
      ? txt.percent(oneDecimal(slot.memoryPressure / 100))
      : undefined;
  if (memory && pressure)
    return txt.contact.lastResponseFigures(memory, pressure);
  if (memory) return txt.events.memoryFact(memory);
  if (pressure) return txt.events.pressureFact(pressure);
  return "";
}

function intervalEndingBefore(
  intervals: readonly BucketInterval[],
  timeMs: number,
  resolutionMs: number,
) {
  let low = 0;
  let high = intervals.length - 1;
  let found = -1;
  const limit = timeMs + 1 - resolutionMs;
  while (low <= high) {
    const middle = (low + high) >> 1;
    if (intervals[middle].atMs <= limit) {
      found = middle;
      low = middle + 1;
    } else high = middle - 1;
  }
  const interval = found >= 0 ? intervals[found] : undefined;
  return interval && interval.atMs + resolutionMs <= timeMs + 1
    ? interval
    : undefined;
}

function intervalStartingAtOrAfter(
  intervals: readonly BucketInterval[],
  timeMs: number,
) {
  let low = 0;
  let high = intervals.length - 1;
  let found = -1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    if (intervals[middle].atMs >= timeMs) {
      found = middle;
      high = middle - 1;
    } else low = middle + 1;
  }
  return found >= 0 ? intervals[found] : undefined;
}

function Plot({
  values,
  scaleMax,
  index,
  spans,
  fromMs,
  toMs,
  threshold,
}: {
  values: (number | null)[];
  scaleMax: number;
  index: number;
  spans: readonly WarningSpan[];
  fromMs: number;
  toMs: number;
  threshold?: number;
}) {
  const count = values.length;
  const x = (i: number) => (count > 1 ? (i * 600) / (count - 1) : 0);
  const y = (n: number) => 53 - clamp(n / Math.max(1, scaleMax), 0, 1) * 50;
  let path = "";
  let pen = false;
  values.forEach((value, i) => {
    if (value === null) {
      pen = false;
      return;
    }
    path += `${pen ? "L" : "M"}${x(i).toFixed(1)},${y(value).toFixed(1)} `;
    pen = true;
  });
  const width = Math.max(1, toMs - fromMs);
  const markX = x(index);
  return (
    <svg viewBox="0 0 600 56" preserveAspectRatio="none" aria-hidden="true">
      {spans.map((span) => {
        const left = clamp((span.startMs - fromMs) / width, 0, 1) * 600;
        const right =
          clamp(((span.endMs ?? toMs) - fromMs) / width, 0, 1) * 600;
        return (
          <rect
            key={`${span.startMs}-${span.endMs ?? "now"}-${span.reasons.join(",")}`}
            x={left}
            y={0}
            width={Math.max(1, right - left)}
            height={56}
            fill="var(--ah-warn-soft)"
          />
        );
      })}
      {threshold !== undefined ? (
        <rect
          x={0}
          y={y(threshold)}
          width={600}
          height={Math.max(0, 53 - y(threshold))}
          fill="var(--ah-warn-soft)"
        />
      ) : null}
      <path d="M0 53H600" stroke="var(--ah-line)" />
      <path
        d={path}
        fill="none"
        stroke="var(--ah-accent)"
        strokeWidth="2"
        vectorEffect="non-scaling-stroke"
      />
      <path
        d={`M${markX} 0V56`}
        stroke="var(--ah-muted)"
        strokeDasharray="3 3"
      />
    </svg>
  );
}

function ContactLog({
  events,
  txt,
}: {
  events: readonly ServerContactEvent[];
  txt: (typeof serverHistoryText)["fi"];
}) {
  if (!events.some((event) => event.kind === "silent")) return null;
  const clock = (ms: number, seconds: boolean) =>
    formatDate(new Date(ms), {
      hour: "2-digit",
      minute: "2-digit",
      ...(seconds ? { second: "2-digit" } : {}),
    });
  const gib = (bytes: number) => txt.gib(oneDecimal(bytes / 1024 ** 3));
  const pct = (value: number) => oneDecimal(value, 0);
  const rows: { at: number; seconds: boolean; text: string }[] = [];
  for (const event of events) {
    if (event.kind === "warning") {
      const reading = event.reading;
      const memory = reading.memory;
      const at = parseMs(reading.warning.since ?? reading.sampled_at);
      const reason = reasonText(readingReasons(reading), txt);
      if (memory && memory.total_bytes > 0) {
        const percent = (memory.available_bytes / memory.total_bytes) * 100;
        const figures = txt.contact.warningFigures(
          gib(memory.available_bytes),
          pct(percent),
        );
        rows.push({
          at,
          seconds: false,
          text: sentences(`${reason}${fullStop()}`, figures),
        });
      } else {
        rows.push({
          at,
          seconds: false,
          text: `${reason}${fullStop()}`,
        });
      }
    } else if (event.kind === "silent") {
      const reading = event.reading;
      const last =
        event.lastContactAt ??
        (reading ? parseMs(reading.sampled_at) : undefined);
      if (last) {
        const figures =
          reading && (reading.memory || reading.memory_pressure)
            ? txt.contact.lastResponseFigures(
                reading.memory
                  ? gib(reading.memory.available_bytes)
                  : txt.noReading,
                reading.memory_pressure
                  ? txt.percent(
                      oneDecimal(reading.memory_pressure.some_avg10_bp / 100),
                    )
                  : txt.noReading,
              )
            : undefined;
        rows.push({
          at: last,
          seconds: true,
          text: sentences(txt.contact.lastResponse, figures),
        });
      }
      rows.push({
        at: event.at,
        seconds: true,
        text: txt.contact.noResponse,
      });
    } else {
      rows.push({
        at: event.at,
        seconds: true,
        text: txt.contact.returned,
      });
    }
  }
  if (!rows.length) return null;
  return (
    <ol
      className="srv-hist-contact-log"
      data-testid="server-history-contact-log"
    >
      {rows.map((row) => (
        <li key={`${row.at}-${row.seconds}-${row.text}`}>
          <time>{clock(row.at, row.seconds)}</time>
          <span>{row.text}</span>
        </li>
      ))}
    </ol>
  );
}

export function ServerHistory({
  state,
  range,
  onRange,
  onRetry,
  onOpenRule,
  live,
}: {
  state: ServerHistoryState;
  range: ServerHistoryRange;
  onRange: (range: ServerHistoryRange) => void;
  onRetry: () => void;
  onOpenRule: () => void;
  live: ServerResourcesState;
}) {
  const txt = useText(serverHistoryText);
  const [cursorMs, setCursorMs] = useState<number | null>(null);
  const [eventLimit, setEventLimit] = useState(12);
  const data = state.data;
  const model = useMemo(() => (data ? normalize(data) : undefined), [data]);
  const spans = useMemo(() => (data ? warningSpans(data) : []), [data]);
  const warningBands = spans.filter((span) =>
    span.reasons.some(isWarningReason),
  );
  const gaps = data?.gaps ?? [];

  const rangeControl = (
    <Segmented
      data-testid="server-history-range"
      label={txt.rangeLabel}
      value={range}
      options={[
        { id: "hour", label: txt.hour },
        { id: "day", label: txt.day },
      ]}
      onChange={onRange}
    />
  );

  if (!data) {
    if (state.outcome === "unavailable" || state.outcome === "unreadable") {
      const unavailable = state.outcome === "unavailable";
      return (
        <div
          className="srv-history"
          data-testid="server-history"
          data-range={range}
          data-state={state.outcome}
        >
          <ServerSection>
            <div className="srv-hist-head">{rangeControl}</div>
            <Callout
              tone="neutral"
              data-testid="server-history-notice"
              title={unavailable ? txt.unavailableTitle : txt.unreadableTitle}
              action={
                <ControlButton
                  size="inline"
                  variant="quiet"
                  data-testid="server-history-retry"
                  onPress={onRetry}
                >
                  {txt.retry}
                </ControlButton>
              }
            >
              {unavailable ? undefined : txt.unreadableBody}
            </Callout>
          </ServerSection>
        </div>
      );
    }
    return (
      <div
        className="srv-history"
        data-testid="server-history"
        data-range={range}
        data-state={state.outcome}
      >
        <ServerSection>
          <div className="srv-hist-head">{rangeControl}</div>
          <Callout
            tone="neutral"
            data-testid="server-history-loading"
            role="status"
          >
            {txt.loading}
          </Callout>
        </ServerSection>
      </div>
    );
  }

  const {
    fromMs,
    toMs,
    resolutionMs,
    slotCount,
    slots,
    lastMeasuredIndex,
    intervals,
  } = model ?? normalize(data);
  const selectedIndex =
    cursorMs === null
      ? lastMeasuredIndex
      : clamp(Math.round((cursorMs - fromMs) / resolutionMs), 0, slotCount - 1);
  const measuredSlot =
    cursorMs === null
      ? slots[lastMeasuredIndex]
      : (() => {
          const index = bucketSlotAt(intervals, cursorMs);
          return index >= 0 ? slots[index] : undefined;
        })();
  const figureSlot: Slot = measuredSlot ?? {
    at: 0,
    measured: false,
    memoryAvailable: null,
    memoryTotal: null,
    cpu: null,
    diskFree: null,
    diskCapacity: null,
    memoryPressure: null,
    cpuPressure: null,
  };
  const momentMs = cursorMs ?? slots[selectedIndex].at;
  const hasHistory = data.buckets.length > 0;
  const latestIsNow =
    data.collection === "on" && lastMeasuredIndex >= slotCount - 2;
  const showSeconds = range === "hour";
  const clockAt = (ms: number, seconds = showSeconds) =>
    formatDate(new Date(ms), {
      hour: "2-digit",
      minute: "2-digit",
      ...(seconds ? { second: "2-digit" } : {}),
    });
  const withDay = (ms: number, seconds = showSeconds) => {
    const time = clockAt(ms, seconds);
    return new Date(ms).toDateString() === new Date(toMs).toDateString()
      ? time
      : txt.previousDay(time);
  };
  const gib = (bytes: number) => txt.gib(oneDecimal(bytes / 1024 ** 3));
  const percentFromBP = (bp: number) => oneDecimal(bp / 100);

  const memoryValue = (() => {
    if (figureSlot.memoryAvailable === null) return txt.noReading;
    if (figureSlot.memoryTotal && figureSlot.memoryTotal > 0)
      return txt.memoryFigure(
        gib(figureSlot.memoryAvailable),
        gib(figureSlot.memoryTotal),
        oneDecimal(
          (figureSlot.memoryAvailable / figureSlot.memoryTotal) * 100,
          0,
        ),
      );
    return gib(figureSlot.memoryAvailable);
  })();
  const cpuValue =
    figureSlot.cpu === null
      ? txt.noReading
      : txt.percent(percentFromBP(figureSlot.cpu));
  const diskValue = (() => {
    if (figureSlot.diskFree === null) return txt.noReading;
    if (figureSlot.diskCapacity && figureSlot.diskCapacity > 0)
      return txt.diskFigure(
        gib(figureSlot.diskFree),
        gib(figureSlot.diskCapacity),
      );
    return gib(figureSlot.diskFree);
  })();
  const pressureValue =
    figureSlot.memoryPressure === null
      ? txt.noReading
      : txt.percent(percentFromBP(figureSlot.memoryPressure));

  const maxOf = (pick: (s: Slot) => number | null) =>
    Math.max(1, ...slots.map((s) => pick(s) ?? 0));
  const memoryMax = Math.max(
    1,
    ...slots.map((s) => s.memoryTotal ?? s.memoryAvailable ?? 0),
  );
  const memoryTotalRef = slots.find((s) => s.memoryTotal)?.memoryTotal ?? 0;
  const metrics: Metric[] = [
    {
      key: "memory",
      label: txt.metrics.memory,
      value: memoryValue,
      values: slots.map((s) => s.memoryAvailable),
      scaleMax: memoryMax,
      threshold: memoryTotalRef > 0 ? memoryTotalRef * 0.15 : undefined,
    },
    {
      key: "cpu",
      label: txt.metrics.cpu,
      value: cpuValue,
      values: slots.map((s) => s.cpu),
      scaleMax: 10000,
    },
    {
      key: "disk",
      label: txt.metrics.disk,
      value: diskValue,
      values: slots.map((s) => s.diskFree),
      scaleMax: maxOf((s) => s.diskCapacity ?? s.diskFree),
    },
    {
      key: "memoryPressure",
      label: txt.metrics.memoryPressure,
      value: pressureValue,
      values: slots.map((s) => s.memoryPressure),
      scaleMax: 10000,
    },
  ];

  const gapIndex = gaps.findIndex((gap) => {
    const from = parseMs(gap.from);
    const to = parseMs(gap.to);
    return momentMs >= from && momentMs < to;
  });
  const gap: ServerHistoryGap | undefined =
    gapIndex >= 0 ? gaps[gapIndex] : undefined;
  const warningIndex = spans.findIndex((span) => {
    return (
      momentMs >= span.startMs && (span.endMs === null || momentMs < span.endMs)
    );
  });
  const warning = warningIndex >= 0 ? spans[warningIndex] : undefined;

  const warningSentence = (span: WarningSpan) => {
    const phrase =
      span.endMs === null
        ? reasonText(span.reasons, txt)
        : pastReasonText(span.reasons, txt);
    const start = withDay(span.startMs);
    return span.endMs === null
      ? txt.warningActive(phrase, start)
      : txt.warningEnded(phrase, start, withDay(span.endMs));
  };
  const gapSentence = (item: ServerHistoryGap) => {
    const from = parseMs(item.from);
    const to = parseMs(item.to);
    return to >= toMs - 1
      ? txt.gapOngoing(withDay(from), withDay(to))
      : txt.gapPast(withDay(from), withDay(to));
  };

  const events: HistoryEvent[] = [];
  spans.forEach((span, index) => {
    const slotIndex = bucketSlotAt(intervals, span.startMs);
    const slot = slotIndex >= 0 ? slots[slotIndex] : undefined;
    events.push({
      key: `warning-${span.startMs}-${span.reasons.join(",")}-${index}`,
      testId: `server-history-warning-${index}`,
      timeMs: span.startMs,
      cursorMs: clamp(span.startMs, fromMs, toMs),
      text: sentences(
        warningSentence(span),
        warningFiguresFor(span.reasons, slot, txt),
      ),
      target: { kind: "warning", index },
    });
  });
  gaps.forEach((item, index) => {
    const from = parseMs(item.from);
    const to = parseMs(item.to);
    events.push({
      key: `gap-${item.from}-${item.to}-${index}`,
      testId: `server-history-gap-event-${index}`,
      timeMs: from,
      cursorMs: clamp((from + to) / 2, fromMs, toMs),
      text: gapSentence(item),
      target: { kind: "gap", index },
    });
    const before = intervalEndingBefore(intervals, from, resolutionMs);
    if (before) {
      events.push({
        key: `before-${item.from}-${before.atMs}-${index}`,
        testId: `server-history-reading-before-${index}`,
        timeMs: before.atMs,
        cursorMs: before.atMs,
        text: sentences(
          txt.events.lastReading,
          readingFigures(slots[before.slot], txt),
        ),
        target: {
          kind: "reading",
          atMs: before.atMs,
          endMs: before.endMs,
        },
      });
    }
    const after = intervalStartingAtOrAfter(intervals, to);
    if (after) {
      events.push({
        key: `after-${item.to}-${after.atMs}-${index}`,
        testId: `server-history-reading-after-${index}`,
        timeMs: after.atMs,
        cursorMs: after.atMs,
        text: sentences(
          txt.events.continued,
          readingFigures(slots[after.slot], txt),
        ),
        target: { kind: "reading", atMs: after.atMs, endMs: after.endMs },
      });
    }
  });
  events.sort((a, b) => a.timeMs - b.timeMs);
  const shownEvents = events.slice(-eventLimit);
  const olderEvents = events.length - shownEvents.length;
  const eventSelected = (event: HistoryEvent) => {
    if (event.target.kind === "warning")
      return warningIndex === event.target.index;
    if (event.target.kind === "gap") return gapIndex === event.target.index;
    return (
      cursorMs !== null &&
      cursorMs >= event.target.atMs &&
      cursorMs < event.target.endMs
    );
  };

  const warningDetail = warning ? warningSentence(warning) : "";
  const gapDetail = gap ? gapSentence(gap) : "";
  const figureSummary = metrics
    .map((metric) => txt.metricValue(metric.label, metric.value))
    .join(factSeparator());
  const momentLabel =
    cursorMs === null
      ? latestIsNow
        ? txt.momentNow(clockAt(slots[lastMeasuredIndex].at, true))
        : txt.momentLast(clockAt(slots[lastMeasuredIndex].at, true))
      : txt.momentPast(clockAt(cursorMs, showSeconds));
  const sliderText = sentences(
    txt.sliderValue(momentLabel, figureSummary),
    warningDetail,
    gapDetail,
  );
  const startTime = withDay(fromMs, false);
  const latestLabel = latestIsNow
    ? txt.momentNow(clockAt(slots[lastMeasuredIndex].at, true))
    : txt.momentLast(clockAt(slots[lastMeasuredIndex].at, true));

  const collectionOff = data.collection === "off";
  const empty = !hasHistory;
  const notice =
    state.outcome === "unavailable" || state.outcome === "unreadable";
  const unavailable = state.outcome === "unavailable";

  return (
    <div
      className="srv-history"
      data-testid="server-history"
      data-range={range}
      data-state={state.outcome}
      data-collection={data.collection}
    >
      <ServerSection>
        <div className="srv-hist-head">
          {rangeControl}
          <strong data-testid="server-history-moment">{momentLabel}</strong>
        </div>
        {notice ? (
          <Callout
            tone="neutral"
            data-testid="server-history-notice"
            title={unavailable ? txt.unavailableTitle : txt.unreadableTitle}
            action={
              <ControlButton
                size="inline"
                variant="quiet"
                data-testid="server-history-retry"
                onPress={onRetry}
              >
                {txt.retry}
              </ControlButton>
            }
          >
            {unavailable && data ? txt.unavailableBody : txt.unreadableBody}
          </Callout>
        ) : null}
        {collectionOff ? (
          <Callout
            tone="neutral"
            data-testid="server-history-collection-off"
            title={txt.collectionOffTitle}
            action={
              <ControlButton
                size="inline"
                variant="quiet"
                data-testid="server-history-rule"
                onPress={onOpenRule}
              >
                {txt.openRule}
              </ControlButton>
            }
          >
            {sentences(txt.collectionOffBody, txt.storageNote)}
          </Callout>
        ) : null}
        {empty && !collectionOff ? (
          <Callout
            tone="neutral"
            data-testid="server-history-empty"
            title={txt.emptyTitle}
          >
            {sentences(txt.emptyBody, txt.storageNote)}
          </Callout>
        ) : null}
        {hasHistory ? (
          <>
            <SectionCard testId="server-history-card">
              <div className="srv-hist-plots">
                {metrics.map((metric) => (
                  <section key={metric.key} data-metric={metric.key}>
                    <div className="srv-hist-metric-head">
                      <span>{metric.label}</span>
                      <b
                        data-testid={`server-history-${metric.key}`}
                        data-missing={
                          metric.value === txt.noReading ? "" : undefined
                        }
                      >
                        {metric.value}
                      </b>
                    </div>
                    <Plot
                      values={metric.values}
                      scaleMax={metric.scaleMax}
                      index={selectedIndex}
                      spans={warningBands}
                      fromMs={fromMs}
                      toMs={toMs}
                      threshold={metric.threshold}
                    />
                  </section>
                ))}
              </div>
              <div className="srv-hist-scrub">
                <input
                  data-testid="server-history-time"
                  aria-label={txt.timeLabel}
                  aria-valuetext={sliderText}
                  type="range"
                  min={0}
                  max={slotCount - 1}
                  step={1}
                  value={selectedIndex}
                  onChange={(event) => {
                    const index = Number(event.target.value);
                    setCursorMs(fromMs + index * resolutionMs);
                  }}
                />
                <div className="srv-hist-scrub-row">
                  <span className="srv-hist-start">{startTime}</span>
                  <div className="srv-hist-events">
                    {gaps.map((item, index) => (
                      <ControlButton
                        key={`g-${item.from}-${item.to}-${item.reason}`}
                        size="inline"
                        variant="quiet"
                        data-testid={`server-history-gap-${index}`}
                        data-selected={gapIndex === index ? "" : undefined}
                        onPress={() => {
                          const from = parseMs(item.from);
                          const to = parseMs(item.to);
                          setCursorMs(clamp((from + to) / 2, fromMs, toMs));
                        }}
                      >
                        {txt.gapLabel(
                          withDay(parseMs(item.from)),
                          withDay(parseMs(item.to)),
                        )}
                      </ControlButton>
                    ))}
                  </div>
                  <ControlButton
                    size="inline"
                    variant="quiet"
                    data-testid="server-history-latest"
                    onPress={() => setCursorMs(null)}
                  >
                    {latestLabel}
                  </ControlButton>
                </div>
              </div>
            </SectionCard>
            <small className="srv-hist-footnote">
              {collectionOff
                ? txt.footnote
                : sentences(txt.footnote, txt.storageNote)}
            </small>
            {events.length ? (
              <div
                className="srv-hist-event-list"
                data-testid="server-history-events-list"
              >
                {olderEvents > 0 ? (
                  <ControlButton
                    size="inline"
                    variant="quiet"
                    data-testid="server-history-events-more"
                    onPress={() => setEventLimit((count) => count + 12)}
                  >
                    {txt.events.showEarlier(formatNumber(olderEvents))}
                  </ControlButton>
                ) : null}
                <ol
                  className="srv-hist-log"
                  data-testid="server-history-events"
                >
                  {shownEvents.map((event) => {
                    const selected = eventSelected(event);
                    return (
                      <li key={event.key}>
                        <button
                          type="button"
                          className="srv-hist-event"
                          data-testid={event.testId}
                          data-selected={selected ? "" : undefined}
                          aria-current={selected ? "true" : undefined}
                          onClick={() => setCursorMs(event.cursorMs)}
                        >
                          <time>{withDay(event.timeMs)}</time>
                          <span>{event.text}</span>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </div>
            ) : null}
            <ContactLog events={live.contactLog} txt={txt} />
          </>
        ) : null}
      </ServerSection>
    </div>
  );
}
