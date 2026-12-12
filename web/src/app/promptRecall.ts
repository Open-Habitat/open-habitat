import { messageText } from "../components/AttachmentChips";
import type { HistoryEntry } from "./history";

export type ReadPrompt = (
  from: string | undefined,
  direction: -1 | 1,
) => { key: string; text: string } | undefined;

function ownPrompt(entry: HistoryEntry, participant?: string) {
  if (participant !== undefined) {
    const fact = entry.participant_message;
    return fact?.subject === participant ? fact.text : undefined;
  }
  if (
    entry.kind !== "user" ||
    entry.participant_message ||
    entry.agent_message ||
    entry.scheduled_run ||
    !entry.content.complete
  )
    return;
  const text = messageText(
    entry.content.text,
    entry.blocks?.some((block) => block.type === "image"),
  );
  return entry.skill
    ? `/skill:${entry.skill.name}${text ? ` ${text}` : ""}`
    : text;
}

/** Read the loaded window on keypress. Native keys keep the cursor stable
 * when another page is prepended or a newer message arrives. */
export function loadedPrompts(
  entries: readonly HistoryEntry[],
  participant?: string,
): ReadPrompt {
  return (from, direction) => {
    const start =
      from === undefined
        ? entries.length
        : entries.findIndex((entry) => entry.entry_key === from);
    if (start < 0) return;
    for (
      let i = start + direction;
      i >= 0 && i < entries.length;
      i += direction
    ) {
      const entry = entries[i];
      const text = ownPrompt(entry, participant);
      if (text?.trim()) return { key: entry.entry_key, text };
    }
  };
}
