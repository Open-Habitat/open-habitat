---
created: 2026-12-08
updated: 2026-12-24
type: feature
reporter: conductor
status: done
priority: high
provenance: chat
source_ref: chat:conductor-0812/workspace-default-models
lane: unlaned
preparation: ready
closed: 2026-12-24
closed_by: audit
---

# Default model per workspace, carried into workers

## Description

Maintainer request (urgent): each workspace (repository) can have its own default model. A new conversation in that workspace starts on it, and Taskfleet workers started from that workspace pick it up by a clear rule. Today there is one default per person. Open: where the default is stored (personal per-workspace setting versus a committed repository setting such as .pi/settings.json) and the propagation rule to workers (run profile, then workspace default, then personal default is the conductor's proposal; a worker should not silently inherit whatever model the spawning conversation happens to use). Next action agreed with the maintainer: a prototype round of how this looks before any design or implementation.

## Decisions

### 2026-12-08T18:51:17Z · @jari

Round 1 choice: direction 1 · Ruutu (the Model tile on the workspace header). The workspace default is the person's own setting, not a committed repository file. Worker rule: run profile, then the workspace default, then the person's own default; a worker does not inherit the spawning conversation's model. A pi started by hand in the terminal keeps using the person's own default; Habitat takes no position on it. Next action: implement.

## Agent Runs

### 2026-12-08T19:03:40Z · @agent

Implemented the Habitat workspace preference and shared conversation/scheduled launch path in the worker branch. The Taskfleet launch fallback is separate intake unreasonably-kind-jump (Taskfleet v0.21.0 has no per-run fallback input).

## Resolution

### 2026-12-24T03:20:30Z · @audit

dc3fb17b1 implements personal workspace defaults; 93e2f900a adds managed worker fallback. workspace_model_linux.go and worker_model_linux.go cover both launch paths.
