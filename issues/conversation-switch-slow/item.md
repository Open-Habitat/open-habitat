---
created: 2026-11-28
updated: 2026-12-24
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

### 2026-11-29 · @jari (via conductor)

Jari 29.11.2026: fixes 1-4 approved as recommended (two workers in sequence: 1+2, then 3+4; the minimal part of 1 already landed with history-unavailable-retry-noop). Fix 5 (agents in a lower-weight cgroup) awaits his decision after an explanation.

### 2026-11-29 · @jari (via conductor)

Jari 29.11.2026 (2): fix 5 (agents in a lower-weight cgroup) is thinkable, but its architecture and consequences must be worked out first: a design note before any implementation.

## Agent Runs

### 2026-11-29T05:54:50Z · @agent

Fixes 1–2 landed (agent-scoped invalidations, held windows read when opened, conditional tail reads with 304); measurements and decisions in result.md under "Fixes 1–2". Fixes 3–4 remain.

### 2026-12-09T23:38:33Z · @agent

Unit D measurements and a browser layout optimization are recorded in result.md. Cold opening can still take seconds under synthetic CPU throttling; keep the issue open for pilot verification.

## Comments

### 2026-12-24T03:20:31Z · @audit

3b1e3f07c and 977183304 reduce history and rail layout work; 7a35f2321 measures long histories. Cold opens still took seconds under load. Separate cold and retained timings under representative load, verify the pilot path and compare cold-open feedback before changing it. Keep reading position and focus intact.
