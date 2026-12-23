---
created: 2026-12-23
updated: 2026-12-23
type: bug
status: fixed
priority: low
provenance: other
provenance_detail: installed product trial
source_ref: taskfleet:01majcazkypd13djjzb5azvcp5/observed:stale-archive-refusal-after-archived
originating_run: 01majcazkypd13djjzb5azvcp5
originating_run_kind: spinoff
closed: 2026-12-23
---

# The notice that an archive was not done stays after the conversation has been archived

## Description

## Steps

1. Continue a conversation through a handoff.
2. Archive the source conversation by hand before the handoff has settled. The notice says the archive was not changed because the continuation is still in progress.
3. Wait. The handoff settles and the host archives the source itself.

## Expected

The notice goes when what it says is no longer true.

## Observed

The notice stays beside a list from which the conversation has already gone.

## Cause

Nothing compares the refused change with later snapshots; only closing the notice or leaving the view clears it.
