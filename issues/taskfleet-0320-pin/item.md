---
created: 2026-12-21
updated: 2026-12-21
type: chore
status: testing
priority: normal
provenance: chat
source_ref: taskfleet:01mac3te11pcga5e23w0wjh0d2/taskfleet-0320-pin
originating_run: 01mac3te11pcga5e23w0wjh0d2
originating_run_kind: spinoff
preparation: ready
lane: runtime-pins
---

# Pin and qualify Taskfleet 0.32.0

## Description

Pin the published 0.32.0 core. Qualify the same-format switch from 0.31.0 with the existing pending-admission preflight, and rerun the staged isolated-4 upgrade from v0.1.22 against the real binary. Verify strict decoding of released capability attestations.
