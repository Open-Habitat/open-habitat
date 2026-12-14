---
created: 2026-12-13
updated: 2026-12-14
type: improvement
status: done
priority: normal
provenance: other
provenance_detail: Operational observation during workspace-load triage
source_ref: taskfleet:01m9q3hta7cd3kxvyfk8ktwjgk/snapshot-latency
originating_run: 01m9q3hta7cd3kxvyfk8ktwjgk
originating_run_kind: spinoff
lane: snapshot-performance
preparation: ready
closed: 2026-12-14
---

# Reduce the time to read the workspace snapshot on a busy installation

## Description

Opening the app waits for the full workspace snapshot. On an installation with dozens of workspaces and active conversations, successful `/api/v1/snapshot` requests averaged about 2.3 seconds in the daemon, with almost all of the wait before response headers. Taskfleet observation averaged about 0.5 seconds and Git observation about 0.45 seconds, reaching around a second on some reads; process observation averaged about 0.2 seconds. Phases can overlap and do not account for the whole request. Concurrent browser refreshes can rebuild the snapshot repeatedly even when the response is valid.

Measure first load and concurrent refreshes with synthetic workspaces, linked worktrees and native runs. Account for the server time outside the named phases before choosing what to optimize; keep freshness and the distinction between absent and unknown observations. Report cold/warm latency before and after. This is separate from rejecting a schema-invalid HTTP 200 response.

## Decisions

### 2026-12-14T09:13:17Z · @maintainer

Investigation and measurements only. No production changes.

### 2026-12-14T10:26:57Z · @maintainer

Measurements completed. Approved for implementation: group observed runs once by owning conversation and correct concurrent Git watch cache eviction, in separate commits. Check cold and warm latency, concurrent reads and unchanged snapshot semantics. No change to Taskfleet, its pin or the API.

## Acceptance Criteria

- [x] Group runs without changing attribution, failure freshness or worktree discovery.
- [x] Preserve unchanged Git watches across concurrent snapshots without retaining removed workspace identities.
- [x] Compare complete cold and warm snapshots at both inventory sizes and request widths; verify the partial fallback on a Taskfleet deadline.
