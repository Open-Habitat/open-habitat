---
created: 2026-12-17
updated: 2026-12-24
type: feature
status: testing
priority: normal
provenance: technical-decision
source_ref: taskfleet:01ma1s0ce3yzgyy6vkzwnne5q2/decision:site-rules-editor
originating_run: 01ma1s0ce3yzgyy6vkzwnne5q2
originating_run_kind: technical-decision
preparation: ready
blocked_by: ['@site-rules-browser']
lane: site-rules
---

# Stop managed editor access and limit extension loading without removing files

## Description

An installed editor should be pausable without dismantling its origin or deleting personal extensions. Add editor (on where installed) and move editor.extensions to the effective rule reader. See ADR 0050 (`docs/decisions/adr-0050-site-rules.md`).

## Acceptance criteria

- [ ] Honor profile and origin prerequisites and the existing file lock. Check gateway entry, handoff and relay plus daemon launch. Off closes active relays and stops the managed editor without touching workspaces.
- [ ] Gallery remains the default; builtin suppresses the gallery and personal extensions on next launch, not merely their installation UI. Preserve installed files. Show restart timing before saving.
- [ ] Test existing and stale sessions, direct launch, missing profile, file precedence, next-start flags and restoration of personal extensions.

## Comments

### 2026-12-24T03:20:31Z · @audit

rules.go registers editor.extensions and the editor already supports builtin mode. The managed editor on/off rule is absent. Add the editor switch, enforce it at entry, relay and launch, stop active sessions and read extension policy from effective facts on restart. Prove restoration without deleting files.
