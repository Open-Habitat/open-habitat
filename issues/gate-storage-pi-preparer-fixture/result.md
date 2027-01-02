# Result

Already repaired on main by `86d77c1d5` ("test: stub the pi dependency preparer in the storage fixture").
The synthetic checkout now stages a stub Pi dependency preparer, so the real gate shell reaches its
cleanup-marker and browser-failure-receipt assertions instead of exiting with status 127. Storage and
cleanup assertions are unchanged.

## Verification

The repair commit is an ancestor of the current branch and carries the issue reference.

## Limits

No new code or fixture was needed for this already-repaired issue.
