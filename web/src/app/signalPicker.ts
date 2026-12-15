import type { MessagingChat, MessagingView } from "./messagingSettings";

export type ActivityFilter = "all" | "7" | "30" | "unknown";

export function chatSearchKey(value: string) {
  return value.trim().normalize("NFC").toLowerCase();
}

const isNumber = (label: string) => /^\+\d+$/.test(label);
export const chatNumber = (chat: MessagingChat) =>
  chat.number ?? (isNumber(chat.label) ? chat.label : undefined);
export const unnamed = (chat: MessagingChat) =>
  !chat.group && chat.label === chatNumber(chat);

export function signalMatches(
  chats: MessagingChat[],
  search: string,
  activity: ActivityFilter,
  now: number,
) {
  const query = chatSearchKey(search);
  const digits = /^[+\d\s().-]+$/.test(query) ? query.replace(/\D/g, "") : "";
  return chats.filter((chat) => {
    if (activity !== "all") {
      if (chat.group) return false;
      if (
        activity === "unknown"
          ? chat.last_activity !== undefined
          : chat.last_activity === undefined ||
            chat.last_activity < now - Number(activity) * 86_400_000
      )
        return false;
    }
    if (!query) return true;
    return (
      (!unnamed(chat) && chatSearchKey(chat.label).includes(query)) ||
      (chat.profile_name !== undefined &&
        chatSearchKey(chat.profile_name).includes(query)) ||
      (digits.length >= 3 && chatNumber(chat)?.includes(digits) === true)
    );
  });
}

export function canPick(chat: MessagingChat, state: MessagingView["state"]) {
  return !chat.group && (state !== "unavailable" || chat.selected);
}

export function twinNames(chats: MessagingChat[]) {
  const seen = new Set<string>();
  const twins = new Set<string>();
  for (const chat of chats) {
    if (chat.group || unnamed(chat)) continue;
    const name = chatSearchKey(chat.label);
    if (seen.has(name)) twins.add(name);
    seen.add(name);
  }
  return twins;
}

export function twinNumberTail(chat: MessagingChat, chats: MessagingChat[]) {
  const number = chatNumber(chat)?.replace(/\D/g, "");
  if (!number) return undefined;
  const name = chatSearchKey(chat.label);
  const peers = chats
    .filter(
      (other) =>
        other.id !== chat.id &&
        !other.group &&
        !unnamed(other) &&
        chatSearchKey(other.label) === name,
    )
    .map((other) => chatNumber(other)?.replace(/\D/g, ""));
  // The number cannot distinguish these contacts; use the other display hints.
  if (peers.includes(number)) return undefined;
  let length = 4;
  while (
    length < number.length &&
    peers.some((other) => other?.slice(-length) === number.slice(-length))
  ) {
    length++;
  }
  return number.slice(-length);
}

export function hasUnsavablePicks(view: MessagingView, picks: string[]) {
  const eligible = new Set(
    view.chats
      .filter((chat) => canPick(chat, view.state))
      .map((chat) => chat.id),
  );
  return picks.some((id) => !eligible.has(id));
}

export type ChatDraft = {
  picks: string[];
  batch?: { added: string[]; count: number };
};

export function togglePick(
  draft: ChatDraft,
  id: string,
  checked: boolean,
): ChatDraft {
  if (checked === draft.picks.includes(id)) return draft;
  return {
    ...draft,
    picks: checked
      ? [...draft.picks, id]
      : draft.picks.filter((pick) => pick !== id),
    // Undo must not change a later explicit choice for this id.
    batch: draft.batch && {
      ...draft.batch,
      added: draft.batch.added.filter((pick) => pick !== id),
    },
  };
}

export function bulkPick(draft: ChatDraft, matches: string[]): ChatDraft {
  const added = [...new Set(matches)].filter((id) => !draft.picks.includes(id));
  if (!added.length) return draft;
  return {
    picks: [...draft.picks, ...added],
    batch: { added, count: added.length },
  };
}

export function undoBulk(draft: ChatDraft): ChatDraft {
  const batch = draft.batch;
  return batch
    ? { picks: draft.picks.filter((id) => !batch.added.includes(id)) }
    : draft;
}

export function refreshSignalChats(
  previous: MessagingChat[],
  next: MessagingChat[],
  previousNames: ReadonlyMap<string, string>,
) {
  const remaining = new Map(next.map((chat) => [chat.id, chat]));
  const chats: MessagingChat[] = [];
  const renamed = new Map<string, string>();
  for (const chat of previous) {
    const updated = remaining.get(chat.id);
    if (!updated) continue;
    chats.push(updated);
    remaining.delete(chat.id);
    const was =
      previousNames.get(chat.id) ?? (unnamed(chat) ? chat.label : undefined);
    if (was && !unnamed(updated)) renamed.set(chat.id, was);
  }
  return { chats: [...chats, ...remaining.values()], renamed };
}
