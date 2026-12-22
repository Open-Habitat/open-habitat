---
created: 2026-12-17
updated: 2026-12-22
type: bug
status: testing
priority: normal
provenance: other
provenance_detail: Comparative timings from two clean AMD64 release-CI runs
source_ref: taskfleet:01ma1yb4dq5x6x0y7pamjbwkyx/gate-daemon-package-timeout
originating_run: 01ma1yb4dq5x6x0y7pamjbwkyx
originating_run_kind: spinoff
commits:
- hash: 3ff8a5675
  summary: Seed turn marks at the byte boundary (partial mitigation, main only)
- hash: 73da0c6a6
  summary: Give the daemon race suite its own watchdog
preparation: ready
lane: release-runtime
---

# Clean gate daemon suite exceeds its package timeout when the VM runs slowly

## Description

A clean AMD64 gate hit the package-wide 20 minute timeout in `internal/daemon` just two seconds into `TestGiveSiteKeyDecidesUnderTheLock`. The preceding gate on identical daemon source completed that package in 1068.3 seconds. On the slow VM several unrelated, passing tests took roughly twice as long: prompt attachment size 54.14 → 116.86 s, marks 37.71 → 77.07 s, native history client budget 19.92 → 43.03 s. Independently, both browser suites accumulated unrelated timing failures. The observed gate could not produce a valid passing receipt and is not eligible for a known test defect exception.

Find which part of the gate's CPU budget or time accounting allowed routine machine variability to exhaust the package allowance. Explain the cause with measured evidence and recommend a bounded repair that keeps timeout and production behavior checks; do not make a release from this receipt or relax individual product assertions to get green.

## Expected behaviour

On a representative AMD64 gate VM, the complete `internal/daemon` race suite finishes with headroom before the 20-minute package watchdog, without skipping tests or relaxing their assertions.

## Next step

Compare full, same-tree, same-VM-class runs with normal scheduling and with the Go race phase isolated from Chromium and packaging. Record daemon package wall time, browser outcomes, and end-to-end gate time. The fixture speedup `3ff8a5675` is on main, not in v0.1.21; use it in both comparison runs. The exact v0.1.21 tree (`5bcc30a2e`) passed a later full clean gate, but that one pass neither validates the speedup nor establishes headroom under the reported slowdown.

## Comments

### 2026-12-17T15:23:27Z · @agent

##### Diagnosis

The AMD64 race run that timed out spent 1,200.396 s in `internal/daemon`; the previous package pass took 1,068.332 s. The 558 top-level tests that passed in both took 666.53 s in the earlier run and 1,197.58 s in the timed-out run (1.80× by total; median 1.84× among the 93 whose earlier duration was at least one second). Another 431 passing top-level tests from the earlier run were not reached. The last completed test in the slow run passed less than a tenth of a second before `TestGiveSiteKeyDecidesUnderTheLock` started. That test had run about two seconds when the package alarm fired; it took 2.83 s in the earlier gate and passed the local focused race check. It is not the observed cause of the timeout.

| Passing test | Earlier (s) | Timed-out run (s) |
| --- | ---: | ---: |
| Prompt attachment combined size | 54.14 | 116.86 |
| Sections versus turn marks | 37.71 | 77.07 |
| History page under continuous appends | 26.09 | 51.25 |
| Native history client budgets | 19.92 | 43.03 |
| Site key replacement policy | 12.91 | 27.46 |

This is cumulative wall time, not one stalled fixture. The gate overlaps the race suite with web work and later starts both Chromium suites and packaging while the Go phase can still be running. `nice` adjusts priority but does not reserve CPU. A short sample during the slow attachment test showed 14–28 runnable tasks on 16 vCPUs and ~25% CPU pressure over ten seconds; wait and steal were zero in those samples, with negligible I/O or memory pressure. That supports contention during the sample, but does not attribute it to a particular process or prove the rest of the run had the same pressure. Both browser suites overlapped the daemon package in the previous gate; neither browser timing errors nor one VM snapshot identify how much wall time serialization would recover. The compared package test files and gate script are unchanged between the candidates, but other inputs differ. The complete slow-gate phase and browser evidence and the third, unchanged gate result were unavailable during this analysis.

##### Bounded change and next check

Seed the sections/marks fixture just below the production byte cap, with all section slots filled; perform the boundary-crossing write through `setTurnMark`, read it back, and assert that every mark survives and sections give way. This keeps the actual cap and production path and avoids hundreds of irrelevant read/encode/sync cycles. The same four tests through `scripts/test-focused.sh` with race checking and `GOMAXPROCS=4` passed before and after. The affected test went from 31.40 s to 1.56 s locally; the two neighboring turn-mark tests and the lock test still pass. This does not make the timed-out gate pass: even removing the entire 77.07 s spent on this fixture would not make room for the unreached tests at their previous speed.

Keep the package watchdog, browser assertions, and full receipt requirements unchanged. First use the complete gate timelines to choose a comparable future gate measurement: run the race step without overlapping the Chromium suites and packaging, with the same tree and VM class, and compare package time, browser outcomes and total gate time against the normal schedule. Retain the scheduling separation only if it yields meaningful headroom and an acceptable total wall time. If the isolated package still routinely approaches 20 minutes, size a bounded daemon-only budget from completed representative runs; do not extend every package or infer a new limit from a timed-out prefix. No clean gate was run for this fixture change.

### 2026-12-21T23:20:17Z · @release-driver

v0.1.23 candidate measurements on Ubuntu 24.04 amd64 CCX43 release VMs, using the `go test -json -race` terminal `internal/daemon` package event: 836.722 s (07ee42816; early web checks failed, so Chromium and packaging did not overlap), 1064.439 s (9680fd1d8; normal Chromium and packaging overlap), and 1020.000 s (86d77c1d5; normal overlap). The daemon package passed in all three. These were different candidate trees and VM allocations, not the controlled same-tree parallel-versus-isolated comparison; do not infer a scheduling speedup from them.

### 2026-12-22T00:14:36Z · @release-driver

On the v0.1.23 candidate (391b197c2), the Ubuntu 24.04 amd64 CCX43 clean gate recorded 1148.022 s in the terminal `go test -json -race` event for `internal/daemon` (`go-daemon-race`, pass), with normal Chromium and packaging overlap. Go/contracts, packaging and ordinary Chromium passed; one lab reading-position test failed. This is another normal-schedule observation, not the controlled same-tree parallel-versus-isolated comparison.

### 2026-12-22T01:02:11Z · @release-driver

On the corrected v0.1.23 candidate (1c0f43a13), the Ubuntu 24.04 amd64 CCX43 clean gate recorded 1016.597 s in the terminal `go test -json -race` event for `internal/daemon` (`go-daemon-race`, pass), with normal Chromium and packaging overlap. This is another standard-schedule point, not the controlled same-tree parallel-versus-isolated comparison.
