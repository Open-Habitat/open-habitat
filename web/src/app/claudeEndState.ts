import { useEffect, useState } from "react";
import {
  type ClaudeEnd,
  claudeEndStage,
  claudeModel,
  claudeProvider,
  scheduleClaudeRisk,
} from "./claudeEnd";
import { usePiModels } from "./PiModels";
import { type Schedule, scheduleDefault, useSchedules } from "./schedules";

/** An open page follows its own midnight and rechecks on waking or changing zone. */
function useLocalDay() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const check = () => {
      clearTimeout(timer);
      const current = new Date();
      const nextZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const zoneChanged = nextZone !== zone;
      zone = nextZone;
      setNow((last) =>
        !zoneChanged && last.toDateString() === current.toDateString()
          ? last
          : current,
      );
      const midnight = new Date(current);
      midnight.setHours(24, 0, 0, 0);
      // A time-zone change has no browser event of its own.
      timer = setTimeout(
        check,
        Math.min(60_000, midnight.getTime() - current.getTime()),
      );
    };
    check();
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, []);
  return now;
}

/** Resolve only inherited, active schedules, once per workspace. The same
 * daemon read serves the schedule detail; never guess from the account default. */
function useInheritedProviders(schedules: Schedule[], defaultKey: string) {
  const ids = new Map<string, string>();
  for (const s of schedules) {
    if (!s.model && !ids.has(s.workspace_id)) ids.set(s.workspace_id, s.id);
  }
  const key = JSON.stringify([...ids].sort(([a], [b]) => a.localeCompare(b)));
  const [resolved, setResolved] = useState<{
    key: string;
    defaultKey: string;
    byWorkspace: Map<string, string>;
  }>();
  useEffect(() => {
    if (key === "[]") return;
    let controller: AbortController | undefined;
    const entries: [string, string][] = JSON.parse(key);
    const read = async () => {
      if (controller) return;
      controller = new AbortController();
      const { signal } = controller;
      const byWorkspace = new Map<string, string>();
      for (const [workspace, id] of entries) {
        if (signal.aborted) return;
        try {
          const choice = await scheduleDefault(id, signal);
          if (choice) byWorkspace.set(workspace, choice.provider);
        } catch {
          // If the actual choice is unknown, it cannot support a warning.
        }
      }
      if (!signal.aborted) setResolved({ key, defaultKey, byWorkspace });
      controller = undefined;
    };
    void read();
    const timer = setInterval(() => {
      if (document.visibilityState !== "hidden") void read();
    }, 60_000);
    const focus = () => void read();
    window.addEventListener("focus", focus);
    return () => {
      controller?.abort();
      clearInterval(timer);
      window.removeEventListener("focus", focus);
    };
  }, [key, defaultKey]);
  return resolved?.key === key && resolved.defaultKey === defaultKey
    ? resolved.byWorkspace
    : undefined;
}

export function useClaudeEndState(
  raw: ClaudeEnd | undefined,
  refused: boolean,
  showSchedules: boolean,
) {
  const { data } = usePiModels();
  const paused = !!data?.routes?.find((r) => r.provider === claudeProvider)
    ?.rule_off;
  const end = paused || refused ? undefined : raw;
  const ended = !paused && refused;
  const now = useLocalDay();
  const stage = claudeEndStage(end, now);
  const needsSchedules = !!stage || ended || (showSchedules && !!end);
  const reply = useSchedules(needsSchedules, 60_000);
  const schedules =
    needsSchedules && reply.kind === "ready" && reply.list.enabled
      ? reply.list.schedules.filter((s) => s.state === "active")
      : [];
  const inherited = useInheritedProviders(
    schedules,
    `${data?.default_provider}/${data?.default_model}`,
  );
  const risks = schedules
    .flatMap((schedule) => {
      const risk = scheduleClaudeRisk(
        schedule,
        inherited?.get(schedule.workspace_id),
        end,
        ended,
      );
      return risk ? [{ schedule, risk }] : [];
    })
    .sort(
      (a, b) =>
        Date.parse(a.schedule.next_run_at ?? "") -
        Date.parse(b.schedule.next_run_at ?? ""),
    );
  const main =
    data?.default_provider === claudeProvider ||
    schedules.some(
      (s) =>
        claudeModel(s.fallback_model) ||
        (s.model
          ? claudeModel(s.model)
          : inherited?.get(s.workspace_id) === claudeProvider),
    );
  return { end, stage, now, main, ended, paused, risks };
}

export type ClaudeEndState = ReturnType<typeof useClaudeEndState>;
