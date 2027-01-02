---
created: 2026-12-28
updated: 2027-01-02
type: bug
status: testing
priority: normal
provenance: other
provenance_detail: Observed during web checks
source_ref: taskfleet:01may8g4vf8bj0nnnggpz45zwz/read-only-return-offset-check
originating_run: 01may8g4vf8bj0nnnggpz45zwz
originating_run_kind: spinoff
lane: unlaned
preparation: ready
---

# Web checks intermittently miss the saved offset on read-only history return

## Description

On unchanged web code at 0d552000b, scripts/test-web-fast.sh failed only web/src/app/useReadingPosition.test.tsx, “returns to a stored place on a read-only history return”: line 681 expected 47, received 0. The whole script then passed with OH_WEB_WORKERS=2 (3,170 tests). The result for relative-file-link-404 records the same case timing out under default parallelism. This blocks unrelated checks and may hide a lost reading place. Determine whether the fixture or a real return can miss restoration under load. Reproduce repeatedly with controlled scheduling and check the actual saved position without increasing the timeout or weakening the assertion. This differs from the earlier late row growth test in cfc729c48.
