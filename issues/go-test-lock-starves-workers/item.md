---
created: 2026-12-10
updated: 2026-12-10
type: bug
status: fixed
priority: normal
provenance: conductor
source_ref: conductor:2026-12-10/go-test-lock
lane: unlaned
preparation: ready
closed: 2026-12-10
commits:
- hash: 324f6252e
  summary: focused-go-lock-scope
---

# Host-wide Go test lock makes parallel workers time out

## Description

Concurrent workers on one host time out on the host-wide Go test lock (`/var/tmp/open-habitat-go-test.lock`, taken by `scripts/test-focused.sh --area go`). On 10.12.2026 two workers stopped without merging because their daemon package run exceeded the outer timeout while queued behind other workers' whole-package runs; the same happened repeatedly on the night of 9.–10.12. The lock gives no queue position or holder information, and a full `./internal/daemon` run holds it for many minutes.

Investigate and propose: why the lock is host-wide (sockets, ports, shared fixtures?), whether it can be per-package or shorter-held, whether the daemon package can be split or run with `-run` filters by default, and whether the script can report the holder and expected wait so a worker waits instead of timing out.

## Acceptance Criteria

- [x] Isolated Go packages can overlap across worktrees.
- [x] Conflicting runs queue and report the holder's package, PID and start time.
- [x] Worker guidance explains lock scope, the wait budget and package selection.
