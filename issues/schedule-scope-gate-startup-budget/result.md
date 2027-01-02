# Result

Already repaired on main by `cd5287a8a` ("test(daemon): match the schedule scope fixture to Pi readiness")
and the follow-up `6ece996c9` ("test(daemon): clear an orphaned lock between the frozen-clock Pi runs").
The ordinary schedule fixture now uses the production `piReadyTimeout` for cold-start `get_state`, while
the turn deadlines, native history comparisons and negative control remain unchanged.

## Verification

The repair commits are ancestors of the current branch and carry the issue reference.

## Limits

No new code or test was needed for this already-repaired issue.
