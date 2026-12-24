---
created: 2026-12-24
updated: 2026-12-24
type: task
status: open
priority: normal
provenance: chat
source_ref: taskfleet:01mak546ja0vkwf1zvgf0mqvze/slice:writers
originating_run: 01mak546ja0vkwf1zvgf0mqvze
originating_run_kind: technical-decision
preparation: ready
related: ['@newest-release-and-doctor']
blocked_by: ['@newest-release-doctor']
collision: [internal/host/upgrade_taskfleet_linux.go, internal/host/upgrade_taskfleet_home_linux.go, internal/host/runtime_payload_linux.go, runtime/core/artifact-lock.json, scripts/successor-descriptors.py]
lane: newest-release
lane_seq: 4
---

# Keep dormant homes and live Taskfleet workers usable across a skipped release

## Description

ADR 0053 · 2½–4 days engineering time. See @newest-release-and-doctor.

The current router cannot admit a populated unpartitioned schema-3 home directly. A supervisor may write before the next login. Qualify native admission inside the default-off path, not a Habitat record converter.

## Acceptance Criteria

- [ ] Package pinned 0.29.1 for both platforms. Keep verified original writer and launcher paths through pruning, including provisioned empty 4. Install missing helper outside rotating payloads, never redirect retained links or execute a home-selected binary as root.
- [ ] Under native locks as each broker-bound UID, distinguish empty, populated 3, 4 and 5. Exercise 3 via 4 to 5, policy readback, nullable replies, interrupted callbacks and repeated admission. Never copy runs or clear an unknown inhibit. Test late binding and two mixed homes.
- [ ] Identify each old blocker and exact retry command. Finish older pending receipts under their owner with approval covering the affected work before the site edit. Demonstrate real continuation and new-run placement on both architectures. Defer only with durable per-home launch block, working old writers and matching retry proof. Show both audiences the restriction, retry without outage and prevent the next switch until resolved. Lost continuity blocks opening. The doctor trial proves selected routing bytes but does not migrate or qualify mutable home state after a direct switch; connect target-native routing and per-home continuity evidence to the direct acceptance gate here.
