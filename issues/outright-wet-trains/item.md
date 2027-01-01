---
created: 2026-12-27
updated: 2027-01-02
type: bug
status: open
priority: normal
provenance: other
provenance_detail: Observed while running the focused web checks in a taskfleet spinoff
source_ref: taskfleet:01maw8yv2887a25xxvemayr5kg/unrelated:stale-new-shell-ui-reference
originating_run: 01maw8yv2887a25xxvemayr5kg
originating_run_kind: spinoff
lane: unlaned
preparation: ready
---

# The new-shell UI reference is stale after the Workspaces text change

## Description

`python3 scripts/generate-ui-reference.py --check` fails: `internal/daemon/ui-skill/references/text--newShell.ts.md` is stale after the Workspaces text change in `web/src/text/newShell.ts`. The checked-in reference still shows the old non-breaking space in the waiting count and the longer archive search placeholders, while the source has a plain space and the shortened placeholders. Focused web checks fail on the stale reference until it is regenerated from the source.
