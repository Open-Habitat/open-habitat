---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: fixed
priority: low
provenance: other
provenance_detail: Trial of the installed product on a disposable server
source_ref: taskfleet:01majs5410bp8e4vb4fbrc8qyw/finding:site-key-report-date-format-warning
originating_run: 01majs5410bp8e4vb4fbrc8qyw
originating_run_kind: spinoff
closed: 2026-12-24
---

# The site key report repeats a console warning about an unknown date format

## Description

## Steps

Open the site API key report with the browser console visible.

## Observed

The console repeats `unknown format "date" ignored in schema`, and the dates are not validated.

## Done when

- The report reads without a console warning, and a malformed date is refused.
