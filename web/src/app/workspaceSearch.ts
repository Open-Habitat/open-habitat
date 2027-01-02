import { useEffect, useMemo, useState } from "react";
import { agentTitle } from "./agentTitle";
import type { RailProjection } from "./railNow";
import { type SearchReply, searchConversations } from "./search";
import {
  type Agent,
  browserOwned,
  type Snapshot,
  type Workspace,
} from "./snapshot";
import {
  rankGroups,
  type SwitcherConversation,
  stemsOf,
} from "./switcherModel";

const SEARCH_DEBOUNCE = 220;
const SEARCH_POLL = 900;

/** The product's own search rule, as Ctrl+K uses it: names in the snapshot
 * at once, message hits from the daemon's index as they arrive. */
export function useWorkspaceSearch({
  q,
  snapshot,
  workspaces,
  daemonSessions,
  onLogin,
}: {
  q: string;
  snapshot: Snapshot;
  workspaces: ReadonlyMap<string, Workspace>;
  daemonSessions: { agent_id: string; workspace_id: string }[];
  onLogin?: () => void;
}) {
  const [reply, setReply] = useState<{ q: string; value: SearchReply }>();
  const [failed, setFailed] = useState(false);
  const [poll, setPoll] = useState(0);
  const terms = stemsOf(q);
  const active = terms.length > 0;
  const conversations = useMemo<SwitcherConversation[]>(() => {
    return snapshot.agents.flatMap((a: Agent) => {
      const w = workspaces.get(a.workspace_id);
      if (!w) return [];
      const changed = a.changed_at ? Date.parse(a.changed_at) : Number.NaN;
      return [
        {
          agentId: a.agent_id,
          href: browserOwned(a, daemonSessions)
            ? `/workspaces/${w.workspace_id}?conversation=${a.agent_id}`
            : `/agents/${a.agent_id}`,
          title: agentTitle(a.title),
          workspaceName: w.display_name ?? w.name,
          archived: a.archive === "archived",
          changedAt: Number.isFinite(changed) ? changed : undefined,
        },
      ];
    });
  }, [snapshot, workspaces, daemonSessions]);
  useEffect(() => {
    void poll;
    if (!active) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      searchConversations(q, controller.signal)
        .then((value) => {
          if (controller.signal.aborted) return;
          setReply({ q, value });
          setFailed(false);
        })
        .catch((error: Error) => {
          if (controller.signal.aborted) return;
          if (error.message === "identity_lost") onLogin?.();
          else setFailed(true);
        });
    }, SEARCH_DEBOUNCE);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [active, q, poll, onLogin]);
  const building =
    reply?.q === q && reply.value.index.state === "building" && active;
  // biome-ignore lint/correctness/useExhaustiveDependencies: each reply while building schedules the next ask.
  useEffect(() => {
    if (!building) return;
    const timer = setTimeout(() => setPoll((n) => n + 1), SEARCH_POLL);
    return () => clearTimeout(timer);
  }, [building, reply]);
  const currentReply = reply?.q === q ? reply.value : undefined;
  const groups = useMemo(
    () => (active ? rankGroups(conversations, q, currentReply) : []),
    [active, conversations, q, currentReply],
  );
  return {
    active,
    terms: currentReply?.terms ?? terms,
    groups,
    building,
    failed,
    currentReply,
  };
}

export type WorkspaceSearchResult = ReturnType<typeof useWorkspaceSearch>;

/** Kept for callers that name the rail projection alongside a search row. */
export type SearchNow = RailProjection;
