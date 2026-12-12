// Which of the person's workspaces holds a file a conversation link names by
// a home or absolute path. The browser maps the path to a workspace (or a
// worktree place) from the snapshot it already has and then opens it as an
// ordinary workspace-relative link: the daemon receives a workspace ID and a
// path inside it and resolves that as for any other link, so a link in
// another workspace gains no reach a relative one lacks. A path in no listed
// workspace (elsewhere in the home, a Taskfleet worktree, a vanished
// workspace) goes to the read-only viewer instead.

import type { FileRef } from "../components/fileRefs";

interface Place {
  workspace_id: string;
  name: string;
  path?: string;
  presence: string;
  worktrees?: { worktree_id: string; path: string }[];
}

/** The person's home, read from a workspace checkout at `<home>/src/<name>`. */
export function homeOf(workspaces: readonly Place[]): string | undefined {
  for (const w of workspaces) {
    const suffix = `/src/${w.name}`;
    if (w.path?.endsWith(suffix) && w.path.length > suffix.length)
      return w.path.slice(0, -suffix.length);
  }
  return undefined;
}

/** The workspace (or worktree place) holding a `~/` or absolute link and
 * the link relative to it; null where no listed workspace holds it. */
export function placeFileRef(
  ref: FileRef,
  workspaces: readonly Place[],
  home: string | undefined,
): { workspace: string; ref: FileRef } | null {
  if (!ref.home) return null;
  const absolute = ref.path.startsWith("/");
  if (!absolute && !ref.path.startsWith("~/")) return null;
  // An absolute path is placed only against workspaces whose path is known.
  if (absolute && !home) return null;
  const present = workspaces.filter((w) => w.presence === "present");
  const roots: { id: string; root: string }[] = [];
  for (const w of present) {
    if (home && w.path) roots.push({ id: w.workspace_id, root: w.path });
    // Without a known home a main checkout is still ~/src/<name>.
    else
      roots.push({ id: w.workspace_id, root: `${home ?? "~"}/src/${w.name}` });
    for (const t of w.worktrees ?? [])
      if (home) roots.push({ id: t.worktree_id, root: t.path });
  }
  const target = absolute ? ref.path : `${home ?? "~"}/${ref.path.slice(2)}`;
  let best: { id: string; root: string } | undefined;
  for (const r of roots)
    if (
      target.startsWith(`${r.root}/`) &&
      (!best || r.root.length > best.root.length)
    )
      best = r;
  if (!best) return null;
  const path = target.slice(best.root.length + 1);
  const { home: _, ...plain } = ref;
  // The trailing slash on a workspace root still denotes a folder.
  return { workspace: best.id, ref: { ...plain, path: path || "/" } };
}
