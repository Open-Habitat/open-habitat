---
created: 2026-12-01
updated: 2026-12-01
type: improvement
status: done
priority: normal
provenance: chat
source_ref: taskfleet:01m8r1shs8n849nzg34nyswtnw/task:failure-receipt
originating_run: 01m8r1shs8n849nzg34nyswtnw
originating_run_kind: spinoff
closed: 2026-12-01
---

# The clean gate records a failure receipt with the commit, tree and failed tests

## Description

A failed clean gate retains logs without committed source identity. Write a separate failed receipt with tree and commit, phase outcomes and log hashes, structured browser and Go failures, and expose its path in the failure JSON envelope. Passing receipt validation and reuse must remain pass-only.

## Acceptance Criteria

- [x] Failed clean gates publish entry identity, phase outcomes, log digests and structured failed tests.
- [x] The failure JSON envelope names the separate receipt.
- [x] Failure receipts cannot satisfy pass validation or phase reuse; same-tree passes remain usable.
- [x] Focused regression tests and receipt documentation updated; verification recorded in result.md.
