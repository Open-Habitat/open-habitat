---
created: 2026-12-02
updated: 2026-12-02
type: improvement
status: done
priority: normal
provenance: other
provenance_detail: release-cut known-test-defects extension to Go tests
source_ref: taskfleet:01m8tgm0ned5v07fwjwz1ayc8s/gate-receipt:go-phase-account
originating_run: 01m8tgm0ned5v07fwjwz1ayc8s
originating_run_kind: spinoff
lane: release-gate
lane_seq: 1
preparation: ready
closed: 2026-12-02
---

# Failed gate receipt cannot show that only listed Go tests failed

## Description

A failed clean gate (`scripts/ci-local.sh --clean --json`) writes a failure
receipt that a release cut may accept when every failure is a diagnosed test
defect. For a browser failure the receipt is enough: each suite is its own
phase and the Playwright report names every failed test. For a Go test that
fails once under load it is not, for two reasons.

**The Go/contracts phase stops at the first failed `go test`.** The phase is
one `set -e` subshell: Storybook build, `go vet`, the race run, the
large-session run, then about fifteen contract and script checks and
`vm-test.sh self-test`. When the race run fails, nothing after it runs. Both
failed gates of the v0.1.11 release ended their Go phase right after the
race run's package `FAIL` line. The receipt then says
`go-and-contracts: failed`, and cannot say that the remaining checks passed,
because they never ran.

**The receipt does not say why a package failed.** `gate-receipt.py` copies
every `fail` event of `go-*.jsonl` into `failed_tests` (package as `file`,
test as `title`, plus one row per failed package). A package also fails when
it does not build, when `go test`'s own vet finds something, when a test
panics or the run times out, and when the binary exits by itself; in the
last three cases tests that had not started yet never appear at all. From
`failed_tests` alone a reader cannot tell "these two tests failed and all
others passed" from "a panic in one test ended the run of 3 800".

`go test -json` does distinguish them (checked with Go 1.27):

| What happened | Package events |
|---|---|
| tests failed, binary finished in order | package-level output line that is exactly `FAIL`, every started test has `pass`/`fail`/`skip`, package `fail` |
| build or vet failure | `build-fail`, package `fail` carries `FailedBuild` |
| panic in a test, timeout, panic in a goroutine, `os.Exit` | no bare `FAIL` output line; often a started test with no terminal event |
| `TestMain` exits non-zero after passing tests | bare `PASS`, package `fail` |

## What the gate should do

1. Run the rest of the Go/contracts phase after a failed `go test` run, and
   fail the phase at its end. Record each step's outcome (for example a
   `go-and-contracts.steps` file with one `name exit-code` line per step,
   written as each step ends). A step that did not run has no line.
2. Have `gate-receipt.py record-failure` add two fields to the failed
   receipt (additive; `schema_version` stays 1):

```json
"go_and_contracts_steps": [
  {"name": "storybook", "status": "passed"},
  {"name": "go-vet", "status": "passed"},
  {"name": "go-race", "status": "failed"},
  {"name": "go-large-session", "status": "passed"},
  {"name": "ui-reference", "status": "passed"}
],
"go_test_runs": [
  {"name": "go-race", "events_sha256": "<sha256 of go-race.jsonl>",
   "invalid_events": 0, "unfinished_packages": [],
   "failed_packages": [
     {"package": "github.com/open-habitat/open-habitat/internal/daemon",
      "failed_tests": ["TestTitleLostInRestartIsWrittenAfterContinuation"],
      "build_failed": false, "orderly_exit": true, "unfinished_tests": []}]},
  {"name": "go-large-session", "events_sha256": "<sha256>",
   "invalid_events": 0, "unfinished_packages": [], "failed_packages": []}
]
```

- `go_and_contracts_steps` lists every step of the phase in order, each
  `passed` or `failed`; the list must be the full expected one, so a step
  that did not run is reported as neither (omit the field or use another
  status, both of which a reader treats as unknown). A `go test` step has
  the same `name` as its `go_test_runs` entry and its `go-<name>.jsonl`.
- `invalid_events` counts lines that are not JSON events.
  `unfinished_packages` are packages with a `start` and no terminal event.
- Per failed package: `failed_tests` are the tests (and subtests) with a
  `fail` event; `build_failed` is true when the package's `fail` event
  carries `FailedBuild`; `orderly_exit` is true only when the package's own
  output (events without `Test`) has a line that is exactly `FAIL`;
  `unfinished_tests` are tests with `run` and no `pass`/`fail`/`skip`.

A consumer accepts a failed Go phase only when every failed step is a
`go test` run, every failed package has `build_failed: false`,
`orderly_exit: true`, no unfinished tests and at least one failed test, and
those tests are exactly the diagnosed ones. `failed_tests` stays as it is.

## Acceptance

- A gate whose race run fails one test still runs the large-session run and
  every contract check, exits non-zero, and its failed receipt has both
  fields with only that `go test` step failed.
- `scripts/test-gate-receipt.py` covers, from recorded `go test -json`
  streams: an ordinary test failure, a build failure, a panic, a timeout and
  a truncated stream, each giving the fields described above.
- A passing gate and its receipt are unchanged.
