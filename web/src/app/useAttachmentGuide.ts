import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import { messageText, splitAttachments } from "../components/AttachmentChips";
import { getPinnedHeld, releaseExplanation } from "../components/pinnedState";
import type { ShowOffer, TaskPresentation } from "./agentShow";
import type { HistoryEntry } from "./history";
import { lastUserKey, type SendObservationValue } from "./sentMessages";

export type AttachmentGuide = {
  id: string;
  outcome?: "pending" | "rejected" | "uncertain";
  reason?: string;
  stop: () => void;
};

type Active = { offer: ShowOffer; before?: string; afterEntry?: string };
const empty: ReadonlySet<string> = new Set();

export function repliesToGuide(
  entries: readonly HistoryEntry[],
  prompt: string,
  reply: string,
) {
  if (prompt === reply) return true;
  const start = entries.findIndex((entry) => entry.entry_key === prompt);
  if (start < 0) return false;
  for (const entry of entries.slice(start + 1)) {
    if (entry.kind === "user" && !entry.entry_type) return false;
    if (entry.kind === "assistant" && entry.entry_key === reply) return true;
  }
  return false;
}
type Local = {
  scope: string;
  active?: Active;
  stopped: ReadonlySet<string>;
  done: ReadonlySet<string>;
  announcement?: "sent" | "stopped";
};

/** Only this conversation's existing send observation can settle a guide.
 * Starting a guide does not subscribe the agent or issue any command. */
export function useAttachmentGuide(
  scope: string | undefined,
  unavailable: string | undefined,
  send: SendObservationValue | undefined,
  receipt: string | undefined,
  entries: readonly HistoryEntry[],
) {
  const [record, setRecord] = useState<Local>();
  const local = record?.scope === scope ? record : undefined;
  const active = local?.active;
  const done = local?.done ?? empty;
  const command = send?.command;
  const latest = useRef({ scope, unavailable, command, entries });
  useLayoutEffect(() => {
    latest.current = { scope, unavailable, command, entries };
  });
  useLayoutEffect(() => {
    setRecord((old) => (old?.scope === scope ? old : undefined));
  }, [scope]);

  const start = useCallback((offer: ShowOffer, automatic: boolean) => {
    const { scope, unavailable, command, entries } = latest.current;
    if (!scope || unavailable || (automatic && getPinnedHeld())) return false;
    if (!automatic) releaseExplanation("close");
    setRecord((record) => {
      const old =
        record?.scope === scope
          ? record
          : { scope, done: empty, stopped: empty };
      if (
        old.done.has(offer.id) ||
        old.active?.offer.id === offer.id ||
        (automatic && (old.active || old.stopped.has(offer.id)))
      )
        return old;
      return {
        ...old,
        announcement: undefined,
        active: {
          offer,
          before: command,
          afterEntry: lastUserKey(entries) || offer.prompt,
        },
      };
    });
    return true;
  }, []);

  const settle = useCallback((offer: string, finished: boolean) => {
    setRecord((old) => {
      if (old?.active?.offer.id !== offer) return old;
      return {
        ...old,
        active: undefined,
        announcement: finished ? "sent" : "stopped",
        stopped: new Set([...old.stopped, offer]),
        done: finished ? new Set([...old.done, offer]) : old.done,
      };
    });
  }, []);
  const after =
    active && command && command !== active.before ? send : undefined;
  const content = after && splitAttachments(after.text);
  const attachmentSend = !!(content?.text.trim() && content.attachments.length);
  // Native history can overtake the command/status reply. Only the exact
  // words and attachment URLs in a newer owner message confirm this send.
  const anchor = active?.afterEntry
    ? entries.findIndex((entry) => entry.entry_key === active.afterEntry)
    : -1;
  const arrived =
    attachmentSend &&
    after &&
    content &&
    after.state !== "rejected" &&
    anchor >= 0 &&
    entries.slice(anchor + 1).some((entry) => {
      if (
        entry.kind !== "user" ||
        entry.entry_type ||
        entry.participant_message ||
        entry.agent_message ||
        entry.scheduled_run ||
        !entry.content.complete
      )
        return false;
      const saved = splitAttachments(entry.content.text);
      return (
        messageText(entry.content.text).trim() ===
          messageText(after.text).trim() &&
        saved.attachments.length === content.attachments.length &&
        saved.attachments.every(
          (file, i) => file.url === content.attachments[i]?.url,
        )
      );
    });
  const finished = attachmentSend && (after?.state === "accepted" || !!arrived);
  // An explicit reply in the guide's turn can clarify it. Do not have a
  // model read drafts or guess whether an unthreaded message is related.
  const reply = after?.replyTo?.entry_key;
  const interrupted =
    !!active &&
    !!after &&
    !attachmentSend &&
    !after.replyTo?.clarify &&
    !(reply && repliesToGuide(entries, active.offer.prompt, reply));
  useLayoutEffect(() => {
    if (active && (finished || interrupted)) settle(active.offer.id, finished);
  }, [active, finished, interrupted, settle]);

  const id = active?.offer.id;
  const stop = useCallback(() => {
    if (id) settle(id, false);
  }, [id, settle]);
  const task = useMemo<TaskPresentation>(
    () => ({ current: id, done, reason: unavailable }),
    [id, done, unavailable],
  );
  const guide: AttachmentGuide | undefined =
    id && !finished && !interrupted
      ? {
          id,
          outcome:
            attachmentSend && after?.state !== "accepted"
              ? after?.state
              : undefined,
          reason: receipt || unavailable,
          stop,
        }
      : undefined;
  return { start, stop, task, guide, announcement: local?.announcement };
}
