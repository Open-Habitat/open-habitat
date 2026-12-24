---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: untriaged
priority: normal
provenance: test
source_ref: taskfleet:01maks22gg26psttkqm5bk3rsw/gate:legacy-schedule-marker-parser-contract
originating_run: 01maks22gg26psttkqm5bk3rsw
originating_run_kind: spinoff
---

# Legacy schedule parser test and transition behavior disagree

## Description

The Go race gate on `8801e5d823ab939c3c0337d55f69a8e9ed8cc83f` fails `internal/daemon` `TestSiteParse`: it still expects an old projection with `scheduled_runs.max_active=500` to fail, whereas `parseSite` accepts the payload as an inert legacy marker. `bfe16b01a` moved scheduling authority to the rule snapshot and changed the legacy field to `json.RawMessage`; it does not read the old maximum.

Choose and document the intended split between validating the published origin record and recognizing the presence of a predecessor declaration before rules have been published. The transition must never interpret a malformed or declined legacy declaration as permission to fall back to the default maximum. The observed gate failure is deterministic by source; characterize test versus behavior before changing it, and add focused coverage distinguishing a valid legacy projection, invalid payload, absent projection, and a real published rule. Preserve trusted file and schema checks.
