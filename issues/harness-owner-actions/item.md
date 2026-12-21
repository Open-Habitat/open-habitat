---
created: 2026-12-20
updated: 2026-12-21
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

Start off behind an experimental switch. Taskfleet 0.32.0 qualifies the pinned Habitat `.mjs` hooks on standalone Pi and reports attested native stores. It does not configure Habitat's integrations, memberships or process socket, or bind create to an expected deployment tuple. Keep the experiment unexposed until the reviewed tuple is bound at actual launch and Habitat checks ownership and visibility at every browser boundary. Keep integrations, participant actions and the process socket refused until separately qualified. Settings should report unavailable, not signed out, for an unqualified probe or a missing matching sign-in entry. See the [trial evidence and remaining work](result.md).

## Acceptance Criteria

- [ ] Owner actions go through the pinned CLI with stable operation keys; stale tab or busy session is refused, not duplicated.
- [ ] Ownership/visibility checked on every open and reconnect.
- [ ] Sign-in-required state shown with a link to the harness's Settings entry.

## Comments

### 2026-12-21T08:08:38Z · @agent

Before enabling the experiment: should Stop and End require durable keyed receipts from Taskfleet, or is revision-only fencing with explicit unknown outcomes acceptable? Taskfleet 0.30.0 rejects a key on both scoped commands, and its published Pi smoke did not reach readiness here. Which deployment-reviewed manual Pi profile should Habitat use, and should a read-only Settings slice explicitly show unsupported profiles as unavailable until the missing Claude probe and native Codex Settings flow are ready? See result.md for the pinned-binary evidence.

## Decisions

### 2026-12-21T20:25:11Z · @jari

Jari 21.12.2026: continue beyond the original 'light' scope with the first owner-only trial as scoped in result.md: Taskfleet create-time expected launch tuple; a separately authenticated standalone Pi (amd64 first); persisted owner/workspace binding rechecked on every open, reconnect and write; Taskfleet permission confirmations projected into the existing approval UI; Settings sign-in status only for attested matching stores. Integrations (MCP), participants and the process tool stay refused in the experiment until each gets its own binding.
