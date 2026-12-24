---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: testing
priority: normal
provenance: lab-test
source_ref: taskfleet:01makxb0f97snhdkez0zzvm2ss/lab-finding:19
originating_run: 01makxb0f97snhdkez0zzvm2ss
originating_run_kind: spinoff
preparation: ready
---

# Offered views give agents no warning about unavailable storage

## Description

A tester asked for a checklist that remembers checked items. Reloading the offered HTML page lost the selections in both the panel and its own tab. Tell the agent that offered views cannot persist state and warn on detectable storage API use without rejecting the offer.
