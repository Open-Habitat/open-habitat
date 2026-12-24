---
created: 2026-12-22
updated: 2026-12-24
type: bug
status: in-progress
priority: normal
provenance: other
provenance_detail: Reproduced generated-reference check on a clean main snapshot
source_ref: taskfleet:01maexvp4b0ecazwn151e1zanb/observed:generated-ui-reference-drift
originating_run: 01maexvp4b0ecazwn151e1zanb
originating_run_kind: spinoff
---

# Bundled UI reference is stale on main

## Description

## Description

The checked-in UI reference bundled with the daemon is stale on `main`. From a clean checkout, `python3 scripts/generate-ui-reference.py --check` exits 1 and lists many stale or missing files, including `components--composer--Composer.tsx.md` and `text--integrations.tsx.md`. The reference gives agents source-shaped documentation of what the person can see and do; when it drifts, the bundled guide can describe controls or wording no longer in the browser.

## Expected

Regenerate the bundled reference from the current browser sources and verify that the generator's `--check` passes from a clean checkout. Keep the regeneration separate from unrelated product changes.
