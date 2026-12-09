---
created: 2026-12-10
updated: 2026-12-10
type: bug
reporter: conductor
status: fixed
priority: normal
provenance: other
provenance_detail: gate r4 fix worker
source_ref: taskfleet:01m9efdban06rbbfkf97x01wvc/throttle-title
lane: unlaned
closed: 2026-12-10
---

# Immediate skill goal keeps its placeholder title past 110 s under CPU throttle

## Description

Observed by run 01m9efdban06rbbfkf97x01wvc: in web/tests/lab-immediate-goal-state.spec.ts:13 with OH_CPU_THROTTLE=4 OH_REPLY_DELAY_MS=250, after clicking the immediate goal the conversation kept the placeholder title until the 110 s test budget expired, 3 of 3 runs. Unthrottled and with the gate seed it passes. Find out whether a person on a loaded host would see the title never arrive (product) or whether the throttled lab cannot meet the spec's assumptions (test). Check whether it also happens on commits before 2026-12-09 (the 'new conversation title at once' change).

## Resolution

### 2026-12-09T23:24:55Z · @issuectl

Fixed the lab fixture, not product title handling. The former load timed out before and after the December 9 title change; the regression now holds the first write explicitly and passed three throttled repeats. See result.md.
