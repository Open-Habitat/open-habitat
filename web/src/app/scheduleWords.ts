import { wakeFull } from "../components/wakeTime";
import { formatCalendarDate, formatDate, liveText } from "../i18n";
import { listComma, sentences } from "../i18n/facts";
import { schedulesText } from "../text/schedules";
import {
  type Cadence,
  type FallbackReason,
  failedRunNeedingAttention,
  type Schedule,
  type ScheduleRun,
} from "./schedules";

// What a schedule and its runs say in words, shared by the Ajastukset page
// and Habitat's lines in conversations. The cadence is the schedule's own
// wall-clock time in its zone; every other time is the browser's.

const txt = liveText(schedulesText);
const weekOrder = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const dayIndex = (d: string) =>
  ["sun", "mon", "tue", "wed", "thu", "fri", "sat"].indexOf(d);

/** "06:00" as the person reads a time: 6.00 or 6:00. */
export function wallClock(time: string): string {
  const [h, m] = time.split(":");
  return txt.clock(Number(h), m ?? "00");
}

/** "Arkisin klo 7.30", "Joka maanantai klo 6.00". */
export function cadenceText(c: Cadence): string {
  const t = wallClock(c.time);
  switch (c.every) {
    case "daily":
      return txt.daily(t);
    case "weekdays":
      return txt.weekdays(t);
    case "monthly":
      return txt.monthly(c.day ?? 1, t);
  }
  const days = [...(c.on ?? [])]
    .sort((a, b) => weekOrder.indexOf(a) - weekOrder.indexOf(b))
    .map((d) => txt.weekdaysLong[dayIndex(d)]);
  return days.length === 1
    ? txt.weeklyOne(days[0], t)
    : txt.weeklyMany(days.join(listComma()), t);
}

/** The cadence in the middle of a sentence. */
export const cadenceInline = (c: Cadence) => {
  const text = cadenceText(c);
  return text.charAt(0).toLowerCase() + text.slice(1);
};

export const ms = (s: string) => Date.parse(s);
/** "ma 30.11. klo 6.00" in the browser's zone. */
export const fullTime = (s: string) => wakeFull(ms(s));
/** The weekday and abbreviated date, with the year when needed. */
export function shortDay(s: string): string {
  const d = new Date(ms(s));
  return txt.day(txt.weekdaysShort[d.getDay()], formatCalendarDate(d));
}
export const clockOf = (s: string) =>
  formatDate(new Date(ms(s)), { hour: "numeric", minute: "2-digit" });

export const runStateLabel = (r: ScheduleRun) =>
  r.refusal
    ? txt.notStarted
    : `${txt.state[r.state]}${r.late_seconds ? txt.late : ""}`;

/** How long a finished run took, or that it stopped at once. */
export function duration(r: ScheduleRun): string {
  if (!r.started_at || !r.ended_at || r.state === "running") return "";
  const minutes = Math.round((ms(r.ended_at) - ms(r.started_at)) / 60e3);
  return txt.minutes(Math.max(0, minutes));
}

/** The schedule's state badge: Käytössä, Keskeytetty, Viimeisin ajo
 * epäonnistui or Keskeytyi itsestään. */
export function health(
  s: Schedule,
): "ok" | "paused" | "failed" | "pausedFailures" | "pausedModel" {
  if (s.paused_by === "model") return "pausedModel";
  if (s.state === "paused_after_failures") return "pausedFailures";
  if (s.state === "paused") return "paused";
  return failedRunNeedingAttention(s) ? "failed" : "ok";
}

export function failureTitle(r: ScheduleRun): string {
  const evidence = r.failure_evidence;
  if (evidence?.window) return txt.failure.window[evidence.window];
  if (evidence) return txt.failure[evidence.cause];
  return r.reason && r.reason !== "missed" && r.reason !== "previous_running"
    ? txt.reason[r.reason]
    : txt.reason.turn_error;
}

/** Why a run took the fallback, as a sentence fragment. */
export function fallbackCause(reason?: FallbackReason): string {
  switch (reason) {
    case "model_unavailable":
      return txt.reason.model_unavailable;
    case "schedule_model_required":
      return txt.reason.schedule_model_required;
    case "provider_usage_limit":
      return txt.failure.provider_usage_limit;
    case "provider_rate_limit":
      return txt.failure.provider_rate_limit;
    case "provider_access_denied":
      return txt.failure.provider_access_denied;
    default:
      return txt.reason.turn_error;
  }
}

/** Whether a failed fallback run failed because of the models themselves.
 * A run stopped by a person, cut off, or failing to start after the fallback
 * took over keeps the fallback record but is an ordinary run failure. */
export function fallbackBothModelsFailed(r: ScheduleRun): boolean {
  return (
    !!r.fallback_model &&
    (r.reason === "model_unavailable" ||
      r.reason === "schedule_model_required" ||
      (r.reason === "turn_error" && !!r.failure_evidence))
  );
}

/** Why the fallback itself failed. Provider evidence belongs to the fallback
 * only when it names the fallback or names no model; evidence naming the own
 * model means the fallback was never used or could not be switched to. */
export function fallbackFailureCause(r: ScheduleRun): string {
  const evidence = r.failure_evidence;
  if (evidence && (!evidence.model || evidence.model === r.fallback_model))
    return failureTitle(r);
  if (
    evidence ||
    r.reason === "model_unavailable" ||
    r.reason === "schedule_model_required"
  )
    return txt.fallbackUnusable;
  if (r.reason && r.reason in txt.reason)
    return txt.reason[r.reason as keyof typeof txt.reason];
  return txt.reason.turn_error;
}

/** A reason inside "model: reason" reads as a continuation of the sentence. */
export function inlineCause(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1);
}

export function failureTimeline(r: ScheduleRun, next?: string) {
  const reset = r.failure_evidence?.resets_at;
  const times = { failed: r.ended_at, next, reset };
  const events = (Object.keys(times) as (keyof typeof times)[])
    .flatMap((kind) => {
      const at = times[kind];
      return at ? [{ kind, at }] : [];
    })
    .sort((a, b) => ms(a.at) - ms(b.at));
  const order = next && reset ? Math.sign(ms(next) - ms(reset)) : undefined;
  return { events, order };
}

/** What the hero says under the cadence when no run is coming. */
export function noRunsText(s: Schedule, enabled: boolean): string {
  if (!enabled) return txt.noRuns.off;
  switch (s.paused_by) {
    case "failures":
      return txt.noRuns.failures;
    case "workspace":
      return txt.noRuns.workspace;
    case "model":
      return txt.noRuns.model;
    case "agent":
      return txt.noRuns.agent(s.paused_at ? shortDay(s.paused_at) : "");
    default:
      return txt.noRuns.person(s.paused_at ? shortDay(s.paused_at) : "");
  }
}

/** The Ajot disclosure's summary. */
export function runsSummary(s: Schedule): string {
  const runs = s.runs ?? [];
  const real = runs.filter((r) => r.n);
  if (!real.length)
    return txt.runsNone(s.next_run_at ? fullTime(s.next_run_at) : undefined);
  const head = txt.runsCount(real.length);
  const latest = runs[0];
  if (latest.state === "running") {
    const previous = runs.find((r) => r.state !== "running");
    return txt.runsRunning(
      head,
      previous
        ? sentences(
            shortDay(previous.due_at),
            runStateLabel(previous).toLowerCase(),
          )
        : undefined,
    );
  }
  return txt.runsLatest(
    head,
    sentences(shortDay(latest.due_at), runStateLabel(latest).toLowerCase()),
  );
}
