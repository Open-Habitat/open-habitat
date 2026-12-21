---
created: 2026-12-20
updated: 2026-12-21
type: feature
reporter: conductor
status: open
priority: normal
preparation: pending
lane: harness-adapters
lane_seq: 1
---

# Harness conversations: owner actions and sign-in through Taskfleet

## Description

Habitat side of Taskfleet ADR 0007 (shared harness adapters), item 1. Route a conversation's owner actions (send, stop, end, permission replies) and worker reads through the pinned Taskfleet CLI (`run message`, `run interrupt`, `run cancel`, `run dialog`/`run reply`, `run conversation`), with Habitat rechecking conversation ownership or parent visibility on every open and reconnect. A transcript locator never authorizes control.

Owner decision 2026-12-20: the person signs in to each harness in Habitat's Settings using that harness's official sign-in flow under their own Unix user; credentials stay in the native store. Taskfleet reports per profile whether sign-in is present or required, and Habitat links to Settings. Claude may use the subscription sign-in Habitat already uses. Keep it light, no migration project.

Waits for Taskfleet's `conversation-pi` (0.30 line). Start off behind an experimental switch.

## Acceptance Criteria

- [ ] Owner actions go through the pinned CLI with stable operation keys; stale tab or busy session is refused, not duplicated.
- [ ] Ownership/visibility checked on every open and reconnect.
- [ ] Sign-in-required state shown with a link to the harness's Settings entry.

## Comments

### 2026-12-21T08:08:38Z · @agent

Before enabling the experiment: should Stop and End require durable keyed receipts from Taskfleet, or is revision-only fencing with explicit unknown outcomes acceptable? Taskfleet 0.30.0 rejects a key on both scoped commands, and its published Pi smoke did not reach readiness here. Which deployment-reviewed manual Pi profile should Habitat use, and should a read-only Settings slice explicitly show unsupported profiles as unavailable until the missing Claude probe and native Codex Settings flow are ready? See result.md for the pinned-binary evidence.
