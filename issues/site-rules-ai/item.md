---
created: 2026-12-17
updated: 2026-12-23
type: feature
status: testing
priority: normal
provenance: technical-decision
source_ref: taskfleet:01ma1s0ce3yzgyy6vkzwnne5q2/decision:site-rules-ai
originating_run: 01ma1s0ce3yzgyy6vkzwnne5q2
originating_run_kind: technical-decision
preparation: ready
blocked_by: ['@site-rules-settings']
lane: site-rules
---

# Restrict AI routes and personal keys without stranding a site key or onboarding choice

## Description

Model world shapes onboarding but cannot stop a connected provider from being used. Enforce ai.providers (all or a distinct set of providerregistry route IDs) and ai.own_keys (default true) through the full turn and key lifecycle. See ADR 0050 (`docs/decisions/adr-0050-site-rules.md`).

## Acceptance criteria

- [ ] Expose rows with API-key and subscription routes distinguished. Intersect onboarding eligibility and ordering with the list. Serialize gateway changes to the list, site key and onboarding default; reject conflicts both ways. A conflicting file apply suspends the affected offer and seeding with a repair notice, never weakens the lock.
- [ ] Gate connection completion, personal key filing/use, site seeding and redistribution, model listing and actual dispatch. Retain excluded credentials and copies; distinguish site keys from personal keys. Own keys off leaves allowed subscriptions and site keys. Keep withdrawal possible.
- [ ] Test a live narrowing through next turn, retry, scheduled and background dispatch, including an empty list. Finish in-flight turns; refuse explicit excluded models with an available alternative or a no-model explanation. Only repair an unavailable personal default by the normal removed-model path. Verify restoration without secret exposure.
