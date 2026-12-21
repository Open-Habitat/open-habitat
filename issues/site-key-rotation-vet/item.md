---
created: 2026-12-20
updated: 2026-12-21
type: bug
status: fixed
priority: normal
provenance: other
source_ref: taskfleet:01maa23tqyfr31rrj8d94gpq6g/observed:site-key-rotation-vet
originating_run: 01maa23tqyfr31rrj8d94gpq6g
originating_run_kind: spinoff
closed: 2026-12-21
---

# The site-key test uses an unkeyed literal that fails go vet

## Description

The clean release gate rejects internal/gateway/site_key_give_linux_test.go at the Rotation comparison: go vet reports that the sitekeys.Rotation struct literal uses unkeyed fields. The rotation test uses a literal from a different package after the site-key refactor. Use named fields to preserve the same subject/outcome assertion and run the focused gateway checks and go vet. A failing vet step is not an allowed known-test-defect exception.
