---
created: 2026-12-24
updated: 2026-12-24
type: task
status: testing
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

A supervisor may write before the next login. Use Taskfleet's `run upgrade-home` in the default-off direct switch. Habitat supplies the authenticated installation inventory; Taskfleet owns format selection and recovery.

## Acceptance Criteria

- [ ] Survey every bound home while serving. Use the same UID, canonical home, authenticated paths and plan bytes for preview and the owner’s apply or retry. Report refusals before outage; finish older pending receipts with their original owner before switching. Never copy runs, change retained links or clear an unknown inhibit.
- [ ] Require native `done` for launches, and keep every required original launcher, link and target through pruning. Defer a pending home only with verified continuity and a durable per-home denial. Show the exact owner retry to both audiences, finish without another outage, and refuse a second switch over pending work. Lost continuity keeps entry closed.
- [ ] Exercise the released writer shapes and an unreleased scratch target in isolation. Leave real distinct-UID, reboot and installed routing proof to @newest-release-cutover.
