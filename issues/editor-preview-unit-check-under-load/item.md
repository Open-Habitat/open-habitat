---
created: 2026-12-27
updated: 2027-01-02
type: bug
status: testing
priority: normal
provenance: other
provenance_detail: Local test run
source_ref: taskfleet:01matftmbrp6sdtksqtjkrfkka/observed:editor-preview-unit-check-under-load
originating_run: 01matftmbrp6sdtksqtjkrfkka
originating_run_kind: spinoff
lane: unlaned
preparation: ready
---

# Editor preview test can fail while Markdown still renders as plain text

## Description

The focused web gate can report a failed editor preview even though the fixture is just waiting for the Markdown renderer. While other tests were running on the same host, `web/src/components/BrowserEditor.test.tsx` timed out looking for the link named `parent`. Its preview contained either the loading indicator or the Markdown source of that link, not the link itself.

The failure occurred in the full web run and again when the test ran with a small subset. It also occurred when run alone on an unchanged source snapshot at `4b2450ec3` while the host was busy. The read-position trial records an earlier timing failure in the same file that passed standalone. No production preview failure was observed.

Reproduce with `cd web && npm test -- --maxWorkers=1 src/components/BrowserEditor.test.tsx` on a busy test host. Investigate how the test waits for or preloads the lazy Markdown renderer so that a normal host delay does not make the release check report a product failure.
