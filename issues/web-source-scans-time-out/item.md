---
created: 2026-12-31
updated: 2027-01-02
type: bug
status: testing
priority: normal
provenance: other
provenance_detail: Observed while running web verification
source_ref: taskfleet:01mb568dtxen0dpe35fharqhpz/observation:web-source-scan-timeouts
originating_run: 01mb568dtxen0dpe35fharqhpz
originating_run_kind: spinoff
lane: unlaned
preparation: ready
---

# Web source scans can time out under ordinary test load

## Description

## Description

On a host running several focused checks, `scripts/test-web-fast.sh` reported five-second Vitest timeouts in `web/src/test/typeScale.test.ts` (production text minimum) and `web/src/i18n/finnishScan.test.ts` (Finnish outside catalogs). Neither reported a source violation. The type-scale scan also timed out when invoked alone while the host was busy. The same fast suite passed with `OH_WEB_WORKERS=2` (3,251 tests), so no product failure was confirmed.

These full-source guards can make the release gate red while scanning otherwise valid source. Reproduce with the fast web check at default worker count on a shared test host and compare to `OH_WEB_WORKERS=2`. Identify avoidable work in the scans or scheduling contention without dropping either check or increasing its deadline.
