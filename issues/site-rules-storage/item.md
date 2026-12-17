---
created: 2026-12-17
updated: 2026-12-17
type: feature
status: open
priority: normal
provenance: technical-decision
source_ref: taskfleet:01ma1s0ce3yzgyy6vkzwnne5q2/decision:site-rules-storage
originating_run: 01ma1s0ce3yzgyy6vkzwnne5q2
originating_run_kind: technical-decision
preparation: ready
lane: site-rules
---

# Publish versioned site rules from host apply without losing browser choices

## Description

An apply must not undo a browser choice or let a gateway file become daemon policy. Build the common typed resolver, root-private record and public snapshot first. Keep new capabilities inactive until their enforcement lands. See ADR 0050 (`docs/decisions/adr-0050-site-rules.md`).

## Acceptance criteria

- [ ] Parse optional site.json rules v1 and the separate attributed browser v1 section by (everyone, id). Test absent vs false/empty, bad types, bounds, unknowns, duplicates, locks, reset and restoration after removing a declaration. Reject unsupported rules rather than accepting a no-op.
- [ ] Normalize existing scheduled_runs, editor.extensions and views.link_max_days declarations without treating omission as a lock. Keep existing consumers working until each switches over. Show projected values, sources and unlocks in host plan and document operator examples.
- [ ] Under the host operation lock, preserve browser bytes and atomically publish a root-owned site-rules.json beside site-origin.json without actors or private data. Test initial apply, reapply, interruption/recovery at each publication boundary and concurrent updates.
- [ ] Provide a shared revision-aware reader. Test unsafe ownership, symlinks, missing/corrupt snapshots and version skew: no silent widening; keep repair and removal available.
