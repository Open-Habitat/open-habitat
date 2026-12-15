---
created: 2026-12-14
updated: 2026-12-15
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: Clean release gate, Chromium lab on a synthetic server
source_ref: taskfleet:01m9ttjd0rgr9d1my3f84frdyk/release-gate:composer-escape-queued-draft
originating_run: 01m9ttjd0rgr9d1my3f84frdyk
originating_run_kind: spinoff
closed: 2026-12-15
---

# Escape did not restore a queued draft in the composer lab

## Description

## What happened

The v0.1.19 clean lab browser gate on `20f271ea9` queued “Tarkista myös README.” during a synthetic live turn, focused the composer, and pressed Escape. The composer was still working and remained empty at the 5-second assertion; the expected queued text did not return to the field. The failure is `web/tests/lab-composer-area.spec.ts:182`, assertion at line 196. Earlier cases using the queue passed.

## Why it matters

A person using Escape as Stop expects the pending message back. Establish whether the command was sendable when Escape was pressed, whether Stop was sent, and where the pending text went. A failed test does not by itself prove a lost real message. Preserve the expectation for both a stopped turn and the original queued draft; do not make a passing isolated retry the diagnosis.

## Acceptance Criteria

- [x] Escape on a settled queue restores the original draft, empties the queue and stops the turn.

## Resolution

### 2026-12-15T05:06:13Z · @issuectl

Test fixed in 226ac2b34 (v0.1.19). Holding the queue reply reproduced the empty composer while Stop waited; releasing it restored the draft. The original run did not capture that intermediate state. The lab now waits for actionable controls and verifies both command replies, draft restoration, queue clearing and turn end. The final clean lab gate passed. No evidence of lost user text.
