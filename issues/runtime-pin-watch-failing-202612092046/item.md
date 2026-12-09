---
created: 2026-12-10
updated: 2026-12-10
type: chore
reporter: runtime-pin-watch
status: untriaged
priority: normal
labels: [runtime-pin-watch]
provenance: other
provenance_detail: runtime pin watch
source_ref: runtime-pin-watch:failing@2026-12-09T20:46:23Z
---

# Runtime pin watch cycles are failing (since 2026-12-09 20:46 UTC)

## Description

Every cycle of the runtime pin watch stops before doing any work. Typical
causes are a watch clone whose unpublished commits no longer rebase onto main,
a stray change in that clone, or a merge lock left behind. A conductor must
look; the watch's `recover` command sets unpublishable commits aside on a
local branch.

- Since: 2026-12-09T20:46:23Z
- Last reason: pin-watch clone main does not rebase onto origin/main; conductor needed

Filed by the runtime pin watch, once per stuck episode. Close it when the
watch publishes again.
