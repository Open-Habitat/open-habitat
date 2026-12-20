---
created: 2026-12-20
updated: 2026-12-20
type: bug
status: testing
priority: normal
provenance: ai-review
source_ref: taskfleet:01ma9fvzd178m57s1yc4w3y8bj/review-finding:F1-cache-warm-worker-failure
review_source: ai-review
originating_run: 01ma9fvzd178m57s1yc4w3y8bj
originating_run_kind: spinoff
labels:
- ai-review-model:claude-fable-5-2
assessment_classification: CONFIRMED
assessment_outcome: SPIN_OFF
review_target: a43eab4b3
preparation: ready
lane: cache-warm-hides-worker-failure
---

# Pi cache warming can clear an unseen worker failure

## Description

A conversation can stop showing that its worker failed even though nobody has acted on the failure. The parent Pi can append a cache-warming usage entry while waiting; that accounting-only write makes the parent file newer than the failure.

`internal/daemon/history_linux.go` sets the parent session’s `changed_at` from file mtime. `workerFailedUnseen` in `internal/daemon/spinoffs_linux.go` treats a retained worker failure as unseen only if it is newer than that timestamp. A usage entry advances mtime without adding a reply or acknowledging the failure.

## Reproduction

Use `TestSnapshotFailureFollowsAFailedWorker`’s synthetic parent and retained failed worker. After it first reports `worker_failed`, append only a top-level `usage` record of kind `cache_warm` to the parent, with file mtime after the worker failure. Read the next snapshot. Reproduced by substituting this append for the existing simulated post-failure write in that test: the next snapshot drops `worker_failed`.

## Expected behavior

A cache refresh must not acknowledge a failed worker. Compare the failure to a conversation action or explicit acknowledgement instead of inferring acknowledgement from any native file write. Keep file mtime and native revision available for freshness and cursor checks.
