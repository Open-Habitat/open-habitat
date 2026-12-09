---
created: 2026-12-09
updated: 2026-12-09
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: v0.1.14 synthetic browser release gate failure
source_ref: taskfleet:01m9e94ppqs85310jg7vndna51/release-gate:gate-worker-badges-retention
originating_run: 01m9e94ppqs85310jg7vndna51
originating_run_kind: spinoff
closed: 2026-12-09
commits:
- hash: 83a5b4cfd8054a7947f1e4fc478110120394da44
  summary: test distinguish retained and discarded failures
---

# Worker badges gate expects a red mark after failed work was discarded

## Description

In the v0.1.14 browser gate at b3a20437d, worker-badges expected the failed mark for an unretained worker but the panel reported the muted unmerged mark. The governed distinction is retained versus handled failure.

## Acceptance Criteria

- [x] The browser spec distinguishes a retained failure that needs attention from a discarded failure that does not.
