# Result

Failed clean gates now write a separate tree-keyed `.failed.json` receipt and
name it in `data.failure_receipt` on the final JSON stdout line. The receipt
retains entry commit/tree identity even when a formatting step dirties the
checkout, disclosing that case with `checkout_unchanged: false`. Passing receipt
lookup and phase reuse remain pass-only; failure publication never overwrites
the passing receipt for the same tree.

The conductor's requested contract is preserved: `phases` maps phase names to
`status` and `log_sha256`, and every `failed_tests` entry has `phase`, `file`,
`line`, `title`, and `project`. Independent browser suites produce JSON reports;
Go tests produce JSON events. Phase logs and console logs have SHA-256 digests.
Missing or invalid reports are disclosed instead of inventing test names.

## Verification

Tested the working changes from base `0837f1cc71051efb98c62f9e340ae2804ee53f8d`,
committed together with this result:

- `python3 scripts/test-gate-receipt.py`: 6 tests passed. Covers identity,
  nested browser failures, expected/flaky exclusion, Go package/test failures,
  report corruption, dirty-checkout disclosure, failed-receipt rejection,
  phase-reuse rejection and later same-tree pass.
- `python3 scripts/test-gate-storage.py`: 10 tests passed. Real shell with
  synthetic commands covers early setup failure, parallel Go/browser failures,
  successful lab/packaging phases, JSON receipt path, cleanup failure after phase
  reuse, pass preservation, cleanup boundaries and signal cleanup.
- `python3 scripts/test-prepare-release.py`: passed (synthetic release preparer).
- `bash -n scripts/ci-local.sh`, `git diff --check`,
  `python3 scripts/validate-project-view.py`, and `issuectl doctor --json`: passed.

Tests ran under umask 077, bounded timeouts and the shared scratch lease.
No full clean gate, real browser suite, live installation or release was run;
these were not required for this bounded scripts change. No application/UI
behavior changed.

## Review

Focused self-review of the final diff and negative regression tests, rather
than an independent model review: this changes local diagnostic evidence and
shell orchestration, not sessions, browser/host wire contracts, daemon state
or an authorization boundary. In particular, final checks retain their own
successful outcome when an earlier background test phase failed; receipt
publication cannot promote a failed gate to passing evidence.

## Decisions for later review

- Use the conductor's five-field failed-test shape for Go too: package in
  `file`, test name (or package-level failure) in `title`, `project: "go"`, and
  `line: null`. Separate Go-specific fields would break the requested consumer
  contract. Both package-level and test-level failure events are retained.
- Omit phases that did not run, including reused phases; list reuse separately
  in `reused_phases`. A skipped phase is neither a fresh pass nor a failure.
- Foreground phases share the console logs, so their phase `log_sha256` is null;
  all actual log files, including those consoles, are hashed in
  `phase_log_sha256`. Dedicated background phase logs carry their hash directly.
- Preserve entry identity and explicitly flag checkout drift rather than lose
  all failure evidence when a formatter changes sources. This is diagnostic
  evidence only and cannot satisfy clean-gate release validation.
- Match the existing passing receipt's completion timestamp and identity fields;
  it currently records no tool-version or start-timestamp fields, so no separate
  tool-version convention was invented for failures.
