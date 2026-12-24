---
created: 2026-12-20
updated: 2026-12-24
type: feature
reporter: conductor
status: open
priority: normal
preparation: ready
lane: harness-adapters
lane_seq: 2
---

# Harness conversations: shared timeline from Taskfleet reads

## Description

Habitat side of Taskfleet ADR 0007, item 2. Consume the profile capability preview, `run conversation` snapshots and cursors, and typed dialog decisions in the shared conversation timeline. Hide controls a profile does not offer. Trial with Pi before changing any default.

Waits for Taskfleet's `conversation-pi`. Start off behind an experimental switch; prototype the visible differences first if any control or timeline element changes.

## Acceptance Criteria

- [ ] Timeline renders from snapshot + follow stream, reloading on gaps; missing/truncated history is marked.
- [ ] Controls follow the capability preview; absent means hidden.
- [ ] Pi trial on the test server before any default change.

## Comments

### 2026-12-24T03:20:30Z · @audit

b84122a25 qualifies the owner-only Pi trial. TaskfleetOwnerTrial.tsx polls a separate view every 1.6 seconds and marks incomplete history. Connect the shared timeline to snapshot plus cursor follow, resnapshot on gaps, gate controls by profile, carry typed dialog choices and trial Pi before changing defaults.
