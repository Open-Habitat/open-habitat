---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: untriaged
priority: normal
provenance: test
source_ref: taskfleet:01maks22gg26psttkqm5bk3rsw/gate:composer-footer-gap-and-settlement
originating_run: 01maks22gg26psttkqm5bk3rsw
originating_run_kind: spinoff
---

# Composer footer changes can leave a gap or move conversation text

## Description

Two clean-browser observations on `8801e5d823ab939c3c0337d55f69a8e9ed8cc83f`: (1) `web/tests/lab-composer-stack-gaps.spec.ts:43` fails all four widths (1440, 1024, 800, 390) after adding an attachment during queued work: `.ah-turn-working` to `composer-queue` gap 54 px persists through the 5 s poll. (2) `web/tests/next-waiting-row.spec.ts:663` at 390 px saw the first, top-aligned sent bubble fall 6.75 px at settlement (`largestFall` at line 684, limit 2 px), before the test inserts unknown rows.

Determine whether the measurements expose the same footer/reading-position regression or distinct causes. Preserve the intended distinction between user-driven footer expansion, automatic removal, and a quiet first exchange. Compare the rendered frames and targeted fixture evidence; do not loosen a geometry assertion without demonstrating why the prior expectation is wrong.
