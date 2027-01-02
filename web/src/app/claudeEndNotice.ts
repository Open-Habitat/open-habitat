import type { StatusItem } from "../components/StatusBell";
import { formatDate } from "../i18n";
import type { claudeEndText } from "../text/claudeEnd";
import { lastSureDayLabel } from "./claudeEnd";
import type { ClaudeEndState } from "./claudeEndState";

export function claudeEndTitle(
  facts: ClaudeEndState,
  t: typeof claudeEndText.fi,
) {
  const { end, stage } = facts;
  if (stage === "today") return t.byToday;
  if (stage === "may_have_ended") return t.mayHaveEnded;
  if (stage === "any_day") return t.anyDay;
  return end?.state === "dated"
    ? t.byDay(lastSureDayLabel(end.last_sure_day))
    : undefined;
}

export function claudeScheduleWhen(
  s: ClaudeEndState["risks"][number]["schedule"],
  t: typeof claudeEndText.fi,
) {
  if (!s.next_run_at) return undefined;
  const day = formatDate(new Date(s.next_run_at), {
    weekday: "short",
    day: "numeric",
    month: "numeric",
  });
  return t.scheduleWhen(s.name, day);
}

export function claudeEndBellItem(
  facts: ClaudeEndState | undefined,
  t: typeof claudeEndText.fi,
  renew: () => void,
): StatusItem | undefined {
  if (!facts?.end || !facts.stage) return undefined;
  const urgent = facts.stage !== "week";
  if (!facts.main && !(urgent && facts.end.recently_used)) return undefined;
  const affected = facts.risks[0]?.schedule;
  return {
    key: "claude-sign-in-ends",
    tone: "warning",
    attention: urgent ? (facts.main ? "words" : "badge") : undefined,
    short: t.bell,
    shortCompact: t.phone,
    icon: "clock",
    group: "own",
    title: claudeEndTitle(facts, t),
    body:
      facts.stage === "any_day" || facts.stage === "may_have_ended"
        ? t.afterEnd
        : t.afterDay,
    meta: affected && claudeScheduleWhen(affected, t),
    actions: [
      {
        testId: "claude-warning-renew",
        label: t.renew,
        primary: true,
        onPress: renew,
      },
    ],
  };
}
