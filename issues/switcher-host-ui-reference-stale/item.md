---
created: 2026-12-27
updated: 2026-12-27
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: observed by spinoff worker running focused web checks
source_ref: taskfleet:01mat4dj8p13011fh1aazm9pnr/observed:switcher-host-ui-reference-drift
originating_run: 01mat4dj8p13011fh1aazm9pnr
originating_run_kind: spinoff
closed: 2026-12-27
closed_by: conductor
---

# Generated SwitcherHost UI reference is stale on main

## Description

# Stale generated SwitcherHost UI reference on main

`python3 scripts/generate-ui-reference.py --check` fails on `main` with:

    UI reference stale; run python3 scripts/generate-ui-reference.py: app--SwitcherHost.tsx.md

`a2dab60cf` changed `web/src/app/SwitcherHost.tsx` after `62eb7fa40`
regenerated the checked-in reference, so the focused web check and release
gate reject every checkout before running their tests. Regenerate the
reference file and confirm the check is clean.

## Resolution

### 2026-12-26T23:24:48Z · @conductor

Regenerated.
