---
created: 2026-12-09
updated: 2026-12-09
type: bug
status: duplicate
priority: normal
provenance: other
provenance_detail: Observed while running focused checks
source_ref: taskfleet:01m9cfx6970jnf9fjwjbchtqkc/focused-web-baseline-format
originating_run: 01m9cfx6970jnf9fjwjbchtqkc
originating_run_kind: spinoff
closed: 2026-12-09
duplicate_of: deeply-screeching-verse
---

# Focused web checks fail on formatting in the immediate-goal browser spec

## Description

The focused web runner exits at Biome before it runs the remaining web checks. `web/tests/lab-immediate-goal-state.spec.ts` is not in the repository formatter’s output form; `git show main:web/tests/lab-immediate-goal-state.spec.ts | (cd web && ./node_modules/.bin/biome check --error-on-warnings --stdin-file-path tests/lab-immediate-goal-state.spec.ts)` also exited 1. The affected file was unchanged by the connector work. Apply the repository’s formatter to the spec and rerun the focused web checks.
