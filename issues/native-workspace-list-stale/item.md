---
created: 2027-01-01
updated: 2027-01-01
type: bug
status: testing
priority: normal
provenance: other
provenance_detail: Reproduced with a real Git clone and two idle browser pages in the synthetic host
source_ref: taskfleet:01mb9g4bm5b5tec7ejsnn36vne/native-workspace-list-stale
originating_run: 01mb9g4bm5b5tec7ejsnn36vne
originating_run_kind: spinoff
related: ['@terminal-clone-looks-missing']
---

# A terminal clone is missing from workspaces on a quiet page

## Description

## Description

Leave Workspaces and a new conversation open, then clone a repository under the source directory in a terminal. The running pages have no signal that the directory changed. The new repository stays missing until an unrelated refresh. The same applies to a repository moved or removed in the terminal.

## Acceptance Criteria

- [x] The open pages discover a completed clone, move or removal without reloading.
- [x] A burst of clones shares reads, and an unfinished checkout does not appear as ready.
