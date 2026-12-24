---
created: 2026-12-17
updated: 2026-12-21
type: feature
status: open
priority: normal
provenance: chat
source_ref: taskfleet:01ma2173nz03ygmm9275qzjdp2/upgrade-chain-resume
originating_run: 01ma2173nz03ygmm9275qzjdp2
originating_run_kind: technical-decision
blocked_by: ['@upgrade-chain-plan']
lane: release-runtime
preparation: pending
---

# Run an approved upgrade route and resume at the first unfinished step

## Description

After @upgrade-chain-plan, run the approved route outside the services it stops. Each successor owns its normal upgrade. Keep enough durable evidence to resume the same operation without replaying successful work or approving new effects. Report the last verified release separately from actual availability. Update the public operator guide and test the command examples.

Exercise ADR 0051 on disposable hosts: interrupt before and after the switch and between steps, lose the parent process, rerun twice, and withdraw a pending step. Verify state preservation, a working new conversation, no withdrawn destination, no second approval for unchanged work and refusal on drift. Do not restore old account state.

## Decisions

### 2026-12-21T20:38:35Z · @jari

Jari 21.12.2026: scheduled for implementation (triage).
