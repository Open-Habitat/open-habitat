---
created: 2026-12-25
updated: 2026-12-25
type: bug
status: fixed
priority: normal
provenance: other
source_ref: taskfleet:01map1cmertdz3gt1d8dec0jqn/unrelated-defect:ui-reference-stale
originating_run: 01map1cmertdz3gt1d8dec0jqn
originating_run_kind: spinoff
lane: unlaned
preparation: ready
closed: 2026-12-25
---

# Bundled UI reference is stale after recent browser changes

## Description

Running `python3 scripts/generate-ui-reference.py --check` on `main` reports the bundled UI reference as stale for:

- `internal/daemon/ui-skill/references/app--ViewHost.tsx.md`
- `internal/daemon/ui-skill/references/components--BrowserEditor.tsx.md`
- `internal/daemon/ui-skill/references/components--FileViewer.tsx.md`
- `internal/daemon/ui-skill/references/components--Navigation.tsx.md`
- `internal/daemon/ui-skill/references/components--ServerBrowser.tsx.md`
- `internal/daemon/ui-skill/references/index.md`

The checked-in agent reference therefore does not reflect recent browser changes. Regenerate the references with `python3 scripts/generate-ui-reference.py` and verify `--check` passes from a clean checkout.
