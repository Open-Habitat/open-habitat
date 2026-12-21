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

Start off behind an experimental switch. Taskfleet 0.31.0 passes the released Pi startup and keyed Stop/End smoke. Keep the experiment unexposed until two remaining boundaries are settled:

- **Pi launch:** Qualify a manual profile that loads Habitat's reviewed approval/process-hook extension with the launch identity and supporting hooks it needs. Taskfleet 0.31.0 allows one explicitly pinned, standalone private `.ts` extension, not Habitat's existing `.mjs` launch bundle. A generic Pi confirmation is not proof that the hook ran. Do not waive approvals or expand eligibility to guarded integrations without their own authorization proof. The actual executable, native agent directory, model and extension tuple still needs deployment review.
- **Sign-in:** Bind the Taskfleet capabilities result to the harness and exact native store used by Settings. In 0.31.0, `run capabilities` returns the profile name, model and status, but not the selected harness or native directory. The name is a user-owned configuration key, not evidence that the probe checked the intended store. Return or attest the harness and store identity to the daemon without exposing paths or credentials in the browser. Show missing or unqualified probes as unavailable, not signed out. Claude has no probe and Codex has no native Settings sign-in entry in this slice.

The conductor takes the Taskfleet follow-up. See [trial evidence](result.md).

## Acceptance Criteria

- [ ] Owner actions go through the pinned CLI with stable operation keys; stale tab or busy session is refused, not duplicated.
- [ ] Ownership/visibility checked on every open and reconnect.
- [ ] Sign-in-required state shown with a link to the harness's Settings entry.

## Comments

### 2026-12-21T08:08:38Z · @agent

Before enabling the experiment: should Stop and End require durable keyed receipts from Taskfleet, or is revision-only fencing with explicit unknown outcomes acceptable? Taskfleet 0.30.0 rejects a key on both scoped commands, and its published Pi smoke did not reach readiness here. Which deployment-reviewed manual Pi profile should Habitat use, and should a read-only Settings slice explicitly show unsupported profiles as unavailable until the missing Claude probe and native Codex Settings flow are ready? See result.md for the pinned-binary evidence.
