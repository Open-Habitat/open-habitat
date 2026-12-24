---
created: 2026-12-24
updated: 2026-12-24
type: bug
status: untriaged
priority: normal
provenance: test
source_ref: taskfleet:01maks22gg26psttkqm5bk3rsw/gate:open-question-experiment-missing-from-browser-expectation
originating_run: 01maks22gg26psttkqm5bk3rsw
originating_run_kind: spinoff
---

# Experiments browser check omits the new default-off question page

## Description

The ordinary Chromium gate on `8801e5d823ab939c3c0337d55f69a8e9ed8cc83f` fails `web/tests/settings-experimental.spec.ts:78` at line 113. All 15 listed cards are present and off and all retired cards are absent; the final enumeration finds 16 regions, not 15. `open-question-pages` is now an intentional default-off experiment in `internal/experimental/catalog.json`.

Update the expected active experiments, keeping the complete active/retired enumeration, default-off check and accessibility check. Do not remove the experiment or weaken the assertion.
