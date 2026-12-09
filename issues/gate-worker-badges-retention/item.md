---
created: 2026-12-09
updated: 2026-12-09
type: bug
status: untriaged
priority: normal
provenance: other
provenance_detail: v0.1.14 synthetic browser release gate failure
source_ref: taskfleet:01m9e94ppqs85310jg7vndna51/release-gate:gate-worker-badges-retention
originating_run: 01m9e94ppqs85310jg7vndna51
originating_run_kind: spinoff
---

# Worker badges gate expects a red mark after failed work was discarded

## Description

In the v0.1.14 browser gate at b3a20437d, worker-badges expected the failed mark for an unretained worker but the panel reported the muted unmerged mark. The governed distinction is retained versus handled failure.
