# Result

The Go/contracts phase of `scripts/ci-local.sh` now runs every step whatever
the earlier ones did and fails at its end, and a failed receipt carries
`go_and_contracts_steps` and `go_test_runs` as the issue describes.

- The phase's steps are one list (`go_and_contracts_steps` in the script).
  The planned names are written to `go-and-contracts-planned.steps` before
  the first step and each `name exit-code` to `go-and-contracts.steps` as its
  step ends; both are copied into the failure evidence.
- `gate-receipt.py record-failure` reports every planned step as `passed`,
  `failed`, `killed` (exit code above 128) or `not_run`, with `exit_code`
  when it ran, and classifies every failed package of each `go-*.jsonl`
  (`failed_tests`, `build_failed`, `orderly_exit`, `unfinished_tests`), plus
  `invalid_events`, `unfinished_packages` and `events_sha256` per run.
- Both `go test` runs pass `-failfast=false`, so an inherited `GOFLAGS`
  cannot make a run that skipped tests look complete.
- A passing gate runs the same commands in the same order and writes the
  same passing receipt; `failed_tests` and the other failed-receipt fields
  are unchanged, and `schema_version` stays 1.

## Evidence and its limits

- `scripts/test-gate-receipt.py`: an ordinary failure (with subtest,
  parallel and skipped tests), build/vet failure, a panic in a test, timeout,
  goroutine panic and `os.Exit`, `TestMain` exiting non-zero, a truncated
  stream, lines that are not events, a step that did not run, a killed
  `go test`, unreadable step records, and the reused-phase and passing
  receipts carrying neither field. The streams are reduced from real Go
  1.27.1 output of a synthetic module with one package per case.
- The phase text of `ci-local.sh` was run verbatim in a scratch clone with a
  deliberately failing test: the race run failed, all 18 other steps ran and
  passed, the phase exited 1, and the receipt named only that step and test.
  In that run `npm` was a stub (Storybook was not built) and the race run
  covered two small packages, not `./...`. The whole clean gate was not run,
  so the phase's wiring to the gate's own cleanup (the copy of `*.steps`
  into the evidence directory) is covered by reading, not by a run.
- Residual: a `go test` that exits with an ordinary failure code without
  having run every selected package, and without any event for the missing
  ones, would still read as an ordinary failure. No such stream could be
  produced. Recording the expected package list would close it.

## Decisions for later review

- **Every step continues, not only after a failed `go test`.** The
  alternative was to stop after a failed Storybook build or `go vet` as
  before. Continuing gives one failed gate the whole picture at no cost to
  a passing gate; a failed gate's Go phase now always takes its full time.
- **A step that did not run is listed with status `not_run`** instead of
  being left out, so the list is always the full planned one.
- **`killed` status and `exit_code`.** Not in the issue's design; added
  after review, because a `go` command killed between packages leaves a
  stream that looks like an ordinary failure. A reader that accepts only
  `passed`/`failed` refuses it. A reader may tighten further by requiring
  `exit_code == 1` for a failed `go test` step.
- **`go test`'s stderr is not merged into the events.** Merging would count
  every go-command message as an invalid event, but two writers on one pipe
  can also split a long JSON line and spoil a good run. Go 1.27 reports
  build and load failures as events, and a go command that fails before
  running anything leaves a failed step with no failed package.
- **Unreadable step records give no `go_and_contracts_steps` field** (missing
  planned list, unknown or repeated name, non-numeric code) instead of a
  partial account.
- **`go_test_runs` are ordered by file name**, not by step order.
- Per-step timing lines (`ci-local step <name>: Ns (exit N)`) replace the
  former `ci-local phase storybook` and `ci-local phase go-checks` lines in
  the phase log.
