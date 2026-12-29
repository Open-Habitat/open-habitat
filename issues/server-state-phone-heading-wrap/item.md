---
created: 2026-12-29
updated: 2026-12-29
type: bug
status: in-progress
priority: normal
provenance: other
provenance_detail: Observed while checking the synthetic Server state browser fixture
source_ref: taskfleet:01mazzx3bs3tw7ahrsq53ev7jy/server-state-phone-heading-wrap
originating_run: 01mazzx3bs3tw7ahrsq53ev7jy
originating_run_kind: spinoff
---

# Server page title breaks mid-word on phones with an active warning

## Description

## Description

At 390 CSS pixels in Finnish Chromium, the Server page splits its short title into “Palvel” and “in” while the warning dot, time, Historia and Keskusteluun are all present. The dot stays on the first line and the page heading grows taller. This occurs in the synthetic product fixture; the same controls already shared the heading before graduation.

## Quick Test

Sign in as the synthetic administrator at 390 px, set the server-resource fixture to a memory warning, and open Server state from the phone menu. Keep the warning, time, history and return controls accessible without breaking the word Palvelin.
