import { describe, expect, it } from "vitest";
import { newWorkspaceMarks } from "./newWorkspaceMarks";
import type { Snapshot } from "./snapshot";

const now = Date.parse("2026-03-08T10:00:00Z");
const day = 86400000;
const born = (age: number) => new Date(now - age).toISOString();
const workspace = (id: string, age: number | undefined, fields = {}) => ({
  workspace_id: id,
  name: id,
  presence: "present",
  visibility: "visible",
  directory_created_at: age === undefined ? undefined : born(age),
  ...fields,
});

describe("new workspace marks", () => {
  it("only marks provably recent, visible workspaces without any conversation", () => {
    const snapshot = {
      workspaces: [
        workspace("earlier", 2 * day),
        workspace("newest", 1),
        workspace("edge", 7 * day),
        workspace("future", -1),
        workspace("unknown", undefined),
        workspace("invalid", undefined, { directory_created_at: "invalid" }),
        workspace("hidden", day, { visibility: "hidden" }),
        workspace("removed", day, { presence: "missing" }),
        workspace(".context-only", day),
        workspace("active", day),
        workspace("archived", day),
        workspace("worktree-parent", day),
        workspace("first-send", day),
      ],
      agents: [
        { workspace_id: "active", archive: "active" },
        { workspace_id: "archived", archive: "archived" },
        { workspace_id: "worktree-parent", worktree_id: "wt_example" },
      ],
    } as Snapshot;
    const live = [{ workspace_id: "wt_opening", worktree_of: "first-send" }];
    expect(newWorkspaceMarks(snapshot, live, now)).toEqual([
      { id: "newest", expires: now + 7 * day - 1 },
      { id: "earlier", expires: now + 5 * day },
    ]);
    expect(newWorkspaceMarks(snapshot, live, now + 7 * day + 1)).toEqual([]);
    expect(newWorkspaceMarks(undefined, live, now)).toEqual([]);
  });
});
