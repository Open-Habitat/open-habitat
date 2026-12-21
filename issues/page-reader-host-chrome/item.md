---
created: 2026-12-17
updated: 2026-12-21
type: improvement
status: done
priority: normal
provenance: chat
source_ref: taskfleet:01ma208qnah14hszwek6k1qbms/page-reader-host-chrome
originating_run: 01ma208qnah14hszwek6k1qbms
originating_run_kind: spinoff
closed: 2026-12-21
---

# Keep the page-reading browser current with host security updates

## Description

The isolated read_page tool renders untrusted web content using a Chromium build bundled in core. That pin can fall behind the security updates Chrome already receives through the required host package. Use sandboxed host Chrome with a fresh process and disposable profile for each read, keep the page-read network and resource limits, and reserve the pinned headless shell for the optional QA browser profile.
