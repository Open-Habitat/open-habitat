import { useCallback, useEffect, useRef, useState } from "react";
import {
  type ReturnedReply,
  resolveUndelivered,
  type Status,
} from "./conversations";
import type { ConversationDraft } from "./useConversationDraft";

/** A message the daemon returned to this tab's field and keeps until the
 * person sends or removes it. */
export type ReturnedItem = {
  message_id: string;
  text: string;
  reply_to?: ReturnedReply;
};

function returnedReply(
  items: readonly ReturnedItem[],
): ReturnedReply | undefined {
  if (!items.length) return undefined;
  let found: ReturnedReply | undefined;
  for (const item of items) {
    const reply = item.reply_to;
    if (!reply) return undefined;
    if (!found) found = reply;
    else if (
      found.entry_key !== reply.entry_key ||
      found.excerpt !== reply.excerpt ||
      !!found.question !== !!reply.question
    )
      return undefined;
  }
  return found;
}

type ReturnedRecord = {
  items: ReturnedItem[];
  before: string;
  draft: string;
  seen?: string[];
  edited?: boolean;
  detached?: boolean;
  replaced?: boolean;
  /** The field carries each answer's question inline as a Markdown quote. */
  inline?: boolean;
};

function recordReply(rec: ReturnedRecord | undefined) {
  if (!rec || rec.inline || rec.before !== "") return undefined;
  return returnedReply(rec.items);
}

function quoteQuestion(excerpt: string): string {
  return `> ${excerpt.trim().replace(/\n/g, "\n> ")}`;
}

function returnedOnly(rec: ReturnedRecord, text: string) {
  return (
    rec.before === "" &&
    !rec.edited &&
    text === returnedFieldText(rec.items, rec.before)
  );
}

/** The returned texts as the field shows them. When the field's one quote
 * slot covers every item, the texts stay plain and the composer quote names
 * it; otherwise each answer carries its question as a Markdown quote above
 * it, in the order they were sent. */
function returnedFieldText(
  items: readonly ReturnedItem[],
  before: string,
): string {
  const carried = before === "" && returnedReply(items) !== undefined;
  return items
    .map((item) => {
      if (carried) return item.text;
      const excerpt = item.reply_to?.excerpt.trim();
      if (!excerpt) return item.text;
      return `${quoteQuestion(excerpt)}\n\n${item.text}`;
    })
    .join("\n\n");
}

function returnedInline(
  items: readonly ReturnedItem[],
  before: string,
): boolean {
  return (
    !(before === "" && returnedReply(items) !== undefined) &&
    items.some((item) => !!item.reply_to?.excerpt.trim())
  );
}

function readRecord(key: string): ReturnedRecord | undefined {
  if (!key) return undefined;
  try {
    const v: unknown = JSON.parse(sessionStorage.getItem(key) ?? "null");
    if (
      !v ||
      typeof v !== "object" ||
      typeof (v as ReturnedRecord).before !== "string" ||
      typeof (v as ReturnedRecord).draft !== "string" ||
      !Array.isArray((v as ReturnedRecord).items) ||
      !(v as ReturnedRecord).items.length ||
      !(v as ReturnedRecord).items.every(
        (i) =>
          i &&
          typeof i === "object" &&
          typeof i.message_id === "string" &&
          typeof i.text === "string" &&
          ((i as ReturnedItem).reply_to === undefined ||
            (typeof (i as ReturnedItem).reply_to === "object" &&
              (i as ReturnedItem).reply_to !== null &&
              typeof (i as ReturnedItem).reply_to?.entry_key === "string" &&
              typeof (i as ReturnedItem).reply_to?.excerpt === "string" &&
              ((i as ReturnedItem).reply_to?.question === undefined ||
                typeof (i as ReturnedItem).reply_to?.question === "boolean"))),
      )
    )
      return undefined;
    const seen = (v as ReturnedRecord).seen;
    return {
      items: (v as ReturnedRecord).items,
      before: (v as ReturnedRecord).before,
      draft: (v as ReturnedRecord).draft,
      seen:
        Array.isArray(seen) && seen.every((x) => typeof x === "string")
          ? seen
          : [],
      ...((v as ReturnedRecord).edited ? { edited: true } : {}),
      ...((v as ReturnedRecord).detached ? { detached: true } : {}),
      ...((v as ReturnedRecord).replaced ? { replaced: true } : {}),
      ...((v as ReturnedRecord).inline ? { inline: true } : {}),
    };
  } catch {
    return undefined;
  }
}

/** Ties returned-to-field texts to the daemon's undelivered messages. The
 * daemon owns each text, so sending replaces its copy in the same write,
 * another tab's send or removal retracts an untouched field, and deleting the
 * text resolves the daemon's copy. */
export function useReturnedMessages({
  identity,
  id,
  csrf,
  current,
  draftSource,
  draftNow,
  changeDraft,
  restoreReply,
  onLogin,
}: {
  identity: string;
  id?: string;
  csrf?: string;
  current?: Status;
  draftSource: ConversationDraft;
  draftNow: () => string;
  changeDraft: (value: string) => void;
  restoreReply?: (reply: ReturnedReply | undefined) => void;
  onLogin: () => void;
}) {
  const key = id ? `nah:${identity}:returned:${id}` : "";
  const [state, setState] = useState<{ key: string; rec?: ReturnedRecord }>(
    () => ({
      key,
      rec: readRecord(key),
    }),
  );
  const recordRef = useRef<ReturnedRecord | undefined>(
    state.key === key ? state.rec : undefined,
  );
  if (state.key !== key) {
    const rec = readRecord(key);
    recordRef.current = rec;
    setState({ key, rec });
  }
  // True while the send path clears the field for a send that carries the
  // record's IDs as replaces; the daemon removes the old copy atomically.
  const sending = useRef(false);
  const latest = useRef({
    id,
    csrf,
    draftNow,
    changeDraft,
    restoreReply,
    onLogin,
  });
  latest.current = {
    id,
    csrf,
    draftNow,
    changeDraft,
    restoreReply,
    onLogin,
  };
  useEffect(() => {
    if (!key) return;
    const rec = recordRef.current;
    if (!rec || rec.detached) return;
    const reply = recordReply(rec);
    if (reply) latest.current.restoreReply?.(reply);
  }, [key]);
  const save = useCallback(
    (rec?: ReturnedRecord) => {
      recordRef.current = rec;
      setState({ key, rec });
      if (!key) return;
      try {
        if (rec) sessionStorage.setItem(key, JSON.stringify(rec));
        else sessionStorage.removeItem(key);
      } catch {
        /* The in-memory record still protects this view. */
      }
    },
    [key],
  );
  const discardItems = useCallback(async (items: ReturnedItem[]) => {
    const { id: agent, csrf: token, onLogin: login } = latest.current;
    if (!agent || !token) return;
    const done = new Set<string>();
    for (const item of items) {
      if (done.has(item.message_id)) continue;
      done.add(item.message_id);
      try {
        await resolveUndelivered(agent, item.message_id, "discard", token);
      } catch (error) {
        if ((error as Error).message === "identity_lost") {
          login();
          return;
        }
      }
    }
  }, []);
  const restoreReturned = useCallback(
    (
      items: ReturnedItem[],
      merge: (draft: string, returned: string) => string,
    ) => {
      if (!key || !items.length) return;
      const before = latest.current.draftNow();
      const previous = recordRef.current;
      const appending = !!previous && before === previous.draft;
      let next: ReturnedRecord;
      if (appending && previous) {
        const byId = new Map(
          previous.items.map((item) => [item.message_id, { ...item }]),
        );
        for (const item of items) {
          const reply = item.reply_to ?? byId.get(item.message_id)?.reply_to;
          byId.set(item.message_id, {
            message_id: item.message_id,
            text: item.text,
            ...(reply ? { reply_to: reply } : {}),
          });
        }
        next = {
          items: [...byId.values()],
          before: previous.before,
          draft: "",
          seen: previous.seen ?? [],
          ...(previous.edited ? { edited: true } : {}),
          ...(previous.replaced ? { replaced: true } : {}),
        };
      } else {
        if (previous && !previous.detached) void discardItems(previous.items);
        const byId = new Map(items.map((item) => [item.message_id, item]));
        next = { items: [...byId.values()], before, draft: "", seen: [] };
      }
      const rebuild =
        appending &&
        !!previous &&
        !previous.edited &&
        !previous.detached &&
        !previous.replaced;
      let draft: string;
      let inline: boolean;
      if (rebuild) {
        draft = merge(next.before, returnedFieldText(next.items, next.before));
        inline = returnedInline(next.items, next.before);
      } else if (appending && previous) {
        // An edited plain field moves to inline quotes when new returned
        // items break the one quote it had; keep the old answer tied too.
        const carried = recordReply(previous);
        const base = carried
          ? `${quoteQuestion(carried.excerpt)}\n\n${before}`
          : before;
        draft = merge(base, returnedFieldText(items, base));
        inline = !!previous.inline || !!carried || returnedInline(items, base);
      } else {
        draft = merge(next.before, returnedFieldText(next.items, next.before));
        inline = returnedInline(next.items, next.before);
      }
      if (inline) next.inline = true;
      else delete next.inline;
      next.draft = draft;
      save(next);
      latest.current.changeDraft(draft);
      latest.current.restoreReply?.(recordReply(next));
    },
    [key, save, discardItems],
  );
  // Text the person adds or removes around the returned words changes the
  // draft they will send; only returned words no longer in the field leave
  // the daemon's keeping, so an edit elsewhere does not lose the sent text.
  useEffect(() => {
    if (!key) return;
    const check = () => {
      if (sending.current) return;
      const rec = recordRef.current;
      if (!rec) return;
      const now = latest.current.draftNow();
      if (rec.detached) {
        // A kept or outbox message given back to the field brings the same
        // returned words back; reattach to them.
        if (rec.items.every((item) => now.includes(item.text))) {
          save({
            ...rec,
            detached: false,
            draft: now,
            replaced: false,
            ...(now !== rec.draft ? { edited: true } : {}),
          });
          latest.current.restoreReply?.(recordReply(rec));
        }
        return;
      }
      if (now === rec.draft) return;
      const kept: ReturnedItem[] = [];
      const dropped: ReturnedItem[] = [];
      for (const item of rec.items) {
        if (now.includes(item.text)) kept.push(item);
        else dropped.push(item);
      }
      if (dropped.length) void discardItems(dropped);
      if (!kept.length) {
        save(undefined);
        return;
      }
      const updated = { ...rec, items: kept, draft: now, edited: true };
      save(updated);
      if (dropped.length) latest.current.restoreReply?.(recordReply(updated));
    };
    return draftSource.subscribe(check);
  }, [key, draftSource, save, discardItems]);
  // Once the daemon has shown a returned message and no longer does, it was
  // sent or removed in another tab: an untouched field gives it up so two
  // tabs cannot send it twice.
  const currentAgent = current?.agent_id;
  const undelivered = current?.undelivered;
  useEffect(() => {
    const rec = recordRef.current;
    // A fresh page has no status yet; an empty one is not evidence of removal.
    if (!rec || !id || !currentAgent) return;
    const present = new Set((undelivered ?? []).map((m) => m.message_id));
    const seen = new Set(rec.seen ?? []);
    const nextSeen = [...seen];
    const nextItems: ReturnedItem[] = [];
    let changed = false;
    let missing = false;
    for (const item of rec.items) {
      if (present.has(item.message_id)) {
        if (!seen.has(item.message_id)) {
          seen.add(item.message_id);
          nextSeen.push(item.message_id);
          changed = true;
        }
        nextItems.push(item);
      } else if (seen.has(item.message_id)) {
        missing = true;
      } else {
        nextItems.push(item);
      }
    }
    if (missing) {
      const before = rec.before;
      const untouched =
        !rec.edited &&
        !rec.detached &&
        !rec.replaced &&
        latest.current.draftNow() === rec.draft;
      save(undefined);
      latest.current.restoreReply?.(undefined);
      if (untouched) latest.current.changeDraft(before);
      return;
    }
    if (changed) save({ ...rec, items: nextItems, seen: nextSeen });
  }, [undelivered, currentAgent, id, save]);
  /** Sends the field's text through the ordinary send path. When it carries
   * exactly the field's returned messages, their IDs travel as `replaces`, so
   * the daemon admits the new message and drops its old copies in one write.
   * A send that keeps the draft (an editor note) leaves them untouched. */
  const prepareSend = useCallback(
    async (
      text: string,
      keepDraft: boolean,
      proceed: (
        replaces?: string[],
        replacesOnly?: boolean,
      ) => boolean | Promise<boolean>,
    ): Promise<boolean> => {
      const rec = recordRef.current;
      if (
        !rec ||
        rec.detached ||
        keepDraft ||
        !latest.current.id ||
        !latest.current.csrf ||
        text !== latest.current.draftNow() ||
        !rec.items.every((item) => text.includes(item.text))
      )
        return proceed();
      const replaces = [...new Set(rec.items.map((item) => item.message_id))];
      const only = returnedOnly(rec, text);
      save({ ...rec, detached: true, replaced: true });
      sending.current = true;
      try {
        return await proceed(replaces, only);
      } finally {
        sending.current = false;
        const current = recordRef.current;
        if (current?.detached && latest.current.draftNow() === text) {
          save({ ...current, detached: false, draft: text, replaced: false });
          latest.current.restoreReply?.(recordReply(current));
        }
      }
    },
    [save],
  );
  /** Hands the field's returned copy to a kept or outbox message: the
   * daemon's records stay hidden until that message sends them or drops. */
  const detachReturned = useCallback(
    (
      text: string,
    ): { replaces: string[]; replacesOnly: boolean } | undefined => {
      const rec = recordRef.current;
      if (
        !rec ||
        rec.detached ||
        text !== latest.current.draftNow() ||
        !rec.items.every((item) => text.includes(item.text))
      )
        return undefined;
      const replaces = [...new Set(rec.items.map((item) => item.message_id))];
      const replacesOnly = returnedOnly(rec, text);
      save({ ...rec, detached: true, replaced: true });
      return { replaces, replacesOnly };
    },
    [save],
  );
  /** Puts back a detached record's tie when its send path declined before
   * taking the field's text. */
  const restoreDetached = useCallback(
    (text?: string) => {
      const rec = recordRef.current;
      if (!rec?.detached) return;
      const now = latest.current.draftNow();
      if (text !== undefined && now !== text) return;
      if (rec.items.every((item) => now.includes(item.text))) {
        save({
          ...rec,
          detached: false,
          draft: now,
          replaced: false,
          ...(now !== rec.draft ? { edited: true } : {}),
        });
        latest.current.restoreReply?.(recordReply(rec));
      }
    },
    [save],
  );
  /** A kept or outbox message the person removed without sending takes the
   * daemon's hidden copies with it. */
  const discardDetached = useCallback(
    (replaces?: string[]) => {
      const rec = recordRef.current;
      if (!rec?.detached) return;
      if (replaces) {
        const mine = new Set(rec.items.map((item) => item.message_id));
        if (
          replaces.length !== mine.size ||
          !replaces.every((id) => mine.has(id))
        )
          return;
      }
      save(undefined);
      void discardItems(rec.items);
    },
    [save, discardItems],
  );
  const active = state.key === key ? state.rec : recordRef.current;
  const hidden = new Set((active?.items ?? []).map((item) => item.message_id));
  return {
    restoreReturned,
    hidden,
    prepareSend,
    detachReturned,
    restoreDetached,
    discardDetached,
  };
}
