---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: fixed
priority: low
provenance: other
provenance_detail: Trial of the installed product on a disposable server
source_ref: taskfleet:01majs5410bp8e4vb4fbrc8qyw/finding:language-flash-on-load
originating_run: 01majs5410bp8e4vb4fbrc8qyw
originating_run_kind: spinoff
closed: 2026-12-24
---

# A page load flashes other languages before the account's own

## Description

## Steps

Choose a language in the account that differs from the browser's, then load a page. Change the language on another device and load a page again.

## Observed

The page shows the browser's or a default language briefly before the chosen one. After the change on another device, the first load keeps the old language for seconds.

## Done when

- A device that knows the person's language paints it from the start, and a load after a change elsewhere takes the new one with the first account data.
