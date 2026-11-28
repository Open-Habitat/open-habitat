---
created: 2026-11-28
updated: 2026-11-28
type: bug
reporter: jari
status: open
priority: normal
provenance: chat
source_ref: chat:conductor-2711/switch-slow
lane: unlaned
preparation: ready
---

# Switching conversations takes seconds on a pilot installation

## Description

Jari 28.11.2026: on a pilot installation (v0.1.9), switching from one
conversation to another in the browser takes seconds. Measured at the time:
host load average ~13 on 8 cores (agent workers running browser test suites),
memory fine. Find out where the time goes (browser rendering of long
histories, history API latency in the daemon, native Pi session reads,
contention under load, cold Pi start) and what to fix.
