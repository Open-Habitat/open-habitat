---
created: 2027-01-01
updated: 2027-01-01
type: bug
status: testing
priority: low
provenance: other
provenance_detail: Reproduced with a fixed browser clock and synthetic schedule data
source_ref: taskfleet:01mb7s3en1zwvs9avejmdktk6f/schedule-run-previous-year
originating_run: 01mb7s3en1zwvs9avejmdktk6f
originating_run_kind: spinoff
lane: unlaned
preparation: ready
---

# Schedules omit the year of a run from a previous year

## Description

The Runs summary and visible run rows use a day and month even for runs from earlier years. For a schedule that runs infrequently, the list does not tell the reader which year a run happened. The accessible name of a row that opens a conversation can already include the year even though the visible date does not.

## Reproduction

Use Finnish and a browser clock of January 1, 2027 at noon in Europe/Helsinki. Open a schedule whose latest run failed on December 31, 2026 at 14:00 local time. A focused probe with a synthetic run returned `1 ajo · viimeisin to 31.12. epäonnistui` from `runsSummary`, while the full date for the same run was `to 31.12.2026 klo 14.00`. Both the summary and the visible run row use `shortDay`; the run button’s accessible name uses the full date.

## Acceptance Criteria

- [x] The Runs summary and visible run rows include the year for dates outside the browser’s current calendar year and omit it for dates within the current year.
