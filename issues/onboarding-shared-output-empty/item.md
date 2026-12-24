---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: testing
priority: normal
provenance: lab-test
source_ref: taskfleet:01makxb0f97snhdkez0zzvm2ss/lab-finding:23
originating_run: 01makxb0f97snhdkez0zzvm2ss
originating_run_kind: spinoff
preparation: ready
---

# First-run onboarding offers to open shared outputs when none exist

## Description

On a fresh installation the first owner saw an action to open shared outputs with nothing shared to that account. Offer the action only when the person has something shared to open.
