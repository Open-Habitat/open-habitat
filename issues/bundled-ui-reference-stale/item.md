---
created: 2026-12-22
updated: 2026-12-24
type: bug
status: fixed
priority: normal
provenance: other
provenance_detail: Reproduced generated-reference check on a clean main snapshot
source_ref: taskfleet:01maexvp4b0ecazwn151e1zanb/observed:generated-ui-reference-drift
originating_run: 01maexvp4b0ecazwn151e1zanb
originating_run_kind: spinoff
closed: 2026-12-24
commits:
- hash: 70c3d4e60
  summary: regenerate-current-browser-reference
---

# Bundled UI reference is stale on main

## Description

The checked-in UI reference bundled with the daemon is stale on `main`. From a clean checkout, `python3 scripts/generate-ui-reference.py --check` exits 1 and lists many stale or missing files, including `components--composer--Composer.tsx.md` and `text--integrations.tsx.md`. The reference gives agents source-shaped documentation of what the person can see and do; when it drifts, the bundled guide can describe controls or wording no longer in the browser.

## Acceptance Criteria

- [x] Regenerate the bundled reference from current browser sources in a separate commit.
- [x] Verify that the generator's `--check` passes from a clean checkout.
