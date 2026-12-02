---
created: 2026-12-02
updated: 2026-12-02
type: bug
status: fixed
priority: normal
provenance: ai-review
source_ref: taskfleet:01m8tf5xv5ahhzqhqbg7mjt33f/review-finding:sha1:42c3b1253b80b98414b4a886a87bf201730176d2
review_source: ai-review
originating_run: 01m8tf5xv5ahhzqhqbg7mjt33f
originating_run_kind: spinoff
review_target: main..d46062f4b
assessment_classification: CONFIRMED
assessment_outcome: SPIN_OFF
review_severity: should-fix
review_confidence: high
labels:
- ai-review-model:gpt-6-astra
- ai-review-model:claude-fable-5-2
lane: upgrade-reasons
lane_seq: 2
preparation: ready
closed: 2026-12-02
---

# A person removal falling due during a host upgrade fences the upgrade

## Description

# A removal that falls due during a host upgrade fences the upgrade

## Problem

`host upgrade` stops the broker, records a proof of the broker state, starts the successor and then requires the broker to be that state plus the successor's declared migrations (`provision.VerifyBrokerPreserved`). The successor broker's startup (`internal/provision/broker_linux.go`, `go writer.removalLoop(ctx)`) immediately runs `Writer.RunRemovals` (`internal/provision/removal_linux.go`, the loop runs once at start and then hourly). Nothing in the removal path checks the upgrade fence, and `BuildUpgradePlan` does not look at scheduled removals.

## Triggering condition

A person removal (ADR 0037 schedule) whose due time falls after the predecessor broker's last hourly sweep and before the successor starts — an interval of up to about an hour plus the maintenance downtime.

## Impact

`runRemoval` records `removing` through `commitAllow`, rewriting `allowlist.json` (epoch + 1) and `head.json`. Both are inside the preservation digest, so the upgrade fails with `recovery_required` at `verifying` (or `verified`), entry stays closed for everyone, and re-running the owner with the same approved plan fails the same way: the epoch only increases and a `removing` entry cannot be cancelled. No supported command recovers it. This was equally true with the earlier raw broker token check; it is not a regression of the companion-migration fix.

## Evidence

Code reading at the fix commit: no `entryfence`/upgrade reference in `internal/provision`; `RunRemovals` gates only on context, writer validity and `AdmitAny`; the broker unit has no fence condition. An independent second-model check reached the same conclusion with the same citations.

## Direction

Suspend automatic removal processing while the upgrade fence is present and resume after structural acceptance (or have the upgrade plan refuse while a removal is due within the window). Do not broaden preservation to accept removal changes. Add an upgrade test with a due removal.

## Decisions

### 2026-12-02T07:37:04Z · @jari

(via conductor) Jari 2.12.2026: do not build special handling for the corner case. Rule instead: a person removal must not start while a server upgrade is in progress, and an upgrade must not start while a removal is in progress (mutual exclusion).
