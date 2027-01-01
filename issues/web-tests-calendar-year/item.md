---
created: 2027-01-01
updated: 2027-01-01
type: bug
status: testing
priority: normal
provenance: other
provenance_detail: Reproduced in focused web checks with the browser-card fix removed
source_ref: taskfleet:01mb7rd45jaakk0nbafc5j9qq1/web-tests-calendar-year
originating_run: 01mb7rd45jaakk0nbafc5j9qq1
originating_run_kind: spinoff
lane: unlaned
preparation: ready
---

# Three web tests fail after the calendar year changes

## Description

On January 1, 2027, three fast web tests failed because their assertions expect October, November or December 2026 dates without the year. Date formatting uses the actual current year, so it now correctly includes 2026. The failures block a green web gate.

## Reproduction

With the system clock in 2027, run `npm test -- src/app/scheduleWords.test.ts src/components/ScheduledWake.test.tsx src/components/ServerAccess.test.tsx` from `web/`. One assertion fails in each file because the rendered date includes the year.

## Acceptance Criteria

- [x] The affected tests pass regardless of the run date and still check when the year should be included.
