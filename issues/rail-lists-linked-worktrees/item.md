---
created: 2026-12-03
updated: 2026-12-03
type: bug
status: fixed
priority: normal
provenance: other
originating_run: conductor
originating_run_kind: conductor
lane: rail-worktrees
lane_seq: 1
preparation: ready
closed: 2026-12-03
commits:
- hash: 7bde4735f4399ba5aa21a4ebaf15cac617ea9a5d
  summary: 'fix: group linked sibling checkouts under their repository'
---

# Rail lists Git linked worktrees under ~/src as separate workspaces

## Description

## Description

The rail's workspace list shows Git linked worktrees that live directly
under `~/src` as separate workspaces. Example: a repository `~/src/app` with
linked worktrees `~/src/app__feature-x`, `~/src/app__issue-y` (each has a
`.git` file `gitdir: ~/src/app/.git/worktrees/...`). The list shows
`app__feature-x`, `app__issue-y` beside `app`, with the repository's icon,
as if they were repositories of their own. (Worktrees under the
`<repo>__worktrees/` directory are not shown.)

Expected: a directory whose `.git` is a linked-worktree pointer is a
worktree of its main repository and is not listed as a workspace; it shows
where the product shows worktrees (the repository's worktrees). Reported by
the maintainer 3.12.2026 from Habitat's rail.
