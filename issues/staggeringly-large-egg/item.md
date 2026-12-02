---
created: 2026-12-02
updated: 2026-12-02
type: improvement
status: done
priority: normal
provenance: agent
source_ref: taskfleet:01m8tgeazxcec80x9ve2vg5ytp/finding:recovery-required-reason
originating_run: 01m8tgeazxcec80x9ve2vg5ytp
originating_run_kind: spinoff
lane: upgrade-reasons
lane_seq: 1
preparation: ready
closed: 2026-12-02
---

# Give recovery_required from host upgrade a distinguishing reason

## Description

## Problem

`host upgrade` ends with the single code `recovery_required` for causes that need opposite responses:

- another plan ID, changed inputs or a non-upgrade operation in the journal (`resumeUpgrade`, `internal/host/upgrade_linux.go`);
- a split or malformed journal or acceptance publication (`resumeUpgrade`, `accepted`);
- a proof that is missing after `quiescing`, unreadable, in another schema version or for another operation (`nativeUpgrade.prepare`);
- preserved broker or gateway state differing from the proof (`nativeUpgrade.preserved`, which also discards the broker verifier's own error);
- an incomplete acceptance: acceptance record missing or a fence marker still present (`complete`, `executeUpgrade`).

The terminal event and the operation record carry no detail that tells them apart.

## Observed occurrence

On a pilot installation an upgrade stopped at `verifying` with `recovery_required` because the successor's own first-start migration changed the broker state the proof remembered. The host was closed to its users, and the repairing agent had to read the upgrade source to learn which of the causes it had. The operator guide and the operator skill can now only tell the reader to infer the cause from the phase and from what the host shows.

## Impact

The operator's central judgement after a stop is whether the release did what it declares or something unexpected moved. For the preservation case that judgement needs to know which record differs (configuration, admission, a binding, the ledger head, a gateway state file), and the binary knows it at the moment it refuses.

## Direction

Add a stable reason to the terminal error and to the operation record (for example `plan_mismatch`, `inputs_changed`, `publication_split`, `proof_unreadable`, `preservation_mismatch`, `acceptance_incomplete`), and for a preservation mismatch name the differing record without printing its contents. This changes the host operation contract's error data, so it starts in the schema. It does not add any route past the check.
