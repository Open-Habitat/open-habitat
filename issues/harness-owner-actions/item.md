---
created: 2026-12-20
updated: 2026-12-20
type: feature
reporter: conductor
status: open
priority: normal
preparation: ready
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
