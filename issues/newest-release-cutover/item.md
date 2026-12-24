---
created: 2026-12-24
updated: 2026-12-24
type: task
status: open
priority: normal
provenance: chat
source_ref: taskfleet:01mak546ja0vkwf1zvgf0mqvze/slice:cutover
originating_run: 01mak546ja0vkwf1zvgf0mqvze
originating_run_kind: technical-decision
preparation: ready
related: ['@newest-release-and-doctor']
blocked_by: ['@newest-release-writers']
collision: [scripts/prepare-release.sh, scripts/successor-descriptors.py, internal/cli/help.go, docs/operations.md, TESTING.md, internal/host/upgrade_linux.go]
lane: newest-release
lane_seq: 5
---

# Qualify and ship direct installation from earlier releases

## Description

ADR 0053 · 2–3 days engineering time. See @newest-release-and-doctor.

Target v0.1.27 for the first direct release. Until this passes, continue named-source releases. A missed cut moves the entire switch, not the proof requirements.

## Acceptance Criteria

- [ ] Run the inventory and trial matrix in @newest-release-and-doctor evidence.md. On disposable amd64 and arm64 hosts prove fresh install and direct upgrades from 21, 22, 24, 25 and previous stable to identical candidate bytes per platform. Record digests, reboot while fenced, resume, login and conversation start, picker, keys, quotas, worker continuity, pending retry, final reboot and no-op.
- [ ] Exercise supervised older-state preflight including pre-3 drain, exclusion of returning writers and native record qualification, companions, keys and sharing. No bridge install. Missing proof names the unresolved form before shutdown; make no universal support claim for unqualified records.
- [ ] Wire the authenticated direct-switch trial to the installed host operator. Before the first direct release, prove real prerequisite space and package staging while serving, bind sharing effects and work risks to the approval, and verify gateway/daemon closure across reboot and maintenance leave, acceptance with working listeners and worker routing, and the stopped iron-state move with distinct gateway and iron UIDs. The same-release repair and switch fixtures do not qualify those installed boundaries.
- [ ] Only after passing, switch publication, delivery, CLI help, operator guide and release checks together. Verify offline handoff, bad-release warning and higher fix, owner-only recovery. Remove predecessor coupling, not historical decoding. Keep synthetic form coverage and oldest/previous trials, adding 22 on writer changes and affected releases for new forms. Missing qualification keeps the existing contract.
