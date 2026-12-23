---
created: 2026-12-17
updated: 2026-12-23
type: feature
status: testing
priority: normal
provenance: technical-decision
source_ref: taskfleet:01ma1s0ce3yzgyy6vkzwnne5q2/decision:site-rules-admin
originating_run: 01ma1s0ce3yzgyy6vkzwnne5q2
originating_run_kind: technical-decision
preparation: ready
blocked_by: ['@site-rules-storage']
lane: site-rules
---

# Let site administrators inspect and change one unlocked rule through the broker

## Description

Administrators need to know which rule they can edit and what narrowing it affects. Use the existing integration-section authority split, not gateway-written policy. See ADR 0050 (`docs/decisions/adr-0050-site-rules.md`).

## Acceptance criteria

- [ ] Define list, impact preview, set and reset in contracts/v1 and regenerate clients. Return source, lock, revision, allowed choices, enforcement limits and administrator-only attribution. Expose read-only admin rules list; no personal agent operation.
- [ ] Authenticate and recheck admin and CSRF at the gateway; audit fixed actions without bodies. Broker accepts only its trusted gateway peer and typed changes, revalidates under the apply lock, rejects stale revisions and rule_declared_in_site, stamps actor/time and publishes durably.
- [ ] Only enable writes for enforced rows. Support aggregate affected counts from existing safe evidence or explicit unknown, never home scans or account details. Test non-admin, forged metadata, stale preview, apply races, failed publication and reset through fresh reads.

## Decisions

### 2026-12-23T20:15:09Z · @conductor

23.12.2026, for later review: a view link maximum declared in site.json keeps today's behaviour and caps only new and renewed links. A maximum an administrator sets in the browser also shortens links already published. ADR 0050 needs a sentence saying so. Alternative: apply both retroactively, which could close old links whose publication time is unknown.
