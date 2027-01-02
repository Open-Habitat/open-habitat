import { formatDate, type Language } from "../i18n";
import type { Schedule } from "./schedules";

export const claudeProvider = "claude-bridge";

export type ClaudeEnd = { recently_used: boolean } & (
  | { state: "dated"; last_sure_day: string }
  | { state: "any_day" | "may_have_ended" }
);

const dayMS = 86_400_000;

/** A UTC encoding of a local calendar label, not a local-midnight instant.
 * Subtraction is in calendar days even across a DST change. */
function calendarValue(date: Date, zone?: string): number {
  if (!zone) {
    const label = new Date(0);
    label.setUTCFullYear(date.getFullYear(), date.getMonth(), date.getDate());
    return label.getTime();
  }
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: zone,
    calendar: "iso8601",
    numberingSystem: "latn",
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(date);
  const n = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value);
  const label = new Date(0);
  label.setUTCFullYear(n("year"), n("month") - 1, n("day"));
  return label.getTime();
}

// Claude prints a UTC date, not the earliest instant. Use the start of
// that UTC date as a conservative bound before finding the preceding local
// day. In a zone west of UTC the earliest date can begin the evening before.
function lastSureCalendarValue(utcSureDay: string, zone?: string): number {
  const earliest = new Date(Date.parse(utcSureDay) + dayMS);
  return calendarValue(earliest, zone) - dayMS;
}

export function lastSureDayLabel(
  day: string,
  language?: Language,
  zone?: string,
) {
  const label = new Date(lastSureCalendarValue(day, zone));
  return formatDate(
    label,
    {
      weekday: "short",
      day: "numeric",
      month: "numeric",
      ...(label.getUTCFullYear() === new Date().getFullYear()
        ? {}
        : { year: "numeric" }),
      timeZone: "UTC",
    },
    language,
  );
}

/** Seven and two days before the earlier possible end; the preceding day
 * is the last sure day we actually name. */
export function claudeEndStage(
  end: ClaudeEnd | undefined,
  now: Date,
  zone?: string,
) {
  if (!end) return undefined;
  if (end.state !== "dated") return end.state;
  const days =
    (lastSureCalendarValue(end.last_sure_day, zone) -
      calendarValue(now, zone)) /
    dayMS;
  if (days < 0) return "any_day";
  if (days === 0) return "today";
  if (days === 1) return "urgent";
  if (days <= 6) return "week";
  return undefined;
}

export function claudeModel(pair?: string): boolean {
  return pair?.split("/", 1)[0] === claudeProvider;
}

/** Prefer the schedule's resolved native choice over guessing from Pi's
 * account default: a workspace or trusted project can have its own. */
export function scheduleClaudeRisk(
  s: Schedule,
  resolvedProvider: string | undefined,
  end: ClaudeEnd | undefined,
  ended: boolean,
  zone?: string,
): "fallback" | "ended" | "possible" | undefined {
  if (
    s.state !== "active" ||
    !s.next_run_at ||
    !(s.model ? claudeModel(s.model) : resolvedProvider === claudeProvider)
  )
    return undefined;
  if (!ended && !end) return undefined;
  if (
    !ended &&
    end?.state === "dated" &&
    calendarValue(new Date(s.next_run_at), zone) <=
      lastSureCalendarValue(end.last_sure_day, zone)
  )
    return undefined;
  return s.fallback_model && !claudeModel(s.fallback_model)
    ? "fallback"
    : ended
      ? "ended"
      : "possible";
}
