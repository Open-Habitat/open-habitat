# Result

Already repaired on main by `c015b4697` ("test: align Pi release fixtures with credentials and process evidence").
The resource-identity fixture now supplies a verified launch stop key for one row and expects `stop_key: null`
for the row without one, matching the companion wire response while keeping the private-field checks.

## Verification

The repair commit is an ancestor of the current branch and carries the related release-gate issue work.

## Limits

No new code or test was needed for this already-repaired issue.
