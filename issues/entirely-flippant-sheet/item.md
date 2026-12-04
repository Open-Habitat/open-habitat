---
created: 2026-11-29
updated: 2026-12-04
type: bug
status: cannot-reproduce
priority: normal
provenance: other
provenance_detail: release driver gate observation
source_ref: taskfleet:01m8k2c88m9jjxqr5vxysf18jm/gate-flake:2
originating_run: 01m8k2c88m9jjxqr5vxysf18jm
originating_run_kind: spinoff
lane: gate-flakes
lane_seq: 8
preparation: ready
closed: 2026-12-04
---

# archive-uncertain-refusal notice missing under load in the release gate

## Description

`web/tests/archive-uncertain-refusal.spec.ts:14` "@archive archive refusal shows in the workspace it
left for and stays there" failed in two of six clean release gates (16-vCPU amd64 VM, load ~10) at
`e4de8893b` and `0eee7a1ae`: after `archive.click()` and the URL moving to the workspace,
`getByTestId('archive-error')` was not visible within 15 s (line 61). It passed every time alone on
an idle host (4/4). Load-sensitive; find whether the refusal notice can be lost when it arrives
during or before the workspace page's render, and fix at the cause.

## Decisions

### 2026-12-04T07:50:32Z · @jari

(via conductor) Maintainer 4.12.2026: closed as cannot-reproduce. Earlier investigations did not reproduce it (result.md). Reopen when a release gate fails on it again with a log.
