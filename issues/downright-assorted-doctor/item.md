---
created: 2026-12-26
updated: 2026-12-26
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: observed while running focused web checks during another task
source_ref: taskfleet:01mashc1s4wh6p26yv9e9tchbf/observation:read-position-schema-registration
originating_run: 01mashc1s4wh6p26yv9e9tchbf
originating_run_kind: spinoff
closed: 2026-12-26
closed_by: conductor
---

# Event schema references read-position without registering it in browser validators

## Description

Running the focused web checks on main after the read-position contract landed fails 26 tests in validation paths with:

`Error: can't resolve reference read-position.schema.json#/$defs/position from id https://open-habitat.invalid/contracts/v1/event.schema.json`

`contracts/v1/event.schema.json` now references `read-position.schema.json#/$defs/position` (the `read.changed` event), but the browser validators that register `event.schema.json` do not register `read-position.schema.json`: `web/src/app/snapshot.ts`, `web/src/app/multiplayer.ts`, `web/src/app/conversationEvents.ts` and the other modules that add the event schema to a `LazyAjv` (conversations, history, processes, rest, rewind, spinoffs).

Failing examples: `conversationEvents.test.tsx`, `conversationJournal.test.tsx`, `snapshot.test.tsx` ("accepts a valid native snapshot beyond the old 1 MiB body limit"), `multiplayer.test.ts`, `conversationStore.test.tsx`. The schema compiles when a validator sees both schemas; adding `read-position.schema.json` to each event validator (or a shared schema bundle) restores them.

Observed on taskfleet run 01mashc1s4wh6p26yv9e9tchbf while rebasing onto main and running `scripts/test-focused.sh --area web`.

## Resolution

### 2026-12-26T17:06:00Z · @conductor

Fixed in 4f503193e: the three browser validators that load the event schema register the read-position schema too.
