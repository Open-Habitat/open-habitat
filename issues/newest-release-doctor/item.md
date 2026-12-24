---
created: 2026-12-24
updated: 2026-12-24
type: task
status: open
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
- [ ] Stage prerequisites, preview work including unknown census/restart support and share effects. Require plan, outage and applicable interruption consent. Recheck drift after notice. Check space, mounts, quotas, identities, selectors and home gates while serving. Recheck under removal exclusion and reboot fence; prove socket and writer closure independently of service status. Interrupt standalone repair and prove journalled owner resume, not a competing repair.
- [ ] Exercise known managed units, browser inventory and stopped iron move with distinct owners. Reject conflicting trees, lost required rules and UID ambiguity. Only broker allocates; compare exact binding/head deltas and preserved gateway credentials. Report separate host apply for rules.
- [ ] Inject interruption, failed doctor, wrong running bytes, missing listeners and absent worker guard. No entry including on reboot or maintenance leave until acceptance. Verify same-owner retry, inactive source evidence, healthy no-op and explicit repair of same target.
