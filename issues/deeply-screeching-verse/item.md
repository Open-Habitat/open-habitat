---
created: 2026-12-09
updated: 2026-12-09
type: bug
status: untriaged
priority: normal
provenance: other
source_ref: taskfleet:01m9cg9ahqv659bdayxxq5m74y/check:biome-lab-immediate-goal-state
originating_run: 01m9cg9ahqv659bdayxxq5m74y
originating_run_kind: spinoff
---

# Unformatted lab spec blocks the fast web checks

## Description

The stock `./scripts/test-focused.sh --area web` fails at Biome before TypeScript or Vitest can run. Biome reports a format error in `web/tests/lab-immediate-goal-state.spec.ts`. The file was untouched by the worker and the byte-identical file is tracked on main. Format that spec and rerun the standard fast web check.
