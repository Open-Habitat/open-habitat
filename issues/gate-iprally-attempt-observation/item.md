---
created: 2026-12-09
updated: 2026-12-09
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: v0.1.14 synthetic browser release gate failure
source_ref: taskfleet:01m9e94ppqs85310jg7vndna51/release-gate:gate-iprally-attempt-observation
originating_run: 01m9e94ppqs85310jg7vndna51
originating_run_kind: spinoff
closed: 2026-12-09
commits:
- hash: 73e98510b589d448c841c825e4a2922e4b746c2b
  summary: test check the submitted attempt IDs
---

# IPRally recovery gate can lose the login response body

## Description

In the v0.1.14 browser gate at b3a20437d, the IPRally recovery test could observe the login POST response but Chromium returned no data to Network.getResponseBody. The assertion should check the attempt the UI actually uses without depending on Chromium retaining the response.

## Acceptance Criteria

- [x] The recovery spec proves that paste-back uses a fresh attempt ID after restart without reading the start response body.
