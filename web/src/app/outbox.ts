import { useEffect, useRef, useState } from "react";
import { cursorParts } from "./conversationEvents";
import type { ReplyTo } from "./conversations";
import { ownWrites } from "./sentMessages";

// The outbox: plain messages the person wrote while the connection to the
// server was down, or while earlier ones still wait, kept on this device in
// the order they were written. Each carries the command ID it will be sent
// under, so the daemon's own duplicate answer makes a second tab, a reload
// or a retry the same message and never a second one. The outbox only keeps
// the text and its place in line: the moment a message is handed to the
// ordinary send path (a direct send, Pi's queue or the daemon's held
// messages) it leaves the outbox, and that path owns its outcome.
//
// Local storage rather than session storage: a phone drops a backgrounded
// tab, and the person's own unsent words must outlive it. The queue belongs
// to a web identity; signing in again or another person wipes it with the
// rest of that identity's browser state (clearOutboxes).

export type OutboxItem = {
  command_id: string;
  text: string;
  reply_to?: ReplyTo;
  replaces?: string[];
  replaces_only?: boolean;
  created: number;
};

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const prefix = (identity: string) => `nah:${identity}:outbox:`;
// One storage key per message: adding and removing are single writes that
// cannot overwrite what another tab did meanwhile, which rewriting one array
// under a key would (browsers pass localStorage between tabs a moment late).
// The key sorts by when the message was written, then by its ID.
const lineOf = (identity: string, id: string) => `${prefix(identity)}${id}|`;
const keyOf = (identity: string, id: string, item: OutboxItem) =>
  `${lineOf(identity, id)}${String(item.created).padStart(16, "0")}|${item.command_id}`;

const store = (): Storage | undefined => {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
};

const changes = new EventTarget();

function valid(value: unknown): value is OutboxItem {
  const v = value as OutboxItem | null;
  return (
    !!v &&
    typeof v.command_id === "string" &&
    uuid.test(v.command_id) &&
    typeof v.text === "string" &&
    v.text.trim() !== "" &&
    typeof v.created === "number" &&
    Number.isSafeInteger(v.created) &&
    v.created >= 0 &&
    (v.reply_to === undefined ||
      (typeof v.reply_to === "object" &&
        typeof v.reply_to?.entry_key === "string")) &&
    (v.replaces === undefined ||
      (Array.isArray(v.replaces) &&
        v.replaces.length <= 128 &&
        new Set(v.replaces).size === v.replaces.length &&
        v.replaces.every(
          (r: unknown) => typeof r === "string" && uuid.test(r),
        ))) &&
    (v.replaces_only === undefined || typeof v.replaces_only === "boolean")
  );
}

export function readOutbox(identity: string, id: string): OutboxItem[] {
  const s = store();
  if (!s) return [];
  const line = lineOf(identity, id);
  const items: [string, OutboxItem][] = [];
  try {
    for (const key of Object.keys(s)) {
      if (!key.startsWith(line)) continue;
      try {
        const value: unknown = JSON.parse(s.getItem(key) ?? "null");
        if (valid(value) && key === keyOf(identity, id, value))
          items.push([key, value]);
      } catch {
        /* Unreadable: nothing to send. */
      }
    }
  } catch {
    return [];
  }
  return items
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([, v]) => v);
}

/** False when the browser refused the write (storage full or disabled):
 * the caller must then keep the text where it is. */
function put(identity: string, id: string, item: OutboxItem) {
  try {
    store()?.setItem(keyOf(identity, id, item), JSON.stringify(item));
  } catch {
    return false;
  }
  return !!store();
}

let lastCreated = 0;
/** A time that never repeats within this page and only moves forward. */
function stamp(now: number) {
  lastCreated = Math.max(now, lastCreated + 1);
  return lastCreated;
}

/** Appends a message; its command ID is the one it will be sent under. */
export function enqueue(
  identity: string,
  id: string,
  text: string,
  replyTo?: ReplyTo,
  replaces?: string[],
  replacesOnly?: boolean,
  now = Date.now(),
): OutboxItem | undefined {
  if (!text.trim()) return undefined;
  const item: OutboxItem = {
    command_id: crypto.randomUUID(),
    text,
    ...(replyTo ? { reply_to: replyTo } : {}),
    ...(replaces?.length ? { replaces } : {}),
    ...(replacesOnly ? { replaces_only: true } : {}),
    created: stamp(now),
  };
  if (!put(identity, id, item)) return undefined;
  changes.dispatchEvent(new Event("change"));
  return item;
}

/** Puts messages ahead of the queue, in their own order (messages kept by
 * the view before the connection dropped were written earlier). */
export function enqueueFirst(
  identity: string,
  id: string,
  items: Omit<OutboxItem, "created">[],
): boolean {
  const first = readOutbox(identity, id)[0]?.created ?? stamp(Date.now());
  const placed: OutboxItem[] = items.map((item, i) => ({
    ...item,
    created: Math.max(0, first - items.length + i),
  }));
  const done: OutboxItem[] = [];
  for (const item of placed) {
    if (!put(identity, id, item)) {
      // All or none: a half-moved set would reorder what the person wrote.
      for (const d of done) store()?.removeItem(keyOf(identity, id, d));
      return false;
    }
    done.push(item);
  }
  changes.dispatchEvent(new Event("change"));
  return true;
}

/** Takes a message out of the line, wherever it is; returns it when it was
 * still there (it may already have gone from another tab). */
export function remove(
  identity: string,
  id: string,
  command: string,
): OutboxItem | undefined {
  const found = readOutbox(identity, id).find((i) => i.command_id === command);
  if (!found) return undefined;
  store()?.removeItem(keyOf(identity, id, found));
  changes.dispatchEvent(new Event("change"));
  return found;
}

/** Removes the outboxes of one identity, or of every identity when the
 * person is not known (a reload at the login boundary). */
export function clearOutboxes(person?: string) {
  const s = store();
  if (!s) return;
  const own = person
    ? (key: string) => key.startsWith(prefix(person))
    : (key: string) => /^nah:wid_[A-Za-z0-9_-]{8,80}:outbox:/.test(key);
  for (const key of Object.keys(s)) if (own(key)) s.removeItem(key);
  changes.dispatchEvent(new Event("change"));
}

/** This conversation's outbox, live: another tab's change shows here too. */
export function useOutbox(identity: string, id: string | undefined) {
  const [items, setItems] = useState<OutboxItem[]>(() =>
    id ? readOutbox(identity, id) : [],
  );
  useEffect(() => {
    const read = () => setItems(id ? readOutbox(identity, id) : []);
    read();
    const onStorage = (event: StorageEvent) => {
      if (!event.key || event.key.startsWith(lineOf(identity, id ?? "")))
        read();
    };
    changes.addEventListener("change", read);
    window.addEventListener("storage", onStorage);
    return () => {
      changes.removeEventListener("change", read);
      window.removeEventListener("storage", onStorage);
    };
  }, [identity, id]);
  return items;
}

/** Whether this tab is the one that drains the conversation's outbox while
 * `wanted`. Tabs on the same identity share one queue; a lock lets one of
 * them send it, in order, and passes it on when that tab goes away or the
 * queue is empty. Without Web Locks every tab is allowed, which is safe (the
 * daemon answers a repeated command ID as the same message) and only
 * loses the ordering across tabs. */
export function useOutboxLead(name: string, wanted: boolean) {
  const [lead, setLead] = useState(false);
  const release = useRef<(() => void) | undefined>(undefined);
  const locks = typeof navigator === "undefined" ? undefined : navigator.locks;
  // biome-ignore lint/correctness/useExhaustiveDependencies: one lock request per wanted period and name.
  useEffect(() => {
    if (!wanted || !locks) return;
    let ended = false;
    void locks.request(
      name,
      () =>
        new Promise<void>((done) => {
          if (ended) return done();
          release.current = done;
          setLead(true);
        }),
    );
    return () => {
      ended = true;
      const done = release.current;
      release.current = undefined;
      setLead(false);
      if (!done) return;
      // The next leader must not send the following message while this
      // tab's last one is still on its way (a slow link can hold a request
      // longer than the person stays on this page): the lock is passed on
      // once this document has no unanswered send.
      const since = Date.now();
      const pass = () => {
        if (ownWrites.snapshot().size === 0 || Date.now() - since > 30000)
          done();
        else window.setTimeout(pass, 200);
      };
      pass();
    };
  }, [name, wanted]);
  return locks ? lead : wanted;
}

/** The daemon incarnation a status was read from ("" when it names none). */
export function statusInstance(status?: { journal_cursor?: string }) {
  try {
    return status?.journal_cursor
      ? cursorParts(status.journal_cursor).instance
      : "";
  } catch {
    return "";
  }
}

/** Whether the host answers at all (any answer: the stream alone being down
 * does not make it unreachable). */
export async function hostReachable(timeoutMs = 3000) {
  const abort = new AbortController();
  const timer = window.setTimeout(() => abort.abort(), timeoutMs);
  try {
    await fetch("/auth/session", {
      credentials: "same-origin",
      cache: "no-store",
      signal: abort.signal,
    });
    return true;
  } catch {
    return false;
  } finally {
    window.clearTimeout(timer);
  }
}

/** The delay before retry number `attempt` (1 for the first retry) of a
 * message the host has not answered: short at first, then up to a limit. */
export function retryDelay(attempt: number) {
  return Math.min(1000 * 2 ** (attempt - 1), 8000);
}
