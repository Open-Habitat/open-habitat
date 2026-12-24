---
created: 2026-12-17
updated: 2026-12-24
type: feature
status: testing
priority: normal
provenance: technical-decision
source_ref: taskfleet:01ma1s0ce3yzgyy6vkzwnne5q2/decision:site-rules-experiments
originating_run: 01ma1s0ce3yzgyy6vkzwnne5q2
originating_run_kind: technical-decision
preparation: ready
lane: site-rules
blocked_by: ['@site-rules-settings']
---

# Limit experiment availability without changing personal opt-ins

## Description

An administrator needs to pause experiments without rewriting each person’s choices. Use experiments = all (default) or distinct internal/experimental catalog IDs, with an empty set meaning off. See ADR 0050 (`docs/decisions/adr-0050-site-rules.md`).

## Acceptance criteria

- [ ] Expose catalog choices rather than a fictional safety tier. Intersect the set with personal opt-ins and underlying prerequisites in both UI and execution, including gateway and daemon entry points.
- [ ] On narrowing stop affected work at its next safe boundary, including sync without a final upload. Preserve local copies, choices and history and allow cleanup. Restoration never opts anyone in.
- [ ] Test a mixed set, unknown IDs, an active experiment, restart and re-enable with a separate capability still off. Confirm a stale client cannot activate an excluded experiment.
