---
created: 2026-12-23
updated: 2026-12-23
type: bug
status: fixed
priority: low
provenance: other
provenance_detail: installed product trial
source_ref: taskfleet:01majcazkypd13djjzb5azvcp5/observed:offered-page-missing-files-unreported
originating_run: 01majcazkypd13djjzb5azvcp5
originating_run_kind: spinoff
closed: 2026-12-23
---

# Offering a single HTML file with relative links gives no warning about the files left behind

## Description

## Steps

1. Write a page that refers to an image and another page beside it by relative addresses.
2. Offer only that HTML file with `open-habitat agent view offer --source page.html`.

## Expected

The reply tells the agent which files the page refers to but the view does not hold, so that it can offer the directory instead.

## Observed

The offer succeeds without a warning, and the person opens a page with a broken image and links.
