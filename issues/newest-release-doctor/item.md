---
created: 2026-12-24
updated: 2026-12-24
type: task
status: testing
priority: normal
provenance: chat
source_ref: taskfleet:01mak546ja0vkwf1zvgf0mqvze/slice:doctor
originating_run: 01mak546ja0vkwf1zvgf0mqvze
originating_run_kind: technical-decision
preparation: ready
related: ['@newest-release-and-doctor']
blocked_by: ['@newest-release-pins']
collision: [internal/cli/cli.go, internal/cli/help.go, internal/host/upgrade_linux.go, internal/host/upgrade_native_linux.go, internal/host/upgrade_baseline_linux.go]
lane: newest-release
lane_seq: 3
---

# Run host doctor inside approved maintenance before allowing entry

## Description

ADR 0053 · 1½–2½ days engineering time. See @newest-release-and-doctor.

An agent must be able to diagnose an override without interrupting users. An omitted or failed repair must never open a half-upgraded site. Extend the default-off direct path.

## Acceptance Criteria

- [ ] Share host check findings with doctor --host, explicit repair and mandatory upgrade phase. Preserve personal doctor. Test read-only preview and structured redacted evidence, scope, serving state, impact, exact next and verification commands against CLI help. Give comparisons for local edits, not overwrites.
- [ ] Preview same-release repair before the stop with work census and restart uncertainty. Require plan, outage and applicable interruption consent; recheck drift after notice. Check space, mounts, quotas, identities, selectors and home gates while serving. Recheck under removal exclusion and the reboot fence; prove socket and writer closure independently of service status. Interrupt standalone repair and prove journalled owner resume, not a competing repair.
- [ ] Exercise known managed units and optional browser findings. Reject conflicting iron paths, lost required rules and UID ambiguity. Reuse broker-only allocation, exact preservation checks and the separate host apply for rules. The installed stopped iron move with distinct owners, prerequisite staging and share effects are in @newest-release-cutover.
- [ ] Inject interruption, failed doctor, wrong running bytes, missing listeners and absent worker guard in the trial. Verify same-owner retry, inactive source evidence, healthy no-op and explicit repair of the same target. Prove the installed reboot and maintenance-leave paths in @newest-release-cutover; prove direct target-home routing and continuity in @newest-release-writers.
