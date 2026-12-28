import { useEffect, useSyncExternalStore } from "react";
import schema from "../../../contracts/v1/agent-schedule.schema.json";
import common from "../../../contracts/v1/common.schema.json";
import { LazyAjv } from "./lazyAjv";
import { jsonWrite, writeOutcome } from "./mutations";
import { readJSON } from "./readJSON";

// The person's scheduled runs as their daemon lists them
// (contracts/v1/agent-schedule.schema.json): one read shared by the
// Ajastukset place, its count in the rail and Habitat's lines in
// conversations. Nothing here keeps a copy of its own: the list is read
// again after every action, while the place is open, and when a page
// learns that something changed.

export type ScheduleModelChoice = {
  provider: string;
  model: string;
  source: "explicit" | "workspace_default" | "pi_native";
  thinking?: string;
};
export type ScheduleModelRefusal = {
  code: "model_interactive_only";
  message: string;
  choice: ScheduleModelChoice;
};
export type ConversationMode = "fresh" | "continue";
export type RunState =
  | "waiting"
  | "running"
  | "done"
  | "asks"
  | "failed"
  | "skipped";
export type FallbackReason =
  | "model_unavailable"
  | "schedule_model_required"
  | "provider_usage_limit"
  | "provider_rate_limit"
  | "provider_access_denied";
export type ScheduleRun = {
  /** Checked pair for this attempt; older records can be empty or absent. */
  model?: string;
  /** The fallback pair used or tried for this run, not the current setting. */
  fallback_model?: string;
  fallback_reason?: FallbackReason;
  n?: number;
  due_at: string;
  started_at?: string;
  ended_at?: string;
  state: RunState;
  continued?: true;
  start_entry_key?: string;
  memory?: {
    state: string;
    reason?: string;
    short_tail?: true;
    limit?: {
      kind: "cost" | "route_headroom" | "run_forecast";
      route?: string;
    };
    remedy?: "smaller_loadout_or_larger_window";
  };
  reason?:
    | "conversation_busy"
    | "schedule_paused"
    | "continuation_paused"
    | "smaller_loadout_or_larger_window"
    | "missed"
    | "previous_running"
    | "start_failed"
    | "turn_error"
    | "interrupted"
    | "workspace_missing"
    | "model_unavailable"
    | "schedule_model_required"
    | "model_interactive_only"
    | "capacity"
    | "start_unavailable"
    | "capability_off"
    | "site_disabled"
    | "site_rules_unavailable";
  refusal?: ScheduleModelRefusal;
  failure_evidence?: {
    cause:
      | "provider_usage_limit"
      | "provider_rate_limit"
      | "provider_access_denied";
    model?: string;
    window?: "five_hour" | "seven_day";
    resets_at?: string;
  };
  agent_id?: string;
  trigger?: "schedule" | "person" | "agent";
  catch_up_run?: number;
  late_seconds?: number;
};
export type ScheduleChange = {
  agent_id: string | null;
  at: string;
  what: "created" | "updated" | "paused" | "resumed";
};
export type Weekday = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";
export type Cadence = {
  every: "daily" | "weekdays" | "weekly" | "monthly";
  on?: Weekday[];
  day?: number;
  time: string;
  zone: string;
};
export type Schedule = Cadence & {
  id: string;
  name: string;
  workspace_id: string;
  prompt: string;
  cadence_text: string;
  model?: string;
  thinking?: string;
  fallback_model?: string;
  fallback_thinking?: string;
  notify: "always" | "attention";
  conversation_mode?: ConversationMode;
  state: "active" | "paused" | "paused_after_failures";
  paused_by?: "person" | "agent" | "failures" | "workspace" | "model";
  model_refusal?: ScheduleModelRefusal;
  paused_at?: string;
  next_run_at?: string;
  new: boolean;
  run_count: number;
  created_by: ScheduleChange;
  changed_by?: ScheduleChange;
  last_run?: ScheduleRun;
  /** Null is an authoritative absence; undefined is an older list reply. */
  attention_run?: ScheduleRun | null;
  runs?: ScheduleRun[];
};
export type ScheduleList = {
  schedules: Schedule[];
  enabled: boolean;
  continuation_enabled?: true;
  disabled_reason?: "site_disabled" | "site_rules_unavailable";
  limits: { active: number; max_active: number };
};
type Reply = ScheduleList & {
  schema_version: 1;
  kind?: "schedule_changed" | "schedule_run_started";
  schedule?: Schedule;
};
const validateDefault = new LazyAjv({ strict: false, addFormats: true })
  .addSchema(common)
  .addSchema(schema)
  .compile<ScheduleModelChoice>({ $ref: `${schema.$id}#/$defs/modelChoice` });
const validate = new LazyAjv({ strict: false, addFormats: true })
  .addSchema(common)
  .compile<Reply>(schema);
const url = "/api/v1/schedules";
const thinkingHeader = "X-Open-Habitat-Schedule-Thinking";
const thinkingHeaders = { [thinkingHeader]: "1" };
const scheduleHeaders = {
  ...thinkingHeaders,
  "X-Open-Habitat-Schedule-Continuation": "1",
};

export type SchedulesState =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "ready"; list: ScheduleList; at: number }
  | { kind: "failed"; code: "unavailable" | "login" };

let state: SchedulesState = { kind: "idle" };
let generation = 0;
let identityGeneration = 0;
// Counts the person's finished writes. A read that began before the latest
// one may have been answered before the daemon applied it, so a refresh
// after a write never joins it: it starts a read of its own, and the older
// one's answer is dropped by the generation check.
let writes = 0;
let inflight: { promise: Promise<void>; writes: number } | undefined;
const listeners = new Set<() => void>();
const set = (next: SchedulesState) => {
  state = next;
  for (const l of listeners) l();
};

/** Read the list again; concurrent callers share one read begun after the
 * person's latest write. */
export function refreshSchedules(): Promise<void> {
  if (inflight && inflight.writes === writes) return inflight.promise;
  const mine = ++generation;
  if (state.kind !== "ready") set({ kind: "loading" });
  let settled = false;
  const promise = (async () => {
    try {
      const response = await fetch(url, {
        credentials: "same-origin",
        cache: "no-store",
        headers: {
          "X-Open-Habitat-Schedule-Attention": "1",
          ...scheduleHeaders,
        },
      });
      if (response.status === 401) {
        if (mine === generation) set({ kind: "failed", code: "login" });
        return;
      }
      const value = response.ok
        ? await readJSON(response, 8 << 20).catch(() => null)
        : null;
      if (mine !== generation) return;
      if (!validate(value)) {
        if (state.kind !== "ready")
          set({ kind: "failed", code: "unavailable" });
        return;
      }
      const {
        schedules,
        enabled,
        continuation_enabled,
        disabled_reason,
        limits,
      } = value;
      set({
        kind: "ready",
        list: {
          schedules,
          enabled,
          continuation_enabled,
          disabled_reason,
          limits,
        },
        at: Date.now(),
      });
    } catch {
      if (mine === generation && state.kind !== "ready")
        set({ kind: "failed", code: "unavailable" });
    } finally {
      // A reset meanwhile has already let a new read start.
      settled = true;
      if (mine === generation) inflight = undefined;
    }
  })();
  // A fetch that throws at once has already settled; nothing is in flight.
  if (!settled) inflight = { promise, writes };
  return promise;
}

/** Forget the list, for a new identity or a test. */
export function resetSchedules() {
  identityGeneration++;
  generation++;
  inflight = undefined;
  set({ kind: "idle" });
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** The list, read on first use and every `every` ms while `on`. */
export function useSchedules(on: boolean, every = 30_000): SchedulesState {
  const value = useSyncExternalStore(subscribe, () => state);
  useEffect(() => {
    if (!on) return;
    void refreshSchedules();
    const id = window.setInterval(() => {
      if (document.visibilityState !== "hidden") void refreshSchedules();
    }, every);
    const focus = () => void refreshSchedules();
    window.addEventListener("focus", focus);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("focus", focus);
    };
  }, [on, every]);
  return value;
}

/** What needs the person: a schedule an agent made that they have not
 * opened, a latest run that failed, a schedule that paused itself. */
export function needsYou(s: Schedule): boolean {
  return (
    s.new ||
    s.state === "paused_after_failures" ||
    s.paused_by === "model" ||
    !!failedRunNeedingAttention(s)
  );
}
export function failedRunNeedingAttention(
  s: Schedule,
): ScheduleRun | undefined {
  if (s.attention_run !== undefined) return s.attention_run ?? undefined;
  const latest =
    s.runs?.find((r) => r.state !== "skipped" && !isRunPending(r)) ??
    s.last_run;
  return latest?.state === "failed" && !latest.refusal ? latest : undefined;
}
function isRunPending(r: ScheduleRun) {
  return r.state === "running" || r.state === "waiting";
}
export function runningRun(s: Schedule): ScheduleRun | undefined {
  return (
    (s.runs ?? []).find(isRunPending) ??
    (s.last_run && isRunPending(s.last_run) ? s.last_run : undefined)
  );
}

export type ScheduleAction =
  | "run_now"
  | "pause"
  | "resume"
  | "delete"
  | "seen"
  | { setModel: string; thinking?: string }
  | { setFallbackModel: string; fallbackThinking?: string }
  | { setConversationMode: ConversationMode }
  | { acknowledgeRun: number };
export type ActionOutcome =
  | { kind: "ok"; run?: ScheduleRun }
  | { kind: "refused"; code: string; model?: string }
  | { kind: "uncertain" }
  | { kind: "login" };

/** One of the person's actions; the list is read again whatever came of it. */
export async function scheduleAction(
  csrf: string,
  id: string,
  action: ScheduleAction,
): Promise<ActionOutcome> {
  const identity = identityGeneration;
  let response: Response | undefined;
  try {
    response = await jsonWrite(
      "schedule.action",
      `${url}/${id}`,
      typeof action === "string"
        ? { action }
        : "setModel" in action
          ? {
              action: "set_model",
              model: action.setModel,
              ...(action.thinking ? { thinking: action.thinking } : {}),
            }
          : "setFallbackModel" in action
            ? {
                action: "set_fallback_model",
                fallback_model: action.setFallbackModel,
                ...(action.fallbackThinking
                  ? { fallback_thinking: action.fallbackThinking }
                  : {}),
              }
            : "setConversationMode" in action
              ? {
                  action: "set_conversation_mode",
                  conversation_mode: action.setConversationMode,
                }
              : { action: "acknowledge_run", run: action.acknowledgeRun },
      csrf,
      { headers: scheduleHeaders },
    );
  } catch {
    response = undefined;
  }
  const conflict = response?.status === 409 ? response.clone() : undefined;
  const outcome = await writeOutcome(response);
  const selection =
    typeof action === "object" && "setModel" in action
      ? ({ key: "model", value: action.setModel } as const)
      : typeof action === "object" && "setFallbackModel" in action
        ? ({ key: "fallback_model", value: action.setFallbackModel } as const)
        : undefined;
  if (outcome.kind === "ok" && selection) {
    const reply = await readJSON(outcome.response, 1 << 20).catch(() => null);
    writes++;
    if (
      identity === identityGeneration &&
      validate(reply) &&
      reply.kind === "schedule_changed" &&
      reply.schedule?.id === id &&
      (reply.schedule[selection.key] ?? "") === selection.value
    ) {
      // The write reply confirms the model before a separate list read can
      // arrive. Don't replace the list's attention/run facts with this reply.
      if (state.kind === "ready") {
        const saved = reply.schedule;
        const next = saved[selection.key];
        set({
          ...state,
          list: {
            ...state.list,
            schedules: state.list.schedules.map((s) =>
              s.id === id
                ? selection.key === "model"
                  ? {
                      ...s,
                      model: next,
                      thinking: saved.thinking,
                    }
                  : {
                      ...s,
                      fallback_model: next,
                      fallback_thinking: saved.fallback_thinking,
                    }
                : s,
            ),
          },
        });
      }
      void refreshSchedules();
      return { kind: "ok" };
    }
    void refreshSchedules();
    return { kind: "uncertain" };
  }
  // Even a refused or uncertain write may have changed the list.
  writes++;
  const refresh = refreshSchedules();
  if (
    typeof action === "object" &&
    ("acknowledgeRun" in action || "setConversationMode" in action)
  )
    await refresh;
  if (
    outcome.kind === "refused" &&
    ["model_interactive_only", "capability_off"].includes(outcome.code) &&
    conflict
  ) {
    const reply = (await readJSON(conflict, 4096).catch(() => undefined)) as
      | { error?: { details?: { provider?: unknown; model?: unknown } } }
      | undefined;
    const choice = reply?.error?.details;
    if (
      typeof choice?.provider === "string" &&
      typeof choice.model === "string" &&
      choice.provider.length > 0 &&
      choice.model.length > 0
    )
      return { ...outcome, model: `${choice.provider}/${choice.model}` };
  } else {
    void conflict?.body?.cancel().catch(() => {});
  }
  if (outcome.kind !== "ok") return outcome;
  try {
    const reply = (await readJSON(outcome.response, 1 << 20)) as {
      run?: ScheduleRun;
    };
    return { kind: "ok", run: reply?.run };
  } catch {
    return { kind: "ok" };
  }
}

export async function scheduleDefault(
  id: string,
  signal: AbortSignal,
): Promise<ScheduleModelChoice | undefined> {
  const response = await fetch(`${url}/${id}`, {
    credentials: "same-origin",
    cache: "no-store",
    headers: thinkingHeaders,
    signal,
  });
  if (!response.ok) return undefined;
  const value = (await readJSON(response, 4096)) as {
    schema_version?: unknown;
    default_selection?: unknown;
  } | null;
  if (value?.schema_version === 1 && validateDefault(value.default_selection))
    return value.default_selection;
}

/** How many schedules need the person; 0 while unknown. */
export function useSchedulesCount(on: boolean): number {
  const state = useSchedules(on, 60_000);
  return state.kind === "ready"
    ? state.list.schedules.filter(needsYou).length
    : 0;
}
