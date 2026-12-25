---
created: 2026-12-24
updated: 2026-12-25
type: task
status: testing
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

- [ ] Wire the tagged direct switch to the installed owner and managed worker launchers. On disposable amd64 and arm64 hosts, use the inventory in @newest-release-and-doctor evidence.md: fresh and direct from 21, 22, 24, 25 and previous stable, to identical candidate bytes per platform. No bridge install.
- [ ] While serving, prove staging space and packages, authenticated writer/link inventory, mounted-home binding and all-home survey. Report unqualified origins and finish any older receipt with its original owner before closing; do not cancel pre-3 work to qualify it. Bind work and sharing effects to approval. A new account between preview and closure: reopen the unchanged source and preview again.
- [ ] With real distinct UIDs and systemd, reboot while fenced and resume the same plans. Check listeners, login, conversation, picker, keys, quotas, sharing, companions and the stopped iron move. Live predecessor workers must finish and waiting residents resume at their original paths through pruning, including when an older binary cannot read the trial receipt; new work goes to 5. Exercise a deferred home beside an admitted one, the exact retry visible to person and agent, completion without outage, and refusal to switch again while pending. Unproved continuity must keep entry closed. Finish with reboot and no-op.
- [ ] Only then switch publication, delivery, help, guide and gates together. Verify offline handoff, a withdrawn release and higher fix, and owner-only recovery. Keep old decoding and the oldest/previous matrix; add 22 on writer changes and affected releases for new forms.
