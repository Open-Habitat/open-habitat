---
created: 2026-12-23
updated: 2026-12-23
type: bug
status: cannot-reproduce
priority: normal
provenance: other
provenance_detail: Reproduced during local product verification on unchanged main
source_ref: taskfleet:01maj5aqyxys630v2rprg37txd/verification:finnish-scan-test-timeout
originating_run: 01maj5aqyxys630v2rprg37txd
originating_run_kind: spinoff
closed: 2026-12-23
---

# Finnish source scan times out under concurrent verification load

## Description

## Description

`web/src/i18n/finnishScan.test.ts` scans the client source tree in `finds no Finnish outside the catalogs`. Under concurrent verification load the scan can exceed Vitest’s default five-second deadline, failing the web checks without reporting an untranslated string. This happened with a focused two-worker invocation and on unchanged `main` (`4cf76034d`) running just the scan spec.

## Reproduction

Run `./node_modules/.bin/vitest run --maxWorkers=2 src/i18n/finnishScan.test.ts` from `web/` while other browser and Go checks are running. The failure on main was `Test timed out in 5000ms` at the scan test; the other test in that file passed. The same failure occurred in the full fast web run under verification load.

## Expected

The scan should report actual disallowed text, not time out during normal concurrent verification. Measure its cost and reduce it, or give this whole-tree scan a bounded per-test budget with enough headroom; keep the language check itself intact.

## Resolution

### 2026-12-23T21:16:05Z · @issuectl

The affected spec passed all three two-worker reruns under normal load. See result.md for scope and limits.
