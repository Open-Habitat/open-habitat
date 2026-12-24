---
created: 2026-12-22
updated: 2026-12-24
type: bug
status: fixed
priority: normal
provenance: other
source_ref: taskfleet:01madaevp2v97b93btmgrdanwh/settings-search-site-api-keys
originating_run: 01madaevp2v97b93btmgrdanwh
originating_run_kind: spinoff
preparation: ready
closed: 2026-12-24
---

# Settings search omits the experimental Site API keys row

## Description

The clean Chromium gate sees a rendered `site-api-keys` row on the server settings page that is missing from the settings index. An administrator who enables the Site API keys experiment cannot find and open the row by searching Settings. Index the row only when it is actually available to that viewer and cover the visible, hidden and search-jump paths. Do not change credentials, server permissions or the experiment default.

## Acceptance Criteria

- [x] Server Settings search finds Site API keys only when the viewer can see the row, including a paused choice that keeps the row visible.
- [x] Opening the result lands on and focuses the row.
