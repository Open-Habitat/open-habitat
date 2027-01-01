import {
  type ReactNode,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  adoptCreation,
  editRecoveredConversationDraft,
  editReturnedCreationDraft,
  mirrorPendingDraft,
  type ReturnedDraft,
  recoveredCreationDraft,
  watchFirstMessages,
} from "./firstMessages";

type Origin = { identity: string; workspaceId: string };

function createDraft(
  key: string,
  stored: string,
  identity: string,
  workspaceId: string,
  id?: string,
) {
  const origin: Origin | undefined = id ? undefined : { identity, workspaceId };
  const listeners = new Set<() => void>();
  let returned: ReturnedDraft;
  let editing: Promise<void> | undefined;
  let independent = false;
  const project = () => {
    if (independent) return stored;
    const source = new Map<string, string>();
    const value = recoveredCreationDraft(
      identity,
      workspaceId,
      id,
      stored,
      source,
    );
    returned = source;
    return value;
  };
  let value = project();
  let written = false;
  let revision = 0;
  const publish = (next: string) => {
    if (value === next) return;
    value = next;
    for (const listener of listeners) listener();
  };
  const change = (next: string) => {
    written = true;
    revision++;
    stored = next;
    if (!next) independent = false;
    try {
      sessionStorage.setItem(key, next);
    } finally {
      if (origin) mirrorPendingDraft(identity, workspaceId, next);
      // A storage error must not roll back text already entered in the field.
      publish(next);
    }
  };
  return {
    key,
    origin,
    wasWritten: () => written,
    get: () => value,
    returned: () => returned,
    finishEdit: () => editing,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    stored: () => stored,
    restore: () => {
      if (!editing) publish(project());
    },
    edit: (next: string) => {
      if (id) editRecoveredConversationDraft(identity, id, next);
      change(next);
      if (id || (!editing && !returned.size)) return;
      const at = revision;
      const task = (editing ?? Promise.resolve()).then(async () => {
        const saved = await editReturnedCreationDraft(
          identity,
          workspaceId,
          returned,
          next,
        );
        returned = saved ?? new Map();
        if (editing !== task) return;
        editing = undefined;
        if (revision !== at) return;
        // Keep a deliberate edit made while another tab sent the old draft.
        // Only a successful handover lets us remove the tab's own copy.
        independent = !saved;
        if (saved) {
          change("");
          publish(project());
        }
      });
      editing = task;
    },
    change,
  };
}

export type ConversationDraft = Omit<
  ReturnType<typeof createDraft>,
  "restore" | "stored" | "edit" | "returned" | "finishEdit"
>;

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
  const [draft, setDraft] = useState(() =>
    createDraft(
      key,
      sessionStorage.getItem(key) ?? "",
      identity,
      workspaceId,
      id,
    ),
  );
  if (draft.key !== key) {
    const stored = sessionStorage.getItem(key);
    setDraft(
      createDraft(
        key,
        id && draft.origin?.identity === identity
          ? draft.wasWritten()
            ? draft.stored()
            : (stored ?? draft.stored())
          : (stored ?? ""),
        identity,
        workspaceId,
        id,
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
    sessionStorage.setItem(draft.key, draft.stored());
    mountedDrafts.set(key, draft);
    const unsubscribe = watchFirstMessages(draft.restore);
    draft.restore();
    return () => {
      unsubscribe();
      if (mountedDrafts.get(key) === draft) mountedDrafts.delete(key);
    };
  }, [draft, key, identity, id]);
  return draft;
}
