# Pi parity survey

[Comparison and five recommendations](research.md). Preparation is pending
selection. No product changes or follow-up tickets.

## Decisions for later review

Count an existing browser route by the outcome, not by whether Pi's keystroke
works. In particular, count rewind as same-session navigation rather than an
independent fork. Rank fork and clone separately because they start at different
points, but estimate their shared session-handling work only once. No product
or authority decision was made.

## Evidence

Source review against `d642a4da8` and the SHA-512-verified Pi 1.10.0 lock
artifact. Cross-checked the table against all 26 built-ins, 33 RPC commands
and nine extension UI request methods, grouping keyboard actions by task.
Reviewed the issue-only diff locally; no executable, contract, session or
permission change to exercise. No live provider or browser claims.

Documentation checks: `issuectl doctor --json`,
`python3 scripts/validate-project-view.py` and `git diff --cached --check` passed.
