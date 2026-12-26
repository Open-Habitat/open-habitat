import {
  type ReactNode,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { adoptCreation, mirrorPendingDraft } from "./heldMessages";

type Origin = { identity: string; workspaceId: string };

function createDraft(key: string, value: string, origin?: Origin) {
  const listeners = new Set<() => void>();
  let written = false;
  return {
    key,
    origin,
    wasWritten: () => written,
    get: () => value,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    change: (next: string) => {
      written = true;
      const changed = value !== next;
      value = next;
      try {
        sessionStorage.setItem(key, next);
      } finally {
        if (origin)
          mirrorPendingDraft(origin.identity, origin.workspaceId, next);
        // A storage error must not roll back text already entered in the field.
        if (changed) for (const listener of listeners) listener();
      }
    },
  };
}

export type ConversationDraft = ReturnType<typeof createDraft>;

// A confirmed rewind can finish after its view unmounts. Route the returned
// text into the current field if the conversation has since reopened; otherwise
// merge it into the saved draft. This holds only mounted sources, not another
// copy of any draft.
const mountedDrafts = new Map<string, ConversationDraft>();
export function mergeReturnedDraft(
  key: string,
  merge: (value: string) => string,
) {
  const saved = sessionStorage.getItem(key);
  // Sign-out clears storage before React necessarily unmounts the old field.
  if (saved === null) return;
  const mounted = mountedDrafts.get(key);
  if (mounted) mounted.change(merge(mounted.get()));
  else sessionStorage.setItem(key, merge(saved));
}

export function useDraftValue<T>(
  source: ConversationDraft,
  select: (value: string) => T,
): T {
  return useSyncExternalStore(source.subscribe, () => select(source.get()));
}

export function DraftValue({
  source,
  children,
}: {
  source: ConversationDraft;
  children: (value: string) => ReactNode;
}) {
  return children(useDraftValue(source, (value) => value));
}

/** The mounted creation view keeps its draft when it receives its ID. Storage
 * adoption can happen before that render commits; it is not newer than input
 * still arriving in the mounted field (including an upload reply). A field
 * nobody wrote in holds nothing newer: it may have mounted only after
 * adoption had emptied the creation draft, so the adopted draft wins. */
export function useConversationDraft(
  identity: string,
  workspaceId: string,
  id?: string,
) {
  const key = id
    ? `nah:${identity}:draft:${id}`
    : `nah:${identity}:draft:new:${workspaceId}`;
  const origin = id ? undefined : { identity, workspaceId };
  const [draft, setDraft] = useState(() =>
    createDraft(key, sessionStorage.getItem(key) ?? "", origin),
  );
  if (draft.key !== key) {
    const stored = sessionStorage.getItem(key);
    setDraft(
      createDraft(
        key,
        id && draft.origin?.identity === identity
          ? draft.wasWritten()
            ? draft.get()
            : (stored ?? draft.get())
          : (stored ?? ""),
        origin,
      ),
    );
  }
  const committed = useRef(draft);
  useLayoutEffect(() => {
    // Worktree creation also changes workspaceId: adopt from the workspace
    // the mounted field belonged to, not the newly created worktree.
    const from = committed.current.origin;
    if (id && from?.identity === identity && committed.current.key !== key)
      adoptCreation(identity, from.workspaceId, id);
    committed.current = draft;
    sessionStorage.setItem(draft.key, draft.get());
    mountedDrafts.set(key, draft);
    return () => {
      if (mountedDrafts.get(key) === draft) mountedDrafts.delete(key);
    };
  }, [draft, key, identity, id]);
  return draft;
}
