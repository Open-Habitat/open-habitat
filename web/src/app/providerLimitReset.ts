import { formatDate, liveText } from "../i18n";
import { historyViewText } from "../text/historyView";
import type { HistoryEntry } from "./history";

const txt = liveText(historyViewText);
const clockPattern =
  /^(\d{1,2})(?:[:.]([0-5]\d)(?:[:.][0-5]\d)?)?\s*(am|pm)?(?: \(([A-Za-z0-9_+:/-]{1,40})\))?$/i;

export function providerLimitResetDescription(
  limit: NonNullable<HistoryEntry["provider_limit"]>,
): string | undefined {
  const at = limit.resets_at ? new Date(limit.resets_at) : undefined;
  if (at && !Number.isNaN(at.valueOf())) {
    // Use the reader's time zone, with its offset visible even when the
    // same wall clock reading occurs twice on a daylight-saving boundary.
    return txt.providerLimitReset(
      formatDate(at, {
        year: "numeric",
        month: "numeric",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
        timeZoneName: "shortOffset",
      }),
    );
  }
  const clock = limit.reset_clock?.match(clockPattern);
  if (!clock) return undefined;
  const [, hours, minutes, period, zone] = clock;
  let hour = Number(hours);
  if (period) {
    if (hour < 1 || hour > 12) return undefined;
    hour = (hour % 12) + (period.toLowerCase() === "pm" ? 12 : 0);
  } else if (hour > 23 || minutes === undefined) {
    return undefined;
  }
  // UTC is only a way to format these clock fields without converting them.
  // Neither this placeholder date nor its zone is a provider fact.
  const time = formatDate(Date.UTC(2000, 0, 1, hour, Number(minutes ?? 0)), {
    timeStyle: "short",
    timeZone: "UTC",
  });
  return txt.providerLimitClockReset(time, zone);
}
