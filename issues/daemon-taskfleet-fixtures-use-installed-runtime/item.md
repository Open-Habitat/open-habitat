---
created: 2026-12-21
updated: 2026-12-21
type: bug
status: fixed
priority: normal
provenance: chat
source_ref: taskfleet:01mabmdmw00g8kgx506pykwrk2/daemon-taskfleet-fixtures-use-installed-runtime
originating_run: 01mabmdmw00g8kgx506pykwrk2
originating_run_kind: spinoff
closed: 2026-12-21
---

# Daemon Taskfleet fixtures read the installed inventory instead of synthetic runs

`TestHandoffMovesWorkersEvenIfSourceCannotArchive` fails with `worker selection: "" []` when an operator-selected runtime includes guarded Taskfleet. It reproduces without other tests in the process (including under `-race`). The guard takes precedence over the fake Taskfleet in the test home, so the daemon reads an empty inventory rather than the two synthetic workers. That selection order is correct for production; the test's dependency on the installed runtime is not.

## Acceptance Criteria

- [x] Daemon tests use the synthetic Taskfleet inventory even on a host with a selected guarded runtime, and production still prefers the guard.
- [x] The handoff test proves workers move to the confirmed successor while the source stays active if it cannot be archived.
