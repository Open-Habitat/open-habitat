---
created: 2026-12-25
updated: 2026-12-25
type: chore
status: in-progress
priority: normal
provenance: chat
source_ref: taskfleet:01manp826fyzhdg0cjvk1s051p/taskfleet-0360-pin
originating_run: 01manp826fyzhdg0cjvk1s051p
originating_run_kind: spinoff
preparation: ready
lane: release-runtime
lane_seq: 40
---

# Pin and qualify Taskfleet 0.36.0

## Description

Taskfleet 0.36.0 is published (GitHub release, crates.io, Homebrew). Open Habitat pins 0.34.0; 0.35.0 is skipped. Pin the published 0.36.0 binaries, qualify the upgrade from v0.1.26 (which has 0.34.0) and the router switch with the released binaries, and read the new 0.36.0 replies everywhere Habitat consumes them.

Scope:

1. Pin the verified release archives for both architectures, regenerate the Rust tool lock, update version writers and descriptors, and qualify fresh, quiet, live-worker and waiting-helper homes with the released 0.34.0 and 0.36.0 binaries. State schema stays 5 and strict decoders must accept the real output.
2. Read `run wait` outcomes `context-size` (exit 5) and `check-in` (exit 4) as neither failure nor finish in the process list, catch-up, row wait mark and agent notice; handle `context_size` on runs, `merge_in_progress`/`run_closed` errors, and `handed-over`.
3. Archive ordinary workers with `run cancel --with-children`, naming the worker and its started-worker count, and remove the now-unused `archive_worker_children` refusal.
4. Keep the opened worker view and row unchanged about size pending the maintainer's prototype decision.
