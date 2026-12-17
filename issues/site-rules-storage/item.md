---
created: 2026-12-17
updated: 2026-12-17
type: feature
status: testing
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

## Comments

### 2026-12-17T13:15:42Z · @agent

Verified the v1 storage boundary: omitted, explicit and legacy declarations resolve distinctly; a declaration shadows rather than deletes a browser choice; and an interrupted publication recovers from the revision actually published. Tests cover operator plan projections and unlocks, browser byte preservation, concurrent writers under the host operation lock, same-revision mode repair, and missing, corrupt, unsafe or incompatible snapshots. A separate rootless-container check exercised the reader against a non-root-owned leaf under trusted parents. Race-enabled focused Go suites and the linux-amd64 packaged release verifier passed. Independent review caught the unchanged-apply readability gap; it is fixed. An original-format fixture now requires an explicit migration when the catalog grows.

No new capability or browser edit is enabled. Existing schedules, editor extensions and view links still use their current enforcement. Installations need no new unit, socket or policy template. For an existing installation, initialize the snapshot with the new binary's approved `host apply` before shipping readers that enforce it; `host upgrade` alone does not write it. No production host was modified.
