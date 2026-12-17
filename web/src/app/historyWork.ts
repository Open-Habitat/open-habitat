import type { HistoryEntry } from "./history";
import { hiddenSessionEntry, sessionMarkers } from "./sessionSettings";

/** Native work membership, shared by the rendered feed and its reading anchors. */
export function historyWork(entries: HistoryEntry[]) {
  const order = new Map(entries.map((entry, index) => [entry, index]));
  const calls = new Map<string, HistoryEntry>();
  for (const entry of entries)
    if (entry.kind === "assistant")
      for (const block of entry.blocks ?? [])
        if (block.type === "toolCall" && block.tool_call_id)
          calls.set(block.tool_call_id, entry);
  const results = new Map<string, HistoryEntry>();
  for (const entry of entries)
    if (
      entry.kind === "tool" &&
      entry.tool_call_id &&
      calls.has(entry.tool_call_id)
    )
      results.set(entry.tool_call_id, entry);
  const markers = sessionMarkers(entries);
  const visible = entries.filter(
    (entry) =>
      !hiddenSessionEntry(entry, markers) &&
      (!entry.tool_call_id || results.get(entry.tool_call_id) !== entry),
  );
  const attachedTo = new Map<HistoryEntry, HistoryEntry>();
  const deferred = new Set<HistoryEntry>();
  let batch: { owner: HistoryEntry; through: number } | undefined;
  for (const entry of visible) {
    if (entry.schedule_change) {
      deferred.add(entry);
      continue;
    }
    // Pi saves the calls before executing them. A notice published before
    // the batch's results belongs beside its work, unlike a later offer.
    if (batch && (order.get(entry) ?? Infinity) < batch.through) {
      if (entry.notice) {
        attachedTo.set(entry, batch.owner);
        continue;
      }
      // Independent process notifications must not break up the work rail.
      if (entry.blocks?.some((block) => block.type === "process_event")) {
        deferred.add(entry);
        continue;
      }
    }
    if (entry.kind === "assistant") {
      let through = -1;
      for (const block of entry.blocks ?? []) {
        if (block.type !== "toolCall" || !block.tool_call_id) continue;
        const result = results.get(block.tool_call_id);
        // A running batch may have published output before saving a result.
        through = Math.max(
          through,
          result ? (order.get(result) ?? -1) : Infinity,
        );
      }
      batch = through >= 0 ? { owner: entry, through } : undefined;
    } else if (
      !entry.provider_limit?.warning &&
      (entry.kind === "user" ||
        entry.kind === "bash" ||
        entry.kind === "unknown" ||
        entry.kind === "rewind" ||
        markers.has(entry.entry_key) ||
        entry.conversation_line)
    )
      batch = undefined;
  }
  return { order, calls, results, markers, visible, attachedTo, deferred };
}
