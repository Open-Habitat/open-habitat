---
created: 2026-12-20
updated: 2026-12-20
type: bug
status: testing
priority: high
provenance: ai-review
source_ref: taskfleet:01ma9p07sd3b6sfbwbdk3cq932/review-finding:quiescent-gate-null-receipt
review_source: ai-review
originating_run: 01ma9p07sd3b6sfbwbdk3cq932
originating_run_kind: spinoff
labels:
- ai-review-model:claude-fable-5-2
assessment_classification: CONFIRMED
assessment_outcome: SPIN_OFF
review_target: 210cd78ff
preparation: ready
lane: upgrade-taskfleet-inactive-policy-probe
lane_seq: 2
---

# Taskfleet cutover reports a quiescent legacy home as pending

## Description

A successful Taskfleet 0.29.1 staged cutover for a quiescent legacy home reports `data.receipt: null` when no admission override was used. `stageTaskfleetHome` in `internal/host/upgrade_taskfleet_linux.go` runs ordinary `strictJSON` on the successful `upgrade-lock --json` response before checking the schema, command exit and active writer. That decoder rejects the documented null even though the receipt is not required for this cutover. The product reports the home as `pending / gate_readback_unverified` and skips the approved-owner readback on the first attempt after Taskfleet has selected the policy.

Reproduced with the released Linux amd64 0.28.1 and 0.29.1 binaries in a synthetic home: create then cancel a 0.28.1 run to leave settled legacy history. Run the pinned successor with `run upgrade-lock --json --allow-live-runs --target-state-schema 4 --legacy-predecessor <absolute-0.28.1> --predecessor-sha256 <matching-sha> -- /usr/bin/true`. Its successful output reports `quiescent: true`, `command_exit: 0`, `receipt: null` and an active `retained-predecessor` policy. A focused check fed the verbatim reply to `stageTaskfleetHome` with a successful gate exit and got `gate_readback_unverified`; a control replacing only the receipt with a non-null string reached the approved-owner readback and reported `activated`.

Qualify the documented nullable receipt at that exact member in the staged gate response without accepting null elsewhere or using an absent receipt as proof of activation. Regress the released quiescent reply separately from the version probe and fresh-home initialization.

## Comments

### 2026-12-20T13:01:32Z · @conductor

ARM64 Habitat lab (not the test server), 6aa1a3ebd: passed on the approved Taskfleet 0.28.1 to 0.29.1 cutover. The owner progressed through quiescing, activation and verification to upgraded/completed, reported isolated-4 and two activated homes, and host check reported ready.
