# Result

The gate runs the read-only doctor with `TZ=UTC-14` (POSIX UTC+14), the
latest civil date worldwide. Author-local dates no longer fail merely because
the gate host is behind them. No findings or exit codes are filtered, and no
issue dates are rewritten.

## Validation

Based on `14b0ae471`, with this commit's changes:

- `python3 scripts/test-issue-doctor.py`: passed 48 subprocess cases with
  fixed instants on both sides of UTC midnight and the UTC+14 date boundary,
  under four caller timezones. Dates beyond today's worldwide upper bound
  still fail; unrelated doctor failures retain their exit status.
- `python3 scripts/test-gate-storage.py`: 10 passed, including the gate's
  actual final-checks invocation in a synthetic checkout.
- `bash scripts/issue-doctor.sh`: passed against this issue tree.
- `git diff --check`: passed.

Focused self-review: tooling-only environment scoping; no product sessions,
contracts, daemon state or authority changes. Full clean gate intentionally
not run. The deterministic clock test substitutes the doctor's local-date
comparison; it does not freeze the native issuectl binary's clock. The pinned
issuectl v0.21.0 source confirms doctor uses `Clock::today()` and SystemClock
converts to the process-local calendar.

## Decisions for later review

Use the latest worldwide civil date rather than one author's timezone or
ignoring timestamp findings: persisted dates contain no offset, so legitimate
local dates cannot be distinguished more narrowly. This deliberately accepts
a date already current somewhere on Earth. Scope TZ to doctor, not all tests
or issue writers. Upstream issuectl should adopt this bound for doctor while
preserving local dates on writes; that recommendation is in the worker report.
