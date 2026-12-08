---
created: 2026-12-08
updated: 2026-12-08
type: feature
reporter: conductor
status: open
priority: high
provenance: chat
source_ref: chat:conductor-0812/workspace-default-models
lane: unlaned
preparation: pending
---

# Default model per workspace, carried into workers

## Description

Maintainer request (urgent): each workspace (repository) can have its own default model. A new conversation in that workspace starts on it, and Taskfleet workers started from that workspace pick it up by a clear rule. Today there is one default per person. Open: where the default is stored (personal per-workspace setting versus a committed repository setting such as .pi/settings.json) and the propagation rule to workers (run profile, then workspace default, then personal default is the conductor's proposal; a worker should not silently inherit whatever model the spawning conversation happens to use). Next action agreed with the maintainer: a prototype round of how this looks before any design or implementation.
