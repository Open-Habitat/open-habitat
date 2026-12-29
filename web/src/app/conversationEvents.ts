import agentSection from "../../../contracts/v1/agent-section.schema.json";
import agentWake from "../../../contracts/v1/agent-wake.schema.json";
import annotations from "../../../contracts/v1/annotations.schema.json";
import command from "../../../contracts/v1/command.schema.json";
import common from "../../../contracts/v1/common.schema.json";
import editorSchema from "../../../contracts/v1/editor.schema.json";
import eventSchema from "../../../contracts/v1/event.schema.json";
import fileOfferSchema from "../../../contracts/v1/file-offer.schema.json";
import historySchema from "../../../contracts/v1/history.schema.json";
import noticeSchema from "../../../contracts/v1/notice.schema.json";
import operation from "../../../contracts/v1/operation.schema.json";
import processEventSchema from "../../../contracts/v1/process-event.schema.json";
import readPositionSchema from "../../../contracts/v1/read-position.schema.json";
import snapshotSchema from "../../../contracts/v1/snapshot.schema.json";
import turnMark from "../../../contracts/v1/turn-mark.schema.json";
import viewSchema from "../../../contracts/v1/view.schema.json";
import workspaceChangeSchema from "../../../contracts/v1/workspace-change.schema.json";
import workspaceSubscriptions from "../../../contracts/v1/workspace-subscriptions.schema.json";
import type { Event as WireEvent } from "../contracts/v1.generated";
import { liveText } from "../i18n";
import { conversationEventsText } from "../text/conversationEvents";
import type { BashFailure } from "./bashFailure";
import type { HistoryEntry } from "./history";
import { LazyAjv } from "./lazyAjv";

export const conversationEventKinds = eventSchema.properties.kind.enum;

const txt = liveText(conversationEventsText);

const ajv = new LazyAjv({ strict: false, addFormats: true });
ajv.addSchema(processEventSchema);
ajv.addSchema(noticeSchema);
ajv.addSchema(viewSchema);
ajv.addSchema(fileOfferSchema);
ajv.addSchema(editorSchema);
for (const schema of [
  common,
  readPositionSchema,
  annotations,
  command,
  operation,
  eventSchema,
  historySchema,
  snapshotSchema,
  turnMark,
  agentSection,
  agentWake,
  workspaceChangeSchema,
  workspaceSubscriptions,
])
  ajv.addSchema(schema);
const validate = ajv.getSchema(eventSchema.$id);
export type ConversationEvent = WireEvent & {
  event_id: string;
  emitted_at: string;
  cursor: string;
  server_instance_id: string;
  sequence: number;
  kind: string;
  resource: { agent_id?: string };
  native_key?: string;
  payload: Record<string, unknown>;
};
const cursorPattern = /^ev1:([0-9a-fA-F-]{36}):(0|[1-9][0-9]*)$/;
export function cursorParts(cursor: string): {
  instance: string;
  sequence: number;
} {
  const parts = cursorPattern.exec(cursor);
  const sequence = Number(parts?.[2]);
  if (!parts || !Number.isSafeInteger(sequence))
    throw new Error("invalid cursor");
  return { instance: parts[1], sequence };
}
/** A running `!` command's streamed output outlives Pi's turn: only the
 * command's own history entry (kind bash) supersedes it. */
export function commandOutput<T extends { kind: string }>(fragments: T[]): T[] {
  return fragments.filter((fragment) => fragment.kind === "bash.output");
}
/** Pi's compaction markers are no part of the answer: a saved answer leaves
 * them, so the conversation still says how a compaction after it ended. */
const compactionMarker = (fragment: {
  kind: string;
  payload?: Record<string, unknown>;
}) =>
  fragment.kind === "pi.marker" &&
  (fragment.payload?.marker === "compaction_start" ||
    fragment.payload?.marker === "compaction_end");
export function keptAfterAnswer<
  T extends { kind: string; payload?: Record<string, unknown> },
>(fragments: T[]): T[] {
  return fragments.filter(
    (fragment) =>
      fragment.kind === "bash.output" ||
      compactionMarker(fragment) ||
      usageWarningFrame(fragment),
  );
}
const usageWarningFrame = (fragment: {
  kind: string;
  payload?: Record<string, unknown>;
}) =>
  fragment.kind === "extension.visible" &&
  !!(fragment.payload?.provider_limit as HistoryEntry["provider_limit"])
    ?.warning;

export function parseConversationEvent(raw: string): ConversationEvent {
  // SSE is bounded by bytes, not UTF-16 code units. A non-ASCII frame can
  // exceed the transport cap while its JavaScript string length still fits.
  if (
    raw.length > 1024 * 1024 ||
    new TextEncoder().encode(raw).length > 1024 * 1024
  )
    throw new Error("oversize event");
  const value: unknown = JSON.parse(raw);
  if (!validate(value)) throw new Error("invalid event");
  const frame = value as ConversationEvent;
  const cursor = cursorParts(frame.cursor);
  if (
    cursor.instance !== frame.server_instance_id ||
    cursor.sequence !== frame.sequence
  )
    throw new Error("mismatched cursor");
  return frame;
}
// The daemon's live-tail frame bound (and the snapshot's live_tail maxItems):
// a run's structure stays live until it settles, about eight fragments per
// tool call, so the bound covers runs of over a hundred tool calls.
export const liveTailFragments = 1000;
const textKinds = new Set([
  "assistant.delta",
  "assistant.thinking.delta",
  "assistant.toolcall.delta",
  "bash.output",
]);
export type ToolTiming = {
  startedAt: number;
  finishedAt?: number;
};

function completedTiming(
  startedAt: number | undefined,
  event: ConversationEvent,
) {
  const finishedAt = eventTime(event);
  return startedAt !== undefined && finishedAt !== undefined
    ? { startedAt, finishedAt }
    : undefined;
}

// Keep only the timing fact when native history replaces a live card.
// Native history has no per-call start time from which to rebuild it.
export function mergeFinishedTools(
  previous: LiveTurn["finishedTools"],
  incoming: LiveTurn["finishedTools"],
) {
  if (!previous?.size) return incoming;
  if (!incoming?.size) return previous;
  const merged = new Map(previous);
  for (const [key, timing] of incoming) {
    merged.delete(key);
    merged.set(key, timing);
  }
  for (const key of merged.keys()) {
    if (merged.size <= liveTailFragments) break;
    merged.delete(key);
  }
  return merged;
}

function eventTime(event: ConversationEvent) {
  const at = Date.parse(event.emitted_at);
  return Number.isFinite(at) ? at : undefined;
}

export type LiveTurn = {
  cursor: string;
  instance: string;
  sequence: number;
  fragments: ConversationEvent[];
  // The provisional fragments are incomplete and are not shown.
  truncated: boolean;
  // Events for this agent were missed; native history is read again.
  missed?: boolean;
  finishedTools?: ReadonlyMap<string, ToolTiming>;
};
export function initialTurn(
  cursor: string,
  tail: ConversationEvent[] = [],
): LiveTurn {
  const { instance, sequence } = cursorParts(cursor);
  // Snapshot and tail are copied under the same server journal lock. Do not
  // mistake a provisional tail for native history or a command receipt.
  if (
    tail.some(
      (event) =>
        event.server_instance_id !== instance || event.sequence > sequence,
    )
  )
    throw new Error("invalid tail");
  const starts = new Map<string, number | undefined>();
  const finishedTools = new Map<string, ToolTiming>();
  for (const event of tail) {
    const callId = event.payload.tool_call_id as string;
    if (event.kind === "tool.started") starts.set(callId, eventTime(event));
    else if (event.kind === "tool.finished") {
      const timing = completedTiming(starts.get(callId), event);
      if (timing) finishedTools.set(callId, timing);
    }
  }
  return {
    cursor,
    instance,
    sequence,
    fragments: tail,
    truncated: false,
    finishedTools: finishedTools.size ? finishedTools : undefined,
  };
}
export function applyTurnEvent(
  turn: LiveTurn,
  event: ConversationEvent,
  agentId: string,
): { turn: LiveTurn; entry?: HistoryEntry; recover?: "snapshot" | "history" } {
  if (
    event.server_instance_id !== turn.instance ||
    event.sequence !== turn.sequence + 1
  )
    return { turn, recover: "snapshot" };
  const next = { ...turn, cursor: event.cursor, sequence: event.sequence };
  if (event.kind === "snapshot.invalidated") {
    if (event.resource.agent_id && event.resource.agent_id !== agentId)
      return { turn: next };
    return {
      turn: next,
      recover:
        event.payload.reason === "ring_truncated" ? "history" : "snapshot",
    };
  }
  if (event.resource.agent_id !== agentId) return { turn: next };
  if (event.kind === "tool.finished") {
    const callId = event.payload.tool_call_id as string;
    const start = turn.fragments.findLast(
      (fragment) =>
        fragment.kind === "tool.started" &&
        fragment.payload.tool_call_id === callId,
    );
    const timing = start && completedTiming(eventTime(start), event);
    if (timing)
      next.finishedTools = mergeFinishedTools(
        turn.finishedTools,
        new Map([[callId, timing]]),
      );
  }
  if (event.kind === "turn.settled" && event.payload.state === "no_reply")
    return {
      turn: { ...next, fragments: [], truncated: false },
      recover: "history",
    };
  if (event.kind === "process.notification")
    return { turn: next, recover: "history" };
  if (event.kind === "history.entry") {
    const payload = event.payload;
    const entry: HistoryEntry = {
      entry_key: payload.entry_key as string,
      timestamp: payload.timestamp as string | undefined,
      skill: payload.skill as HistoryEntry["skill"],
      reply_to: payload.reply_to as HistoryEntry["reply_to"],
      notice: payload.notice as HistoryEntry["notice"],
      restart: payload.restart as HistoryEntry["restart"],
      wait_reminder: payload.wait_reminder as HistoryEntry["wait_reminder"],
      scheduled_wake: payload.scheduled_wake as HistoryEntry["scheduled_wake"],
      scheduled_run: payload.scheduled_run as HistoryEntry["scheduled_run"],
      schedule_change:
        payload.schedule_change as HistoryEntry["schedule_change"],
      upgrade_notice: payload.upgrade_notice as HistoryEntry["upgrade_notice"],
      participant_message:
        payload.participant_message as HistoryEntry["participant_message"],
      conversation_line:
        payload.conversation_line as HistoryEntry["conversation_line"],
      runs_moved: payload.runs_moved as HistoryEntry["runs_moved"],
      kind: payload.entry_kind as HistoryEntry["kind"],
      content: payload.content as HistoryEntry["content"],
      blocks: payload.blocks as HistoryEntry["blocks"],
      tool_call_id: payload.tool_call_id as string | undefined,
      is_error: payload.is_error as boolean | undefined,
      failure_cause: payload.failure_cause as BashFailure | undefined,
      tool_outcomes: payload.tool_outcomes as HistoryEntry["tool_outcomes"],
      stop_reason: payload.stop_reason as string | undefined,
      ai_rule: payload.ai_rule as HistoryEntry["ai_rule"],
      refused_by: payload.refused_by as HistoryEntry["refused_by"],
      turn_failure: payload.turn_failure as HistoryEntry["turn_failure"],
      provider_limit: payload.provider_limit as HistoryEntry["provider_limit"],
      provider_limit_supersedes:
        payload.provider_limit_supersedes as HistoryEntry["provider_limit_supersedes"],
      model: payload.model as string | undefined,
      model_provider: payload.model_provider as string | undefined,
      context_tokens: payload.context_tokens as number | undefined,
      entry_type: payload.entry_type as HistoryEntry["entry_type"],
      exit_code: payload.exit_code as number | undefined,
      cancelled: payload.cancelled as boolean | undefined,
      output_truncated: payload.output_truncated as boolean | undefined,
      exclude_from_context: payload.exclude_from_context as boolean | undefined,
      truncated_blocks: payload.truncated_blocks as boolean | undefined,
      native_revision: payload.native_revision as string | undefined,
    };
    // Saved assistant blocks supersede their streamed content. A saved tool
    // result supersedes only that call; other concurrent calls remain live.
    // A message whose calls already ran was streamed before their execution:
    // what came after (the next message) stays until its own entry arrives,
    // as when a finished run delivers all its entries at once.
    const calls = new Set(
      entry.blocks?.flatMap((block) =>
        block.type === "toolCall" && block.tool_call_id
          ? [block.tool_call_id]
          : [],
      ),
    );
    const ran = turn.fragments.findIndex(
      (fragment) =>
        fragment.kind.startsWith("tool.") &&
        calls.has(fragment.payload.tool_call_id as string),
    );
    const fragments =
      entry.kind === "tool" && entry.tool_call_id
        ? turn.fragments.filter(
            (fragment) =>
              fragment.payload.tool_call_id !== entry.tool_call_id &&
              !(
                fragment.kind === "assistant.toolcall.delta" &&
                turn.fragments.some(
                  (end) =>
                    end.kind === "assistant.toolcall.end" &&
                    end.payload.tool_call_id === entry.tool_call_id &&
                    end.payload.content_index ===
                      fragment.payload.content_index,
                )
              ),
          )
        : entry.kind === "assistant"
          ? ran < 0
            ? keptAfterAnswer(turn.fragments)
            : [
                ...keptAfterAnswer(turn.fragments.slice(0, ran)),
                ...turn.fragments.slice(ran),
              ]
          : entry.kind === "bash"
            ? turn.fragments.filter(
                (fragment) => fragment.kind !== "bash.output",
              )
            : entry.provider_limit?.warning
              ? turn.fragments.filter(
                  (fragment) =>
                    !usageWarningFrame(fragment) ||
                    fragment.payload.key !== entry.entry_key,
                )
              : turn.fragments;
    return { turn: { ...next, fragments, truncated: false }, entry };
  }
  if (
    [
      "assistant.delta",
      "assistant.thinking.delta",
      "tool.started",
      "tool.finished",
      "tool.updated",
      "assistant.toolcall.delta",
      "assistant.toolcall.end",
      "bash.output",
      "pi.lifecycle",
      "pi.marker",
      "pi.retry",
      "extension.visible",
      "unknown.native",
    ].includes(event.kind)
  ) {
    // A new model turn starts a provisional message from its beginning, so a
    // tail given up earlier in a long run is complete again from here.
    if (
      turn.truncated &&
      event.kind === "pi.lifecycle" &&
      event.payload.signal === "turn_start"
    )
      return { turn: { ...next, fragments: [event], truncated: false } };
    const fragments =
      event.kind === "tool.updated"
        ? turn.fragments.filter(
            (fragment) =>
              !(
                fragment.kind === "tool.updated" &&
                fragment.payload.tool_call_id === event.payload.tool_call_id
              ),
          )
        : turn.fragments;
    // Streamed text extends the fragment it continues, keeping that
    // fragment's identity, so the bound counts structure rather than seconds.
    const last = fragments.at(-1);
    if (
      last &&
      textKinds.has(event.kind) &&
      last.kind === event.kind &&
      last.payload.content_index === event.payload.content_index &&
      typeof last.payload.text === "string" &&
      typeof event.payload.text === "string"
    )
      return {
        turn: {
          ...next,
          fragments: [
            ...fragments.slice(0, -1),
            {
              ...last,
              payload: {
                ...last.payload,
                text: last.payload.text + event.payload.text,
              },
            },
          ],
        },
      };
    if (fragments.length >= liveTailFragments)
      return {
        turn: { ...next, fragments: [], truncated: true },
        recover: "history",
      };
    return { turn: { ...next, fragments: [...fragments, event] } };
  }
  return { turn: next };
}
// What native history saves of a model turn: its streamed message and the
// tool calls it ran. Signals, extension status and a `!` command's output
// are not saved there and stay live.
const savedKinds = new Set([
  "assistant.delta",
  "assistant.thinking.delta",
  "assistant.toolcall.delta",
  "assistant.toolcall.end",
  "tool.started",
  "tool.updated",
  "tool.finished",
]);
/** Retires the streamed content of the model turns that had ended when a
 * native history read began. Pi writes each message as it ends, before its
 * turn ends, but the daemon publishes a run's entries only once the whole
 * run settles. A run goes on past a reply when Pi takes a queued message, so
 * a read made meanwhile already shows the reply and the person's next
 * message, and the reply's streamed copy would be drawn again after them. */
export function retireEndedTurns(
  turn: LiveTurn,
  read: { instance: string; sequence: number },
): LiveTurn {
  if (turn.truncated || read.instance !== turn.instance) return turn;
  const ended = turn.fragments.findLastIndex(
    (event) =>
      event.sequence <= read.sequence &&
      event.kind === "pi.lifecycle" &&
      (event.payload.signal === "turn_end" ||
        event.payload.signal === "agent_end"),
  );
  if (ended < 0) return turn;
  const before = turn.fragments.slice(0, ended);
  const kept = before.filter((event) => !savedKinds.has(event.kind));
  if (kept.length === before.length) return turn;
  return { ...turn, fragments: [...kept, ...turn.fragments.slice(ended)] };
}
export function provisionalItems(turn: LiveTurn) {
  if (turn.truncated) return [];
  const items: {
    id: string;
    kind: string;
    text: string;
    index?: number;
    callId?: string;
    name?: string;
    state?: string;
    arguments?: string;
    output?: string;
    lastOutputAt?: number;
    startedSequence?: number;
    failureCause?: BashFailure;
    serviceOutcomes?: HistoryEntry["tool_outcomes"];
    timing?: ToolTiming;
    providerLimit?: HistoryEntry["provider_limit"];
    entryKey?: string;
  }[] = [];
  const tools = new Map<string, number>();
  const calls = new Map<number, number>();
  const extensions = new Map<string, number>();
  for (const event of turn.fragments) {
    if (
      event.kind === "assistant.delta" ||
      event.kind === "assistant.thinking.delta"
    ) {
      const index =
        typeof event.payload.content_index === "number"
          ? event.payload.content_index
          : 0;
      const last = items.at(-1);
      const kind =
        event.kind === "assistant.thinking.delta" ? "thinking" : "assistant";
      if (last?.kind === kind && last.index === index)
        last.text += event.payload.text;
      else
        items.push({
          id: `live-text-${event.event_id}`,
          kind,
          text: event.payload.text as string,
          index,
        });
    } else if (
      event.kind === "assistant.toolcall.delta" ||
      event.kind === "assistant.toolcall.end"
    ) {
      const index = event.payload.content_index as number;
      const position = calls.get(index);
      const argument = (event.payload.text as string | undefined) ?? "";
      if (position === undefined) {
        calls.set(index, items.length);
        items.push({
          id: `live-call-${event.event_id}`,
          kind: "tool",
          text: txt.toolCall,
          index,
          arguments: argument,
        });
      } else {
        items[position].arguments = event.kind.endsWith("end")
          ? argument
          : (items[position].arguments ?? "") + argument;
      }
      if (event.kind.endsWith("end")) {
        const slot = calls.get(index);
        calls.delete(index); // indices restart with each assistant message
        if (slot === undefined) continue;
        const item = items[slot];
        item.name = event.payload.tool_name as string;
        item.text = txt.called(item.name);
        item.state = "called";
        const key = event.payload.tool_call_id as string;
        item.callId = key;
        tools.set(key, slot);
      }
    } else if (event.kind === "bash.output") {
      const last = items.at(-1);
      if (last?.kind === "bash") {
        last.text += event.payload.text as string;
      } else
        items.push({
          id: `live-bash-${event.event_id}`,
          kind: "bash",
          text: event.payload.text as string,
        });
    } else if (event.kind === "extension.visible") {
      const key = `${event.payload.method}:${event.payload.key}`;
      const position = extensions.get(key);
      if (position !== undefined) items[position].kind = "hidden";
      extensions.delete(key);
      if (!event.payload.clear) {
        extensions.set(key, items.length);
        const providerLimit = event.payload
          .provider_limit as HistoryEntry["provider_limit"];
        items.push({
          id: `live-extension-${key}`,
          // A terminal notice can arrive before Pi saves the failed reply.
          // The saved assistant entry supersedes the live notice.
          kind: providerLimit ? "provider-limit" : "extension",
          name: key,
          text: (event.payload.text as string | undefined) ?? "",
          providerLimit,
          entryKey: usageWarningFrame(event)
            ? (event.payload.key as string)
            : undefined,
        });
      }
    } else if (
      event.kind === "pi.lifecycle" ||
      event.kind === "pi.marker" ||
      event.kind === "pi.retry"
    ) {
      const signal = (event.payload.signal ?? event.payload.marker) as string;
      if (
        ![
          "turn_start",
          "turn_end",
          "agent_start",
          "agent_end",
          "agent_settled",
          "entry_appended",
          // Native metadata already belongs to the title/settings, not to a
          // temporary stage below the answer while history catches up.
          "session_info_changed",
          "thinking_level_changed",
          // The conversation's compaction notice says these in words.
          "compaction_start",
          "compaction_end",
          // A stop is not a failure; the stopped turn's own mark says it.
          "message_aborted",
          // Only the active retry has a user-facing row; these are not history.
          "auto_retry_start",
          "auto_retry_end",
        ].includes(signal)
      )
        items.push({
          id: `live-signal-${event.event_id}`,
          kind: "signal",
          text: `${signal}${event.payload.text ? ` · ${event.payload.text}` : ""}`,
        });
    } else if (event.kind.startsWith("tool.")) {
      const key = event.payload.tool_call_id as string;
      const label =
        (txt.toolStates as Record<string, string>)[
          event.payload.state as string
        ] ?? txt.toolStateUnknown;
      const text = `${event.payload.tool_name} · ${label}`;
      const position = tools.get(key);
      if (position === undefined) {
        tools.set(key, items.length);
        items.push({
          id: `live-tool-${key}`,
          kind: "tool",
          text,
          name: event.payload.tool_name as string,
          callId: key,
          state: event.payload.state as string,
          arguments: event.payload.arguments as string | undefined,
          output: event.payload.text as string | undefined,
          failureCause: event.payload.failure_cause as BashFailure | undefined,
          serviceOutcomes: event.payload
            .tool_outcomes as HistoryEntry["tool_outcomes"],
        });
      } else {
        items[position].text = text;
        items[position].state = event.payload.state as string;
        items[position].failureCause = event.payload.failure_cause as
          | BashFailure
          | undefined;
        items[position].serviceOutcomes = event.payload
          .tool_outcomes as HistoryEntry["tool_outcomes"];
        items[position].name = event.payload.tool_name as string;
        if (event.payload.arguments)
          items[position].arguments = event.payload.arguments as string;
        if (event.payload.text)
          items[position].output = event.payload.text as string;
      }
      const item = items[position ?? items.length - 1];
      if (event.kind === "tool.started") {
        const startedAt = eventTime(event);
        item.startedSequence = event.sequence;
        if (startedAt !== undefined) item.timing = { startedAt };
      } else if (event.kind === "tool.updated" && event.payload.text) {
        item.lastOutputAt = eventTime(event);
      } else if (event.kind === "tool.finished") {
        item.timing = turn.finishedTools?.get(key);
      }
    }
  }
  // A retry starts a new native agent/turn inside the same unsettled run.
  // Neither that start nor an agent_end that will retry ends the episode.
  const retryBoundary = turn.fragments.findLast(
    (event) =>
      (event.kind === "pi.lifecycle" &&
        (event.payload.signal === "agent_settled" ||
          event.payload.signal === "message_aborted")) ||
      (event.kind === "pi.retry" &&
        ["auto_retry_start", "auto_retry_end"].includes(
          event.payload.signal as string,
        )),
  );
  if (
    retryBoundary?.kind === "pi.retry" &&
    retryBoundary.payload.signal === "auto_retry_start"
  ) {
    items.push({ id: "live-model-retry", kind: "model-retry", text: "" });
  }
  return items.filter((item) => item.kind !== "hidden");
}
