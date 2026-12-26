---
created: 2026-12-27
updated: 2026-12-27
type: bug
status: untriaged
priority: normal
provenance: other
provenance_detail: Observed repository validation failure
source_ref: taskfleet:01mat7fvjvbtdgttbeezgq53t8/observed:switcher-cold-link-biome
originating_run: 01mat7fvjvbtdgttbeezgq53t8
originating_run_kind: spinoff
---

# Conversation switcher cold-link effect blocks the web check

## Description

On main, run `npm run check --prefix web`. Biome rejects the extra `identity` dependency on the conversation-recording effect in `web/src/app/SwitcherHost.tsx` (`useExhaustiveDependencies`). The effect is intentionally replayed when identity arrives, after the earlier effect clears switcher history; deleting the dependency alone may reintroduce the cold deep-link regression. Make that dependency explicit in the implementation or explain a narrowly scoped suppression, and keep the cold-link behavior covered. The current diagnostic stops the web checks before type checking and unit tests.
