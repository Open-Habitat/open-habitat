import { useEffect, useState } from "react";
import { isListedWorkspace, type Snapshot } from "./snapshot";

const week = 7 * 24 * 60 * 60 * 1000;

/** Both entry points use the same inventory, including archived conversations
 * and worktree agents (whose workspace_id is their parent workspace). The
 * daemon omits birth time when it cannot account for that workspace's history. */
export function newWorkspaceMarks(
  snapshot: Snapshot | undefined,
  live: readonly { workspace_id: string; worktree_of?: string }[],
  now: number,
) {
  const occupied = new Set(snapshot?.agents.map((a) => a.workspace_id));
  for (const a of live) occupied.add(a.worktree_of ?? a.workspace_id);
  return (snapshot?.workspaces ?? [])
    .flatMap((w) => {
      const born = Date.parse(w.directory_created_at ?? "");
      return isListedWorkspace(w) &&
        w.visibility === "visible" &&
        !occupied.has(w.workspace_id) &&
        born <= now &&
        now < born + week
        ? [{ id: w.workspace_id, expires: born + week }]
        : [];
    })
    .sort((a, b) => b.expires - a.expires);
}

export function useNewWorkspaceIds(
  snapshot: Snapshot | undefined,
  live: Parameters<typeof newWorkspaceMarks>[1],
) {
  const [, wake] = useState(0);
  const marks = newWorkspaceMarks(snapshot, live, Date.now());
  const expiry = marks.at(-1)?.expires;
  useEffect(() => {
    if (expiry === undefined) return;
    const timer = window.setTimeout(
      () => wake((n) => n + 1),
      Math.max(0, expiry - Date.now()),
    );
    return () => window.clearTimeout(timer);
  }, [expiry]);
  return marks.map((w) => w.id);
}
