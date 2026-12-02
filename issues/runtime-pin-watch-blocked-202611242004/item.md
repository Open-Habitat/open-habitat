---
created: 2026-11-25
updated: 2026-12-02
type: chore
reporter: runtime-pin-watch
status: done
priority: normal
labels: [runtime-pin-watch]
provenance: other
provenance_detail: runtime pin watch
source_ref: runtime-pin-watch:blocked@2026-11-24T20:04:18Z
lane: runtime-pin-watch
lane_seq: 1
preparation: ready
closed: 2026-12-02
---

# Runtime pin watch cannot publish its commits (since 2026-11-24 20:04 UTC)

## Description

The publication scanner blocks the push of the watch's own unpublished
commits. Nothing the watch files, researches or bumps reaches main until a
conductor resolves it: fix or accept the findings, or set the commits aside
with the watch's `recover` command. New bumps are held meanwhile.

- Since: 2026-11-24T20:04:18Z
- Last reason: findings in outgoing changes: email:runtime/profiles/integrations/gog-THIRD-PARTY-NOTICES

Filed by the runtime pin watch, once per stuck episode. Close it when the
watch publishes again.

## Resolution

### 2026-12-02T19:51:06Z · @issuectl

The watch publishes again (7f23f3d9b, 2.12.2026): scanner accepts upstream license attribution in runtime notices, stuck commits recovered, and pin reconciliation no longer aborts the cycle on a status it may not change.
