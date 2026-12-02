---
created: 2026-11-28
updated: 2026-12-02
type: chore
reporter: runtime-pin-watch
status: done
priority: normal
labels: [runtime-pin-watch]
provenance: other
provenance_detail: runtime pin watch
source_ref: runtime-pin-watch:failing@2026-11-28T14:58:52Z
lane: runtime-pin-watch
lane_seq: 2
preparation: ready
closed: 2026-12-02
---

# Runtime pin watch cycles are failing (since 2026-11-28 14:58 UTC)

## Description

Every cycle of the runtime pin watch stops before doing any work. Typical
causes are a watch clone whose unpublished commits no longer rebase onto main,
a stray change in that clone, or a merge lock left behind. A conductor must
look; the watch's `recover` command sets unpublishable commits aside on a
local branch.

- Since: 2026-11-28T14:58:52Z
- Last reason: pin-watch clone main does not rebase onto origin/main; conductor needed

Filed by the runtime pin watch, once per stuck episode. Close it when the
watch publishes again.

## Resolution

### 2026-12-02T19:51:06Z · @issuectl

The watch publishes again (7f23f3d9b, 2.12.2026): scanner accepts upstream license attribution in runtime notices, stuck commits recovered, and pin reconciliation no longer aborts the cycle on a status it may not change.
