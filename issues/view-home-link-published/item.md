---
created: 2026-12-23
updated: 2026-12-23
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: installed product trial
source_ref: taskfleet:01majcazkypd13djjzb5azvcp5/observed:view-home-link-published
originating_run: 01majcazkypd13djjzb5azvcp5
originating_run_kind: spinoff
closed: 2026-12-23
---

# A Home link to / opens the front page in a private view but not in the published one

## Description

## Steps

1. Offer a view directory whose subpage has `<a href="/">Home</a>`.
2. Publish the view and open its link signed out. Go to the subpage and press Home.

## Expected

The view's front page, as the same link gives in the panel and in the owner's own tab.

## Observed

"The link is not valid." The published view's files sit below its secret path, so `/` is above the view. `href="./"` works in both places.

## Limits

The link must lead only to the view's own front page. It must not reach anything else on the host.
